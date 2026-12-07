// Words of the Meetings list and of a meeting card.

import { defineMessages } from '@evidra/i18n';

export const meetingsMessages = defineMessages(
  {
    title: 'Meetings',
    description: 'Browse conversations and return to the evidence behind every decision.',
    empty: {
      title: 'No meetings yet',
      body: 'Record a meeting or upload a recording; it is transcribed on this device.',
    },
    searchLabel: 'Search meetings',
    searchPlaceholder: 'Search by title, participant, or project',
    clearSearch: 'Clear search',
    view: 'View',
    grid: 'Grid',
    list: 'List',
    noMatch: 'No meetings match this search. Try another title or participant.',
    /** a meeting's length on its card: "45 min" */
    minutes: (count: number) => `${count} min`,
  },
  {
    vi: {
      title: 'Cuộc họp',
      description: 'Xem lại các cuộc trò chuyện và quay về bằng chứng đằng sau mỗi quyết định.',
      empty: {
        title: 'Chưa có cuộc họp nào',
        body: 'Ghi âm hoặc tải lên một bản ghi; bản chép lời được tạo ngay trên thiết bị này.',
      },
      searchLabel: 'Tìm cuộc họp',
      searchPlaceholder: 'Tìm theo tiêu đề, người tham gia hoặc dự án',
      clearSearch: 'Xóa tìm kiếm',
      view: 'Kiểu xem',
      grid: 'Lưới',
      list: 'Danh sách',
      noMatch: 'Không có cuộc họp nào khớp. Hãy thử tiêu đề hoặc người tham gia khác.',
      minutes: (count) => `${count} phút`,
    },
  },
);
