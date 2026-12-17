// evidra_whisper: the smallest N-API surface over whisper.cpp v1.9.1 that
// Evidra needs. Rules from .claude/skills/desktop-stt-large-v3:
//   - the model context is loaded once and reused for every whisper_full
//   - the whole recording goes to one whisper_full call: whisper keeps its own
//     30 s windows and carries the timeline, so there is no VAD and no
//     hand-made chunking (a VAD cut sentences and dropped quiet speech). speechProbabilities
//     (Silero) is there for the bench's experiments only (src/chunks.ts); the app does not call it
//   - greedy decoding (beam 1, best_of 1; beam 5 lost more windows to invented text),
//     token timestamps with a segment length of 80 characters
//     split on word, no previous-text context (n_max_text_ctx = 0, so one bad
//     window cannot poison the next), non-speech tokens suppressed, and a 0.8
//     no-speech threshold. These are whisper-cli's `-bs 1 -bo 1 -ml 80 -sow -mc 0
//     -sns -nth 0.8`
//   - language "vi", temperature_inc left at its 0.2 default (fallback on)
//   - whisper_free on close
// Decoding runs on a libuv worker thread (AsyncProgressQueueWorker), and the
// whole addon lives in an Electron utility process, so neither the main
// process nor the renderer ever waits on it.

#include <napi.h>

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstdio>
#include <string>
#include <utility>
#include <vector>

#include "whisper.h"

namespace {

constexpr int kSampleRate = WHISPER_SAMPLE_RATE; // 16 kHz mono float32 in [-1, 1]

void QuietLog(ggml_log_level level, const char* text, void*) {
  if (level >= GGML_LOG_LEVEL_WARN) fputs(text, stderr);
}

struct Options {
  std::string language = "vi";
  int threads = 4;
  int beamSize = 1;
  int maxSegmentChars = 80;
  float noSpeechThreshold = 0.8f;
  // experiments: -1 keeps whisper.cpp's own default
  int maxTextContext = 0;
  float temperatureInc = -1.0f;
  float entropyThreshold = -100.0f;
  float logprobThreshold = -100.0f;
  bool suppressNst = true;
  // Text whisper reads before every 30 s window, as if it had just been said: it sets the spelling
  // (English terms stay English inside a Vietnamese sentence) and the register. Empty: none.
  std::string initialPrompt;
};

// What the decode thread tells JavaScript: a finished segment, or progress.
struct Event {
  enum Kind { kSegment, kProgress } kind = kSegment;
  int index = 0;
  double start = 0; // seconds in the recording
  double end = 0;
  std::string text;
  double confidence = 0; // mean probability whisper gave the words it chose, 0–1
  int percent = 0;
};

std::string Trim(const std::string& s) {
  const auto first = s.find_first_not_of(" \t\r\n");
  if (first == std::string::npos) return "";
  const auto last = s.find_last_not_of(" \t\r\n");
  return s.substr(first, last - first + 1);
}

class Transcriber;

// One range of the recording, and the language whisper hears in it.
struct Heard {
  double start = 0;
  double end = 0;
  std::string language;
  double probability = 0; // of `language`, 0–1
  std::string second;     // the runner-up
  double secondProbability = 0;
  double ms = 0; // what this one cost
};

// Which language each range of the recording is in: the encoder over the range (zero-padded to
// whisper's 30 s) and one decoder step, no text. A range longer than 30 s is cut to its first 30 s.
class DetectWorker : public Napi::AsyncWorker {
 public:
  DetectWorker(Napi::Env env, Transcriber* owner, Napi::Float32Array samples,
               std::vector<std::pair<double, double>> ranges, int audioCtx);
  ~DetectWorker() override;

  Napi::Promise Promise() { return deferred_.Promise(); }

  void Execute() override;
  void OnOK() override;
  void OnError(const Napi::Error& error) override;

 private:
  Transcriber* owner_;
  Napi::Promise::Deferred deferred_;
  Napi::ObjectReference samplesRef_;
  const float* samples_;
  size_t sampleCount_;
  std::vector<std::pair<double, double>> ranges_;
  int audioCtx_; // encoder frames per probe (50 a second); 0: whisper's full 30 s
  std::vector<Heard> heard_;
};

class TranscribeWorker : public Napi::AsyncProgressQueueWorker<Event> {
 public:
  TranscribeWorker(Napi::Env env, Transcriber* owner, Napi::Float32Array samples,
                   Napi::Function onSegment, Napi::Function onProgress, Options options);
  ~TranscribeWorker() override;

  Napi::Promise Promise() { return deferred_.Promise(); }

  void Execute(const ExecutionProgress& progress) override;
  void OnProgress(const Event* data, size_t count) override;
  void OnOK() override;
  void OnError(const Napi::Error& error) override;

 private:
  Transcriber* owner_;
  Napi::Promise::Deferred deferred_;
  Napi::ObjectReference samplesRef_; // keeps the PCM alive while the thread reads it
  Napi::FunctionReference onSegment_;
  Napi::FunctionReference onProgress_;
  const float* samples_;
  size_t sampleCount_;
  Options options_;
  int segments_ = 0;
  double decodeMs_ = 0;
  std::string language_;
};

class Transcriber : public Napi::ObjectWrap<Transcriber> {
 public:
  static Napi::Function Init(Napi::Env env) {
    return DefineClass(env, "Transcriber",
                       {
                           InstanceMethod("transcribe", &Transcriber::Transcribe),
                           InstanceMethod("detectLanguages", &Transcriber::DetectLanguages),
                           InstanceMethod("abort", &Transcriber::Abort),
                           InstanceMethod("free", &Transcriber::Free),
                       });
  }

  // new Transcriber({ model, threads? })
  explicit Transcriber(const Napi::CallbackInfo& info) : Napi::ObjectWrap<Transcriber>(info) {
    Napi::Env env = info.Env();
    if (!info[0].IsObject()) {
      Napi::TypeError::New(env, "Transcriber({ model })").ThrowAsJavaScriptException();
      return;
    }
    const auto opts = info[0].As<Napi::Object>();
    if (!opts.Get("model").IsString()) {
      Napi::TypeError::New(env, "model path is required").ThrowAsJavaScriptException();
      return;
    }
    const auto model = opts.Get("model").As<Napi::String>().Utf8Value();
    if (opts.Get("threads").IsNumber()) threads_ = opts.Get("threads").As<Napi::Number>().Int32Value();

    whisper_log_set(QuietLog, nullptr);

    auto cparams = whisper_context_default_params();
    if (opts.Get("flashAttn").IsBoolean()) cparams.flash_attn = opts.Get("flashAttn").As<Napi::Boolean>().Value();
    ctx_ = whisper_init_from_file_with_params(model.c_str(), cparams);
    if (!ctx_) {
      Napi::Error::New(env, "Could not load the speech model").ThrowAsJavaScriptException();
    }
  }

  ~Transcriber() override { Release(); }

  whisper_context* ctx() const { return ctx_; }
  int threads() const { return threads_; }
  std::atomic<bool>& aborted() { return aborted_; }
  void SetBusy(bool busy) { busy_ = busy; }
  // The probes' own whisper_state. Listening never touches the state transcribe decodes with: a
  // probe leaves its mel, its encoder size and whatever else whisper keeps between calls on the
  // state it ran on, and a decode that follows on the same state came out different (its first
  // window lost). Made on the first probe, freed when a transcribe starts (its memory goes back).
  whisper_state* probeState() {
    if (!probe_ && ctx_) probe_ = whisper_init_state(ctx_);
    return probe_;
  }
  void FreeProbeState() {
    if (probe_) whisper_free_state(probe_);
    probe_ = nullptr;
    probePrimed_ = 0;
  }
  // the encoder size the probe state was last set to (0: its own 1500)
  int probePrimed() const { return probePrimed_; }
  void SetProbePrimed(int audioCtx) { probePrimed_ = audioCtx; }

 private:
  // transcribe(samples: Float32Array, options, onSegment, onProgress) => Promise<Stats>
  Napi::Value Transcribe(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!ctx_) {
      Napi::Error::New(env, "Transcriber is closed").ThrowAsJavaScriptException();
      return env.Undefined();
    }
    if (busy_) {
      Napi::Error::New(env, "A transcription is already running").ThrowAsJavaScriptException();
      return env.Undefined();
    }
    if (!info[0].IsTypedArray() ||
        info[0].As<Napi::TypedArray>().TypedArrayType() != napi_float32_array ||
        !info[1].IsObject() || !info[2].IsFunction() || !info[3].IsFunction()) {
      Napi::TypeError::New(env, "transcribe(Float32Array, options, onSegment, onProgress)")
          .ThrowAsJavaScriptException();
      return env.Undefined();
    }
    const auto o = info[1].As<Napi::Object>();
    Options options;
    options.threads = threads_;
    if (o.Get("language").IsString()) options.language = o.Get("language").As<Napi::String>().Utf8Value();
    if (o.Get("beamSize").IsNumber()) options.beamSize = o.Get("beamSize").As<Napi::Number>().Int32Value();
    if (o.Get("maxSegmentChars").IsNumber())
      options.maxSegmentChars = o.Get("maxSegmentChars").As<Napi::Number>().Int32Value();
    if (o.Get("noSpeechThreshold").IsNumber())
      options.noSpeechThreshold = o.Get("noSpeechThreshold").As<Napi::Number>().FloatValue();
    if (o.Get("maxTextContext").IsNumber())
      options.maxTextContext = o.Get("maxTextContext").As<Napi::Number>().Int32Value();
    if (o.Get("temperatureInc").IsNumber())
      options.temperatureInc = o.Get("temperatureInc").As<Napi::Number>().FloatValue();
    if (o.Get("entropyThreshold").IsNumber())
      options.entropyThreshold = o.Get("entropyThreshold").As<Napi::Number>().FloatValue();
    if (o.Get("logprobThreshold").IsNumber())
      options.logprobThreshold = o.Get("logprobThreshold").As<Napi::Number>().FloatValue();
    if (o.Get("suppressNst").IsBoolean())
      options.suppressNst = o.Get("suppressNst").As<Napi::Boolean>().Value();
    if (o.Get("initialPrompt").IsString())
      options.initialPrompt = o.Get("initialPrompt").As<Napi::String>().Utf8Value();

    aborted_ = false;
    busy_ = true;
    auto* worker = new TranscribeWorker(env, this, info[0].As<Napi::Float32Array>(),
                                        info[2].As<Napi::Function>(), info[3].As<Napi::Function>(),
                                        options);
    auto promise = worker->Promise();
    worker->Queue();
    return promise;
  }

  // detectLanguages(samples: Float32Array, ranges: [start, end][], { audioCtx? }) =>
  // Promise<Heard[]> (seconds into `samples`). Shares the busy flag with transcribe: one job at a time.
  Napi::Value DetectLanguages(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!ctx_) {
      Napi::Error::New(env, "Transcriber is closed").ThrowAsJavaScriptException();
      return env.Undefined();
    }
    if (busy_) {
      Napi::Error::New(env, "A transcription is already running").ThrowAsJavaScriptException();
      return env.Undefined();
    }
    if (!info[0].IsTypedArray() ||
        info[0].As<Napi::TypedArray>().TypedArrayType() != napi_float32_array ||
        !info[1].IsArray()) {
      Napi::TypeError::New(env, "detectLanguages(Float32Array, [start, end][])")
          .ThrowAsJavaScriptException();
      return env.Undefined();
    }
    std::vector<std::pair<double, double>> ranges;
    const auto list = info[1].As<Napi::Array>();
    for (uint32_t i = 0; i < list.Length(); ++i) {
      const auto pair = list.Get(i);
      if (!pair.IsArray()) continue;
      const auto both = pair.As<Napi::Array>();
      if (!both.Get(0u).IsNumber() || !both.Get(1u).IsNumber()) continue;
      ranges.emplace_back(both.Get(0u).As<Napi::Number>().DoubleValue(),
                          both.Get(1u).As<Napi::Number>().DoubleValue());
    }
    int audioCtx = 0;
    if (info[2].IsObject() && info[2].As<Napi::Object>().Get("audioCtx").IsNumber())
      audioCtx = info[2].As<Napi::Object>().Get("audioCtx").As<Napi::Number>().Int32Value();
    aborted_ = false;
    busy_ = true;
    auto* worker =
        new DetectWorker(env, this, info[0].As<Napi::Float32Array>(), std::move(ranges), audioCtx);
    auto promise = worker->Promise();
    worker->Queue();
    return promise;
  }

  Napi::Value Abort(const Napi::CallbackInfo& info) {
    aborted_ = true;
    return info.Env().Undefined();
  }

  Napi::Value Free(const Napi::CallbackInfo& info) {
    if (busy_) {
      Napi::Error::New(info.Env(), "Abort the running transcription before free()")
          .ThrowAsJavaScriptException();
      return info.Env().Undefined();
    }
    Release();
    return info.Env().Undefined();
  }

  void Release() {
    FreeProbeState();
    if (ctx_) whisper_free(ctx_);
    ctx_ = nullptr;
  }

  whisper_context* ctx_ = nullptr;
  int threads_ = 4;
  bool busy_ = false;
  whisper_state* probe_ = nullptr;
  int probePrimed_ = 0;
  std::atomic<bool> aborted_{false};
};

TranscribeWorker::TranscribeWorker(Napi::Env env, Transcriber* owner, Napi::Float32Array samples,
                                   Napi::Function onSegment, Napi::Function onProgress,
                                   Options options)
    : Napi::AsyncProgressQueueWorker<Event>(env, "evidra:transcribe"),
      owner_(owner),
      deferred_(Napi::Promise::Deferred::New(env)),
      samplesRef_(Napi::Persistent(samples.As<Napi::Object>())),
      onSegment_(Napi::Persistent(onSegment)),
      onProgress_(Napi::Persistent(onProgress)),
      samples_(samples.Data()),
      sampleCount_(samples.ElementLength()),
      options_(std::move(options)) {
  owner_->Ref(); // the Transcriber outlives its running job
}

TranscribeWorker::~TranscribeWorker() { owner_->Unref(); }

DetectWorker::DetectWorker(Napi::Env env, Transcriber* owner, Napi::Float32Array samples,
                           std::vector<std::pair<double, double>> ranges, int audioCtx)
    : Napi::AsyncWorker(env, "evidra:detect"),
      owner_(owner),
      deferred_(Napi::Promise::Deferred::New(env)),
      samplesRef_(Napi::Persistent(samples.As<Napi::Object>())),
      samples_(samples.Data()),
      sampleCount_(samples.ElementLength()),
      ranges_(std::move(ranges)),
      audioCtx_(audioCtx) {
  owner_->Ref();
}

DetectWorker::~DetectWorker() { owner_->Unref(); }

void DetectWorker::Execute() {
  using Clock = std::chrono::steady_clock;
  auto& aborted = owner_->aborted();
  std::vector<float> probs(whisper_lang_max_id() + 1, 0.0f);
  whisper_state* state = owner_->probeState();
  if (!state) {
    SetError("Language detection failed");
    return;
  }
  if (audioCtx_ != owner_->probePrimed()) {
    // whisper only reads the encoder size from a whisper_full call, and keeps it on the state until
    // the next one: decode a second of silence at that size on the probe state, so the probes below
    // run the encoder over `audioCtx` frames and not 1500
    auto wparams = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    wparams.language = "vi";
    wparams.detect_language = false;
    wparams.n_threads = owner_->threads();
    wparams.audio_ctx = std::min(audioCtx_, whisper_n_audio_ctx(owner_->ctx()));
    wparams.n_max_text_ctx = 0;
    wparams.print_progress = false;
    wparams.print_realtime = false;
    wparams.print_timestamps = false;
    wparams.print_special = false;
    wparams.max_tokens = 1;
    std::vector<float> silence(kSampleRate, 0.0f);
    if (whisper_full_with_state(owner_->ctx(), state, wparams, silence.data(),
                                static_cast<int>(silence.size())) != 0) {
      SetError("Language detection failed");
      return;
    }
    owner_->SetProbePrimed(audioCtx_);
  }
  for (const auto& [from, to] : ranges_) {
    if (aborted) {
      SetError("Transcription was cancelled");
      return;
    }
    const auto first = static_cast<size_t>(std::max(0.0, from) * kSampleRate);
    auto last = static_cast<size_t>(std::max(0.0, to) * kSampleRate);
    last = std::min({last, sampleCount_, first + static_cast<size_t>(30 * kSampleRate)});
    if (first >= last) continue;
    const auto started = Clock::now();
    if (whisper_pcm_to_mel_with_state(owner_->ctx(), state, samples_ + first,
                                      static_cast<int>(last - first), owner_->threads()) != 0) {
      SetError("Language detection failed");
      return;
    }
    std::fill(probs.begin(), probs.end(), 0.0f);
    const int best = whisper_lang_auto_detect_with_state(owner_->ctx(), state, 0,
                                                         owner_->threads(), probs.data());
    if (best < 0) {
      SetError("Language detection failed");
      return;
    }
    int second = -1;
    for (int id = 0; id < static_cast<int>(probs.size()); ++id) {
      if (id != best && (second < 0 || probs[id] > probs[second])) second = id;
    }
    Heard h;
    h.start = from;
    h.end = to;
    h.language = whisper_lang_str(best);
    h.probability = probs[best];
    if (second >= 0) {
      h.second = whisper_lang_str(second);
      h.secondProbability = probs[second];
    }
    h.ms = std::chrono::duration<double, std::milli>(Clock::now() - started).count();
    heard_.push_back(std::move(h));
  }
}

void DetectWorker::OnOK() {
  owner_->SetBusy(false);
  Napi::Env env = Env();
  auto list = Napi::Array::New(env, heard_.size());
  for (size_t i = 0; i < heard_.size(); ++i) {
    auto o = Napi::Object::New(env);
    o.Set("start", heard_[i].start);
    o.Set("end", heard_[i].end);
    o.Set("language", heard_[i].language);
    o.Set("probability", heard_[i].probability);
    o.Set("second", heard_[i].second);
    o.Set("secondProbability", heard_[i].secondProbability);
    o.Set("ms", heard_[i].ms);
    list.Set(static_cast<uint32_t>(i), o);
  }
  deferred_.Resolve(list);
}

void DetectWorker::OnError(const Napi::Error& error) {
  owner_->SetBusy(false);
  deferred_.Reject(error.Value());
}

// whisper calls back on the decode thread, with the user data we hand it.
struct DecodeState {
  const Napi::AsyncProgressQueueWorker<Event>::ExecutionProgress* progress;
  int* segments;
  int lastPercent;
};

void TranscribeWorker::Execute(const ExecutionProgress& progress) {
  using Clock = std::chrono::steady_clock;
  auto& aborted = owner_->aborted();
  DecodeState state{&progress, &segments_, -1};
  owner_->FreeProbeState(); // listening is over: its state's memory goes back before the decode

  auto wparams = whisper_full_default_params(options_.beamSize > 1 ? WHISPER_SAMPLING_BEAM_SEARCH
                                                                  : WHISPER_SAMPLING_GREEDY);
  wparams.language = options_.language.c_str();
  wparams.detect_language = false;
  wparams.n_threads = options_.threads;
  wparams.beam_search.beam_size = options_.beamSize;
  wparams.greedy.best_of = options_.beamSize;
  wparams.token_timestamps = true; // needed for max_len splitting
  wparams.max_len = options_.maxSegmentChars;
  wparams.split_on_word = true;
  wparams.n_max_text_ctx = options_.maxTextContext; // -mc 0: no previous text as prompt
  if (!options_.initialPrompt.empty()) {
    // the prompt alone, on every window and nothing of what was decoded before it: the context
    // budget is exactly the prompt's tokens plus the one whisper keeps for itself, so a bad window
    // still cannot poison the next (what -mc 0 is for)
    wparams.initial_prompt = options_.initialPrompt.c_str();
    wparams.carry_initial_prompt = true;
    std::vector<whisper_token> tokens(1024);
    int n = whisper_tokenize(owner_->ctx(), options_.initialPrompt.c_str(), tokens.data(),
                             static_cast<int>(tokens.size()));
    if (n < 0) n = -n; // more than 1024 tokens: the limit below cuts it anyway
    wparams.n_max_text_ctx = std::min(n, 220) + 1;
  }
  wparams.suppress_nst = options_.suppressNst;      // -sns
  if (options_.temperatureInc >= 0) wparams.temperature_inc = options_.temperatureInc;
  if (options_.entropyThreshold > -99) wparams.entropy_thold = options_.entropyThreshold;
  if (options_.logprobThreshold > -99) wparams.logprob_thold = options_.logprobThreshold;
  wparams.no_speech_thold = options_.noSpeechThreshold; // -nth
  wparams.print_progress = false;
  wparams.print_realtime = false;
  wparams.print_timestamps = false;
  wparams.print_special = false;
  wparams.abort_callback = [](void* flag) { return static_cast<std::atomic<bool>*>(flag)->load(); };
  wparams.abort_callback_user_data = &aborted;

  wparams.new_segment_callback = [](whisper_context* ctx, whisper_state*, int fresh, void* user) {
    auto* s = static_cast<DecodeState*>(user);
    const int total = whisper_full_n_segments(ctx);
    for (int i = total - fresh; i < total; ++i) {
      Event e;
      e.kind = Event::kSegment;
      e.index = i;
      // whisper times are centiseconds from the start of the audio
      e.start = whisper_full_get_segment_t0(ctx, i) / 100.0;
      e.end = whisper_full_get_segment_t1(ctx, i) / 100.0;
      e.text = Trim(whisper_full_get_segment_text(ctx, i));
      if (e.text.empty()) continue;
      // the words only: special tokens (timestamps, end of text) are always near-certain
      const int tokens = whisper_full_n_tokens(ctx, i);
      const whisper_token eot = whisper_token_eot(ctx);
      double sum = 0;
      int words = 0;
      for (int t = 0; t < tokens; ++t) {
        if (whisper_full_get_token_id(ctx, i, t) >= eot) continue;
        sum += whisper_full_get_token_p(ctx, i, t);
        ++words;
      }
      e.confidence = words ? sum / words : 0;
      ++*s->segments;
      s->progress->Send(&e, 1);
    }
  };
  wparams.new_segment_callback_user_data = &state;

  wparams.progress_callback = [](whisper_context*, whisper_state*, int percent, void* user) {
    auto* s = static_cast<DecodeState*>(user);
    if (percent == s->lastPercent) return;
    s->lastPercent = percent;
    Event e;
    e.kind = Event::kProgress;
    e.percent = percent;
    s->progress->Send(&e, 1);
  };
  wparams.progress_callback_user_data = &state;

  const auto decodeStart = Clock::now();
  const int rc = whisper_full(owner_->ctx(), wparams, samples_, static_cast<int>(sampleCount_));
  decodeMs_ = std::chrono::duration<double, std::milli>(Clock::now() - decodeStart).count();
  // the language the recording was decoded in: the one asked for, or the one detected for "auto"
  const char* lang = whisper_lang_str(whisper_full_lang_id(owner_->ctx()));
  language_ = lang ? lang : options_.language;
  if (aborted) {
    SetError("Transcription was cancelled");
  } else if (rc != 0) {
    SetError("Transcription failed");
  }
}

void TranscribeWorker::OnProgress(const Event* data, size_t count) {
  Napi::Env env = Env();
  Napi::HandleScope scope(env);
  for (size_t i = 0; i < count; ++i) {
    if (data[i].kind == Event::kProgress) {
      onProgress_.Call({Napi::Number::New(env, data[i].percent)});
      continue;
    }
    auto seg = Napi::Object::New(env);
    seg.Set("index", data[i].index);
    seg.Set("start", data[i].start);
    seg.Set("end", data[i].end);
    seg.Set("text", data[i].text);
    seg.Set("confidence", data[i].confidence);
    onSegment_.Call({seg});
  }
}

void TranscribeWorker::OnOK() {
  owner_->SetBusy(false);
  Napi::Env env = Env();
  auto stats = Napi::Object::New(env);
  stats.Set("segments", segments_);
  stats.Set("audioSeconds", static_cast<double>(sampleCount_) / kSampleRate);
  stats.Set("decodeMs", decodeMs_);
  stats.Set("language", language_);
  deferred_.Resolve(stats);
}

void TranscribeWorker::OnError(const Napi::Error& error) {
  owner_->SetBusy(false);
  deferred_.Reject(error.Value());
}

// Silero VAD over a recording: the probability of speech in each 32 ms frame (512 samples), nothing
// cut and nothing decoded. Where to cut the recording into decode chunks is decided in TypeScript
// (src/chunks.ts), from these probabilities. The VAD model (~0.9 MB) is loaded for the call and freed.
class SpeechWorker : public Napi::AsyncWorker {
 public:
  SpeechWorker(Napi::Env env, Napi::Float32Array samples, std::string model, int threads)
      : Napi::AsyncWorker(env, "evidra:speech"),
        deferred_(Napi::Promise::Deferred::New(env)),
        samplesRef_(Napi::Persistent(samples.As<Napi::Object>())),
        samples_(samples.Data()),
        sampleCount_(samples.ElementLength()),
        model_(std::move(model)),
        threads_(threads) {}

  Napi::Promise Promise() { return deferred_.Promise(); }

  void Execute() override {
    auto cparams = whisper_vad_default_context_params();
    cparams.n_threads = threads_;
    cparams.use_gpu = false;
    whisper_vad_context* vctx = whisper_vad_init_from_file_with_params(model_.c_str(), cparams);
    if (!vctx) {
      SetError("Could not load the voice activity model");
      return;
    }
    const bool ok = whisper_vad_detect_speech(vctx, samples_, static_cast<int>(sampleCount_));
    if (ok) {
      const int n = whisper_vad_n_probs(vctx);
      const float* p = whisper_vad_probs(vctx);
      probs_.assign(p, p + std::max(0, n));
    }
    whisper_vad_free(vctx);
    if (!ok) SetError("Voice activity detection failed");
  }

  void OnOK() override {
    auto out = Napi::Float32Array::New(Env(), probs_.size());
    std::copy(probs_.begin(), probs_.end(), out.Data());
    deferred_.Resolve(out);
  }

  void OnError(const Napi::Error& error) override { deferred_.Reject(error.Value()); }

 private:
  Napi::Promise::Deferred deferred_;
  Napi::ObjectReference samplesRef_;
  const float* samples_;
  size_t sampleCount_;
  std::string model_;
  int threads_;
  std::vector<float> probs_;
};

// speechProbabilities(samples: Float32Array, { model, threads? }) => Promise<Float32Array>
Napi::Value SpeechProbabilities(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (!info[0].IsTypedArray() ||
      info[0].As<Napi::TypedArray>().TypedArrayType() != napi_float32_array || !info[1].IsObject() ||
      !info[1].As<Napi::Object>().Get("model").IsString()) {
    Napi::TypeError::New(env, "speechProbabilities(Float32Array, { model })")
        .ThrowAsJavaScriptException();
    return env.Undefined();
  }
  const auto o = info[1].As<Napi::Object>();
  const int threads =
      std::max(1, o.Get("threads").IsNumber() ? o.Get("threads").As<Napi::Number>().Int32Value() : 4);
  whisper_log_set(QuietLog, nullptr);
  auto* worker = new SpeechWorker(env, info[0].As<Napi::Float32Array>(),
                                  o.Get("model").As<Napi::String>().Utf8Value(), threads);
  auto promise = worker->Promise();
  worker->Queue();
  return promise;
}

Napi::Object Init(Napi::Env env, Napi::Object exports) {
  exports.Set("Transcriber", Transcriber::Init(env));
  exports.Set("speechProbabilities", Napi::Function::New(env, SpeechProbabilities));
  exports.Set("whisperVersion", Napi::String::New(env, whisper_version()));
  exports.Set("systemInfo", Napi::String::New(env, whisper_print_system_info()));
  return exports;
}

} // namespace

NODE_API_MODULE(evidra_whisper, Init)
