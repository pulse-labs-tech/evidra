import type { DesktopApi } from '../../shared/api';

declare global {
  interface Window {
    /** exposed by the preload (src/preload/index.ts) */
    evidra: DesktopApi;
  }
}
