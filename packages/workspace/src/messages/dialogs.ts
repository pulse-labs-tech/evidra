// Words of the dialogs: search, cover, end, delete, reset, and the notification invite.
// Their titles are in `shellMessages.dialogTitles`.

import { defineMessages } from '@evidra/i18n';

export const dialogMessages = defineMessages(
  {
    search: {
      label: 'Search workspace',
      placeholder: 'Search title, participant, or project…',
      meetings: 'Meetings',
      none: 'No matching meetings. Try another participant or title.',
      quickActions: 'Quick actions',
      newMeeting: 'New meeting',
      goHome: 'Go to Home',
    },
    cover: {
      preview: 'Preview of the cover',
      body: 'Every meeting gets a cover drawn for it. Choose another style or colours, or shuffle for a new one. Covers are made here and never show what was said.',
      style: 'Style',
      colour: 'Colour',
      compositions: { arches: 'Arches', orbs: 'Orbs', bars: 'Bars', tiles: 'Tiles' },
      palettes: {
        violet: 'Violet',
        plum: 'Plum',
        apricot: 'Apricot',
        sage: 'Sage',
        night: 'Night',
        dusk: 'Dusk',
      },
      shuffle: 'Shuffle',
      automatic: 'Back to automatic',
      save: 'Save cover',
      saved: 'Cover changed',
    },
    processing: {
      invite: {
        title: 'Hear when it is done',
        body: 'Evidra can send a notification when the transcript is ready, even from another window.',
        turnOn: 'Turn on',
        notNow: 'Not now',
        on: 'We will notify you when it is ready.',
      },
    },
    end: {
      body: (title: string) =>
        `End “${title}” and transcribe it on this computer? Your notes stay with the meeting.`,
      keep: 'Keep recording',
      confirm: 'End & transcribe',
    },
    delete: {
      body: (title: string, withRecording: boolean) =>
        `“${title}” and its transcript, notes and activity${withRecording ? ', and its recording,' : ''} are deleted from this device. This cannot be undone.`,
      hold: 'Hold to delete meeting',
      done: 'Meeting deleted',
    },
    reset: {
      body: 'This deletes every meeting on this device: recordings, transcripts, notes and activity. Your profile is kept. This cannot be undone.',
      hold: 'Hold to delete everything',
      done: 'Meetings deleted',
      toast: 'All meetings deleted',
    },
  },
  {
    vi: {
      search: {
        label: 'Tìm trong không gian làm việc',
        placeholder: 'Tìm theo tiêu đề, người tham gia hoặc dự án…',
        meetings: 'Cuộc họp',
        none: 'Không có cuộc họp nào khớp. Hãy thử người tham gia hoặc tiêu đề khác.',
        quickActions: 'Thao tác nhanh',
        newMeeting: 'Cuộc họp mới',
        goHome: 'Về Trang chủ',
      },
      cover: {
        preview: 'Xem trước ảnh bìa',
        body: 'Mỗi cuộc họp có một ảnh bìa được vẽ riêng. Hãy chọn kiểu hoặc màu khác, hoặc xáo trộn để có ảnh mới. Ảnh bìa được tạo ngay trên máy và không bao giờ cho thấy nội dung đã nói.',
        style: 'Kiểu',
        colour: 'Màu',
        compositions: { arches: 'Vòm', orbs: 'Bóng tròn', bars: 'Cột sóng', tiles: 'Ô ghép' },
        palettes: {
          violet: 'Tím',
          plum: 'Mận',
          apricot: 'Mơ',
          sage: 'Xanh lá',
          night: 'Đêm',
          dusk: 'Hoàng hôn',
        },
        shuffle: 'Xáo trộn',
        automatic: 'Về tự động',
        save: 'Lưu ảnh bìa',
        saved: 'Đã đổi ảnh bìa',
      },
      processing: {
        invite: {
          title: 'Nhận báo khi xong',
          body: 'Evidra có thể gửi thông báo khi bản chép lời sẵn sàng, kể cả khi bạn đang ở cửa sổ khác.',
          turnOn: 'Bật',
          notNow: 'Để sau',
          on: 'Chúng tôi sẽ báo cho bạn khi bản chép lời xong.',
        },
      },
      end: {
        body: (title) =>
          `Kết thúc “${title}” và chép lời ngay trên máy tính này? Ghi chú của bạn vẫn ở lại với cuộc họp.`,
        keep: 'Tiếp tục ghi âm',
        confirm: 'Kết thúc & chép lời',
      },
      delete: {
        body: (title, withRecording) =>
          `“${title}” cùng bản chép lời, ghi chú và hoạt động${withRecording ? ', cả bản ghi âm' : ''} sẽ bị xóa khỏi thiết bị này. Không thể hoàn tác.`,
        hold: 'Giữ để xóa cuộc họp',
        done: 'Đã xóa cuộc họp',
      },
      reset: {
        body: 'Thao tác này xóa mọi cuộc họp trên thiết bị: bản ghi âm, bản chép lời, ghi chú và hoạt động. Hồ sơ của bạn được giữ lại. Không thể hoàn tác.',
        hold: 'Giữ để xóa tất cả',
        done: 'Đã xóa các cuộc họp',
        toast: 'Đã xóa tất cả cuộc họp',
      },
    },
  },
);
