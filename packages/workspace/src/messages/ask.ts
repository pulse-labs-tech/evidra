// Words of Ask: the search-with-evidence panel and its page.

import { defineMessages } from '@evidra/i18n';

export const askMessages = defineMessages(
  {
    pageTitle: 'Search your meetings',
    pageDescription: 'Every answer should lead back to evidence.',
    badge: 'Search with evidence',
    heading: 'Find where it was said.',
    intro:
      'Type what you are looking for, in Vietnamese or English. Every result is a passage from your transcripts, with the moment it was said.',
    scopeLabel: 'Source scope',
    scopes: {
      'This meeting': 'This meeting',
      'Product project': 'Product project',
      'Entire workspace': 'Entire workspace',
    },
    question: 'What are you looking for?',
    placeholder: 'e.g. ngày ra mắt sản phẩm',
    submit: 'Search transcripts',
    results: 'From your transcripts',
    matching: 'Matching passages',
    scope: (scope: string) => `Scope: ${scope}`,
    nothing: 'Nothing in the selected transcripts matches these words.',
    tryWords: 'Try the words people would have said, such as a name, a product or a date.',
    footnote: 'Searches the transcripts on this device. AI answers are not connected yet.',
  },
  {
    vi: {
      pageTitle: 'Tìm trong các cuộc họp',
      pageDescription: 'Mỗi câu trả lời đều phải dẫn về bằng chứng.',
      badge: 'Tìm kiếm có bằng chứng',
      heading: 'Tìm xem điều đó được nói ở đâu.',
      intro:
        'Gõ điều bạn cần tìm, bằng tiếng Việt hoặc tiếng Anh. Mỗi kết quả là một đoạn trong bản chép lời của bạn, kèm thời điểm được nói.',
      scopeLabel: 'Phạm vi nguồn',
      scopes: {
        'This meeting': 'Cuộc họp này',
        'Product project': 'Dự án sản phẩm',
        'Entire workspace': 'Toàn bộ không gian làm việc',
      },
      question: 'Bạn đang tìm gì?',
      placeholder: 'VD: ngày ra mắt sản phẩm',
      submit: 'Tìm trong bản chép lời',
      results: 'Từ bản chép lời của bạn',
      matching: 'Đoạn khớp',
      scope: (scope) => `Phạm vi: ${scope}`,
      nothing: 'Không có gì trong các bản chép lời đã chọn khớp với những từ này.',
      tryWords:
        'Hãy thử đúng những từ mà mọi người sẽ nói, như tên người, sản phẩm hoặc ngày tháng.',
      footnote:
        'Tìm trong các bản chép lời trên thiết bị này. Câu trả lời từ AI chưa được kết nối.',
    },
  },
);
