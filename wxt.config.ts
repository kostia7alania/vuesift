import { defineConfig } from 'wxt';
import ui from '@nuxt/ui/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-vue'],
  imports: false,
  alias: {
    '#build/ui': fileURLToPath(
      new URL('./node_modules/.nuxt-ui/ui', import.meta.url),
    ),
  },
  vite: () => ({
    plugins: [
      ui({
        root: fileURLToPath(new URL('.', import.meta.url)),
        router: false,
        colorMode: false,
        autoImport: false,
        components: false,
        dts: false,
        theme: { prefix: 'tw' },
        ui: { colors: { primary: 'emerald', neutral: 'slate' } },
        icon: { clientBundle: { scan: true } },
      }),
    ],
  }),
  webExt: { disabled: true },
  manifest: {
    name: '__MSG_appName__',
    short_name: 'VueSift',
    description: '__MSG_appDescription__',
    default_locale: 'en',
    minimum_chrome_version: '116',
    permissions: [
      'activeTab',
      'scripting',
      'webNavigation',
      'sidePanel',
      'storage',
    ],
    optional_host_permissions: ['http://*/*', 'https://*/*'],
    icons: {
      16: 'icons/16.png',
      32: 'icons/32.png',
      48: 'icons/48.png',
      128: 'icons/128.png',
    },
    action: {
      default_title: '__MSG_actionTitle__',
      default_icon: { 16: 'icons/16.png', 32: 'icons/32.png' },
    },
  },
});
