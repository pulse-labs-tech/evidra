// @evidra/workspace — the meeting workspace (routes, screens, data hooks,
// capture lifecycle), shared by the web app and the desktop renderer.

export { createCaptureMachine, unavailableProcessing } from './capture/capture-machine';
export type {
  CaptureMethod,
  CaptureRecorder,
  ProcessMeeting,
  ProcessResult,
} from './capture/capture-machine';
export { defaultProfile, untitledMeeting } from './defaults';
export { downloadFile } from './platform';
export { createBrowserNotifier } from './shell/browser-notifier';
export type {
  NotifyPermission,
  SpeechModel,
  SpeechModelDownload,
  SpeechModelFailureReason,
  SpeechModelStatus,
  StorageEncryption,
  SystemNotice,
  SystemNotifier,
  WorkspacePlatform,
  WorkspaceServices,
} from './platform';
export { createWorkspaceRouter, WorkspaceApp } from './router';
export type { WorkspaceRouter } from './router';
export { offerSampleMeeting } from './sample';
