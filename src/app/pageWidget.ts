import ui from '@nuxt/ui/vue-plugin';
import { createApp } from 'vue';
import PageWidgetApp from './PageWidgetApp.vue';
import widgetCss from './pageWidget.css?inline';
import baseCss from './style.css?inline';

const registryKey = '__vueTweakPageWidget';
type WidgetMount = {
  host: HTMLElement;
  refresh: () => void;
  dispose: () => void;
};
type WidgetWorld = typeof globalThis & { [registryKey]?: WidgetMount };

export const mountPageWidget = () => {
  if (window !== window.top) return;
  const world = globalThis as WidgetWorld;
  const previous = world[registryKey];
  if (previous?.host.isConnected) {
    previous.refresh();
    return;
  }
  previous?.dispose();
  const host = document.createElement('vuetweak-page-widget');
  host.dataset.vuetweak = '';
  host.className = 'dark';
  host.popover = 'manual';
  const shadow = host.attachShadow({ mode: 'closed' });
  const stylesheet = new CSSStyleSheet();
  stylesheet.replaceSync(`${baseCss}\n${widgetCss}`);
  shadow.adoptedStyleSheets = [stylesheet];

  const container = document.createElement('div');
  container.className = 'dark vt-page-widget';
  container.addEventListener('keydown', (event) => event.stopPropagation());
  shadow.append(container);
  document.documentElement.append(host);
  const app = createApp(PageWidgetApp, {
    onVisibility: (isVisible: boolean) => {
      const isOpen = host.matches(':popover-open');
      if (isVisible && !isOpen && host.isConnected) host.showPopover();
      else if (!isVisible && isOpen) host.hidePopover();
    },
    onEmpty: () => {
      const current = world[registryKey];
      if (current?.host === host) current.dispose();
    },
  }).use(ui);
  const view = app.mount(container);
  const refresh = () => {
    if ('refresh' in view && typeof view.refresh === 'function') view.refresh();
  };
  const dispose = () => {
    if (world[registryKey]?.host === host) delete world[registryKey];
    app.unmount();
    host.remove();
  };
  world[registryKey] = { host, refresh, dispose };
};
