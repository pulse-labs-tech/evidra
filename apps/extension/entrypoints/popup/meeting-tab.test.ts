import { describe, expect, it, vi } from 'vitest';

vi.mock('wxt/browser', () => ({ browser: {} }));
const { detectMeetingApp } = await import('./meeting-tab');

describe('detectMeetingApp', () => {
  it.each([
    ['https://meet.google.com/abc-defg-hij', 'Google Meet'],
    ['https://meet.google.com/abc-defg-hij?authuser=1', 'Google Meet'],
    ['https://us02web.zoom.us/wc/123456789/join', 'Zoom'],
    ['https://zoom.us/j/123456789', 'Zoom'],
    ['https://teams.microsoft.com/l/meetup-join/19%3ameeting', 'Microsoft Teams'],
  ])('recognises %s', (url, app) => {
    expect(detectMeetingApp(url)).toBe(app);
  });

  it.each([
    'https://meet.google.com/',
    'https://meet.google.com/landing',
    'https://zoom.us/pricing',
    'https://example.com/meet.google.com/abc-defg-hij',
    undefined,
  ])('ignores %s', (url) => {
    expect(detectMeetingApp(url)).toBeNull();
  });
});
