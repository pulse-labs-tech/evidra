// evidra_whisper: the smallest N-API surface over whisper.cpp v1.9.1 that
// Evidra needs. Rules from .claude/skills/desktop-stt-phowhisper:
//   - the model context is loaded once and reused for every whisper_full
//   - Silero VAD finds speech; each VAD segment is decoded on its own with
//     no_timestamps = true, and the segment's times come from VAD
//     (PhoWhisper has no timestamp tokens)
//   - language "vi", temperature_inc left at its 0.2 default (fallback on)
//   - whisper_free / whisper_vad_free on close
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
  int speechPadMs = 200;
  int minSilenceDurationMs = 300;
  float maxSpeechDurationS = 28.0f;
  int mergeGapMs = 1000;
};

struct Segment {
  int index = 0;
  int total = 0;
  double start = 0; // seconds in the recording
  double end = 0;
  std::string text;
};

std::string Trim(const std::string& s) {
  const auto first = s.find_first_not_of(" \t\r\n");
  if (first == std::string::npos) return "";
  const auto last = s.find_last_not_of(" \t\r\n");
  return s.substr(first, last - first + 1);
}

class Transcriber;

class TranscribeWorker : public Napi::AsyncProgressQueueWorker<Segment> {
 public:
  TranscribeWorker(Napi::Env env, Transcriber* owner, Napi::Float32Array samples,
                   Napi::Function onSegment, Options options);
  ~TranscribeWorker() override;

  Napi::Promise Promise() { return deferred_.Promise(); }

  void Execute(const ExecutionProgress& progress) override;
  void OnProgress(const Segment* data, size_t count) override;
  void OnOK() override;
  void OnError(const Napi::Error& error) override;

 private:
  Transcriber* owner_;
  Napi::Promise::Deferred deferred_;
  Napi::ObjectReference samplesRef_; // keeps the PCM alive while the thread reads it
  Napi::FunctionReference onSegment_;
  const float* samples_;
  size_t sampleCount_;
  Options options_;
  int segments_ = 0;
  double vadMs_ = 0;
  double decodeMs_ = 0;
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

  // new Transcriber({ model, vadModel, threads? })
  explicit Transcriber(const Napi::CallbackInfo& info) : Napi::ObjectWrap<Transcriber>(info) {
    Napi::Env env = info.Env();
    if (!info[0].IsObject()) {
      Napi::TypeError::New(env, "Transcriber({ model, vadModel })").ThrowAsJavaScriptException();
      return;
    }
    const auto opts = info[0].As<Napi::Object>();
    if (!opts.Get("model").IsString() || !opts.Get("vadModel").IsString()) {
      Napi::TypeError::New(env, "model and vadModel paths are required")
          .ThrowAsJavaScriptException();
      return;
    }
    const auto model = opts.Get("model").As<Napi::String>().Utf8Value();
    const auto vadModel = opts.Get("vadModel").As<Napi::String>().Utf8Value();
    if (opts.Get("threads").IsNumber()) threads_ = opts.Get("threads").As<Napi::Number>().Int32Value();

    whisper_log_set(QuietLog, nullptr);

    auto cparams = whisper_context_default_params();
    ctx_ = whisper_init_from_file_with_params(model.c_str(), cparams);
    if (!ctx_) {
      Napi::Error::New(env, "Could not load the speech model").ThrowAsJavaScriptException();
      return;
    }
    auto vparams = whisper_vad_default_context_params();
    vparams.n_threads = threads_;
    vparams.use_gpu = false;
    vctx_ = whisper_vad_init_from_file_with_params(vadModel.c_str(), vparams);
    if (!vctx_) {
      whisper_free(ctx_);
      ctx_ = nullptr;
      Napi::Error::New(env, "Could not load the VAD model").ThrowAsJavaScriptException();
    }
  }

  ~Transcriber() override { Release(); }

  whisper_context* ctx() const { return ctx_; }
  whisper_vad_context* vctx() const { return vctx_; }
  int threads() const { return threads_; }
  std::atomic<bool>& aborted() { return aborted_; }
  void SetBusy(bool busy) { busy_ = busy; }

 private:
  // transcribe(samples: Float32Array, options, onSegment) => Promise<Stats>
  Napi::Value Transcribe(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!ctx_ || !vctx_) {
      Napi::Error::New(env, "Transcriber is closed").ThrowAsJavaScriptException();
      return env.Undefined();
    }
    if (busy_) {
      Napi::Error::New(env, "A transcription is already running").ThrowAsJavaScriptException();
      return env.Undefined();
    }
    if (!info[0].IsTypedArray() ||
        info[0].As<Napi::TypedArray>().TypedArrayType() != napi_float32_array ||
        !info[1].IsObject() || !info[2].IsFunction()) {
      Napi::TypeError::New(env, "transcribe(Float32Array, options, onSegment)")
          .ThrowAsJavaScriptException();
      return env.Undefined();
    }
    const auto o = info[1].As<Napi::Object>();
    Options options;
    options.threads = threads_;
    if (o.Get("language").IsString()) options.language = o.Get("language").As<Napi::String>().Utf8Value();
    if (o.Get("speechPadMs").IsNumber()) options.speechPadMs = o.Get("speechPadMs").As<Napi::Number>().Int32Value();
    if (o.Get("minSilenceDurationMs").IsNumber())
      options.minSilenceDurationMs = o.Get("minSilenceDurationMs").As<Napi::Number>().Int32Value();
    if (o.Get("maxSpeechDurationS").IsNumber())
      options.maxSpeechDurationS = o.Get("maxSpeechDurationS").As<Napi::Number>().FloatValue();
    if (o.Get("mergeGapMs").IsNumber()) options.mergeGapMs = o.Get("mergeGapMs").As<Napi::Number>().Int32Value();

    aborted_ = false;
    busy_ = true;
    auto* worker = new TranscribeWorker(env, this, info[0].As<Napi::Float32Array>(),
                                        info[2].As<Napi::Function>(), options);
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
    if (vctx_) whisper_vad_free(vctx_);
    ctx_ = nullptr;
    vctx_ = nullptr;
  }

  whisper_context* ctx_ = nullptr;
  whisper_vad_context* vctx_ = nullptr;
  int threads_ = 4;
  bool busy_ = false;
  std::atomic<bool> aborted_{false};
};

TranscribeWorker::TranscribeWorker(Napi::Env env, Transcriber* owner, Napi::Float32Array samples,
                                   Napi::Function onSegment, Options options)
    : Napi::AsyncProgressQueueWorker<Segment>(env, "evidra:transcribe"),
      owner_(owner),
      deferred_(Napi::Promise::Deferred::New(env)),
      samplesRef_(Napi::Persistent(samples.As<Napi::Object>())),
      onSegment_(Napi::Persistent(onSegment)),
      samples_(samples.Data()),
      sampleCount_(samples.ElementLength()),
      options_(std::move(options)) {
  owner_->Ref(); // the Transcriber outlives its running job
}

TranscribeWorker::~TranscribeWorker() { owner_->Unref(); }

void TranscribeWorker::Execute(const ExecutionProgress& progress) {
  using Clock = std::chrono::steady_clock;
  const auto ms = [](Clock::time_point a, Clock::time_point b) {
    return std::chrono::duration<double, std::milli>(b - a).count();
  };
  auto& aborted = owner_->aborted();

  auto vparams = whisper_vad_default_params();
  vparams.speech_pad_ms = options_.speechPadMs;
  vparams.min_silence_duration_ms = options_.minSilenceDurationMs;
  vparams.max_speech_duration_s = options_.maxSpeechDurationS;

  const auto vadStart = Clock::now();
  whisper_vad_segments* found = whisper_vad_segments_from_samples(
      owner_->vctx(), vparams, samples_, static_cast<int>(sampleCount_));
  vadMs_ = ms(vadStart, Clock::now());
  if (!found) {
    SetError("Voice activity detection failed");
    return;
  }
  // Merge VAD segments split by short pauses (< mergeGapMs) into groups of at
  // most maxSpeechDurationS. whisper encodes a full 30 s window per call, so a
  // call per short fragment costs ~2.5× the time (measured: RTF 2.19 vs 0.9)
  // and loses the sentence context the fragment belongs to.
  struct Span {
    double start;
    double end;
  };
  std::vector<Span> groups;
  for (int i = 0, n = whisper_vad_segments_n_segments(found); i < n; ++i) {
    // VAD times are centiseconds
    const Span s{whisper_vad_segments_get_segment_t0(found, i) / 100.0,
                 whisper_vad_segments_get_segment_t1(found, i) / 100.0};
    if (!groups.empty() && s.start - groups.back().end < options_.mergeGapMs / 1000.0 &&
        s.end - groups.back().start <= options_.maxSpeechDurationS) {
      groups.back().end = s.end;
    } else {
      groups.push_back(s);
    }
  }
  whisper_vad_free_segments(found);
  const int total = static_cast<int>(groups.size());
  segments_ = total;

  auto wparams = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
  wparams.language = options_.language.c_str();
  wparams.detect_language = false;
  wparams.no_timestamps = true; // PhoWhisper: timestamps on cost 3.4 (medium) to 20 (small) WER points
  wparams.greedy.best_of = 1;   // as measured: -bs 1 -bo 1; temperature_inc keeps its 0.2 default
  wparams.n_threads = options_.threads;
  wparams.print_progress = false;
  wparams.print_realtime = false;
  wparams.print_timestamps = false;
  wparams.print_special = false;
  wparams.abort_callback = [](void* flag) { return static_cast<std::atomic<bool>*>(flag)->load(); };
  wparams.abort_callback_user_data = &aborted;

  const auto decodeStart = Clock::now();
  for (int i = 0; i < total; ++i) {
    if (aborted) break;
    const double t0 = groups[i].start;
    const double t1 = groups[i].end;
    const size_t from = std::min(sampleCount_, static_cast<size_t>(t0 * kSampleRate));
    const size_t to = std::min(sampleCount_, static_cast<size_t>(t1 * kSampleRate));
    if (to <= from) continue;

    if (whisper_full(owner_->ctx(), wparams, samples_ + from, static_cast<int>(to - from)) != 0) {
      if (aborted) break;
      SetError("Transcription failed");
      return;
    }
    std::string text;
    const int n = whisper_full_n_segments(owner_->ctx());
    for (int s = 0; s < n; ++s) {
      if (!text.empty()) text += ' ';
      text += Trim(whisper_full_get_segment_text(owner_->ctx(), s));
    }
    Segment out;
    out.index = i;
    out.total = total;
    out.start = t0;
    out.end = t1;
    out.text = Trim(text);
    progress.Send(&out, 1);
  }
  decodeMs_ = ms(decodeStart, Clock::now());
  if (aborted) SetError("Transcription was cancelled");
}

void TranscribeWorker::OnProgress(const Segment* data, size_t count) {
  Napi::Env env = Env();
  Napi::HandleScope scope(env);
  for (size_t i = 0; i < count; ++i) {
    auto seg = Napi::Object::New(env);
    seg.Set("index", data[i].index);
    seg.Set("total", data[i].total);
    seg.Set("start", data[i].start);
    seg.Set("end", data[i].end);
    seg.Set("text", data[i].text);
    onSegment_.Call({seg});
  }
}

void TranscribeWorker::OnOK() {
  owner_->SetBusy(false);
  Napi::Env env = Env();
  auto stats = Napi::Object::New(env);
  stats.Set("segments", segments_);
  stats.Set("audioSeconds", static_cast<double>(sampleCount_) / kSampleRate);
  stats.Set("vadMs", vadMs_);
  stats.Set("decodeMs", decodeMs_);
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
