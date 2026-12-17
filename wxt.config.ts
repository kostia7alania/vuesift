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
  vite: ({ command }) => ({
    define: { 'import.meta.dev': command === 'serve' },
    plugins: [
      ui({
        root: fileURLToPath(new URL('.', import.meta.url)),
        router: false,
        colorMode: false,
        autoImport: false,
        components: false,
        dts: false,
        theme: { prefix: 'tw' },
        ui: {
          colors: { primary: 'emerald', neutral: 'slate' },
          button: {
            slots: {
              base: 'tw:min-h-6 tw:min-w-6 tw:cursor-pointer tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-primary',
            },
          },
          checkbox: {
            slots: {
              root: 'tw:min-h-6 tw:cursor-pointer tw:items-center tw:has-disabled:cursor-not-allowed',
              container: 'tw:min-h-6',
              base: 'tw:relative tw:grid tw:min-h-6 tw:min-w-6 tw:cursor-pointer tw:place-items-center tw:ring-0 tw:before:pointer-events-none tw:before:absolute tw:before:inset-1 tw:before:rounded-sm tw:before:border tw:before:border-accented tw:disabled:cursor-not-allowed tw:focus-visible:outline-primary',
              indicator: 'tw:relative tw:size-4 tw:rounded-sm',
              label: 'tw:cursor-pointer',
            },
          },
          input: { slots: { base: 'tw:cursor-text' } },
          textarea: { slots: { base: 'tw:cursor-text' } },
          select: {
            slots: {
              base: 'tw:min-h-6 tw:cursor-pointer',
              item: 'tw:cursor-pointer tw:data-disabled:cursor-not-allowed',
            },
          },
          tooltip: {
            slots: {
              content:
                'tw:z-[110] tw:max-w-80 tw:h-auto tw:whitespace-normal tw:wrap-anywhere tw:text-xs',
            },
          },
        },
        icon: { clientBundle: { scan: true } },
      }),
    ],
  }),
  webExt: { disabled: true },
  hooks: {
    'entrypoints:resolved': ({ config }, entrypoints) => {
      if (config.command === 'serve') return;
      const frame = entrypoints.find(
        ({ name }) => name === 'page-widget-frame',
      );
      if (frame) frame.skipped = true;
    },
  },
  manifest: ({ command }) => ({
    ...(command === 'serve' && {
      web_accessible_resources: [
        {
          resources: ['page-widget-frame.html'],
          matches: ['http://*/*', 'https://*/*'],
        },
      ],
    }),
    name: '__MSG_appName__',
    short_name: 'VueTweak',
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
  }),
});
