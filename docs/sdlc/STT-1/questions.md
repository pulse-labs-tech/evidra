---
ticket: STT-1
lane: standard
doc: questions
status: draft
---

# Questions log · STT-1

<!--
One line per question, newest last. The status tool parses this format:
- [ ] Q-001 · BLOCKING G1 · <question>      open, blocks gate G1
- [ ] Q-002 · G2 · <question>               open, not blocking
- [x] Q-003 · G1 · <question> → ANSWER: <decision> (by <who>, <date>)
- [~] Q-004 · <question> → DROPPED: <why>
Indented sub-bullets under a question: why it matters, options, source, recommendation.
Get the next id with: devkit-sdlc next-id STT-1 Q
Record an answer with: devkit-sdlc answer STT-1 Q-001 "<decision>" --by "<who>"  (--drop to drop it)
-->

- [ ] Q-001 · BLOCKING G1 · Bạn có gõ tay lời đúng của vài vùng trong bản họp 20:06 để làm chuẩn WER không?
  - Vì sao: không có bản gõ tay thì không chứng minh được cấu hình nào "tốt nhất"; số từ có thể tăng vì
    câu bịa. SKILL.md và tài liệu I2 (mục 09, 10) đều yêu cầu điều này. Lần trước có tạo
    `wer/ref-c0.txt` nhưng chưa ai điền.
  - Đề xuất: 6 vùng, tổng khoảng 6–8 phút: 00:00–01:30, 02:24–02:32, 12:45–13:27, 15:27–15:40,
    19:50–20:06, và một vùng dễ (ví dụ 08:00–09:00) làm đối chứng. Gõ đúng lời nghe được, kể cả câu lặp
    thật, không mốc giờ.
  - Phương án khác: nghe A/B và chấm từng vùng (nhanh hơn, không ra WER); hoặc chấp nhận số đo thay thế
    (không đủ để chọn beam hay VAD).
- [ ] Q-002 · G1 · Phạm vi: chỉ core chép file sau buổi họp, không làm realtime?
  - Vì sao: tài liệu I2 mục 06 thiết kế cho chép realtime; AGENTS.md và SKILL.md nói desktop chép sau
    buổi họp trên CPU (RTF ~1). Realtime là một sản phẩm khác (bộ điều phối, chữ tạm, chốt câu).
  - Đề xuất: ngoài phạm vi STT-1; tách ticket riêng nếu cần.
- [ ] Q-003 · BLOCKING G2 · Giữ ngân sách RTF ≤ 1,3 và RAM ≤ 2,2 GB, hay nới nếu chất lượng tốt hơn rõ?
  - Vì sao: beam 5 (I2) đo trên CPU này RTF 1,69, RAM 2,3 GB. Nếu WER cho thấy beam 5 tốt hơn rõ, chỉ
    dùng được khi nới ngân sách, hoặc chỉ dùng beam 5 cho lượt giải mã lại (rẻ, vài % bản ghi).
  - Đề xuất: giữ ngân sách; thử beam 5 chỉ ở lượt giải mã lại.
- [ ] Q-004 · G2 · Nếu Silero VAD thắng khi đo, cho phép tải thêm model VAD (~0,9 MB, kiểm SHA-256) không?
  - Vì sao: VAD đã bị gỡ khi bỏ PhoWhisper (nó cắt câu, mất lời nhỏ). Lần này là VAD tích hợp trong
    `whisper_full` của whisper.cpp v1.9.1, mốc thời gian ánh xạ về bản gốc. `ggml-silero-v6.2.0.bin` đang
    nằm trong `LEGACY_MODEL_FILES` (bị xoá khi tải model).
  - Đề xuất: cho phép, chỉ khi đạt ngưỡng quyết định của tài liệu I2 mục 10.
- [ ] Q-005 · G2 · Có thêm bản ghi họp thật (có đồng ý) để xác nhận không?
  - Vì sao: chỉ một bản ghi thì dễ chỉnh khớp quá sát (tài liệu I2 đề nghị ≥ 6 buổi, 3 để chỉnh, 3 để
    xác nhận). Ít nhất 2 bản khác phòng, khác micro giúp tránh chọn sai mặc định.
  - Đề xuất: 2–3 bản ghi thêm, mỗi bản gõ tay 2–3 phút.
- [ ] Q-006 · G2 · Lưu bản thô trước khi lọc và mã cấu hình engine cho mỗi cuộc họp?
  - Vì sao: tài liệu I2 P0 muốn truy ngược câu bị lọc hoặc thay. Hiện guard bỏ đoạn bịa, chỉ báo số
    giây. Lưu thêm cần đổi schema `WorkspaceDocument` (`packages/core/src/schemas.ts:181`).
  - Đề xuất: lưu `engineConfig` (chuỗi phiên bản) trên meeting trong STT-1; bản thô để ticket sau.
- [ ] Q-007 · G2 · Câu bịa ngắn (< 10 s, ví dụ "Cảm ơn các bạn đã theo dõi." ở 00:22) xử lý thế nào?
  - Vì sao: guard chỉ bỏ câu outro dài ≥ 10 s và thưa (SKILL.md: không nới ngưỡng thời lượng). Câu ngắn
    có thể là lời thật ("ấn vào nút" trong họp về video).
  - Đề xuất: giữ guard như cũ; thử xem VAD có tự loại các câu đó không (chúng nằm trên khoảng lặng);
    đánh dấu "cần nghe lại" trên UI để ticket sau.
