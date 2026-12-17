export { default as InspectorPage } from './ui/InspectorPage.vue';
export { default as PageControls } from './ui/PageControls.vue';
export type {
  PageControlRequests,
  PageControlResults,
  PageControlResult,
  PageControlTransport,
  PageWidgetLayout,
} from './pageControlTypes';
export {
  getIsWidgetConnect,
  getIsWidgetPortMessage,
  widgetHello,
  type WidgetFrameMessage,
  type WidgetHostMessage,
} from './pageWidgetDevBridge';
