// Words of the workspace frame: navigation, header, banners, dialog titles and
// the pages shown when a route fails. English is the source; Vietnamese must
// match its shape (the type checker enforces it).

import { defineMessages } from '@evidra/i18n';

export const shellMessages = defineMessages(
  {
    skipToContent: 'Skip to content',
    nav: {
      home: 'Home',
      meetings: 'Meetings',
      ask: 'Ask',
      automations: 'Automations',
      integrations: 'Integrations',
      settings: 'Settings',
    },
    mainNavigation: 'Main navigation',
    mobileNavigation: 'Mobile navigation',
    privateWorkspace: 'Private workspace',
    evidenceStays: 'Your evidence stays in your control.',
    personalAccount: 'Personal account',
    expandSidebar: 'Expand sidebar',
    collapseSidebar: 'Collapse sidebar',
    search: 'Search meetings, people, or evidence',
    newMeeting: 'New meeting',
    offlineRecording: 'Recording locally · Will sync when online',
    offline:
      'Offline · Local notes and actions remain available. External services are unavailable.',
    paused: 'Paused',
    recording: 'Recording',
    returnToRecording: 'Return to recording',
    transcribing: 'Transcribing on this device',
    viewProgress: 'View progress',
    theme: {
      name: 'Dark theme',
      toLight: 'Switch to light theme',
      toDark: 'Switch to dark theme',
    },
    notifications: 'Notifications',
    notificationsUnread: (count: number) => `Notifications, ${count} unread`,
    notices: {
      caughtUp: 'You’re all caught up.',
      transcriptReady: (title: string) => `Transcript ready · ${title}`,
      needsAttention: (title: string) => `${title} needs attention`,
      actionItems: (count: number) =>
        `${count} action ${count === 1 ? 'item needs' : 'items need'} attention`,
    },
    dismissToast: 'Dismiss notification',
    closeDialog: 'Close dialog',
    dialogTitles: {
      'new-meeting': 'New meeting',
      search: 'Search workspace',
      'end-meeting': 'End this meeting?',
      processing: 'Preparing your transcript',
      'delete-meeting': 'Delete this meeting?',
      'meeting-cover': 'Change cover',
      notifications: 'Notifications',
      'reset-local-data': 'Delete all meetings?',
    },
    notFound: {
      title: 'Nothing here',
      body: 'This meeting or page doesn’t exist, or it was removed.',
      browse: 'Browse meetings',
    },
    error: {
      title: 'Something went wrong',
      unexpected: 'Unexpected error.',
      body: (message: string) => `${message} Your data is safe.`,
      tryAgain: 'Try again',
      /** a change the device would not store (full or unavailable storage) */
      storage: 'This change could not be saved: storage on this device is full or unavailable.',
      /** the speech model download: what went wrong and what to do; the download resumes */
      download: {
        offline:
          'Couldn’t reach the download server (huggingface.co). Check your internet connection and any proxy or firewall, then try again. The download resumes where it stopped.',
        certificate:
          'The secure connection was refused: this computer doesn’t trust the server’s certificate. Update your system’s certificates (on Linux, the ca-certificates package) or ask your network administrator, then try again.',
        server:
          'The download server answered with an error. Try again in a few minutes. The download resumes where it stopped.',
        disk: 'The model couldn’t be saved: the disk is full or Evidra can’t write to its data folder.',
        integrity:
          'The downloaded file didn’t match what Evidra expects, so it was discarded. Try downloading again.',
        unknown: 'The download failed. Try again.',
        /** the technical trail, for a bug report */
        detail: (detail: string) => `Details: ${detail}`,
      },
    },
  },
  {
    vi: {
      skipToContent: 'Bỏ qua để tới nội dung',
      nav: {
        home: 'Trang chủ',
        meetings: 'Cuộc họp',
        ask: 'Hỏi đáp',
        automations: 'Tự động hóa',
        integrations: 'Tích hợp',
        settings: 'Cài đặt',
      },
      mainNavigation: 'Điều hướng chính',
      mobileNavigation: 'Điều hướng trên điện thoại',
      privateWorkspace: 'Không gian riêng tư',
      evidenceStays: 'Bằng chứng của bạn luôn do bạn kiểm soát.',
      personalAccount: 'Tài khoản cá nhân',
      expandSidebar: 'Mở rộng thanh bên',
      collapseSidebar: 'Thu gọn thanh bên',
      search: 'Tìm cuộc họp, người hoặc bằng chứng',
      newMeeting: 'Cuộc họp mới',
      offlineRecording: 'Đang ghi âm trên máy · Sẽ đồng bộ khi có mạng',
      offline:
        'Ngoại tuyến · Ghi chú và việc cần làm trên máy vẫn dùng được. Các dịch vụ bên ngoài tạm thời không khả dụng.',
      paused: 'Tạm dừng',
      recording: 'Đang ghi âm',
      returnToRecording: 'Quay lại bản ghi âm',
      transcribing: 'Đang chép lời trên thiết bị này',
      viewProgress: 'Xem tiến độ',
      theme: {
        name: 'Giao diện tối',
        toLight: 'Chuyển sang giao diện sáng',
        toDark: 'Chuyển sang giao diện tối',
      },
      notifications: 'Thông báo',
      notificationsUnread: (count) => `Thông báo, ${count} chưa đọc`,
      notices: {
        caughtUp: 'Bạn đã xem hết thông báo.',
        transcriptReady: (title) => `Bản chép lời đã sẵn sàng · ${title}`,
        needsAttention: (title) => `${title} cần được xem lại`,
        actionItems: (count) => `${count} việc cần làm đang thiếu người phụ trách hoặc hạn chót`,
      },
      dismissToast: 'Đóng thông báo',
      closeDialog: 'Đóng hộp thoại',
      dialogTitles: {
        'new-meeting': 'Cuộc họp mới',
        search: 'Tìm trong không gian làm việc',
        'end-meeting': 'Kết thúc cuộc họp này?',
        processing: 'Đang chuẩn bị bản chép lời',
        'delete-meeting': 'Xóa cuộc họp này?',
        'meeting-cover': 'Đổi ảnh bìa',
        notifications: 'Thông báo',
        'reset-local-data': 'Xóa tất cả cuộc họp?',
      },
      notFound: {
        title: 'Không có gì ở đây',
        body: 'Cuộc họp hoặc trang này không tồn tại, hoặc đã bị xóa.',
        browse: 'Xem các cuộc họp',
      },
      error: {
        title: 'Đã xảy ra lỗi',
        unexpected: 'Lỗi không xác định.',
        body: (message) => `${message} Dữ liệu của bạn vẫn an toàn.`,
        tryAgain: 'Thử lại',
        storage: 'Không lưu được thay đổi này: bộ nhớ trên thiết bị đã đầy hoặc không dùng được.',
        download: {
          offline:
            'Không kết nối được tới máy chủ tải (huggingface.co). Hãy kiểm tra kết nối mạng, proxy hoặc tường lửa rồi thử lại. Quá trình tải sẽ tiếp tục từ chỗ đã dừng.',
          certificate:
            'Kết nối bảo mật bị từ chối: máy tính này không tin cậy chứng chỉ của máy chủ. Hãy cập nhật chứng chỉ của hệ thống (trên Linux là gói ca-certificates) hoặc hỏi quản trị mạng, rồi thử lại.',
          server:
            'Máy chủ tải trả về lỗi. Hãy thử lại sau vài phút. Quá trình tải sẽ tiếp tục từ chỗ đã dừng.',
          disk: 'Không lưu được mô hình: ổ đĩa đã đầy hoặc Evidra không ghi được vào thư mục dữ liệu.',
          integrity:
            'Tệp tải về không khớp với những gì Evidra mong đợi nên đã bị loại bỏ. Hãy tải lại.',
          unknown: 'Tải không thành công. Hãy thử lại.',
          detail: (detail) => `Chi tiết: ${detail}`,
        },
      },
    },
  },
);
