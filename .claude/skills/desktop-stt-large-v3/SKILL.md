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

**Đã thử và gỡ (10/12/2026): whisper-large-v3-turbo-vi q5_0 (HNguyen05, MIT).** Desktop 0.10.0 chạy nó khoảng một ngày; người dùng
đọc transcript và nói tệ hơn large-v3, nên 0.10.1 quay lại large-v3 q5_0 (người dùng quyết định; không có WER, bản gõ tay chưa được
đưa). Số đo trên 3 clip 2 phút: RTF 0,69–0,80 (large-v3 0,96–1,09), RSS 814 MB (1579), tệp 574 MB (1081), c-0 không còn cửa sổ bịa
30 s; nhưng **không viết hoa, không dấu câu**, thuật ngữ Anh bị phiên âm sang tiếng Việt ("episode number" → "em sân âm bồ"), dòng
bị cắt vụn. Kết luận: nhanh và nhẹ, nhưng người đọc thấy chữ tệ hơn; tốc độ không bù được. `ggml-turbo-vi-q5_0.bin` nằm trong
`LEGACY_MODEL_FILES` để máy đã tải thì được dọn. Tệp (574 041 195 B, SHA-256 `834d21a8…dde8`) vẫn ở release `models-v1` của repo;
cách làm lại: tải `HNguyen05/whisper-large-v3-turbo-vi` commit `ea71f700`, `vocab.json` + `added_tokens.json` từ
`openai/whisper-large-v3-turbo` (khớp tokenizer của bản fine-tune), `mel_filters.npz` từ openai/whisper, rồi
`convert-h5-to-ggml.py` và `whisper-quantize q5_0` (whisper.cpp v1.9.1). PhoWhisper-large (ggml cộng đồng, q5_0) cũng đã thử: mất
~40–60 % số từ, bịa câu, bị loại.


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
whisper báo một cửa sổ lúc **bắt đầu** nó, nên `transcribeWithRetry` tự báo 100 khi lượt 1 xong.

## Lượt 2 (giải mã lại đoạn mất / đoạn ngôn ngữ khác) có tiến độ riêng

Mỗi lần thử một đoạn tốn một hai lượt encoder (clip 30 s + 7 s đệm = 2 cửa sổ). Trước 0.9.16 mỗi đoạn
mất chạy **hết** các lần thử để chọn lần "chắc nhất", và không báo tiến độ: trên bản 20 phút lượt 2 dài
hơn lượt 1 (RTF 2,65 so với 1,0), người dùng thấy **đứng ở 99%** rất lâu. Từ 0.9.16:
- Đoạn mất dừng ở **lần thử khỏe đầu tiên** (`firstHealthy`), như đoạn ngôn ngữ khác. Tập đoạn được cứu
  không đổi (đoạn nào có lần khỏe thì vẫn được cứu), chỉ chữ được chọn có thể khác.
- `onCheck` (0–100) → worker `checking` → pha `checking` của `TranscribeProgress` → thanh 90–99 %, bước
  riêng "Nghe lại những đoạn bị chép hỏng" trong `ProcessingStages` (lượt 1 kết thúc ở 90 %).

## Đoạn bịa (`packages/stt/src/guard.ts`)

large-v3 đôi khi lấp một cửa sổ 30 s nó không giải được bằng câu học thuộc từ video YouTube ("Hãy
subscribe cho kênh Ghiền Mì Gõ…", "like, share và đăng ký kênh…"). Trên bản ghi tham chiếu có 4 đoạn
như vậy (0:00, 3:05, 10:51, 13:20). Với một công cụ làm bằng chứng, câu bịa tệ hơn một khoảng trống.
Guard bỏ đoạn khi **đủ cả ba**: văn bản là câu outro đã biết, kéo dài ≥ 10 s, và thưa (< 1 từ/giây;
lời thật ~2–3). Số giây bị bỏ được báo cho người dùng (`suppressedSeconds` → dòng hoạt động). Thêm câu
vào `OUTRO_PHRASES` kèm test khi gặp câu bịa mới; đừng nới ngưỡng thời lượng.

Lượt 2 không bao giờ nhận câu outro (`isHealthy` → `soundsLikeOutro`, mọi độ dài). Đo 16/12/2026 (STT-1 E8):
lượt 2 có lúc thay **lời thật** bằng câu outro ngắn hơn 10 s ("Các bạn hãy đăng kí cho kênh lalaschool…" ở
10:58, nơi lượt 1 đã chép đúng lời thật), vì guard không bắt câu dưới 10 s nên lần
thử được coi là khỏe. Giờ lần thử đó bị loại và chữ của lượt 1 được giữ. Trên cả bản 20:06 chữ không đổi;
trên clip lệch điểm đầu thì đổi. Không dùng `soundsLikeOutro` để **xoá** dòng của lượt 1: dòng ngắn có thể là
lời thật nhắc "đăng ký".

VAD chia khúc (Silero, không ghép lời; `chunks.ts`, chỉ có trong bench) đã đo 16/12/2026 và **không dùng**:
trên bản ghi tham chiếu không có quãng lặng chắc chắn ≥ 2 s nên không bỏ được giây nào; RTF 1,82 so với 1,63;
câu bịa lọt 68 s so với 26 s, vì khúc ngắn làm câu bịa ngắn và dày chữ hơn ngưỡng của guard. Chi tiết:
`docs/sdlc/STT-1/ket-qua-2026-12-16.md`.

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
- `best_of` 5 cho lượt fallback nhiệt độ (greedy vẫn `best_of` 1, nên cửa sổ fallback chỉ là một lần lấy mẫu):
  thử 10/12/2026 trên clip 2 phút c-0, chữ **giống hệt từng chữ**, RSS 1575 → 2062 MB. Không giữ.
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

## Nhiều ngôn ngữ (ngôn ngữ chính "None" = `auto`)

`language: auto` của whisper chỉ nhận diện **một lần**, từ cửa sổ 30 s đầu, rồi giữ cho cả bản ghi;
ép `vi` thì tiếng Anh bị "dịch" thành tiếng Việt trôi chảy, độ tin cậy có khi 0,95 (đoạn Việt thật chỉ
0,5–0,85), nên **không** tìm được đoạn sai bằng độ tin cậy. Cách đang dùng (`src/multilingual.ts`):

1. Nghe trước: `detectLanguages` (addon) chạy nhận diện ngôn ngữ của chính model (encoder + 1 bước
   decoder, không ra chữ) cho một cửa sổ 10 s mỗi 30 s (`LISTEN`). Chi phí một probe là **một lượt
   encoder bất kể dài bao nhiêu**, nên probe dùng `audioCtx` 500 (một phần ba encoder) để rẻ.
   `whisper_full` chỉ đặt cỡ encoder *sau* bước nhận diện của nó, nên addon "mồi" bằng một lần
   `whisper_full` 1 s im lặng ở cỡ đó. Tất cả chạy trên **một `whisper_state` riêng** (`probe_`), giải
   phóng khi transcribe bắt đầu: probe trên state mặc định làm lượt chép sau nó khác đi (mix.wav:
   cửa sổ đầu mất 16–30 s). Với state riêng, lượt chép sau 5 probe giống hệt từng chữ bản không probe
   (09/12/2026). Đổi lại, lúc nghe tốn thêm bộ nhớ của một state (chưa đo).
2. Ngôn ngữ chiếm nhiều giây nhất (probe p ≥ 0,4) là ngôn ngữ của lượt chép chính.
3. Chuỗi probe liên tiếp ở ngôn ngữ khác (p ≥ 0,6: nhầm một lần thì viết đè chữ đúng) thành đoạn, cắt theo
   biên các dòng của lượt chép chính, giải mã lại bằng ngôn ngữ đó (`FOREIGN_ATTEMPTS`, lần khỏe đầu tiên
   thắng) và thế vào.

Giới hạn (copy phải nói): chỉ nghe được đoạn đổi ngôn ngữ cỡ độ dài một probe trở lên; một hai câu xen
giữa vẫn theo ngôn ngữ chính. Đo: mix.wav (Việt + 11 s JFK): ctx 500 → đoạn Anh `en` 0,96, đoạn Việt `vi`
0,59–0,76.

Đo trên bản ghi tham chiếu 20:06 (10/12/2026, `lid/probes.mjs`, máy rảnh): 41 probe ctx 500 mất **204,8 s**
(≈ +17 % thời lượng bản ghi, cộng vào RTF ~1,0 của lượt chép); ctx đầy đủ mất 670,9 s (gấp 3,3). ctx 500:
mọi probe là `vi` trừ 720–730 s `km` 0,20 và 810–820 s `zh` 0,19 (dưới 0,6 nên không thành đoạn ngoại);
`vi` thấp nhất 0,37 / 0,49 / 0,51. ctx đầy đủ: mọi probe `vi` ≥ 0,72. Không có đoạn Việt nào bị giải mã lại
bằng ngôn ngữ khác; ngưỡng 0,6 cách xa probe lạc cao nhất (0,20), nên chưa cần thêm bước xác nhận.

## Thuật ngữ tiếng Anh trong câu tiếng Việt (code-switching trong câu)

Cái người dùng thấy sai nhiều nhất trên bản ghi tham chiếu: "Baseline là 2%" ra "bây lai", "popup" ra
"bóp up", IPTV ra "ABTV/BTV/IDV", FPT ra "VT", "FPT Play" ra "Phai bay". Đây không phải đoạn đổi ngôn ngữ
(probe vẫn nghe `vi`), nên "None" không giúp. Đã thử (09/12/2026), **đều không giữ**:

| Thử | Kết quả |
|---|---|
| Prompt câu Việt xen thuật ngữ Anh chung chung (`initialPrompt`, carry mọi cửa sổ) | 4 đoạn 2 phút: số từ 281→98, 464→392, 501→364, 329→43; xuất hiện lặp 18–54 s |
| Prompt danh sách thuật ngữ (glossary) + câu trên | số từ vẫn giảm (160/353/278/229) |
| Prompt glossary khi giải mã lại từng câu ngắn | sửa được vài từ (popup, VOD) nhưng **bịa câu** ("Tại sao bạn không có tên của các bạn?"), lặp "Chọn...", **viết lại câu** ("tỉ lệ chuyển đổi là 2%"): không dùng cho bằng chứng |
| Âm thanh gốc / chỉ shelf thay cho âm thanh đã chuẩn bị | gần như cùng chữ ("bây lai", "BTV", "VT"): không phải do bước chuẩn bị |
| **f16** (`ggml-large-v3.bin`, 3 095 033 483 B, SHA-256 `64d182b4…d1e2`, cùng commit) thay q5_0 | câu thuật ngữ gần như y hệt ("BTV", "Payline", "phái bày"; chỉ đúng hơn "FPT", "tỷ lệ chuyển đổi"); 4 đoạn: số từ 370/448/485/254 so với 281/464/501/329; **RSS 3,5 GB** (q5_0: 1,58 GB) vượt ngân sách 2,2 GB. Không giữ |

| **PhoWhisper-large** (vinai, q5_0 1,08 GB từ bản ggml cộng đồng `Briansss/ggml-PhoWhisper-large`, SHA-256 gốc `99943fdd…0124`) thay large-v3 q5_0, cùng thông số giải mã (10/12/2026) | **tệ hơn rõ**: c-0 164 từ (large-v3 281), c-480 170 từ (464); dòng 30 s liền, câu bịa ("all characters"), mất cả đoạn thoại; RTF 1,07 / 1,48, RSS như nhau. Thông số `-mc 0`, `-ml 80`, `-nth` chỉnh cho large-v3, nhưng khác biệt lớn đến mức không đáng chỉnh lại để thử |

| **whisper-large-v3-turbo-vi** (HNguyen05, MIT, commit `ea71f700`, safetensors SHA-256 `52054e27…7b92`; tự chuyển bằng `convert-h5-to-ggml.py` + `whisper-quantize q5_0`, 574 MB; vocab đã đối chiếu khớp 100 % với tokenizer của bản fine-tune) thay large-v3 q5_0, cùng thông số giải mã (10/12/2026, 3 clip 2 phút) | **nhanh và nhẹ hơn nhiều**: RTF 0,69–0,80 so với 0,96–1,09, RSS 814 MB so với 1579 MB. Số từ 376 / 438 / 491 so với 281 / 464 / 489; c-0 không còn cửa sổ bịa 30 s (large-v3: 30 s) mà có chữ thật. **Nhưng** không viết hoa, không dấu câu, và **phiên âm thuật ngữ Anh thành tiếng Việt** ("episode number" → "em sân âm bồ", "ABTV/ID" → "id tv", "collect" → "ông phallet"); chỉ số "foreign" 34/10/18 so với 37/32/32; dòng bị cắt vụn (mốc "4.80 → 4.80"). Chưa có WER, nên chưa dám nói đúng hơn hay kém hơn: cần bản gõ tay |

Kết luận: với large-v3 q5_0 thì mô hình nghe những từ đó như vậy. Cùng một câu đổi chữ theo chỗ bắt đầu
cửa sổ ("bây lai" / "Payline"), nên không có thông số chung nào sửa được. Hướng còn lại phải đo bằng WER có
bản tham chiếu gõ tay (vài phút của bản ghi này): model fine-tune cho Việt–Anh, (f16 đã thử: không giúp, quá nặng). Không sửa chữ sau khi giải mã bằng từ điển: transcript là bằng chứng.

Dòng bị cắt: `max_len` 80 cắt câu giữa chừng ("hiển" / "thị"). `joinCutLines` (`cut-lines.ts`) chỉ nối lại
chỗ do mình cắt (dòng đầy vì chữ sau không vừa, không khoảng lặng, không dấu chấm, dòng sau viết thường),
tối đa hai đoạn; không đổi chữ nào. 4 đoạn thử: 184 → 170 dòng.

Rủi ro thấy khi thử f16: lượt chép lại đoạn mất bằng ngôn ngữ phụ (`redecodeAttempts`, `{ before: 7, language: 'en' }`)
trên lời **tiếng Việt** cho ra **bản dịch tiếng Anh** ("That's because Apple TV is now available…", đoạn 1100–1206 s,
f16). Với q5_0 chưa thấy trên 4 đoạn thử và bản 20 phút của người dùng, nhưng không có gì chặn: một lượt thử ở ngôn
ngữ khác phải được nghe xác nhận (probe) là ngôn ngữ đó trước khi được thế vào.
Đã sửa (0.9.12): `redecode` hỏi `spokenIn` (probe 10 s, ctx 500 trên chính đoạn đó, `isSpokenIn`: ngôn ngữ đó
p ≥ 0,6 trên ≥ nửa số giây) trước một lượt thử có `language` riêng; engine không có `detectLanguages` thì không thử.
