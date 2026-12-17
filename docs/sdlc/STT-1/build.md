---
ticket: STT-1
lane: standard
doc: build
status: draft
---

# Build record · STT-1

<!-- Written by build as work happens: evidence for gate G3. -->

## Branch and pull request

Chưa có: làm trên `main` cục bộ, chưa commit (chỉ commit khi người dùng bảo).

## Steps

| Plan step                                                                                                    | Files                                                                      | Commit | Done                                   |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- | ------ | -------------------------------------- |
| A1 bộ chấm WER/CER, thuật ngữ, ý                                                                             | `packages/stt/src/reference-score.ts`                                      | —      | 16/12                                  |
| A2 bench: clip cắt sau khi chuẩn bị cả bản, offsets, repeat, manifest, chấm                                  | `packages/stt/native/bench.mjs`                                            | —      | 16/12                                  |
| A3 E0 = 0.10.2 trên 10 clip × offsets 0/1/3 + full 20:06                                                     | `.stt-bench/` (cục bộ, không commit)                                       | —      | 16/12                                  |
| B3 E4b: Silero xác suất từng khung (addon), chia khúc không cắt ghép, lượt 1 theo khúc                       | `native/src/addon.cc`, `src/native.ts`, `src/chunks.ts`, `src/redecode.ts` | —      | đo 16/12: thua (ket-qua-2026-12-16.md) |
| B3 E4c: E4b + VAD làm bằng chứng (dòng trên lặng, khúc có lời mà trống → nghe lại, không xoá)                | `src/chunks.ts`, `src/redecode.ts`                                         | —      | đo 16/12: thua                         |
| E4d (nghe lại dòng có outro)                                                                                 | `src/guard.ts`, `native/bench.mjs`                                         | —      | đo 16/12: như E4c                      |
| E8 lượt nghe lại từ chối bản có outro: **bật trong app** (`isHealthy`, không còn cờ), người dùng duyệt 17/12 | `src/redecode.ts`, `src/guard.ts`                                          | —      | 17/12                                  |

## Tests added

| Test                           | Covers                                                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `reference-score.test.ts` (24) | đọc số tiếng Việt, chuẩn hoá, căn S/D/I, vùng, thuật ngữ, ý                                                                   |
| `chunks.test.ts` (13)          | khúc ≤ 28 s, phủ mọi khung có lời, cắt chỗ lặng nhất, chỉ bỏ lặng chắc, đệm, khúc ngắn được nới; `speechShare`, `vadSuspects` |
| `redecode.test.ts` +2          | lượt 1 theo khúc (mốc cộng điểm đầu, tiến độ không lùi); đoạn nghi được nghe lại dù ngắn hơn 4 s                              |

## Checks

<!-- test-runner STATUS lines with the exact commands. -->

16/12: `packages/stt`: `vitest run` 167/167, `tsc --noEmit` sạch, `oxlint` không lỗi mới, `oxfmt` đã chạy.
Addon mới chưa build (đợi E0 xong để không lệch số đo); bản cũ lưu ở `.stt-bench/evidra_whisper-0.10.2.node`
(SHA-256 `86626991…920d`). Silero: `whisper.cpp/models/for-tests-silero-v6.2.0-ggml.bin` của v1.9.1 (885 098 B,
SHA-256 `2aa269b7…6987`), chưa đối chiếu với bản phát hành trên Hugging Face.

## Review

<!-- code-reviewer MODE: DIFF verdict, findings and fixes. -->

## Spec-code drift

| Behaviour in code                                          | In spec? | Resolution (question / change request / removed) |
| ---------------------------------------------------------- | -------- | ------------------------------------------------ |
| Lượt 1 theo khúc VAD, chỉ trong bench (`vad` của biến thể) | plan B3  | thí nghiệm; app chưa dùng                        |

## Self-test

<!-- Environments/devices/browsers, cases run, results, and what was NOT tested and why. -->

## Notes for QA
