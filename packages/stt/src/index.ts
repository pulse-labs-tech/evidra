// @evidra/stt — on-device speech-to-text for the desktop app
// (Node/Electron only): pinned models and decode settings, the verified
// model download, WAV helpers, and the types of the whisper.cpp v1.9.1 N-API
// addon in native/ (built with `pnpm --filter @evidra/stt build:native`).

export * from './audio-filter';
export * from './cpu';
export * from './cut-lines';
export * from './memory';
export * from './download-error';
export * from './guard';
export * from './model-store';
export * from './models';
export * from './multilingual';
export * from './native';
export * from './redecode';
export * from './wav';
