// evidra_whisper: the smallest N-API surface over whisper.cpp v1.9.1 that
// Evidra needs. Rules from .claude/skills/desktop-stt-large-v3:
//   - the model context is loaded once and reused for every whisper_full
//   - the whole recording goes to one whisper_full call: whisper keeps its own
//     30 s windows and carries the timeline, so there is no VAD and no
//     hand-made chunking (a VAD cut sentences and dropped quiet speech)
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
    if (ctx_) whisper_free(ctx_);
    ctx_ = nullptr;
  }

  whisper_context* ctx_ = nullptr;
  int threads_ = 4;
  bool busy_ = false;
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

Napi::Object Init(Napi::Env env, Napi::Object exports) {
  exports.Set("Transcriber", Transcriber::Init(env));
  exports.Set("whisperVersion", Napi::String::New(env, whisper_version()));
  exports.Set("systemInfo", Napi::String::New(env, whisper_print_system_info()));
  return exports;
}

} // namespace

NODE_API_MODULE(evidra_whisper, Init)
