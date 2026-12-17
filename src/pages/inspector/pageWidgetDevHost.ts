import { browser } from 'wxt/browser';
import {
  PAGE_CONTROL_CHANNEL,
  type PageControlResult,
} from './pageControlTypes';
import {
  getPageWidgetPosition,
  getPageWidgetWidth,
  getResizedPageWidget,
  type Point,
  type Size,
  viewportMargin,
} from './pageWidgetGeometry';
import {
  getIsWidgetHello,
  getIsWidgetPortMessage,
  widgetConnect,
  widgetFramePath,
  type WidgetFrameMessage,
  type WidgetHostMessage,
} from './pageWidgetDevBridge';

const registryKey = '__vueTweakPageWidget';
type WidgetMount = {
  host: HTMLElement;
  refresh: () => void;
  dispose: () => void;
};
type WidgetWorld = typeof globalThis & { [registryKey]?: WidgetMount };

export const mountPageWidgetDevHost = () => {
  if (window !== window.top) return;
  const world = globalThis as WidgetWorld;
  const previous = world[registryKey];
  if (previous?.host.isConnected) {
    previous.refresh();
    return;
  }
  previous?.dispose();

  const randomToken = () =>
    Array.from(crypto.getRandomValues(new Uint32Array(4)), (word) =>
      word.toString(16).padStart(8, '0'),
    ).join('');
  const nonce = randomToken();
  const readyToken = randomToken();
  const origin = browser.runtime.getURL('/').slice(0, -1);
  const host = document.createElement('vuetweak-page-widget');
  host.dataset.vuetweak = '';
  host.popover = 'manual';
  const shadow = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  // A blanket reset on the popover host blocks iframe hit testing in Chrome.
  sheet.replaceSync(`
    :host {
      box-sizing: border-box !important;
      margin: 0 !important;
      padding: 0 !important;
      border: 0 !important;
      background: transparent !important;
      position: fixed !important;
      inset: var(--vt-widget-inset, auto 12px 12px auto) !important;
      width: var(--vt-widget-width, 288px) !important;
      height: var(--vt-widget-height, 1px) !important;
      visibility: var(--vt-widget-visibility, hidden) !important;
    }
    :host::backdrop { background: transparent; pointer-events: none; }
    iframe { display: block; border: 0; width: 100%; height: 100%; color-scheme: dark; }
  `);
  shadow.adoptedStyleSheets = [sheet];
  const iframe = document.createElement('iframe');
  iframe.title = browser.i18n.getMessage('pageControlsTitle') || 'VueTweak';
  let port: MessagePort | undefined;
  let preferredWidth = 288;
  let size: Size = { width: preferredWidth, height: 1 };
  let position: Point | undefined;
  const viewport = (): Size => ({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const send = (message: WidgetHostMessage) => port?.postMessage(message);
  const refresh = () => send({ type: 'refresh', nonce });
  const setGeometry = () => {
    const bounds = viewport();
    const width = Math.min(
      size.width,
      Math.max(1, bounds.width - 2 * viewportMargin),
    );
    const height = Math.min(
      size.height,
      Math.max(1, bounds.height - 2 * viewportMargin),
    );
    host.style.setProperty('--vt-widget-width', `${width}px`);
    host.style.setProperty('--vt-widget-height', `${height}px`);
    if (!position) return;
    position = getPageWidgetPosition({ ...position, width, height }, bounds);
    host.style.setProperty(
      '--vt-widget-inset',
      `${position.top}px auto auto ${position.left}px`,
    );
  };
  const sendLayout = () => {
    const { width, height } = viewport();
    send({
      type: 'layout',
      nonce,
      width: getPageWidgetWidth(preferredWidth, width),
      listHeight: Math.max(
        0,
        Math.min(360, Math.floor(height * 0.65), height - 100),
      ),
    });
  };
  const resize = () => {
    setGeometry();
    sendLayout();
  };
  const observer = new MutationObserver(() => {
    if (!host.isConnected) dispose();
  });
  const hide = () => host.style.setProperty('--vt-widget-visibility', 'hidden');
  const pageHide = (event: PageTransitionEvent) => {
    if (!event.persisted) dispose();
  };
  const dispose = () => {
    if (world[registryKey]?.host === host) delete world[registryKey];
    window.removeEventListener('message', connect);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pagehide', pageHide);
    observer.disconnect();
    port?.close();
    port = undefined;
    host.remove();
  };
  const connect = (event: MessageEvent) => {
    const frame = iframe.contentWindow;
    if (!frame || !getIsWidgetHello(event, frame, origin, readyToken)) return;
    port?.close();
    const channel = new MessageChannel();
    const currentPort = channel.port1;
    let lastId = 0;
    port = currentPort;
    currentPort.onmessage = async (
      messageEvent: MessageEvent<WidgetFrameMessage>,
    ) => {
      if (port !== currentPort || !getIsWidgetPortMessage(messageEvent, nonce))
        return;
      if (!browser.runtime.id || !host.isConnected) {
        dispose();
        return;
      }
      const message = messageEvent.data;
      switch (message.type) {
        case 'visible':
          host.style.setProperty(
            '--vt-widget-visibility',
            message.isVisible ? 'visible' : 'hidden',
          );
          break;
        case 'empty':
          dispose();
          break;
        case 'size':
          if (
            Number.isFinite(message.size?.width) &&
            Number.isFinite(message.size?.height)
          ) {
            size = {
              width: Math.max(1, Math.ceil(message.size.width)),
              height: Math.max(1, Math.ceil(message.size.height)),
            };
            setGeometry();
          }
          break;
        case 'offset': {
          const { left, top } = message.offset;
          if (!Number.isFinite(left) || !Number.isFinite(top)) return;
          const layout = host.getBoundingClientRect();
          if (message.mode === 'resize') {
            const next = getResizedPageWidget(layout, left, viewport());
            preferredWidth = next.width;
            size.width = next.width;
            position = next;
            sendLayout();
          } else if (message.mode === 'move') {
            position = { left: layout.left + left, top: layout.top + top };
          }
          setGeometry();
          break;
        }
        case 'request': {
          const { id, request } = message;
          if (
            !Number.isSafeInteger(id) ||
            id <= lastId ||
            !['read', 'write', 'remove'].includes(request?.op)
          )
            return;
          lastId = id;
          let result: PageControlResult;
          try {
            result = (await browser.runtime.sendMessage({
              ...request,
              channel: PAGE_CONTROL_CHANNEL,
            })) ?? { ok: false, error: 'Page controls are unavailable.' };
          } catch (error) {
            result = {
              ok: false,
              error: error instanceof Error ? error.message : String(error),
            };
          }
          if (port === currentPort && host.isConnected)
            send({ type: 'result', nonce, id, result });
          break;
        }
      }
    };
    frame.postMessage({ type: widgetConnect, nonce }, origin, [channel.port2]);
    sendLayout();
  };

  window.addEventListener('message', connect);
  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', pageHide);
  iframe.src = `${browser.runtime.getURL(widgetFramePath)}#${readyToken}.${nonce}`;
  iframe.addEventListener('load', () => {
    if (!port) hide();
  });
  shadow.append(iframe);
  document.documentElement.append(host);
  observer.observe(document, { childList: true });
  observer.observe(document.documentElement, { childList: true });
  world[registryKey] = { host, refresh, dispose };
  host.showPopover();
  setGeometry();
};
