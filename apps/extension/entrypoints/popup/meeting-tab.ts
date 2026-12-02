// Which meeting (if any) is open in the active tab. Reads the URL through the
// activeTab grant the browser gives when the user opens the popup.

import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

export type MeetingApp = 'Google Meet' | 'Zoom' | 'Microsoft Teams';

const APPS: [RegExp, MeetingApp][] = [
  [/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/, 'Google Meet'],
  [/^https:\/\/([\w-]+\.)?zoom\.us\/(wc|j)\//, 'Zoom'],
  [/^https:\/\/teams\.(microsoft|live)\.com\//, 'Microsoft Teams'],
];

export const detectMeetingApp = (url: string | undefined): MeetingApp | null =>
  APPS.find(([pattern]) => url && pattern.test(url))?.[1] ?? null;

export function useMeetingTab() {
  const [tab, setTab] = useState<{ app: MeetingApp | null; url?: string; title?: string } | null>(
    null,
  );
  useEffect(() => {
    void browser.tabs
      .query({ active: true, currentWindow: true })
      .then(([active]) =>
        setTab({ app: detectMeetingApp(active?.url), url: active?.url, title: active?.title }),
      );
  }, []);
  return tab;
}
