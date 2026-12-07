// Words of Home and of the ways to start a meeting (shared by Home and the
// empty states): record, upload, download the desktop app, the speech model.

import { defineMessages } from '@evidra/i18n';

export const homeMessages = defineMessages(
  {
    weekSummary: (count: number, duration: string) =>
      `${count} ${count === 1 ? 'meeting' : 'meetings'} this week, ${duration} of conversation.`,
    noMeetingsThisWeek: 'No meetings yet this week.',
    introDevice: 'Record a meeting or upload one; it is transcribed on this computer.',
    introBrowser: 'Meetings are recorded and transcribed in the desktop app, on your computer.',
    openItems: (count: number) =>
      `${count} action ${count === 1 ? 'item needs' : 'items need'} an owner or a due date`,
    empty: {
      title: 'No meetings yet',
      device: 'Your first meeting will appear here, word for word.',
      browser: 'Meetings recorded in the desktop app stay on that computer; this browser has none.',
    },
    record: 'Record',
    inFlight: {
      stopped: 'Transcription stopped',
      ready: 'Transcript ready',
      transcribing: 'Transcribing',
      seeWhy: 'See why',
      viewResult: 'View result',
      viewProgress: 'View progress',
    },
    /** "Minh at 02:34": who said the quoted words, and where in the recording */
    quoteAt: (speaker: string) => `${speaker} at`,
    earlier: 'Earlier',
    allMeetings: (total: number) => `All ${total} meetings`,
    start: {
      upload: 'Upload a file',
      download: (os: string) => `Download for ${os}`,
      downloadTitle: (requirements: string) => `${requirements}. Always the newest version.`,
      speechModel: 'Download the speech model before your first transcript.',
      openSettings: 'Open Settings',
    },
  },
  {
    vi: {
      weekSummary: (count, duration) =>
        `Tuần này có ${count} cuộc họp, tổng cộng ${duration} trò chuyện.`,
      noMeetingsThisWeek: 'Tuần này chưa có cuộc họp nào.',
      introDevice: 'Ghi âm hoặc tải lên một cuộc họp; bản chép lời được tạo ngay trên máy này.',
      introBrowser:
        'Cuộc họp được ghi âm và chép lời trong ứng dụng máy tính, ngay trên máy của bạn.',
      openItems: (count) => `${count} việc cần làm đang thiếu người phụ trách hoặc hạn chót`,
      empty: {
        title: 'Chưa có cuộc họp nào',
        device: 'Cuộc họp đầu tiên của bạn sẽ hiện ở đây, từng lời một.',
        browser:
          'Các cuộc họp ghi âm trong ứng dụng máy tính nằm lại trên máy đó; trình duyệt này chưa có cuộc họp nào.',
      },
      record: 'Ghi âm',
      inFlight: {
        stopped: 'Đã dừng chép lời',
        ready: 'Bản chép lời đã sẵn sàng',
        transcribing: 'Đang chép lời',
        seeWhy: 'Xem lý do',
        viewResult: 'Xem kết quả',
        viewProgress: 'Xem tiến độ',
      },
      quoteAt: (speaker) => `${speaker} lúc`,
      earlier: 'Trước đó',
      allMeetings: (total) => `Tất cả ${total} cuộc họp`,
      start: {
        upload: 'Tải tệp lên',
        download: (os) => `Tải về cho ${os}`,
        downloadTitle: (requirements) => `${requirements}. Luôn là phiên bản mới nhất.`,
        speechModel: 'Hãy tải mô hình nhận dạng giọng nói trước khi tạo bản chép lời đầu tiên.',
        openSettings: 'Mở Cài đặt',
      },
    },
  },
);
