import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script';

export default defineUnlistedScript(async () => {
  const { mountPageWidget } = await import('@/app/pageWidget');
  mountPageWidget();
});
