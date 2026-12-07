// The words of the web demo's sample meeting (see `packages/core/src/sample.ts`).
// They are stored with the meeting, so they are written in the language in use
// when the sample is first made. The transcript is an object, not a list,
// because messages are keyed; its order is the order of the keys.

import { defineMessages } from '@evidra/i18n';

export const sampleMessages = defineMessages(
  {
    title: 'Sample meeting: weekly product sync',
    transcript: {
      opening: 'Good morning everyone. Let us start with what shipped last week.',
      shipped: 'The new meeting table is live, and search now matches the words you see on screen.',
      risk: 'The one risk is the speech model download: it is large, so we show its size first.',
      decision:
        'We agreed to keep every transcript on the device. Nothing is uploaded unless you choose to share it.',
      next: 'Next week we look at exporting a meeting as Markdown, with each passage timestamped.',
      closing: 'That is all from me. Thank you, and see you next Monday.',
    },
  },
  {
    vi: {
      title: 'Cuộc họp mẫu: họp sản phẩm hằng tuần',
      transcript: {
        opening: 'Chào buổi sáng mọi người. Mình bắt đầu với những gì đã ra mắt tuần trước.',
        shipped:
          'Bảng cuộc họp mới đã hoạt động, và tìm kiếm giờ khớp với đúng chữ bạn thấy trên màn hình.',
        risk: 'Rủi ro duy nhất là việc tải mô hình giọng nói: dung lượng lớn nên mình hiện kích thước trước.',
        decision:
          'Chúng ta thống nhất giữ mọi bản chép lời trên thiết bị. Không có gì được tải lên trừ khi bạn chọn chia sẻ.',
        next: 'Tuần sau mình xem việc xuất cuộc họp ra Markdown, mỗi đoạn kèm mốc thời gian.',
        closing: 'Mình xin hết. Cảm ơn mọi người, hẹn thứ Hai tuần sau.',
      },
    },
  },
);
