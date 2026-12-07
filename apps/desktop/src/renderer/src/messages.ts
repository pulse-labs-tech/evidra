// Words the desktop renderer says itself: why a recording or a file could not be
// used, and the activity line a finished transcript leaves. Said in the language
// in use when they happen.

import { defineMessages } from '@evidra/i18n';

export const desktopMessages = defineMessages(
  {
    file: {
      tooLarge:
        'This file is larger than 1 GB. Export only its audio (M4A or MP3) and upload that.',
      unreadable:
        'The audio in this file could not be read. Use an audio or video file such as MP3, M4A, WAV, MP4 or WebM.',
      noAudio: 'This file has no audio.',
      tooLong: 'Files longer than 4 hours are not supported yet.',
      choose: 'Choose an audio or video file to transcribe.',
      noSpeech: 'No speech was detected in this file.',
    },
    microphone: {
      blocked:
        'Microphone access is blocked. Allow Evidra in your system privacy settings, then start again.',
      notFound: 'No microphone was found.',
      inUse: 'The microphone is in use by another app or could not be opened.',
      failed: 'Recording could not start.',
      noSpeech: 'No speech was detected. Check the microphone and record again.',
    },
    nothingRecorded: 'Nothing was recorded.',
    /** the activity line of a finished transcript */
    transcribed: (upload: boolean, audio: string, took: string, factor: string) =>
      `${upload ? 'Uploaded file transcribed' : 'Transcribed'} on this device: ${audio} of audio in ${took} (PhoWhisper medium, ${factor}× real time)`,
  },
  {
    vi: {
      file: {
        tooLarge:
          'Tệp này lớn hơn 1 GB. Hãy xuất riêng phần âm thanh (M4A hoặc MP3) rồi tải phần đó lên.',
        unreadable:
          'Không đọc được âm thanh trong tệp này. Hãy dùng tệp âm thanh hoặc video như MP3, M4A, WAV, MP4 hoặc WebM.',
        noAudio: 'Tệp này không có âm thanh.',
        tooLong: 'Chưa hỗ trợ tệp dài hơn 4 giờ.',
        choose: 'Hãy chọn một tệp âm thanh hoặc video để chép lời.',
        noSpeech: 'Không phát hiện lời nói nào trong tệp này.',
      },
      microphone: {
        blocked:
          'Quyền dùng micro đang bị chặn. Hãy cho phép Evidra trong cài đặt quyền riêng tư của hệ thống, rồi bắt đầu lại.',
        notFound: 'Không tìm thấy micro.',
        inUse: 'Micro đang được ứng dụng khác dùng hoặc không mở được.',
        failed: 'Không bắt đầu ghi âm được.',
        noSpeech: 'Không phát hiện lời nói nào. Hãy kiểm tra micro rồi ghi âm lại.',
      },
      nothingRecorded: 'Không có gì được ghi lại.',
      transcribed: (upload, audio, took, factor) =>
        `${upload ? 'Đã chép lời tệp tải lên' : 'Đã chép lời'} trên thiết bị này: ${audio} âm thanh trong ${took} (PhoWhisper medium, ${factor}× thời gian thực)`,
    },
  },
);
