// Applies the saved theme before React mounts (the CSP forbids inline scripts).
try {
  const saved = localStorage.getItem('evidra.theme');
  const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.className = dark ? 'scheme-dark' : 'scheme-light';
} catch {
  // storage unavailable: the app applies the OS theme once mounted
}
