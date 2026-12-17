---
ticket: STT-1
lane: standard
doc: plan
status: draft
---

# Implementation plan · STT-1

Ba pha, mỗi pha kết thúc bằng một điểm dừng để bạn xem số đo: **A. đo được** (công cụ + chuẩn gõ tay),
**B. thử nghiệm** (mỗi lần một biến), **C. build** (chỉ đưa vào core những gì thắng). Không đổi mặc định
nào của engine trước khi pha B có số. Bản 2 (sau review Opus, xem "Review" ở cuối).

```
MODE: PLAN
GOAL:
  Core chép file sau buổi họp (Evidra Voice, packages/stt + worker desktop) cho ít lỗi từ nhất đo được
  trên bản gõ tay, không thêm câu bịa, trong ngân sách laptop (RTF ≤ 1,3, RSS ≤ 2,2 GB, Q-003), mỗi lựa
  chọn có số chứng minh vượt qua độ dao động tự nhiên của chính engine.

ACCEPTANCE:
  AC-001 Chấm theo vùng: Levenshtein mức từ CÓ truy vết, báo S/D/I và WER/CER từng vùng và gộp; tham
         chiếu được căn trong [from − 2 s, to + 2 s] của transcript, chèn thừa ở hai đầu cửa sổ căn không
         tính lỗi. Chuẩn hoá: NFC, chữ thường, bỏ dấu câu, giữ dấu tiếng Việt, số đọc thành chữ ("2%" →
         "hai phần trăm") theo SKILL.md, không bao giờ chiều ngược. Test đơn vị.
  AC-002 Danh sách thuật ngữ và từ phủ định ("không", "chưa", "đừng") được chốt từ bản gõ tay TRƯỚC khi
         chạy biến thể nào; báo đúng/sai/thiếu cho từng mục.
  AC-003 Manifest mỗi lượt: SHA-256 model, WAV, addon; commit; thông số; số luồng; máy; độ lệch điểm bắt
         đầu clip.
  AC-004 normalise: độ lợi có trần, trung vị chỉ tính trên giây có tiếng; ca 70 % tiếng nền không còn
         > 1 % mẫu sát trần; ca 60 % im lặng tuyệt đối vẫn nâng lời về khoảng −16 dBFS; bản 20:06 đạt
         nghiệm thu phổ (24,2 / 32,0 / 1424 ± 1,5 / 2,5 / 60).
  AC-005 Guard bắt thêm các câu outro còn thiếu (thêm cụm, không đổi `fold`), vẫn chỉ khi ≥ 10 s và thưa.
  AC-006 Mặc định mới là biến thể thắng theo luật ở TESTS; không biến thể nào thắng → giữ nguyên, ghi lý do.
  AC-007 Trên bản 20:06: số dòng bị guard bỏ và số chèn thừa trong vùng chấm không tăng, giây lặp không
         tăng, RTF ≤ 1,3, RSS đỉnh ≤ 2,2 GB đo trên cả lượt chạy.
  AC-008 Nếu VAD vào: mốc thời gian của các dòng trùng chữ với E0 lệch trung vị ≤ 0,3 s, tối đa ≤ 1 s.
  AC-009 SKILL.md có bảng kết quả pha B (cả biến thể thua); README, AGENTS.md, copy vi/en khớp engine.
  AC-010 pnpm check xanh; workflow desktop-release chạy xanh trên tag thử (4 hệ); chép một bản ghi thật
         trong app desktop đã build, sáng và tối.

FILES & INTERFACES:
  Pha A
  - packages/stt/src/transcript-metrics.ts: + alignWords(ref, hyp) → ops S/D/I (Levenshtein + truy vết;
    Myers chỉ ra khoảng cách nên không đủ), scoreRegion(ref, lines, {from, to, slack: 2}),
    normaliseForWer (số → chữ tiếng Việt).
  - packages/stt/native/bench.mjs: + --ref <dir> (mỗi vùng "from-to.txt", không mốc giờ), + --terms
    <file>, + manifest.json, + --clip from,to (chuẩn bị CẢ bản ghi rồi mới cắt trong tiến trình, để biến
    thể đổi bước chuẩn bị vẫn sàng lọc được), + --offsets 0,1,3 (dời điểm bắt đầu clip), + --repeat n
    (chỉ đo thời gian; chất lượng giải mã ở nhiệt độ 0 là tất định).
  Pha B (chỉ thêm khả năng, mặc định chưa đổi)
  - native/build.mjs:20-21 WHISPER_TAG / WHISPER_COMMIT → v1.9.6 (B0); native/patch-ggml.mjs và fixture
    của src/patch-ggml.test.ts cập nhật theo ggml.c thật của v1.9.6.
  - native/src/addon.cc: options vad, vadModelPath, vadThreshold, vadMinSpeechMs, vadMinSilenceMs,
    vadSpeechPadMs, vadSamplesOverlap → wparams.vad / vad_model_path / vad_params. Mặc định tắt.
  - src/redecode.ts: Attempt += decode?: Partial<{ beamSize, vad }> (để clip giải mã lại có thể tắt VAD
    và thử beam 5); transcribeWithRetry không đổi chữ ký khác.
  - src/audio-filter.ts: medianRms(…, { gateDb }), normalise(…, { maxGainDb }).
  - src/guard.ts: OUTRO_PHRASES += cụm mới (kể cả 'dang ki kenh'); fold giữ nguyên.
  Pha C
  - src/models.ts: WHISPER_DECODE theo kết quả. Nếu VAD vào: hằng VAD_MODEL riêng (URL ghim commit,
    SHA-256), KHÔNG vào SPEECH_MODELS; gỡ khỏi LEGACY_MODEL_FILES cùng bản phát hành.
  - apps/desktop/src/main/index.ts (:205-223 trạng thái model, :335 cổng transcribe, :441 engine check):
    khi large-v3 đã sẵn, tải nền tệp VAD 885 kB (không đổi trạng thái 'ready'); worker thiếu tệp VAD →
    chạy vad:false và ghi log "[stt] VAD model missing", không im lặng; engine-check nhận đường dẫn VAD.
  - src/memory.ts:10 memoryNeeded nếu beam 5 (E5a) vào.
  - .github/workflows/desktop-release.yml: thêm smoke có VAD cạnh smoke tiny + jfk (:109).
  - addon.cc:4-6, models.ts:38-41, SKILL.md:27 (đang ghi "không VAD"), README, AGENTS.md,
    packages/workspace/src/messages/settings.ts (ghi công Silero), apps/desktop/package.json version.

CONTRACTS:
  - IPC stt:transcribe, stt:model-download: payload không đổi. Trạng thái model vẫn chỉ tính large-v3;
    tệp VAD là phụ, tải nền, thiếu thì engine vẫn chạy (không VAD) và nói rõ trong log.
  - Addon: option mới là tuỳ chọn; thiếu thì hành vi như cũ.
  - transcribeWithRetry: tham số mới tuỳ chọn; test cũ không đổi.

STEPS:
  A1 alignWords + scoreRegion + normaliseForWer, test.                                [không cần bạn]
  A2 bench.mjs: --ref, --terms, manifest, --clip, --offsets, --repeat.                 [không cần bạn]
  A3 Clip quanh 6 vùng chấm (cắt trong tiến trình từ bản đã chuẩn bị). E0 (0.10.2) ở 3 độ lệch 0/+1/+3 s
     → độ dao động tự nhiên. E0 full 20:06 một lần.                                  [không cần bạn]
  A4 Bạn gõ tay các vùng chấm (Q-001); chốt danh sách thuật ngữ + phủ định từ bản gõ tay.
     ── ĐIỂM DỪNG 1: E0 có WER và độ dao động.
  B0 whisper.cpp v1.9.6. Giữ khi lượt đầu trên các clip TRÙNG TỪNG BYTE với v1.9.1 (cùng số luồng);
     chữ của lượt giải mã lại được phép khác (#4025 seed lại) nhưng không tệ hơn theo luật ở TESTS.
     Chạy patchGgml trên ggml.c thật, cập nhật fixture. Thua → ở lại v1.9.1, bỏ B3.
  B1 E6 normalise có cổng + trần. Nếu độ lợi trên 20:06 đổi ≤ 0,1 dB thì E0 vẫn là mốc; nếu không, đo
     lại E0 (mốc mới) trước các bước sau. Test đơn vị 5 ca (3 mô phỏng, < 1 s, rỗng).
  B2 E7 guard thêm cụm; chạy lại E0 xem có thêm lượt giải mã lại (RTF) và dòng bị bỏ.
  B3 VAD KHÔNG CẮT GHÉP (thay cho VAD tích hợp của whisper_full). Số của nhóm I2 (16/12, M1, beam 5):
     VAD tích hợp nhanh hơn 21 % (238 → 188 s) nhưng mất 21 % từ, thuật ngữ 75 → 53, câu rác bị lọc
     163 → 207 s, mất ý ở 10:51–11:22 và 18:54–19:32, và nghe sai một con số ở phút 17. Chỉ 13 % audio bị bỏ
     (1206 → 1047 s) nên phần lớn từ mất KHÔNG phải do bỏ lặng mà do cửa sổ 30 s bị ghép từ các mẩu lời
     đã cắt khoảng nghỉ (whisper_full nối các đoạn VAD lại, chỗ nối không còn khoảng lặng để chốt câu),
     nên giải mã hỏng nhiều hơn và guard xoá nhiều hơn. Thiết kế thay thế:
     - addon: detectSpeech(samples, params) → các đoạn [t0, t1] (whisper_vad_segments_from_samples, có
       trong v1.9.1), model Silero nạp một lần, không đụng whisper_full.
     - planChunks (TS, test được): ngưỡng thấp để không bỏ lời nhỏ (0,35, pad 400 ms); gộp các đoạn thành
       khúc ≤ 28 s, chỉ cắt ở khoảng lặng dài nhất; GIỮ NGUYÊN khoảng lặng bên trong khúc (không nối);
       chỉ bỏ khoảng lặng giữa hai khúc khi dài ≥ 2 s và xác suất lời cao nhất trong đó < 0,2.
     - Mỗi khúc một lần whisper_full riêng (-mc 0 vốn không mang ngữ cảnh, nên khúc độc lập không mất gì),
       mốc = mốc trong khúc + điểm bắt đầu khúc (cộng thẳng, không bảng ánh xạ, nên không cần #3910).
     - VAD làm bằng chứng cho guard: dòng có chữ mà ≥ 80 % thời lượng nằm trên lặng theo VAD → đoạn
       mất (vào lượt giải mã lại), không xoá thẳng; khúc có lời theo VAD mà chữ trống/thưa → giải mã lại.
     E4a = VAD tích hợp cấu hình I2 chạy MỘT lần trên clip, chỉ để đối chiếu với số của nhóm I2.
     E4b = VAD không cắt ghép. E4c = E4b + VAD làm bằng chứng cho guard. Không biến thể nào được bỏ một
     ý trong danh sách ý ở TESTS. B0 không còn là điều kiện cho E4b/E4c.
  B4 E5a beam 5 chỉ ở lượt giải mã lại; chấp nhận chỉ khi RSS đỉnh cả lượt ≤ 2,2 GB (dự đoán: trượt).
  B5 Ưu tiên thấp, chỉ trên clip: E1 beam 5 lượt đầu (định giá chênh lệch WER cho Q-003; full chỉ khi
     Q-003 nới ngân sách); E2 nth 0,6, E3 logprob −0,8 (đã thử 08/12 trên 717–870 s, nay đo bằng WER).
  B6 2–3 biến thể dẫn đầu: full 20:06 một lần (+ bản ghi thêm nếu Q-005); thời gian ×3 trên clip.
     ── ĐIỂM DỪNG 2: bảng kết quả, bạn chọn mặc định.
  C1 Đưa mặc định thắng vào models.ts / worker / main; nếu VAD: tải nền, fallback có log, engine check.
  C2 SKILL.md, README, AGENTS.md, copy vi/en, các comment "không VAD"; version desktop.
  C3 pnpm check; desktop-release trên tag thử (4 hệ); build desktop, chép bản ghi thật (sáng/tối);
     Opus review diff. ── ĐIỂM DỪNG 3: commit khi bạn bảo.

DATA:
  - Không đổi schema trong pha A/B. Pha C: `engineConfig` trên meeting chỉ nếu Q-006 = có
    (z.string().optional(), dữ liệu cũ vẫn đọc được).
  - Bản gõ tay và WAV là dữ liệu cuộc họp: ở scratchpad và máy người dùng, không commit, không gửi đi.

CONCURRENCY & ORDERING:
  - Biến thể bench chạy tuần tự, mỗi cái một tiến trình (RSS, thời gian không lẫn); máy rảnh khi đo giờ.
  - VAD chạy trong whisper_full (cùng luồng worker); probe ngôn ngữ vẫn trên state riêng, trên dòng thời
    gian gốc.
  - Tải tệp VAD chạy nền sau khi large-v3 sẵn; một job chép đang chạy không đợi nó.

TESTS:
  - Đơn vị: alignWords (S/D/I đúng trên ví dụ tay), scoreRegion (cắt dòng ở biên không bị tính lỗi),
    normaliseForWer (số), normalise 5 ca, guard (cụm mới + câu thật chứa "đăng ký"), redecode (attempt có
    decode), addon options (smoke.mjs có VAD), patch-ggml trên ggml.c thật.
  - Luật thắng (file sau họp): tổng lỗi từ gộp các vùng giảm nhiều hơn độ dao động của E0 ở 3 độ lệch;
    không vùng nào thêm quá 2 lỗi từ; không thêm lỗi thiếu/sai từ phủ định; thuật ngữ đúng không giảm;
    chèn thừa trong vùng (câu bịa) không tăng; RTF ≤ 1,3; RSS đỉnh ≤ 2,2 GB. VAD thêm: thời gian giảm
    ≥ 10 % HOẶC chèn thừa giảm ≥ 30 % mà thời gian không tăng; mốc thời gian theo AC-008. Sát ngưỡng →
    giữ mặc định cũ.
  - Danh sách ý (bạn đã chấm trên bản I2/B1, 16/12): mỗi biến thể phải giữ đủ 15 ý (i01–i15, nội dung
    chỉ nằm cục bộ trong `.stt-bench/ideas.json`, không commit): 4 ý B1 làm mất (i09, i11, i13, i15) và
    11 ý còn nguyên. Mất một ý = thua, bất kể số khác.
  - Hiện vật: transcript, manifest, runs.csv mỗi biến thể trong scratchpad; số trong SKILL.md lấy từ đó.

OUT OF SCOPE:
  Realtime (Q-002), Android, tách người nói, đổi model (turbo-vi, PhoWhisper, f16 đã loại), sửa chữ bằng
  từ điển, prompt thuật ngữ (đã thử: bịa câu, mất từ), giải mã lại bằng âm thanh gốc (SKILL.md: gần như
  cùng chữ, tốn thêm một bản PCM), GPU/Vulkan (ticket riêng), lưu bản thô (Q-006), đánh dấu "cần nghe
  lại" trên UI (Q-007).

RISKS / OPEN QUESTIONS:
  - Chỉ một bản ghi → khớp quá sát. Giảm bằng Q-005 và luật "sát thì giữ cũ".
  - Giải mã hỗn loạn: đo độ dao động (A3) và chỉ nhận cải thiện lớn hơn nó; clip sàng lọc, full xác nhận.
  - VAD có thể cắt lời nhỏ: đo xoá (D) trong vùng chấm, không chỉ số từ.
  - Nâng whisper.cpp đổi native trên cả 4 hệ; chỉ CI desktop-release build được macOS/Linux.
  - Thời gian máy: ước 4–6 giờ cho pha B, chạy nền.
  - Q-001 (chặn G1), Q-003 (chặn G2), Q-004, Q-005, Q-006, Q-007.
```

## Research (16/12/2026, agent researcher; nguồn chính là release notes)

- Không bản nào sau v1.9.1 đổi giải mã greedy, fallback nhiệt độ, no-speech, `suppress_nst` hay
  `whisper_full_params`. Thay đổi ảnh hưởng chữ ra: VAD và mốc thời gian (v1.9.2, v1.9.6).
  https://github.com/ggml-org/whisper.cpp/releases/tag/v1.9.2 … /v1.9.6
- Mặc định VAD (master): threshold 0,5, min speech 250 ms, min silence 100 ms, pad 30 ms, overlap 0,1.
  I2 đề nghị silence 600 ms, pad 200 ms. Phải đối chiếu lại với cây v1.9.6 đã ghim.
- Silero ggml: `ggml-silero-v5.1.2.bin`, `ggml-silero-v6.2.0.bin`, mỗi tệp 885 kB
  (https://huggingface.co/ggml-org/whisper-vad). Upstream có v6.3, chưa thấy bản ggml.
- VAD không chặn được hết câu outro (có báo cáo "Thank you for watching!" khi bật VAD); Silero có thể bỏ
  lời thì thầm (arXiv 2611.16919). Chưa có nghiên cứu đối chứng Silero + large-v3: phải tự đo.
- Beam hay greedy ít lặp hơn: không tìm thấy phép đo whisper.cpp nào; chỉ có ý kiến diễn đàn. Phải tự đo.
- Vulkan (`GGML_VULKAN=1`) có tự lùi về CPU khi không có GPU; tốc độ large-v3 chưa xác minh được.
  Ngoài phạm vi STT-1 (đề xuất ticket riêng).

## Review

<!-- code-reviewer verdict and how each BLOCKER/MAJOR finding was handled. -->

**Lần 1 (16/12/2026), code-reviewer MODE: PLAN → VERDICT: REVISE.** Đã sửa trong bản 2:

| Mức     | Phát hiện                                                                                                                  | Xử lý                                                                                                            |
| ------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| BLOCKER | Ngưỡng "không vùng nào tệ hơn 0,5 điểm %" không đo được trên vùng 20–40 từ; chưa đo độ dao động tự nhiên                   | A3 chạy E0 ở 3 độ lệch; thắng phải vượt độ dao động; mỗi vùng tối đa +2 lỗi từ; căn ±2 s, chèn ở biên không tính |
| MAJOR   | Myers không cho S/D/I; lostSeconds cần mốc giờ; "0 s bịa" tự đúng vì dùng chính guard; thiếu luật đọc số                   | Levenshtein có truy vết, D = lời mất, I = chèn thừa; chốt thuật ngữ + phủ định trước; số → chữ                   |
| MAJOR   | E6 normalise đặt cuối nhưng đổi đầu vào mọi thí nghiệm; clip đã chuẩn bị sẵn không sàng lọc được                           | E6 lên B1 ngay sau B0; bench --clip chuẩn bị cả bản ghi rồi cắt                                                  |
| MAJOR   | Beam 5 ở lượt giải mã lại tốn RAM (RSS là đỉnh cả lượt)                                                                    | Nhận chỉ khi RSS đỉnh ≤ 2,2 GB; cập nhật memoryNeeded nếu vào                                                    |
| MAJOR   | E5c âm thanh gốc: SKILL.md đã thấy gần cùng chữ, tốn thêm bản PCM                                                          | Bỏ, đưa vào OUT OF SCOPE                                                                                         |
| MAJOR   | Beam 5 lượt đầu đã biết vượt ngân sách; nth/logprob đã thử 08/12                                                           | Chỉ chạy trên clip, ưu tiên thấp (B5)                                                                            |
| MAJOR   | VAD: thiếu kiểm mốc giờ, clip giải mã lại cũng bị VAD, "giảm rõ" chưa có số, probe lệch dòng thời gian                     | AC-008; E4' tắt VAD ở clip; ≥ 30 % chèn thừa; kiểm foreignStretches                                              |
| MAJOR   | Thêm Silero vào SPEECH_MODELS đẩy mọi người về 'partial', engine check bỏ sót                                              | VAD_MODEL riêng, tải nền, thiếu thì chạy không VAD có log; engine check nhận đường dẫn                           |
| MAJOR   | patch-ggml.test dùng fixture gõ tay của v1.9.1                                                                             | Chạy trên ggml.c thật, cập nhật fixture; desktop-release trên tag thử; smoke có VAD                              |
| MINOR   | B0 nên đòi trùng từng byte ở lượt đầu; thời gian ×3 trên full quá tốn; fold "ki→ky" ảnh hưởng mọi cụm; comment "không VAD" | Đã đưa vào B0, B6, AC-005, C2                                                                                    |
