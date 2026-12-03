---
name: desktop-stt-phowhisper
description: Rules for Vietnamese speech-to-text in the Evidra desktop app with PhoWhisper (ggml) on whisper.cpp. Use whenever building, changing, testing or measuring desktop transcription — model download, whisper.cpp build, the native binding, audio pipeline, VAD segmentation, timestamps, or WER measurement.
---

# PhoWhisper trên desktop (whisper.cpp)

Nguồn: "PhoWhisper ggml — Tài liệu tích hợp cho desktop" (bàn giao cho đội desktop, 01/12/2026),
cộng phép đo của Evidra trên máy Windows chỉ có CPU (cùng ngày). Chỗ nào là số của Evidra thì ghi rõ.
Bản PDF, transcript, số đo và script đo nằm ở `research/stt-bench/` (xem README ở đó để chạy lại).

## Không được sai (lỗi âm thầm: không crash, vẫn ra chữ, chỉ là sai nhiều hơn)

| Thiết lập | Mặc định | Phải là | Nếu sai |
|---|---|---|---|
| `wparams.no_timestamps` | `false` | `true` | medium mất 3,4 điểm WER, small mất 16,6 (Evidra đo small: 29,3% so với 9,0%) |
| `wparams.language` | auto | `"vi"` | lẫn hành vi của language-detection head |
| `wparams.temperature_inc` | `0.2f` | **để nguyên** | tắt fallback (`-nf`) → vòng lặp lặp từ ("tháng tháng tháng…") |
| Sample rate | — | 16000 | 48 kHz vẫn chạy nhưng chất lượng tụt |
| Kênh | — | mono, **downmix** | lấy 1 kênh của stereo là bỏ nửa micro |
| Mẫu | — | `float32` trong [-1, 1] | int16 thô → kết quả vô nghĩa |
| `whisper_free(ctx)` | — | gọi khi đóng | rò native memory, không GC nào dọn |
| Context | — | nạp **một lần**, dùng lại cho mọi `whisper_full` | nạp lại mỗi lần = thêm vài giây mỗi request |

PhoWhisper **không có timestamp token** trong `added_tokens.json` ở mọi size. Đây là thuộc tính của model, không sửa được ở phía app.

## Model

- **Chỉ dùng `ggml-phowhisper-medium-q5_0.bin`** (514 MB, peak RSS ~822–848 MB). Không tải small trên desktop. Không port cơ chế chọn model theo RAM của Android.
- URL ghim theo **commit SHA**, không theo branch/tag:
  `https://huggingface.co/ben7697/phowhisper-ggml/resolve/f8428dcf139efb71ca8c38015ec3451f11953892/ggml-phowhisper-medium-q5_0.bin`
- SHA-256 bắt buộc: `e2cd4ceda28646fc74e48f171fad8ebd75e0ab06817d70349bc42ae2335bfc27` (Evidra đã xác nhận URL ghim trả đúng hash này).
- Tải khi chạy lần đầu (không nhét 514 MB vào installer). Lớp download phải có đủ 3 điểm: ghi vào file `.part` → **hash trước khi đổi tên** → resume bằng header `Range` khi đứt.
- Không dùng bản convert cộng đồng `nhgpv11/PhoWhisper-ggml` (bytes khác, số đo không áp dụng).
- Tự tái tạo được từ trọng số gốc VinAI: `convert-h5-to-ggml.py` rồi `whisper-quantize … q5_0`.
- Giấy phép BSD-3-Clause. Khi công bố sản phẩm, cite: Le, Nguyen & Nguyen, *PhoWhisper: Automatic Speech Recognition for Vietnamese*, ICLR 2024 Tiny Papers.

## whisper.cpp

- **Pin v1.9.1** (bản đã convert/quantize hai file). Build: `cmake -B build -DCMAKE_BUILD_TYPE=Release && cmake --build build -j --config Release`.
  Metal bật sẵn trên macOS; NVIDIA thêm `-DGGML_CUDA=ON`; CPU có BLAS thêm `-DGGML_BLAS=ON`.
- **Thử bằng CLI trước khi viết code**: `whisper-cli -m ggml-phowhisper-medium-q5_0.bin -f mau.wav -l vi -nt`. CLI ra chữ đúng nghĩa là model + build ổn; lỗi sau đó nằm trong code của mình.
- Desktop gọi C++ trực tiếp (`add_subdirectory(whisper.cpp)` + `target_link_libraries(... whisper)`), không qua JNI.
  Với Electron: tự viết N-API addon nhỏ (cmake-js) link whisper v1.9.1 theo đúng đoạn `transcribe_vi` trong tài liệu, chạy `whisper_full` trong worker (AsyncWorker / utility process) để không chặn UI. Không dùng binding npm dựng sẵn nếu nó không pin được đúng v1.9.1.

## Audio

- Từ file: `read_audio_data()` trong `examples/common-whisper.cpp` (đọc WAV/MP3/FLAC, resample về 16 kHz mono).
- Từ micro / âm thanh hệ thống: pipeline thu → downmix mono → resample 16 kHz (libsamplerate hoặc tương đương) → float32 [-1, 1].
- Tự parse WAV thì đi theo danh sách chunk: `data` không phải lúc nào cũng ở byte 44 (WAV float32 có `fmt` 18 byte và chunk `fact`).

## Mốc thời gian (transcript có thời điểm cho citation)

Không bật timestamp của model. Phân đoạn bằng VAD (`wparams.vad`, `vad_params`), decode từng đoạn với `no_timestamps = true`, **lấy mốc từ VAD**.

Phía Android chưa làm phần này. Evidra đã đo (Silero v6.2.0, 20 câu FLEURS vi_vn, scorer của Evidra):

| Model · whisper.cpp | `-nt` không VAD | VAD mặc định | VAD đã chỉnh |
|---|---|---|---|
| medium q5_0 · **v1.9.1** (bản pin) | 8,2% | — | **7,5%** |
| medium q5_0 · b5907 | 8,2% | — | 7,3% |
| small q5_1 · b5907 | 9,0% | 11,2% | 10,0% |

- VAD mặc định (đệm 30 ms) **cắt đầu câu** ("argentina" → "hazard irina") và gây **lặp từ** ("bôn bôn bôn bôn").
- Thông số đã chỉnh: `speech_pad_ms = 200` (`-vp 200`), `min_silence_duration_ms = 300` (`-vsd 300`). Với medium, VAD đã chỉnh còn tốt hơn không VAD.
- VAD vẫn là rủi ro: phân đoạn tệ làm xấu transcript. Đo lại trên audio họp thật trước khi chốt.
- **Gộp đoạn VAD trước khi decode** (Evidra, 03/12/2026, đã cài trong `packages/stt/native/src/addon.cc`):
  mỗi lần gọi `whisper_full` encode nguyên cửa sổ 30 s (~11 s CPU trên i5-10400) dù đoạn ngắn
  bao nhiêu. Gọi một lần cho mỗi mảnh VAD: RTF 2,19 và câu bị cắt vụn ("hươu cao cổ" → "hú câu cổ").
  Gộp các đoạn cách nhau < 1 s (`mergeGapMs = 1000`) thành nhóm ≤ 28 s (`max_speech_duration_s = 28`,
  cộng 2 × 200 ms pad vẫn dưới 30 s); mốc của nhóm lấy từ VAD. Kết quả trên 20 câu FLEURS: **WER 7,5%
  (45/600)**, trùng số của cấu hình VAD đã chỉnh trên v1.9.1.

## Hiệu năng (số của Evidra, chưa có trong tài liệu)

Intel i5-10400 (6 nhân), 16 GB, Windows, chỉ CPU, greedy, 6 luồng, model nạp một lần:
- medium: **RTF 0,89** (1 giờ họp ≈ 53 phút xử lý), peak ~835–848 MB (v1.9.1 và b5907 như nhau).
- small: RTF 0,33 (chỉ để tham khảo; desktop không dùng small).

Addon của Evidra (N-API, whisper.cpp v1.9.1, static, AVX2, không OpenMP, 6 luồng), cùng máy, 03/12/2026:
- Nạp model 0,5–0,6 s; peak RSS ~900 MB. OpenMP bật không nhanh hơn (RTF 0,87 so với 0,83) nên tắt
  (khỏi phụ thuộc `vcomp140.dll`).
- RTF phụ thuộc độ dài nhóm vì mỗi lần gọi tốn một cửa sổ 30 s: câu FLEURS đơn lẻ (~11 s) RTF 1,13;
  38 s ghép 3 câu RTF 0,83; nhóm gần 28 s thì ~0,4.
- Trong app (ghi âm qua loopback, 104 s, 3 đoạn lời): VAD 1,7 s + decode 34,4 s → RTF 0,35 trên cả bản
  ghi; lần thứ hai dùng lại model đã nạp (load 0 s).

Hệ quả cho UX: trên máy chỉ có CPU, transcript là **xử lý sau buổi họp**, không phải live. Hướng tăng tốc chưa đo: build `-DGGML_BLAS=ON`, nhiều luồng hơn, GPU (Metal/CUDA). Chưa đo: PhoWhisper-large (chưa ai convert), beam search `beam_size = 5`.

## Đo lường

- Chuẩn: 20 câu FLEURS `vi_vn` validation, greedy `-bs 1 -bo 1`, fallback bật, `-l vi`. Chuẩn hoá: lowercase, bỏ dấu câu, **đọc chữ số → chữ** (không bao giờ chiều ngược: "năm" vừa là 5 vừa là đơn vị thời gian).
- Muốn so được với số của tài liệu (medium 4,4%, small 7,5%), dùng đúng `tools/stt-bench/score_cli_json.py` của phía Android (đọc output `whisper-cli -oj`, có `--self-check`).
- **Không dùng audio TTS để đo ASR.** Cần giọng người thật; họp trộn Việt–Anh (code-switching) là rủi ro chưa ai đo, PhoWhisper không có dữ liệu này khi train.
- Lấy bằng chứng từ hiện vật (file có thật, hash của nó), không từ exit code hay "test passed".

## Chênh lệch chưa giải thích (đã thu hẹp)

Cùng bytes model (đã xác nhận hash), Evidra đo medium `-nt` **8,2%** (49 lỗi), tài liệu ghi **4,4%** (≈26 lỗi); small 9,0% so với 7,5%.

Đã loại trừ (01/12/2026):
- **Bản whisper.cpp không phải nguyên nhân.** Chạy lại trên đúng v1.9.1 (bản Windows x64 CPU chính thức): vẫn 49 lỗi, chỉ 2/20 câu khác chữ so với b5907.
- **Cách đếm từ không phải nguyên nhân.** 589 là số từ của 20 câu đầu tập validation *trước* khi đọc số thành chữ (khớp chính xác bộ câu Evidra dùng); sau khi đọc số ("21, 20, 15", "4892") thành 600.

Phân tích 49 lỗi: ~30 là tên riêng/từ nước ngoài (Lakkha Singh, bhajan, All Blacks, Byzantine, Majorca, Vinson, Armand Versace, kundalini…); ~4 là quy ước viết mà quy tắc chuẩn hoá vẫn tính lỗi ("hóa"/"hoá" vị trí dấu thanh, "pô-lô"/"polo", "m"/"mét"); còn lại là lỗi tiếng Việt thường.

Còn mở: script chấm `score_cli_json.py` và nền tảng đo của tài liệu (Android/ARM, có thể khác kernel q5_0 so với x86). Cần xin đội Android script đó **và output `-oj` thô của họ cho 20 câu** để so từng câu. Cho đến khi khớp, dùng số của Evidra (8,2% / 7,5%) khi lập kế hoạch, không dùng 4,4%.

## Không lấy từ Android

Cơ chế chọn model theo RAM; `whisper_jni.cpp`; Hilt module, `ActivityManager`, `ProcessingModule`; `CMakeLists.txt` cấu hình cho NDK.
