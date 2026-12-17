---
ticket: STT-1
lane: standard
doc: brief
status: draft
---

# Feature brief · STT-1 · Tối ưu core transcript (Evidra Voice)

## Problem

Người dùng thấy transcript của Evidra Voice (Whisper large-v3 q5_0, greedy, `packages/stt`) còn sai
nhiều trên bản họp thu xa, Việt xen thuật ngữ Anh: thuật ngữ bị phiên âm ("bây lai", "BTV/ABTV" thay
cho IPTV), có cửa sổ 30 s bị thay bằng câu bịa hoặc lặp, có câu bịa ngắn lọt qua guard ("Cảm ơn các bạn
đã theo dõi." ở 00:22 trong bản xuất 10/12). Một nhóm khác (cấu hình **I2**, M1 Pro) đưa ra cấu hình và
quy trình đo riêng; trên cùng bản họp, transcript I2 cho số đo thay thế tốt hơn của Evidra.

Bằng chứng (chấm bằng `native/bench.mjs --score`, 16/12/2026, cùng bản họp 20:06; **không phải WER**):

| Transcript                                                                  | Từ   | Thuật ngữ ngoại | Giây bịa | Giây lặp      | IPTV đúng / sai |
| --------------------------------------------------------------------------- | ---- | --------------- | -------- | ------------- | --------------- |
| I2 cuối (beam 5 + lọc + lấp bằng 5 bản phụ, M1) `transcript-2026-12-16.txt` | 3885 | 260             | 0        | 0 (×N đã gộp) | 25 / 0          |
| I2 một lượt (beam 5, shelf) `transcript-I2-shelf-BEST.txt`                  | 3478 | 213             | 150      | 36            | 20 / 0          |
| Evidra greedy một lượt (08/12) `exp/full-greedy.txt`                        | 3416 | 237             | 90       | 15            | 11 / 0          |
| Evidra beam 5 một lượt (08/12) `p0/out/smoke.txt`                           | 3173 | 212             | 300      | 5             | 12 / 4          |

Evidra hiện tại (0.10.2) có thêm lượt giải mã lại; đo 09/12: khoảng 3610 từ, 30 s bịa, 12 s lặp
(memory `project-engine-multilang-wip`).

## Goal and success metrics

Có một core transcript được chứng minh là tốt nhất trong ngân sách của máy laptop, bằng phép đo có bản
gõ tay, không bằng cảm giác.

| Metric                                                             | Baseline                     | Target                                                 | Source / how measured        |
| ------------------------------------------------------------------ | ---------------------------- | ------------------------------------------------------ | ---------------------------- |
| WER / CER trên các vùng chấm (bản gõ tay)                          | chưa đo (chưa có bản gõ tay) | giảm so với 0.10.2, không vùng nào tệ hơn > 0,5 điểm % | `bench.mjs --ref` (mới)      |
| Thuật ngữ đúng (OTT, IPTV, ID, chapter, query…)                    | IPTV 11/0 (greedy một lượt)  | không giảm; mục tiêu ≥ mức I2                          | bảng thuật ngữ từ bản gõ tay |
| Giây bịa / giây lặp trên bản 20:06                                 | ~30 / ~12 (0.10.2)           | 0 bịa còn hiển thị; lặp không tăng                     | `transcript-metrics.ts`      |
| Lời thật bị mất (giây có lời trong bản gõ tay mà transcript trống) | chưa đo                      | không tăng                                             | vùng chấm                    |
| RTF toàn đường xử lý (CPU, máy này)                                | ~1,17 (1,0 + probe)          | ≤ 1,3 (quy tắc bench), trừ khi bạn nới (Q-003)         | `bench.mjs`                  |
| RSS đỉnh                                                           | 1,8 GB                       | ≤ 2,2 GB                                               | `bench.mjs`                  |

## Users and context

Người dùng desktop (Windows 10/11 x64 AVX2 là chính; macOS/Linux bản CI), họp tiếng Việt xen Anh, chép
sau buổi họp trên CPU (không live). Bản ghi 16 kHz mono float32 từ AudioWorklet hoặc file tải lên.

## Scope

- In: core chép file sau buổi họp trong `packages/stt` và worker desktop: thông số giải mã, chuẩn bị âm
  thanh, VAD (thử), guard câu bịa, giải mã lại đoạn mất, công cụ đo (WER/CER, manifest).
- Out: chép realtime khi đang họp (mục 06 của tài liệu I2), Android, tách người nói, đổi model (turbo-vi,
  PhoWhisper, f16 đã thử và loại), sửa chữ bằng từ điển sau giải mã, LLM tóm tắt. Xem Q-002, Q-006.

## Sources

| Type                               | Link / path                                    | Read | Notes                                                             |
| ---------------------------------- | ---------------------------------------------- | ---- | ----------------------------------------------------------------- |
| Ticket                             | yêu cầu của người dùng 16/12/2026              | ✓    | "review kỹ, research, planning thử, build core tốt nhất"          |
| Tài liệu I2 + Silero               | `Whisper_Silero_I2_Workflow_Benchmark.md`      | ✓    | v1.0, 16/12/2026; ma trận B0–B5, R0–R3, chỉ số, ngưỡng quyết định |
| Script đo I2                       | `bench_whisper_vad.py`                         | ✓    | whisper-cli, warmup + 3 lần, WER/CER (Myers), manifest SHA        |
| Cấu hình I2                        | `cau-hinh-transcript-2026-12-16.md`            | ✓    | beam 5, `-l auto`, 5 bản phụ để lấp, danh sách câu rác            |
| Transcript I2                      | `transcript-2026-12-16.txt`                    | ✓    | cùng bản họp 20:06 với bản tham chiếu của Evidra                  |
| Quy tắc STT                        | `.claude/skills/desktop-stt-large-v3/SKILL.md` | ✓    | bắt buộc theo AGENTS.md                                           |
| Product doc / UI design / API docs | không áp dụng                                  |      | không có UI mới                                                   |

## UI inventory

Không có màn hình mới. Có thể đổi chữ trong bước xử lý (dòng hoạt động, Settings ghi công) nếu thêm VAD
hoặc đổi thời gian chạy: dùng bundle message có sẵn (`packages/workspace/src/messages`).

## Affected areas

- `packages/stt/src/models.ts:42-58` `WHISPER_DECODE` (beam, nth); `LEGACY_MODEL_FILES` có
  `ggml-silero-v6.2.0.bin` (sẽ bị xoá nếu VAD quay lại mà không gỡ khỏi danh sách).
- `packages/stt/native/src/addon.cc:460-487` tham số `whisper_full` (chưa có `vad`); `:42-49` options.
- `packages/stt/src/audio-filter.ts:121-157` `medianRms` / `normalise` (độ lợi không giới hạn).
- `packages/stt/src/guard.ts:12-34` `OUTRO_PHRASES` (thiếu "đăng kí", "đăng ký cho kênh"…).
- `packages/stt/src/redecode.ts:224-229` `redecodeAttempts`; `:189-193` lọc theo điểm giữa.
- `packages/stt/src/transcript-metrics.ts`, `native/bench.mjs` (chưa có WER).
- `apps/desktop/src/main/stt-worker.ts`, `transcription.ts`, `stt-protocol.ts` (nối thông số, tiến độ).

## Constraints and risks

- Giải mã hỗn loạn: cùng cấu hình, khác máy hoặc khác điểm bắt đầu cửa sổ → chữ khác. Một bản ghi
  không đủ để chọn mặc định (tài liệu I2 mục 09 đề nghị ≥ 6 buổi).
- Không có bản gõ tay → mọi "tốt hơn" hiện nay chỉ là số đo thay thế (Q-001, chặn G1).
- Ngân sách laptop: RTF ≤ 1,3, RSS ≤ 2,2 GB (quy tắc của `bench.mjs`).
- Một lần đổi một biến (SKILL.md). Mỗi lượt full 20 phút trên CPU này mất 20–35 phút.
- Bằng chứng: câu bịa tệ hơn khoảng trống; không sửa chữ bằng từ điển.

## Lane

standard: đổi hành vi engine có đo lường, không đụng auth, thanh toán hay dữ liệu cá nhân mới.
