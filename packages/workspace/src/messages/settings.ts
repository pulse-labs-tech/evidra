// Words of Settings, of the speech-model panel and of first-run setup.

import { defineMessages } from '@evidra/i18n';

/** "Tiếng Anh" inside a sentence: a language's name in Vietnamese starts a lower-case word. */
const lowerFirst = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

export const settingsMessages = defineMessages(
  {
    title: 'Settings',
    description: 'Your workspace, recording preferences, and privacy.',
    profile: {
      title: 'Profile & workspace',
      name: 'Full name',
      workspace: 'Workspace name',
      saved: 'Profile saved',
      save: 'Save profile',
    },
    transcriptLanguage: {
      title: 'Meeting languages',
      body: 'Saved as you choose. Used from the next recording or upload; a meeting already transcribed keeps its transcript.',
      saved: 'Meeting languages saved',
      auto: 'None: every language spoken',
      /** how the transcript is said to be made, inside a sentence: "transcribed in Vietnamese" */
      spokenIn: (language: string) => `in ${language}`,
      spokenInAny: 'in every language spoken',
      main: {
        label: 'Main language',
        hint: 'What most of your meetings are in. The engine listens for this language.',
        autoHint:
          'Evidra listens through the recording first and writes it in the language most of it is in, then writes the stretches spoken in another language again in that one. A sentence or two inside the main language can still come out in it. Takes a little longer than choosing a language.',
      },
      sub: {
        label: 'Second language',
        none: 'None',
        hint: 'The language your meetings mix words in from, such as English terms in a Vietnamese meeting.',
      },
    },
    notifications: {
      title: 'Notifications',
      body: 'Transcribing takes a while. Evidra can tell you when it is done, so you can work in another window.',
      status: {
        granted: 'On',
        prompt: 'Not turned on',
        denied: 'Blocked',
        unsupported: 'Not available',
      },
      turnOn: 'Turn on notifications',
      /** `where` is the place the person changes it: "your browser's site settings", "Windows Settings" */
      blocked: (where: string) =>
        `Notifications are blocked for Evidra. To turn them on, allow them in ${where}, then come back.`,
      where: {
        desktop: 'your system’s notification settings',
        web: 'your browser’s site settings',
      },
      unsupported: 'This system cannot show notifications.',
      kinds: {
        ready: {
          label: 'Transcript ready',
          hint: 'When a recording or file has been transcribed.',
        },
        attention: {
          label: 'Needs your attention',
          hint: 'When a transcription stops and needs a look.',
        },
        model: {
          label: 'Speech model',
          hint: 'When the Evidra Voice download finishes or stops.',
        },
      },
      onlyAway:
        'Sent only while Evidra is in the background. The meeting’s title appears in the notice, and nothing leaves this computer.',
      test: 'Send a test',
    },
    appearance: {
      title: 'Appearance',
      theme: 'Follows your system theme until you choose one here.',
      useLight: 'Use light theme',
      useDark: 'Use dark theme',
      textSize: 'Transcript text size',
      textSizeBody: 'Applies to live and saved transcripts on this device.',
      standard: 'Standard',
      large: 'Large',
    },
    language: {
      title: 'Language',
      body: 'The language of menus, buttons and messages. It does not change the language meetings are transcribed in.',
      label: 'App language',
      system: 'Same as system',
    },
    privacy: {
      title: 'Privacy & storage',
      body: 'Meetings, recordings, transcripts and notes are stored on this device only. Nothing is synced or uploaded.',
      delete: 'Delete all meetings',
      encryption: {
        encrypted: 'Encrypted on this device',
        notEncrypted: 'Not encrypted',
        locked: 'Encrypted, locked',
        encryptedBody: (keyStore: string) =>
          `Recordings, transcripts and notes are encrypted with AES-256. The key is protected by ${keyStore}, tied to your account on this computer.`,
        keyStores: {
          dpapi: 'Windows (DPAPI)',
          keychain: 'the macOS Keychain',
          keyring: 'your system keyring',
        },
        unavailableBody:
          'This system has no keyring Evidra can protect a key with, so recordings and transcripts are stored as plain files. Set up a system keyring (on Linux: GNOME Keyring or KWallet) and restart Evidra to encrypt them.',
        lockedBody: {
          unavailable:
            "The system key store isn't available, so Evidra can't open its key: encrypted meetings can't be read and changes aren't saved. Unlock or start your system keyring (on Linux: GNOME Keyring or KWallet), then restart Evidra.",
          unreadable:
            "This account can't open Evidra's key. That happens when the data folder came from another account or computer, or the system's own key was reset. The meetings it protected can't be recovered, and nothing new is saved until you start over: Delete all meetings removes them and the old key, and Evidra restarts with a new one.",
          missing:
            "Encrypted meetings are here but their key file is gone, so they can't be read and nothing new is saved. Delete all meetings removes them, and Evidra restarts with a new key.",
        },
        detail: (text: string) => `Details: ${text}`,
        webBody:
          "This browser demo keeps its data in the browser's local storage, unencrypted. The desktop app encrypts recordings and transcripts on the device.",
      },
    },
    model: {
      title: 'Speech recognition',
      installed: 'Installed',
      notInstalled: 'Not installed',
      body: (model: string, size: string) =>
        `Transcription runs on this computer with ${model} (${size}). Audio never leaves the device. It transcribes after the meeting, not live, and on a computer without a graphics card takes longer than the recording itself. The model is downloaded once and verified before use.`,
      credit:
        "Evidra Voice is Whisper large-v3-turbo by OpenAI (MIT), fine-tuned for Vietnamese by HNguyen05 (MIT), running on whisper.cpp (MIT), with Evidra's own audio preparation and decoding settings.",
      resume: (received: string, total: string) => `Resume download (${received} of ${total})`,
      download: 'Download model',
      review: 'Review setup',
      progress: 'Model download',
    },
    setup: {
      welcomeTitle: 'Welcome to Evidra',
      overviewTitle: 'Set up Evidra',
      downloadsTitle: 'Getting things ready',
      welcomeBody:
        'Record, transcribe and review conversations. Speech recognition runs on this computer.',
      overviewBody:
        'Evidra turns conversations into notes with a transcription engine and a summarization engine.',
      downloadsBody: 'You can start using Evidra once the transcription engine is ready.',
      points: {
        audio: 'Audio stays on this computer',
        speech: 'Speech recognition, run locally',
        workspace: 'A calm, local-first workspace',
      },
      getStarted: 'Get started',
      oneDownload: (size: string) => `One download of ${size}, once`,
      step: (n: number) => `Step ${n}`,
      stepDone: (n: number) => `Step ${n} done`,
      stepper: (current: number) => `Setup step ${current} of 3`,
      downloadEngine: 'Download Transcription Engine',
      summarizationEngine: 'Summarization Engine',
      summaryUnavailable: 'Not available yet · AI summaries are not connected',
      downloadNote:
        'The transcription model is downloaded once, verified before use, and picks up where it stopped if the download is interrupted.',
      continue: 'Continue',
      letsGo: 'Let’s go',
      back: 'Back',
      transcriptionEngine: 'Transcription engine',
      ready: 'Ready',
      downloading: 'Downloading',
      installedReady: 'Installed and ready to transcribe.',
      summaryOff: 'AI summaries are not connected yet',
      notAvailable: 'Not available yet',
      audioStays: 'Audio stays on this computer',
      resumes: 'If you close Evidra, the download resumes from where it stopped.',
      unlocks: 'Continue unlocks when the transcription engine is ready.',
      later: 'Set up later',
      footnote: 'AI summaries are not connected yet. Meetings hold only what you record or upload.',
    },
  },
  {
    vi: {
      title: 'Cài đặt',
      description: 'Không gian làm việc, tùy chọn ghi âm và quyền riêng tư của bạn.',
      profile: {
        title: 'Hồ sơ & không gian làm việc',
        name: 'Họ và tên',
        workspace: 'Tên không gian làm việc',
        saved: 'Đã lưu hồ sơ',
        save: 'Lưu hồ sơ',
      },
      transcriptLanguage: {
        title: 'Ngôn ngữ cuộc họp',
        body: 'Được lưu ngay khi bạn chọn. Áp dụng từ lần ghi âm hoặc tải lên tiếp theo; cuộc họp đã chép lời giữ nguyên bản chép.',
        saved: 'Đã lưu ngôn ngữ cuộc họp',
        auto: 'Không chọn: mọi ngôn ngữ được nói',
        spokenIn: (language) => `bằng ${lowerFirst(language)}`,
        spokenInAny: 'theo từng ngôn ngữ được nói',
        main: {
          label: 'Ngôn ngữ chính',
          hint: 'Ngôn ngữ của phần lớn cuộc họp. Công cụ nhận dạng sẽ nghe theo ngôn ngữ này.',
          autoHint:
            'Evidra nghe lướt bản ghi trước và chép lời theo ngôn ngữ chiếm phần lớn, rồi chép lại các đoạn nói bằng ngôn ngữ khác theo đúng ngôn ngữ đó. Một hai câu xen giữa vẫn có thể được chép theo ngôn ngữ chính. Mất thêm chút thời gian so với khi chọn sẵn một ngôn ngữ.',
        },
        sub: {
          label: 'Ngôn ngữ phụ',
          none: 'Không có',
          hint: 'Ngôn ngữ mà cuộc họp của bạn hay xen từ vào, ví dụ thuật ngữ tiếng Anh trong cuộc họp tiếng Việt.',
        },
      },
      notifications: {
        title: 'Thông báo',
        body: 'Chép lời mất một lúc. Evidra có thể báo khi xong, để bạn làm việc ở cửa sổ khác.',
        status: {
          granted: 'Đang bật',
          prompt: 'Chưa bật',
          denied: 'Đã chặn',
          unsupported: 'Không khả dụng',
        },
        turnOn: 'Bật thông báo',
        blocked: (where) =>
          `Thông báo của Evidra đang bị chặn. Để bật lại, hãy cho phép trong ${where}, rồi quay lại đây.`,
        where: {
          desktop: 'phần cài đặt thông báo của hệ thống',
          web: 'phần cài đặt trang web của trình duyệt',
        },
        unsupported: 'Hệ thống này không hiển thị được thông báo.',
        kinds: {
          ready: {
            label: 'Bản chép lời đã xong',
            hint: 'Khi một bản ghi hoặc tệp đã được chép lời.',
          },
          attention: {
            label: 'Cần bạn xem lại',
            hint: 'Khi việc chép lời dừng lại và cần được xem.',
          },
          model: {
            label: 'Mô hình giọng nói',
            hint: 'Khi việc tải Evidra Voice xong hoặc dừng lại.',
          },
        },
        onlyAway:
          'Chỉ gửi khi Evidra đang chạy nền. Tên cuộc họp hiện trong thông báo, và không có gì rời khỏi máy này.',
        test: 'Gửi thử',
      },
      appearance: {
        title: 'Giao diện',
        theme: 'Theo giao diện của hệ thống cho tới khi bạn chọn tại đây.',
        useLight: 'Dùng giao diện sáng',
        useDark: 'Dùng giao diện tối',
        textSize: 'Cỡ chữ bản chép lời',
        textSizeBody: 'Áp dụng cho bản chép lời trực tiếp và đã lưu trên thiết bị này.',
        standard: 'Chuẩn',
        large: 'Lớn',
      },
      language: {
        title: 'Ngôn ngữ',
        body: 'Ngôn ngữ của menu, nút và thông báo. Không thay đổi ngôn ngữ dùng để chép lời cuộc họp.',
        label: 'Ngôn ngữ ứng dụng',
        system: 'Theo hệ thống',
      },
      privacy: {
        title: 'Quyền riêng tư & lưu trữ',
        body: 'Cuộc họp, bản ghi âm, bản chép lời và ghi chú chỉ được lưu trên thiết bị này. Không có gì được đồng bộ hay tải lên.',
        delete: 'Xóa tất cả cuộc họp',
        encryption: {
          encrypted: 'Mã hóa trên thiết bị này',
          notEncrypted: 'Chưa mã hóa',
          locked: 'Đã mã hóa, đang khóa',
          encryptedBody: (keyStore) =>
            `Bản ghi âm, bản chép lời và ghi chú được mã hóa bằng AES-256. Khóa được bảo vệ bởi ${keyStore}, gắn với tài khoản của bạn trên máy này.`,
          keyStores: {
            dpapi: 'Windows (DPAPI)',
            keychain: 'Keychain của macOS',
            keyring: 'keyring của hệ thống',
          },
          unavailableBody:
            'Hệ thống này không có keyring để Evidra bảo vệ khóa, nên bản ghi âm và bản chép lời được lưu dưới dạng tệp thường. Hãy cài đặt keyring của hệ thống (trên Linux: GNOME Keyring hoặc KWallet) rồi khởi động lại Evidra để mã hóa chúng.',
          lockedBody: {
            unavailable:
              'Kho khóa của hệ thống đang không dùng được, nên Evidra không mở được khóa: không đọc được các cuộc họp đã mã hóa và thay đổi sẽ không được lưu. Hãy mở khóa hoặc khởi động keyring của hệ thống (trên Linux: GNOME Keyring hoặc KWallet) rồi khởi động lại Evidra.',
            unreadable:
              'Tài khoản này không mở được khóa của Evidra. Điều đó xảy ra khi thư mục dữ liệu đến từ tài khoản hoặc máy khác, hoặc khóa gốc của hệ thống đã bị đặt lại. Các cuộc họp mà khóa bảo vệ không thể khôi phục, và sẽ không lưu được gì mới cho đến khi bạn bắt đầu lại: "Xóa tất cả cuộc họp" sẽ xóa chúng cùng khóa cũ, rồi Evidra khởi động lại với một khóa mới.',
            missing:
              'Các cuộc họp đã mã hóa còn đó nhưng tệp khóa của chúng đã mất, nên không đọc được và sẽ không lưu được gì mới. "Xóa tất cả cuộc họp" sẽ xóa chúng, rồi Evidra khởi động lại với một khóa mới.',
          },
          detail: (text) => `Chi tiết: ${text}`,
          webBody:
            'Bản demo trên trình duyệt này giữ dữ liệu trong bộ nhớ cục bộ của trình duyệt, không mã hóa. Ứng dụng desktop mã hóa bản ghi âm và bản chép lời ngay trên thiết bị.',
        },
      },
      model: {
        title: 'Nhận dạng giọng nói',
        installed: 'Đã cài đặt',
        notInstalled: 'Chưa cài đặt',
        body: (model, size) =>
          `Việc chép lời chạy ngay trên máy tính này với ${model} (${size}). Âm thanh không bao giờ rời khỏi thiết bị. Việc chép lời diễn ra sau cuộc họp, không phải trực tiếp, và trên máy không có card đồ hoạ sẽ lâu hơn thời lượng bản ghi. Mô hình được tải một lần và được kiểm tra trước khi dùng.`,
        credit:
          'Evidra Voice là Whisper large-v3-turbo của OpenAI (MIT), được HNguyen05 tinh chỉnh cho tiếng Việt (MIT), chạy trên whisper.cpp (MIT), cùng cách xử lý âm thanh và thông số giải mã riêng của Evidra.',
        resume: (received, total) => `Tiếp tục tải (${received} trên ${total})`,
        download: 'Tải mô hình',
        review: 'Xem lại phần thiết lập',
        progress: 'Tiến độ tải mô hình',
      },
      setup: {
        welcomeTitle: 'Chào mừng đến với Evidra',
        overviewTitle: 'Thiết lập Evidra',
        downloadsTitle: 'Đang chuẩn bị mọi thứ',
        welcomeBody:
          'Ghi âm, chép lời và xem lại các cuộc trò chuyện. Việc nhận dạng giọng nói chạy ngay trên máy tính này.',
        overviewBody:
          'Evidra biến các cuộc trò chuyện thành ghi chú bằng một bộ máy chép lời và một bộ máy tóm tắt.',
        downloadsBody: 'Bạn có thể bắt đầu dùng Evidra khi bộ máy chép lời đã sẵn sàng.',
        points: {
          audio: 'Âm thanh ở lại trên máy tính này',
          speech: 'Nhận dạng giọng nói, chạy ngay trên máy',
          workspace: 'Một không gian làm việc yên tĩnh, ưu tiên dữ liệu trên máy',
        },
        getStarted: 'Bắt đầu',
        oneDownload: (size) => `Chỉ tải một lần, ${size}`,
        step: (n) => `Bước ${n}`,
        stepDone: (n) => `Bước ${n} đã xong`,
        stepper: (current) => `Bước thiết lập ${current}/3`,
        downloadEngine: 'Tải bộ máy chép lời',
        summarizationEngine: 'Bộ máy tóm tắt',
        summaryUnavailable: 'Chưa có · Bản tóm tắt AI chưa được kết nối',
        downloadNote:
          'Mô hình chép lời được tải một lần, được kiểm tra trước khi dùng và tiếp tục từ chỗ dừng nếu quá trình tải bị gián đoạn.',
        continue: 'Tiếp tục',
        letsGo: 'Bắt đầu thôi',
        back: 'Quay lại',
        transcriptionEngine: 'Bộ máy chép lời',
        ready: 'Sẵn sàng',
        downloading: 'Đang tải',
        installedReady: 'Đã cài đặt và sẵn sàng chép lời.',
        summaryOff: 'Bản tóm tắt AI chưa được kết nối',
        notAvailable: 'Chưa có',
        audioStays: 'Âm thanh ở lại trên máy tính này',
        resumes: 'Nếu bạn đóng Evidra, việc tải sẽ tiếp tục từ chỗ đã dừng.',
        unlocks: 'Nút Tiếp tục mở khi bộ máy chép lời đã sẵn sàng.',
        later: 'Thiết lập sau',
        footnote:
          'Bản tóm tắt AI chưa được kết nối. Cuộc họp chỉ chứa những gì bạn ghi âm hoặc tải lên.',
      },
    },
  },
);
