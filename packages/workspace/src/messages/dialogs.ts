// Words of the dialogs: search, new meeting, processing, end, delete, reset.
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
    newMeeting: {
      methods: {
        record: 'Record now',
        join: 'Join meeting',
        upload: 'Upload file',
        link: 'Paste meeting link',
      },
      needsApp:
        'Recording, joining and transcribing happen on your computer, so they need the Evidra desktop app.',
      browserNote:
        'Nothing is recorded or transcribed in the browser. Meetings you capture in the desktop app stay on that computer.',
      download: (os: string) => `Download for ${os}`,
      newest: (requirements: string) => `Always the newest version · ${requirements}`,
      otherSystems: 'Other systems',
      notNow: 'Not now',
      busyRecording: (title: string) =>
        `“${title}” is still being recorded. End it before you start another meeting.`,
      busyTranscribing: (title: string) =>
        `“${title}” is being transcribed. Start the next meeting when it is done, or stop it.`,
      viewProgress: 'View progress',
      choose: 'Choose how to capture your conversation.',
      titleLabel: 'Meeting title',
      titlePlaceholder: 'e.g. Product team sync',
      urlLabel: 'Meeting URL',
      fileLabel: 'Audio or video file',
      audioLabel: 'Audio',
      audioBoth: 'Microphone and this computer’s sound',
      audioMic: 'Microphone only',
      privacy: 'Privacy & consent',
      consent:
        'I have informed participants and have permission to record or process this content.',
      uploadNote: (spokenIn: string) =>
        `The file is read and transcribed ${spokenIn} on this device (Evidra Voice); nothing is uploaded. Most audio and video files work: MP3, M4A, WAV, MP4, WebM.`,
      recordNote: (both: boolean, join: boolean, spokenIn: string) =>
        `Records ${both ? 'your microphone and what this computer plays (the other participants)' : 'your microphone'} on this device${join ? '; the meeting link opens in your browser' : ''}. The transcript ${spokenIn} (Evidra Voice) is made here after the meeting; nothing is uploaded.`,
      startTranscribing: 'Start transcribing',
      startRecording: 'Start recording',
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
      idle: 'Nothing is processing.',
      retryUpload: 'Try again once the problem is fixed, or discard this upload.',
      retryRecording: 'The recording is kept on this device until you try again or discard it.',
      discardUpload: 'Discard upload',
      discardRecording: 'Discard recording',
      tryAgain: 'Try again',
      transcribing: (progress: number) => `Transcribing · ${progress}%`,
      ready: 'Your transcript is ready',
      timing: (audio: string, took: string) =>
        `Transcribed ${audio} of audio in ${took} on this device.`,
      madeHere: 'Made on this device. Nothing was uploaded.',
      working: (title: string) =>
        `Transcribing ${title} on this device. Nothing is uploaded. You can close this: it keeps working in the background.`,
      openTranscript: 'Open transcript',
      stop: 'Stop',
      background: 'Continue in background',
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
      newMeeting: {
        methods: {
          record: 'Ghi âm ngay',
          join: 'Tham gia cuộc họp',
          upload: 'Tải tệp lên',
          link: 'Dán liên kết cuộc họp',
        },
        needsApp:
          'Việc ghi âm, tham gia và chép lời diễn ra trên máy tính của bạn, nên cần ứng dụng Evidra cho máy tính.',
        browserNote:
          'Trình duyệt không ghi âm hay chép lời gì cả. Các cuộc họp bạn ghi trong ứng dụng máy tính nằm lại trên máy đó.',
        download: (os) => `Tải về cho ${os}`,
        newest: (requirements) => `Luôn là phiên bản mới nhất · ${requirements}`,
        otherSystems: 'Hệ điều hành khác',
        notNow: 'Để sau',
        busyRecording: (title) =>
          `“${title}” vẫn đang được ghi âm. Hãy kết thúc trước khi bắt đầu cuộc họp khác.`,
        busyTranscribing: (title) =>
          `“${title}” đang được chép lời. Hãy bắt đầu cuộc họp tiếp theo khi xong, hoặc dừng lại.`,
        viewProgress: 'Xem tiến độ',
        choose: 'Chọn cách ghi lại cuộc trò chuyện của bạn.',
        titleLabel: 'Tiêu đề cuộc họp',
        titlePlaceholder: 'VD: Họp nhóm sản phẩm',
        urlLabel: 'Liên kết cuộc họp',
        fileLabel: 'Tệp âm thanh hoặc video',
        audioLabel: 'Âm thanh',
        audioBoth: 'Micro và âm thanh của máy tính này',
        audioMic: 'Chỉ micro',
        privacy: 'Quyền riêng tư & đồng ý',
        consent:
          'Tôi đã thông báo cho những người tham gia và được phép ghi âm hoặc xử lý nội dung này.',
        uploadNote: (spokenIn) =>
          `Tệp được đọc và chép lời ${spokenIn} ngay trên thiết bị này (Evidra Voice); không có gì được tải lên. Hầu hết tệp âm thanh và video đều dùng được: MP3, M4A, WAV, MP4, WebM.`,
        recordNote: (both, join, spokenIn) =>
          `Ghi âm ${both ? 'micro của bạn và âm thanh máy tính này phát ra (những người tham gia khác)' : 'micro của bạn'} ngay trên thiết bị này${join ? '; liên kết cuộc họp sẽ mở trong trình duyệt' : ''}. Bản chép lời ${spokenIn} (Evidra Voice) được tạo tại đây sau cuộc họp; không có gì được tải lên.`,
        startTranscribing: 'Bắt đầu chép lời',
        startRecording: 'Bắt đầu ghi âm',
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
        idle: 'Không có gì đang được xử lý.',
        retryUpload: 'Hãy thử lại khi sự cố đã được khắc phục, hoặc bỏ tệp tải lên này.',
        retryRecording: 'Bản ghi âm được giữ trên thiết bị này cho tới khi bạn thử lại hoặc bỏ nó.',
        discardUpload: 'Bỏ tệp tải lên',
        discardRecording: 'Bỏ bản ghi âm',
        tryAgain: 'Thử lại',
        transcribing: (progress) => `Đang chép lời · ${progress}%`,
        ready: 'Bản chép lời của bạn đã sẵn sàng',
        timing: (audio, took) => `Đã chép ${audio} âm thanh trong ${took} ngay trên thiết bị này.`,
        madeHere: 'Được tạo trên thiết bị này. Không có gì được tải lên.',
        working: (title) =>
          `Đang chép lời ${title} ngay trên thiết bị này. Không có gì được tải lên. Bạn có thể đóng hộp thoại này: việc chép lời vẫn chạy nền.`,
        openTranscript: 'Mở bản chép lời',
        stop: 'Dừng',
        background: 'Tiếp tục chạy nền',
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
