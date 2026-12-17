import ui from '@nuxt/ui/vue-plugin';
import { createApp, reactive } from 'vue';
import {
  getIsWidgetConnect,
  getIsWidgetPortMessage,
  widgetHello,
  type PageControlRequests,
  type PageControlResults,
  type PageControlResult,
  type PageControlTransport,
  type PageWidgetLayout,
  type WidgetFrameMessage,
  type WidgetHostMessage,
} from '@/pages/inspector';
import { t } from '@/shared/lib';
import PageWidgetApp from './PageWidgetApp.vue';
import './style.css';
import './pageWidgetDevFrame.css';

const start = () => {
  const parent = window.parent;
  const origin = window.location.ancestorOrigins[0];
  const [readyToken, nonce] = location.hash.slice(1).split('.');
  const container = document.getElementById('app');
  if (
    parent === window ||
    !origin ||
    !readyToken ||
    !nonce ||
    !/^[a-f0-9]{32}$/.test(readyToken) ||
    !/^[a-f0-9]{32}$/.test(nonce) ||
    !container
  )
    return;

  let stop: (() => void) | undefined;
  const connect = (event: MessageEvent) => {
    if (!getIsWidgetConnect(event, parent, origin, nonce)) return;
    const port = event.ports[0];
    if (!port) return;
    window.removeEventListener('message', connect);
    const post = (message: WidgetFrameMessage) => port.postMessage(message);
    const pending = new Map<number, (result: PageControlResult) => void>();
    let sequence = 0;
    let isVisible = false;
    const transport: PageControlTransport = async <
      Operation extends keyof PageControlRequests,
    >(
      request: PageControlRequests[Operation],
    ) => {
      const id = ++sequence;
      const result = await new Promise<PageControlResult>((resolve) => {
        pending.set(id, resolve);
        post({ type: 'request', nonce, id, request });
      });
      if (!result.ok) throw new Error(result.error);
      return result as PageControlResults[Operation];
    };
    const layout: PageWidgetLayout = reactive({
      width: 288,
      offset: (mode, offset) => post({ type: 'offset', nonce, mode, offset }),
    });
    const reportSize = () => {
      if (!isVisible) return;
      const { width, height } = container.getBoundingClientRect();
      post({ type: 'size', nonce, size: { width, height } });
    };
    const app = createApp(PageWidgetApp, {
      transport,
      layout,
      onVisibility: (visible: boolean) => {
        isVisible = visible;
        reportSize();
        post({ type: 'visible', nonce, isVisible });
      },
      onEmpty: () => post({ type: 'empty', nonce }),
    }).use(ui);
    const view = app.mount(container);
    const observer = new ResizeObserver(reportSize);
    observer.observe(container);
    port.onmessage = (messageEvent: MessageEvent<WidgetHostMessage>) => {
      if (!getIsWidgetPortMessage(messageEvent, nonce)) return;
      const message = messageEvent.data;
      if (message.type === 'layout') {
        layout.width = message.width;
        container.style.setProperty(
          '--vt-widget-list-height',
          `${message.listHeight}px`,
        );
      } else if (message.type === 'refresh') {
        if ('refresh' in view && typeof view.refresh === 'function')
          view.refresh();
      } else if (message.type === 'result') {
        const resolve = pending.get(message.id);
        pending.delete(message.id);
        resolve?.(message.result);
      }
    };
    stop = () => {
      observer.disconnect();
      app.unmount();
      port.close();
      for (const resolve of pending.values())
        resolve({ ok: false, error: t('pageControlsUnavailable') });
      pending.clear();
    };
  };
  window.addEventListener('message', connect);
  parent.postMessage({ type: widgetHello, readyToken }, origin);

  const dispose = () => {
    window.removeEventListener('message', connect);
    stop?.();
    stop = undefined;
  };
  import.meta.hot?.dispose(dispose);
};

start();
