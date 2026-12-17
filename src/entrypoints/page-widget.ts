import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script';

export default defineUnlistedScript(async () => {
  if (import.meta.env.COMMAND === 'serve') {
    const { mountPageWidgetDevHost } = await import(
      '@/pages/inspector/pageWidgetDevHost'
    );
    mountPageWidgetDevHost();
  } else {
    const { mountPageWidget } = await import('@/app/pageWidget');
    mountPageWidget();
  }
});
