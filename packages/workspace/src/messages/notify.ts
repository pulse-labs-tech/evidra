// What the system notifications say. Read with getMessages at the moment a notice is made (it is
// shown outside React), so it is in the language in use then.

import { defineMessages } from '@evidra/i18n';

export const notifyMessages = defineMessages(
  {
    ready: {
      title: 'Transcript ready',
      body: (meeting: string) => `“${meeting}” is ready to read.`,
    },
    failed: {
      title: 'A transcription needs you',
      body: (meeting: string) => `“${meeting}” could not be transcribed. Open Evidra to see why.`,
    },
    model: {
      readyTitle: 'Evidra Voice is installed',
      readyBody: 'The speech model is on this computer. You can record and transcribe now.',
      failedTitle: 'The model download stopped',
      failedBody: 'Open Evidra to resume it where it left off.',
    },
    test: {
      title: 'Notifications are on',
      body: 'This is how Evidra tells you a transcript is ready while you are in another window.',
    },
  },
  {
    vi: {
      ready: {
        title: 'Bản chép lời đã sẵn sàng',
        body: (meeting) => `“${meeting}” đã sẵn sàng để đọc.`,
      },
      failed: {
        title: 'Có bản chép lời cần bạn xem',
        body: (meeting) => `Chưa chép lời được “${meeting}”. Mở Evidra để xem lý do.`,
      },
      model: {
        readyTitle: 'Evidra Voice đã được cài',
        readyBody: 'Mô hình giọng nói đã có trên máy này. Bạn có thể ghi âm và chép lời ngay.',
        failedTitle: 'Việc tải mô hình đã dừng',
        failedBody: 'Mở Evidra để tải tiếp từ chỗ đã dừng.',
      },
      test: {
        title: 'Thông báo đã bật',
        body: 'Đây là cách Evidra báo cho bạn khi bản chép lời xong, lúc bạn đang ở cửa sổ khác.',
      },
    },
  },
);
