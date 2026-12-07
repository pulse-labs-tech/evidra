// Display formatting. Pure functions; `now` is injectable so tests are stable.

/** 154 → "02:34" */
export const formatTime = (totalSeconds: number) => {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const time = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Today, 9:00 AM" · "Yesterday, 2:00 PM" · "Nov 25, 3:30 PM" */
export const formatMeetingDate = (iso: string, now = new Date()) => {
  const d = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (days === 0) return `Today, ${time(d)}`;
  if (days === 1) return `Yesterday, ${time(d)}`;
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time(d)}`;
};

/** 42 → "42 min" · 60 → "1 h" · 160 → "2 h 40 min" */
export const formatDuration = (totalMinutes: number) => {
  const m = Math.max(0, Math.round(totalMinutes));
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
};

/** "Tuesday, December 1" */
export const todayLabel = (now = new Date()) =>
  now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/** "Good morning" / "Good afternoon" / "Good evening" for the local hour. */
export const greeting = (now = new Date()) => {
  const hour = now.getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};

/** The platform's shortcut modifier label: "⌘" on Apple devices, "Ctrl" elsewhere. */
export const modKey = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl';

export const firstName = (fullName: string) => fullName.trim().split(/\s+/)[0] ?? fullName;
