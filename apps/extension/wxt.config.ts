import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // Auto-imports must not touch the shared packages: a `storage` parameter in
  // @evidra/core got wxt's storage injected. (`imports: false` doesn't stop
  // the plugin in wxt 0.21.) The extension's own files import explicitly.
  // @ts-expect-error -- passed through to unimport, which supports it; wxt's type omits it
  imports: { exclude: [/[\\/]packages[\\/]/, /[\\/]node_modules[\\/]/] },
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: 'Evidra',
    description: 'Capture meetings with consent and keep the evidence behind every decision.',
    // activeTab: read the current tab's URL only when the user opens the popup
    permissions: ['activeTab', 'storage'],
    action: { default_title: 'Evidra' },
  },
});
