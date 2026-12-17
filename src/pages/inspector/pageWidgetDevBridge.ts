import type {
  PageControlRequests,
  PageControlResult,
  PageWidgetGesture,
} from './pageControlTypes';
import type { Layout, Point, Size } from './pageWidgetGeometry';

export const widgetHello = 'vuetweak:widget-ready';
export const widgetConnect = 'vuetweak:widget-port';
export const widgetFramePath = '/page-widget-frame.html';

export type WidgetFrameMessage = (
  | {
      type: 'request';
      id: number;
      request: PageControlRequests[keyof PageControlRequests];
    }
  | {
      type: 'size';
      size: Size;
      grips: Record<PageWidgetGesture, Layout | null>;
    }
  | { type: 'visible'; isVisible: boolean }
  | { type: 'offset'; mode: PageWidgetGesture; offset: Point }
  | { type: 'empty' }
) & { nonce: string };

export type WidgetHostMessage = (
  | { type: 'result'; id: number; result: PageControlResult }
  | { type: 'layout'; width: number; listHeight: number }
  | { type: 'refresh' }
) & { nonce: string };

export const getIsWidgetHello = (
  event: MessageEvent,
  frame: Window | null,
  origin: string,
  readyToken: string,
) =>
  event.isTrusted &&
  frame !== null &&
  event.source === frame &&
  event.origin === origin &&
  event.data?.type === widgetHello &&
  event.data?.readyToken === readyToken;

export const getIsWidgetConnect = (
  event: MessageEvent,
  parent: Window,
  origin: string,
  nonce: string,
) =>
  event.isTrusted &&
  event.source === parent &&
  event.origin === origin &&
  event.data?.type === widgetConnect &&
  event.data?.nonce === nonce &&
  event.ports.length === 1;

export const getIsWidgetPortMessage = (event: MessageEvent, nonce: string) =>
  event.isTrusted && event.data?.nonce === nonce;

export const getWidgetGripRect = (
  grip: Layout | null,
  bounds: Size,
): Layout | null => {
  if (!grip) return null;
  const { left, top, width, height } = grip;
  if (![left, top, width, height].every(Number.isFinite)) return null;
  const x = Math.max(0, left);
  const y = Math.max(0, top);
  const clippedWidth = Math.min(bounds.width, left + width) - x;
  const clippedHeight = Math.min(bounds.height, top + height) - y;
  return clippedWidth > 0 && clippedHeight > 0
    ? { left: x, top: y, width: clippedWidth, height: clippedHeight }
    : null;
};
