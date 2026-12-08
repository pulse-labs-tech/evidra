// Words of Automations and Integrations. Brand names (Jira, Slack…) are the
// makers' own and come from core's `INTEGRATION_NAMES`.

import { defineMessages } from '@evidra/i18n';

export const automationMessages = defineMessages(
  {
    title: 'Automations',
    description:
      'What happens after a meeting. Set up the steps now; the ones after transcription run once AI and integrations are connected.',
    tabsLabel: 'Automation sections',
    tabs: { workflow: 'Workflow setup', history: 'Execution history' },
    afterEvery: 'After every meeting',
    notRunning: 'Not yet running',
    stages: {
      ends: {
        title: 'The meeting ends',
        detail: 'You end a recording, or an uploaded file is read.',
      },
      transcribe: {
        title: 'Transcribe',
        detail:
          'A Vietnamese transcript is made on this computer by Evidra Voice. Nothing is uploaded.',
      },
      summary: {
        title: 'Write the summary and find the action items',
        detail: 'Needs the AI model, which is not connected yet.',
      },
      confirm: {
        title: 'You confirm the action items',
        detail:
          'You review what was found, edit it and confirm. Nothing below happens without this.',
      },
      onDevice: 'On this device',
      desktopApp: 'Desktop app',
      notYet: 'Not yet',
    },
    after: 'Then',
    afterBody:
      'Your steps, in order. They are saved now and run once the AI model and these integrations are connected.',
    noSteps: 'No steps. After you confirm the action items, nothing else happens.',
    addStep: 'Add step',
    connect: {
      title: 'How it will connect',
      body: 'Each destination is reached through an MCP server you connect, so Evidra never holds your Jira or Slack password. None is connected yet.',
      see: 'See integrations',
    },
    actions: { 'create-tasks': 'Create tasks', 'send-summary': 'Send the summary' },
    /** the small word between a step's action and its destination: "Create tasks in Jira" */
    joiner: { 'create-tasks': 'in', 'send-summary': 'to' },
    /** a step in one line: "Create tasks in Jira" */
    step: (action: string, joiner: string, destination: string) =>
      `${action} ${joiner} ${destination}`,
    actionLabel: (index: number) => `Step ${index}: action`,
    destinationLabel: (index: number) => `Step ${index}: destination`,
    include: (step: string) => `Include “${step}”`,
    included: 'Included',
    skipped: 'Skipped',
    moveUp: (step: string) => `Move “${step}” up`,
    moveDown: (step: string) => `Move “${step}” down`,
    remove: (step: string) => `Remove “${step}”`,
    history: {
      title: 'No workflow has run',
      body: 'Runs appear here once the AI model and integrations are connected: each with its meeting, the steps it took and what each one sent. Transcripts made on this device are listed in Meetings.',
      open: 'Open meetings',
    },
    integrations: {
      title: 'Integrations',
      description:
        'Where your automations send tasks and summaries. Each connects through an MCP server; none is connected yet.',
      notYet: 'Not yet',
      does: {
        jira: 'Creates the confirmed action items as issues',
        linear: 'Creates the confirmed action items as issues',
        notion: 'Adds the confirmed action items to a database',
        slack: 'Posts the summary to a channel',
        telegram: 'Sends the summary to a chat',
        email: 'Emails the summary to the participants',
      },
      used: 'In your workflow',
      unused: 'Not in your workflow',
      choose: 'Choose what each one does',
      chooseBody: 'The steps after you confirm a meeting’s action items are set up in Automations.',
      open: 'Open automations',
    },
  },
  {
    vi: {
      title: 'Tự động hóa',
      description:
        'Những gì xảy ra sau cuộc họp. Hãy thiết lập các bước ngay bây giờ; những bước sau khi chép lời sẽ chạy khi AI và các tích hợp được kết nối.',
      tabsLabel: 'Các phần của tự động hóa',
      tabs: { workflow: 'Thiết lập quy trình', history: 'Lịch sử chạy' },
      afterEvery: 'Sau mỗi cuộc họp',
      notRunning: 'Chưa chạy',
      stages: {
        ends: {
          title: 'Cuộc họp kết thúc',
          detail: 'Bạn kết thúc một bản ghi âm, hoặc một tệp tải lên được đọc xong.',
        },
        transcribe: {
          title: 'Chép lời',
          detail:
            'Evidra Voice tạo bản chép lời tiếng Việt ngay trên máy tính này. Không có gì được tải lên.',
        },
        summary: {
          title: 'Viết bản tóm tắt và tìm các việc cần làm',
          detail: 'Cần mô hình AI, hiện chưa được kết nối.',
        },
        confirm: {
          title: 'Bạn xác nhận các việc cần làm',
          detail:
            'Bạn xem lại những gì tìm được, chỉnh sửa rồi xác nhận. Không có bước nào bên dưới chạy nếu thiếu bước này.',
        },
        onDevice: 'Trên thiết bị này',
        desktopApp: 'Ứng dụng máy tính',
        notYet: 'Chưa có',
      },
      after: 'Sau đó',
      afterBody:
        'Các bước của bạn, theo thứ tự. Chúng được lưu ngay và sẽ chạy khi mô hình AI và các tích hợp này được kết nối.',
      noSteps:
        'Chưa có bước nào. Sau khi bạn xác nhận các việc cần làm, sẽ không có gì xảy ra thêm.',
      addStep: 'Thêm bước',
      connect: {
        title: 'Cách kết nối',
        body: 'Mỗi nơi nhận được kết nối qua một máy chủ MCP do bạn tự kết nối, nên Evidra không bao giờ giữ mật khẩu Jira hay Slack của bạn. Hiện chưa có nơi nào được kết nối.',
        see: 'Xem các tích hợp',
      },
      actions: { 'create-tasks': 'Tạo công việc', 'send-summary': 'Gửi bản tóm tắt' },
      joiner: { 'create-tasks': 'trong', 'send-summary': 'tới' },
      step: (action, joiner, destination) => `${action} ${joiner} ${destination}`,
      actionLabel: (index) => `Bước ${index}: hành động`,
      destinationLabel: (index) => `Bước ${index}: nơi nhận`,
      include: (step) => `Bao gồm “${step}”`,
      included: 'Có chạy',
      skipped: 'Bỏ qua',
      moveUp: (step) => `Chuyển “${step}” lên`,
      moveDown: (step) => `Chuyển “${step}” xuống`,
      remove: (step) => `Xóa “${step}”`,
      history: {
        title: 'Chưa có quy trình nào chạy',
        body: 'Các lần chạy sẽ hiện ở đây khi mô hình AI và các tích hợp được kết nối: mỗi lần kèm cuộc họp, các bước đã làm và những gì mỗi bước đã gửi. Bản chép lời tạo trên thiết bị này nằm trong Cuộc họp.',
        open: 'Mở cuộc họp',
      },
      integrations: {
        title: 'Tích hợp',
        description:
          'Nơi các tự động hóa của bạn gửi công việc và bản tóm tắt. Mỗi nơi kết nối qua một máy chủ MCP; hiện chưa có nơi nào được kết nối.',
        notYet: 'Chưa có',
        does: {
          jira: 'Tạo các việc cần làm đã xác nhận thành issue',
          linear: 'Tạo các việc cần làm đã xác nhận thành issue',
          notion: 'Thêm các việc cần làm đã xác nhận vào một cơ sở dữ liệu',
          slack: 'Đăng bản tóm tắt vào một kênh',
          telegram: 'Gửi bản tóm tắt vào một cuộc trò chuyện',
          email: 'Gửi email bản tóm tắt cho những người tham gia',
        },
        used: 'Có trong quy trình của bạn',
        unused: 'Không có trong quy trình của bạn',
        choose: 'Chọn việc mỗi nơi sẽ làm',
        chooseBody:
          'Các bước sau khi bạn xác nhận việc cần làm của cuộc họp được thiết lập trong Tự động hóa.',
        open: 'Mở Tự động hóa',
      },
    },
  },
);
