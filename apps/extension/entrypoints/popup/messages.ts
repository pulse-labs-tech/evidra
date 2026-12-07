// Words of the popup. Brand and product names (Google Meet, Zoom, Teams) are
// the makers' own and stay as they are.

import { defineMessages } from '@evidra/i18n';

export const popupMessages = defineMessages(
  {
    label: 'Evidra',
    badge: 'Extension',
    back: 'Back',
    backToMeeting: 'Back to meeting',
    ready: {
      note: 'Recorded and transcribed in the Evidra desktop app, on this computer. Nothing is uploaded.',
      consent: 'I have informed participants and have permission to record this meeting.',
      record: 'Record in desktop app',
      openMeeting: 'Open a meeting to start.',
      looks: 'Evidra looks at the tab you have open, only while this popup is showing.',
      join: 'Join a call in this browser',
      reopen: 'Open Evidra again from the toolbar',
      download: (os: string) => `Download for ${os}`,
      howAudio: 'How audio is captured',
      private: 'Private by default · Consent before capture',
    },
    audio: {
      title: 'Where the audio is captured',
      body: 'A browser extension cannot record a meeting’s sound or transcribe it on the device, so Evidra captures it in the desktop app.',
      sound: 'Microphone and computer sound',
      soundBody:
        'On Windows the desktop app records your microphone and what the computer plays, which is the other participants. On other systems it records the microphone only.',
      bots: 'Meeting bots',
      botsBody: 'Inviting a bot to join is not connected yet.',
    },
    launch: {
      waiting: 'Waiting for the desktop app',
      title: 'Continue in Evidra.',
      body: 'Your browser asked to open the Evidra desktop app. If nothing opens, the app may not be installed.',
      steps: {
        allow: 'Allow the browser to open Evidra',
        prefilled: 'The meeting opens prefilled in the app',
        start: 'Start recording there',
      },
      again: 'Open the app again',
      newest: (requirements: string) => `Always the newest version · ${requirements}`,
      otherSystems: 'Other systems',
    },
  },
  {
    vi: {
      label: 'Evidra',
      badge: 'Tiện ích',
      back: 'Quay lại',
      backToMeeting: 'Về cuộc họp',
      ready: {
        note: 'Được ghi âm và chép lời trong ứng dụng Evidra cho máy tính, ngay trên máy này. Không có gì được tải lên.',
        consent: 'Tôi đã thông báo cho những người tham gia và được phép ghi âm cuộc họp này.',
        record: 'Ghi âm trong ứng dụng máy tính',
        openMeeting: 'Hãy mở một cuộc họp để bắt đầu.',
        looks: 'Evidra chỉ xem thẻ bạn đang mở, và chỉ khi cửa sổ này đang hiện.',
        join: 'Tham gia một cuộc gọi trong trình duyệt này',
        reopen: 'Mở lại Evidra từ thanh công cụ',
        download: (os) => `Tải về cho ${os}`,
        howAudio: 'Âm thanh được ghi như thế nào',
        private: 'Riêng tư theo mặc định · Đồng ý trước khi ghi',
      },
      audio: {
        title: 'Âm thanh được ghi ở đâu',
        body: 'Tiện ích trình duyệt không thể ghi âm thanh cuộc họp hay chép lời ngay trên thiết bị, nên Evidra ghi trong ứng dụng máy tính.',
        sound: 'Micro và âm thanh của máy tính',
        soundBody:
          'Trên Windows, ứng dụng máy tính ghi micro của bạn và âm thanh máy phát ra, tức là những người tham gia khác. Trên hệ điều hành khác, ứng dụng chỉ ghi micro.',
        bots: 'Bot cuộc họp',
        botsBody: 'Mời bot tham gia chưa được kết nối.',
      },
      launch: {
        waiting: 'Đang chờ ứng dụng máy tính',
        title: 'Tiếp tục trong Evidra.',
        body: 'Trình duyệt của bạn đã yêu cầu mở ứng dụng Evidra cho máy tính. Nếu không có gì mở ra, có thể ứng dụng chưa được cài.',
        steps: {
          allow: 'Cho phép trình duyệt mở Evidra',
          prefilled: 'Cuộc họp mở sẵn thông tin trong ứng dụng',
          start: 'Bắt đầu ghi âm ở đó',
        },
        again: 'Mở lại ứng dụng',
        newest: (requirements) => `Luôn là phiên bản mới nhất · ${requirements}`,
        otherSystems: 'Hệ điều hành khác',
      },
    },
  },
);
