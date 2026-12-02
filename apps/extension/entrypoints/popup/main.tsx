import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Popup } from './popup';
import './style.css';

// follow the browser's theme; the popup has no theme toggle of its own
const dark = matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.className = dark ? 'scheme-dark' : 'scheme-light';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
);
