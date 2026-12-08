---
name: desktop-stt-large-v3
description: Rules for Vietnamese speech-to-text in the Evidra desktop app with Whisper large-v3 (ggml q5_0) on whisper.cpp. Use whenever building, changing, testing or measuring desktop transcription — model download, whisper.cpp build, the native binding, audio preparation (shelf + loudness), decode settings, timestamps, the fabricated-segment guard, or benchmarks.
---

# Whisper large-v3 trên desktop (whisper.cpp)

Nguồn: "Bàn giao cấu hình STT — transcript tiếng Việt cho desktop app" (07/12/2026, benchmark v1,
**tạm thời, chưa có WER**) và phép đo của Evidra (08/12/2026) trên máy Windows chỉ có CPU.
Chỗ nào là số của Evidra thì ghi rõ. Engine cũ (PhoWhisper medium + Silero VAD) đã bị thay; đừng
khôi phục từng phần của nó.

## Không được sai (lỗi âm thầm: không crash, vẫn ra chữ, chỉ là sai nhiều hơn)

Mỗi dòng dưới đây là một cờ của `whisper-cli`; addon (`native/src/addon.cc`) đặt đúng chúng:

| Cờ CLI | Tham số whisper.cpp | Giá trị | Ghi chú |
|---|---|---|---|
| `-l vi` | `language`, `detect_language = false` | `"vi"` | không auto-detect |
| `-bs 1 -bo 1` | `WHISPER_SAMPLING_GREEDY`, `best_of = 1` | **1 (greedy)** | **lệch tài liệu (`-bs 5`) có chủ đích**: xem "Hiệu năng"; đổi lại bằng `WHISPER_DECODE.beamSize` |
| `-ml 80` | `max_len = 80`, bật `token_timestamps` | 80 ký tự | `-ml` kéo theo token timestamp, đó là nguồn mốc thời gian |
| `-sow` | `split_on_word = true` | true | tách theo từ, không giữa từ |
| `-mc 0` | `n_max_text_ctx = 0` | 0 | không đưa chữ đoạn trước làm prompt: một cửa sổ hỏng không lan sang cửa sổ sau |
| `-sns` | `suppress_nst = true` | true | nén token không phải lời |
| `-nth 0.8` | `no_speech_thold = 0.8` | 0,8 | |
| (mặc định) | `temperature_inc` | **0,2, để nguyên** | tắt fallback → vòng lặp lặp từ |
| (không có) | VAD | **không dùng** | cả bản ghi vào một lần `whisper_full`; whisper tự chia cửa sổ 30 s và giữ mốc |

Một lần chỉ đổi **một** biến rồi đo lại. Thông số sống ở `WHISPER_DECODE` (`packages/stt/src/models.ts`).

Âm thanh vào: 16 kHz, mono (downmix, không lấy một kênh), `float32` trong [-1, 1].
`whisper_free(ctx)` khi đóng; nạp context **một lần**, dùng lại cho mọi job.

## Chuẩn bị âm thanh (`packages/stt/src/audio-filter.ts`, chạy trong worker, tại chỗ)

1. **Shelf zero-phase**: 0 dB đến 1 kHz, dốc tuyến tính theo dB lên +12 dB tại 2 kHz, phẳng sau đó.
   Làm trong miền tần số (overlap-save, FFT 65 536, ngữ cảnh 2 048 mỗi phía) nên không lệch pha, mốc
   thời gian không dịch.
2. **Chuẩn hoá**: trung vị RMS theo từng giây → −16 dBFS (trung vị, để quãng lặng và tiếng hét không
   quyết định độ lợi), rồi `tanh(x·g)·10^(−1/20)` (chừa 1 dB, đỉnh được bo tròn chứ không bị cắt).
   Âm thanh câm hoàn toàn (trung vị < 1e-5) giữ nguyên.

Nghiệm thu bằng phổ trên bản ghi tham chiếu (20:06): trước lọc 42,1% dưới 300 Hz / 4,1% ở 2–6 kHz /
trọng tâm 567 Hz; sau lọc phải ra khoảng **24,2% / 32,0% / 1424 Hz** (±1,5 / ±2,5 / ±60). Bản
prototype của Evidra ra 24,4 / 32,2 / 1415.

## Model

- **Chỉ dùng `ggml-large-v3-q5_0.bin`** (1 081 140 203 B). Desktop không có lựa chọn model.
- URL ghim theo **commit SHA**, không theo branch: `huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-large-v3-q5_0.bin`.
- SHA-256 bắt buộc: `d75795ecff3f83b5faa89d1900604ad8c780abd5739fae406de19f23ecd98ad1` (khớp `X-Linked-ETag` của Hugging Face và file Evidra đã tải).
- Tải khi chạy lần đầu (không nhét ~1 GB vào installer). Lớp download có đủ 3 điểm: ghi vào `.part` → **hash trước khi đổi tên** → resume bằng `Range`; thêm retry và watchdog đứng hình (`model-store.ts`).
- Sau khi model mới sẵn sàng, main xoá file của engine cũ (`LEGACY_MODEL_FILES`).
- Giấy phép: Whisper của OpenAI là MIT; whisper.cpp là MIT. Settings ghi công cả hai.

## whisper.cpp

- **Pin v1.9.1** (commit `f049fff9…`, `native/build.mjs` kiểm). Addon N-API (cmake-js), chạy trong utility process.
- **Thử bằng CLI trước khi viết code**: `whisper-cli -m ggml-large-v3-q5_0.bin -f mau.wav -l vi -bs 1 -bo 1 -ml 80 -sow -mc 0 -sns -nth 0.8`. CLI ra chữ đúng là model + build ổn; lỗi sau đó nằm trong code của mình.
- `native/smoke.mjs <model> <wav…>` chạy đúng đường đi của app (lọc → addon → guard) ngoài Electron.

## Mốc thời gian

Mốc lấy từ token timestamp của whisper (trung vị đoạn ~2 s). Không còn VAD, không còn gộp đoạn.
Tiến độ lấy từ `progress_callback` của whisper (phần trăm âm thanh đã đi qua), không từ mốc đoạn.

## Đoạn bịa (`packages/stt/src/guard.ts`)

large-v3 đôi khi lấp một cửa sổ 30 s nó không giải được bằng câu học thuộc từ video YouTube ("Hãy
subscribe cho kênh Ghiền Mì Gõ…", "like, share và đăng ký kênh…"). Trên bản ghi tham chiếu có 4 đoạn
như vậy (0:00, 3:05, 10:51, 13:20). Với một công cụ làm bằng chứng, câu bịa tệ hơn một khoảng trống.
Guard bỏ đoạn khi **đủ cả ba**: văn bản là câu outro đã biết, kéo dài ≥ 10 s, và thưa (< 1 từ/giây;
lời thật ~2–3). Số giây bị bỏ được báo cho người dùng (`suppressedSeconds` → dòng hoạt động). Thêm câu
vào `OUTRO_PHRASES` kèm test khi gặp câu bịa mới; đừng nới ngưỡng thời lượng.

## Hiệu năng và bộ nhớ (số của Evidra, 08/12/2026)

Intel i5-class, 6 luồng, chỉ CPU, bản ghi 20:06, qua `smoke.mjs` (lọc → addon → guard):

| | Beam 5 (tài liệu) | **Greedy (đang dùng)** |
|---|---|---|
| Đoạn / từ giữ lại | 332 / 3192 | **388 / 3483** |
| Cửa sổ bịa bị loại | 10 (300 s) | **3 (90 s)** |
| RTF | 1,69 | **1,00** |
| RAM đỉnh | 2333 MB | **1836 MB** |

- Chọn greedy ngày 08/12/2026 sau khi thử từng biến trên đoạn 717–870 s (greedy 212 từ/0 s bịa so với
  beam 124/90 s; `-nth` 0,6/1,0, `-mc` mặc định, bỏ `-sns`, tắt flash attention, `logprob_thold` −0,5
  và tắt fallback không giúp hoặc tệ hơn: `-mc` mặc định mất gần hết đoạn, bỏ `-sns` sinh vòng lặp).
  Chưa có WER nên đây là số từ và số cửa sổ bịa, không phải độ chính xác. Greedy cũng có thể sinh câu
  bịa không phải outro (guard không bắt); nghe lại trước khi nói nó "đúng hơn".
- Trên máy chỉ có CPU, transcript là **xử lý sau buổi họp**, không phải live; copy phải nói thẳng điều
  này. PhoWhisper medium cũ có RTF 1,05.
- Kết quả `whisper-cli` (beam 5) theo tài liệu: 352 đoạn / 3520 từ (tài liệu: 402 / 3718); giả thuyết là ~50
  đoạn / ~200 từ chênh nằm ở 4 cửa sổ bịa (118 s lời bị mất), chưa kiểm.
- large-v3 giữ đúng thuật ngữ Anh (OTT, IPTV, ID, IP, BOD); PhoWhisper phiên âm thành "ô tê tê".
- Bộ nhớ: tài liệu nói ~3 GB; RSS đo được 1,8 GB (greedy) đến 2,3 GB (beam).
- Hướng tăng tốc chưa đo: GPU (Metal/CUDA), BLAS, model nhỏ hơn cho máy yếu.

## Đo lường

- Tài liệu bàn giao **chưa có WER**: chỉ có số đoạn/số từ và phổ. Đừng gọi kết quả là "chính xác hơn" khi chưa có chuẩn tham chiếu.
- Chuẩn WER cũ (20 câu FLEURS `vi_vn`, chuẩn hoá: lowercase, bỏ dấu câu, đọc số thành chữ, không bao giờ chiều ngược) vẫn dùng được cho so sánh; nhớ rằng đó là câu đọc, không phải họp.
- **Không dùng audio TTS để đo ASR.** Họp trộn Việt–Anh (code-switching) là chỗ cần đo.
- Lấy bằng chứng từ hiện vật (file có thật, hash của nó), không từ exit code hay "test passed".

## Không lấy từ tài liệu bàn giao

Phần Android Keystore (mục 5), JNI, Hilt, `ActivityManager`, `CMakeLists.txt` cấu hình cho NDK: không áp dụng cho repo này.
