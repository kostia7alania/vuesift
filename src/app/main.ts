import ui from '@nuxt/ui/vue-plugin';
import { createApp, watchEffect } from 'vue';
import App from '@/app/App.vue';
import '@/app/style.css';
import { connectLocale, getLocaleLanguage, t } from '@/shared/lib';

document.documentElement.classList.add('dark');
if (location.pathname.endsWith('/sidepanel.html'))
  document.documentElement.classList.add('inspector-panel');

const start = async () => {
  await connectLocale().ready;
  watchEffect(() => {
    document.documentElement.lang = getLocaleLanguage();
    document.title = t('actionTitle');
  });
  createApp(App).use(ui).mount('#app');
};

void start();
