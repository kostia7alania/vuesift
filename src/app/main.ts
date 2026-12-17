import { createApp } from 'vue';
import ui from '@nuxt/ui/vue-plugin';
import App from '@/app/App.vue';
import '@/app/style.css';
import { t } from '@/shared/lib';
import { browser } from 'wxt/browser';

document.documentElement.classList.add('dark');
if (location.pathname.endsWith('/sidepanel.html'))
  document.documentElement.classList.add('inspector-panel');
document.title = t('actionTitle');
document.documentElement.lang = browser.i18n.getUILanguage();

createApp(App).use(ui).mount('#app');
