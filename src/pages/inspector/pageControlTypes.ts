import type { StateField, StateScope, StateValue } from './types';

export const PAGE_CONTROL_CHANNEL = 'vuetweak.page-controls.v1';

export type PageControlBinding = {
  frameId: number;
  documentId: string;
  token: string;
  componentId: string;
};

export type PageControlDefinition = {
  id: string;
  target: string;
  scope: StateScope;
  key: string;
  binding: PageControlBinding;
  route?: string;
};

export type PageControlSnapshot = {
  control: PageControlDefinition;
  componentName: string;
  field: StateField;
};

export type PageControlRequests = {
  read: { op: 'read' };
  write: {
    op: 'write';
    controlId: string;
    binding: PageControlBinding;
    expected: StateValue;
    value: StateValue;
  };
  remove: { op: 'remove'; controlId: string };
};

export type PageControlResults = {
  read: { ok: true; rows: PageControlSnapshot[]; total: number };
  write: {
    ok: true;
    row: PageControlSnapshot;
    before: StateValue;
    after: StateValue;
    applied: boolean;
  };
  remove: { ok: true };
};

export type PageControlMessage =
  PageControlRequests[keyof PageControlRequests] & {
    channel: typeof PAGE_CONTROL_CHANNEL;
  };

export type PageControlResult =
  PageControlResults[keyof PageControlResults] | { ok: false; error: string };

export type PageControlTransport = <
  Operation extends keyof PageControlRequests,
>(
  request: PageControlRequests[Operation],
) => Promise<PageControlResults[Operation]>;

export type PageWidgetGesture = 'move' | 'resize';

export type PageWidgetLayout = {
  width: number;
  offset: (
    mode: PageWidgetGesture,
    offset: { left: number; top: number },
  ) => void;
};
