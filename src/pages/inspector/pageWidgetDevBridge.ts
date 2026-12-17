import type {
  PageControlRequests,
  PageControlResult,
  PageWidgetGesture,
} from './pageControlTypes';
import type { Point, Size } from './pageWidgetGeometry';

export const widgetHello = 'vuetweak:widget-ready';
export const widgetConnect = 'vuetweak:widget-port';
export const widgetFramePath = '/page-widget-frame.html';

export type WidgetFrameMessage = (
  | {
      type: 'request';
      id: number;
      request: PageControlRequests[keyof PageControlRequests];
    }
  | { type: 'size'; size: Size }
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
