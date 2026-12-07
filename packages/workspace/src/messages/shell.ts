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
      },
    },
  },
);
