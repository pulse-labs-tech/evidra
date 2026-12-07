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
    // the toolbar and store name the extension in the browser's language (public/_locales)
    default_locale: 'en',
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    // activeTab: read the current tab's URL only when the user opens the popup
    permissions: ['activeTab'],
    // the toolbar button; `icons` (16–128) is filled in from public/icon/ by wxt
    action: {
      default_title: '__MSG_extName__',
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
        128: 'icon/128.png',
      },
    },
  },
});
