// Words of capture: the live recording screen, its controls, the processing
// stages, and the reasons a capture fails (said where the failure happens, so
// they are written in the language in use at that moment).

import { defineMessages } from '@evidra/i18n';

export const captureMessages = defineMessages(
  {
    unavailable: 'Recording and transcription need the Evidra desktop app.',
    cancelled: 'Transcription stopped.',
    couldNotStart: 'Recording could not start',
    live: {
      none: 'No recording in progress',
      home: 'Back to Home',
      titleLabel: 'Meeting title',
      subtitle: 'Recording on this device · The transcript is made when the meeting ends',
      consent: 'Consent confirmed',
      onDevice: 'On this device',
      recording: 'Recording',
      paused: 'Paused',
      resumeWhenReady: 'Paused · Resume when you are ready',
      listening: 'Listening',
      microphone: 'Microphone',
      systemAudio: 'System audio',
      /** `spokenIn`: "in Vietnamese", or "in every language spoken" when no main language is chosen */
      explainer: (spokenIn: string) =>
        `When you end the meeting, Evidra Voice transcribes the recording ${spokenIn} on this computer, with a timestamp for every passage. Nothing leaves the device. Without a GPU this takes about as long as the meeting itself.`,
      assistant: 'Meeting assistant',
      assistantBody:
        'AI suggestions are not connected yet. Notes you take here stay with the meeting.',
      notes: 'Your notes',
      notesLabel: 'Live meeting note',
      notesFoot: 'Saved on this device · Not shared',
      inputLevel: 'Input level',
      /** the line written into the notes when a moment is bookmarked */
      bookmarkLine: (time: string) => `[${time}] Bookmarked moment`,
      bookmarked: (time: string) => `Bookmark added at ${time} · Saved in your notes`,
    },
    controls: {
      label: 'Recording controls',
      bookmark: 'Bookmark',
      resume: 'Resume',
      pause: 'Pause',
      stop: 'Stop & review',
    },
    stages: {
      uploadRead: 'Audio read from the file on this device',
      recordingSaved: 'Recording saved on this device',
      modelLoaded: 'Speech model loaded',
      listening: 'Listening for the languages spoken',
      transcribing: (spokenIn: string) => `Transcribing ${spokenIn} (Evidra Voice)`,
      later: 'Speakers, summary and action items',
      states: {
        complete: 'Complete',
        active: 'Active',
        queued: 'Queued',
        notConnected: 'Not connected yet',
      },
      progressLabel: 'Meeting processing',
    },
  },
  {
    vi: {
      unavailable: 'Ghi âm và chép lời cần ứng dụng Evidra cho máy tính.',
      cancelled: 'Đã dừng chép lời.',
      couldNotStart: 'Không bắt đầu ghi âm được',
      live: {
        none: 'Không có bản ghi âm nào đang chạy',
        home: 'Về Trang chủ',
        titleLabel: 'Tiêu đề cuộc họp',
        subtitle: 'Đang ghi âm trên thiết bị này · Bản chép lời được tạo khi cuộc họp kết thúc',
        consent: 'Đã xác nhận đồng ý',
        onDevice: 'Trên thiết bị này',
        recording: 'Đang ghi âm',
        paused: 'Tạm dừng',
        resumeWhenReady: 'Tạm dừng · Tiếp tục khi bạn sẵn sàng',
        listening: 'Đang nghe',
        microphone: 'Micro',
        systemAudio: 'Âm thanh hệ thống',
        explainer: (spokenIn) =>
          `Khi bạn kết thúc cuộc họp, Evidra Voice chép lời bản ghi âm ${spokenIn} ngay trên máy tính này, kèm mốc thời gian cho từng đoạn. Không có gì rời khỏi thiết bị. Khi không có GPU, việc này mất xấp xỉ bằng thời lượng cuộc họp.`,
        assistant: 'Trợ lý cuộc họp',
        assistantBody:
          'Gợi ý từ AI chưa được kết nối. Ghi chú bạn viết ở đây sẽ ở lại với cuộc họp.',
        notes: 'Ghi chú của bạn',
        notesLabel: 'Ghi chú trực tiếp của cuộc họp',
        notesFoot: 'Lưu trên thiết bị này · Không chia sẻ',
        inputLevel: 'Mức âm vào',
        bookmarkLine: (time) => `[${time}] Khoảnh khắc đã đánh dấu`,
        bookmarked: (time) => `Đã đánh dấu tại ${time} · Đã lưu vào ghi chú của bạn`,
      },
      controls: {
        label: 'Điều khiển ghi âm',
        bookmark: 'Đánh dấu',
        resume: 'Tiếp tục',
        pause: 'Tạm dừng',
        stop: 'Dừng & xem lại',
      },
      stages: {
        uploadRead: 'Đã đọc âm thanh từ tệp trên thiết bị này',
        recordingSaved: 'Đã lưu bản ghi âm trên thiết bị này',
        modelLoaded: 'Đã nạp mô hình giọng nói',
        listening: 'Nghe xem những ngôn ngữ nào được nói',
        transcribing: (spokenIn) => `Đang chép lời ${spokenIn} (Evidra Voice)`,
        later: 'Người nói, bản tóm tắt và việc cần làm',
        states: {
          complete: 'Xong',
          active: 'Đang chạy',
          queued: 'Đang chờ',
          notConnected: 'Chưa được kết nối',
        },
        progressLabel: 'Tiến độ xử lý cuộc họp',
      },
    },
  },
);
