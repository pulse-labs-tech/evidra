// Capture preferences, synced across the user's browsers.

import { useEffect, useState } from 'react';
import { storage } from 'wxt/utils/storage';

export type CaptureSettings = {
  mic: boolean;
  tabAudio: boolean;
  language: 'auto' | 'vi' | 'en';
  workflow: 'General meeting' | 'Transcript only' | 'Product sync';
};

const settingsItem = storage.defineItem<CaptureSettings>('sync:capture-settings', {
  fallback: { mic: true, tabAudio: true, language: 'auto', workflow: 'General meeting' },
});

export function useCaptureSettings() {
  const [settings, setSettings] = useState<CaptureSettings | null>(null);
  useEffect(() => {
    void settingsItem.getValue().then(setSettings);
    return settingsItem.watch((next) => setSettings(next));
  }, []);
  const update = (patch: Partial<CaptureSettings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    void settingsItem.setValue(next);
  };
  return { settings, update };
}
