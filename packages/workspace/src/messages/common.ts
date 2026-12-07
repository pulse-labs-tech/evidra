// Words that more than one screen uses. A word that belongs to one screen
// lives with that screen's messages.

import { defineMessages } from '@evidra/i18n';
import { RECORDED_TAG, SAMPLE_TAG, UNIDENTIFIED_SPEAKER, UPLOADED_TAG } from '@evidra/core';

export const commonMessages = defineMessages(
  {
    cancel: 'Cancel',
    close: 'Close',
    back: 'Back',
    save: 'Save',
    /** the title of a meeting its owner did not name */
    untitledMeeting: 'Untitled meeting',
    /** a meeting with no title yet, said of one in progress */
    yourMeeting: 'Your meeting',
    /** the profile a new workspace starts with, until its owner renames it */
    defaultName: 'You',
    defaultWorkspace: 'My workspace',
    participants: (count: number) => (count === 1 ? '1 participant' : `${count} participants`),
    /** where a meeting came from; a project name is the person's own and stays as it is */
    tag: (tag: string) => tag,
    /** a speaker's name; the one the app cannot identify is written for the reader */
    speaker: (name: string) => name,
  },
  {
    vi: {
      cancel: 'Hủy',
      close: 'Đóng',
      back: 'Quay lại',
      save: 'Lưu',
      untitledMeeting: 'Cuộc họp chưa đặt tên',
      yourMeeting: 'Cuộc họp của bạn',
      defaultName: 'Bạn',
      defaultWorkspace: 'Không gian của tôi',
      participants: (count) => `${count} người tham gia`,
      tag: (tag) =>
        tag === RECORDED_TAG
          ? 'Ghi âm'
          : tag === UPLOADED_TAG
            ? 'Tệp tải lên'
            : tag === SAMPLE_TAG
              ? 'Mẫu'
              : tag,
      speaker: (name) => (name === UNIDENTIFIED_SPEAKER ? 'Người nói' : name),
    },
  },
);
