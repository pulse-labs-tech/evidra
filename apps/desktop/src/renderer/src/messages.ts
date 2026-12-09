// Words the desktop renderer says itself: why a recording or a file could not be
// used, and the activity line a finished transcript leaves. Said in the language
// in use when they happen.

import { defineMessages } from '@evidra/i18n';

/** "Tiếng Anh" inside a sentence: the name of a language in Vietnamese starts a lower-case word. */
const lowerFirst = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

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
    /** why a transcription did not finish (main sends a code; the detail is technical and untranslated) */
    transcribeFailed: {
      modelMissing: 'Download the speech model in Settings to transcribe on this device.',
      recordingMissing: 'This recording is no longer available.',
      cancelled: 'Transcription was cancelled.',
      cpuUnsupported: (detail: string) =>
        `This processor lacks instructions that on-device transcription needs${detail ? ` (${detail})` : ''}: AVX2, FMA, F16C and BMI2 (Intel Core 4th generation, AMD Ryzen or newer). In a virtual machine, turn on host-CPU passthrough.`,
      outOfMemory: (detail: string) =>
        `Transcription could not get the memory it needs${detail ? ` (${detail})` : ''}. It needs about 2 GB free, more for a long recording: close other apps, or give this computer or virtual machine more memory, then try again.`,
      crashed: (detail: string) =>
        `The transcription process stopped unexpectedly (${detail}). Try again.`,
      failed: (detail: string) =>
        detail ? `Transcription failed: ${detail}` : 'Transcription failed. Try again.',
    },
    /** the activity line of a finished transcript */
    transcribed: (upload: boolean, audio: string, took: string, factor: string) =>
      `${upload ? 'Uploaded file transcribed' : 'Transcribed'} on this device: ${audio} of audio in ${took} (Evidra Voice, ${factor}× real time)`,
    /** stretches the engine first filled with text that was not said, then heard again and transcribed */
    recovered: (length: string) =>
      `${length} of audio the engine had first filled with text that was not in the recording was listened to again and transcribed.`,
    /** a stretch heard in a language other than the meeting's main one, and transcribed in it */
    otherLanguage: (language: string, length: string) =>
      `${length} of audio was heard in ${language} and transcribed in ${language}.`,
    /** a stretch the engine filled with text that was not said, left out of the transcript */
    suppressed: (length: string) =>
      `${length} of audio could not be transcribed reliably and was left out: the engine had only produced text that was not in the recording.`,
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
      transcribeFailed: {
        modelMissing:
          'Hãy tải mô hình nhận dạng giọng nói trong Cài đặt để chép lời trên thiết bị này.',
        recordingMissing: 'Bản ghi này không còn nữa.',
        cancelled: 'Đã hủy chép lời.',
        cpuUnsupported: (detail) =>
          `Bộ xử lý này thiếu các lệnh mà việc chép lời trên thiết bị cần${detail ? ` (${detail})` : ''}: AVX2, FMA, F16C và BMI2 (Intel Core thế hệ 4, AMD Ryzen hoặc mới hơn). Trong máy ảo, hãy chuyển thẳng CPU của máy chủ (host-CPU passthrough).`,
        outOfMemory: (detail) =>
          `Chép lời không lấy được bộ nhớ cần thiết${detail ? ` (${detail})` : ''}. Cần khoảng 2 GB trống, bản ghi dài cần nhiều hơn: hãy đóng bớt ứng dụng khác, hoặc cấp thêm bộ nhớ cho máy (máy ảo), rồi thử lại.`,
        crashed: (detail) => `Tiến trình chép lời dừng đột ngột (${detail}). Hãy thử lại.`,
        failed: (detail) =>
          detail
            ? `Chép lời không thành công: ${detail}`
            : 'Chép lời không thành công. Hãy thử lại.',
      },
      transcribed: (upload, audio, took, factor) =>
        `${upload ? 'Đã chép lời tệp tải lên' : 'Đã chép lời'} trên thiết bị này: ${audio} âm thanh trong ${took} (Evidra Voice, ${factor}× thời gian thực)`,
      recovered: (length) =>
        `${length} âm thanh mà engine ban đầu chỉ tạo ra chữ không có trong bản ghi đã được nghe lại và chép được.`,
      otherLanguage: (language, length) =>
        `${length} âm thanh được nghe là ${lowerFirst(language)} và được chép lời bằng ${lowerFirst(language)}.`,
      suppressed: (length) =>
        `${length} âm thanh chưa chép được đáng tin nên đã được bỏ qua: engine chỉ tạo ra chữ không có trong bản ghi.`,
    },
  },
);
