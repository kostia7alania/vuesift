export type ValueKind = 'json' | 'undefined';
export type StateScope = 'props' | 'data' | 'setup' | 'computed';

export type StateValue = {
  kind: ValueKind;
  text: string;
};

export type StateField = {
  key: string;
  kind?: ValueKind;
  text: string;
  preview: string;
  editable: boolean;
  isLossless?: boolean;
};

export type StateSection = {
  name: StateScope;
  fields: StateField[];
  truncated?: boolean;
};

export type ComponentSummary = {
  id: string;
  parentId: string | null;
  depth: number;
  name: string;
  version: string;
};

export type ComponentDetail = {
  id: string;
  name: string;
  sections: StateSection[];
};

export type InspectionFrame = {
  frameId: number;
  parentFrameId: number;
  url: string;
  documentId?: string;
  token?: string;
  components: ComponentSummary[];
  pinScope?: string;
  truncated?: boolean;
  error?: string;
};

export type ComponentSelection = {
  frameId: number;
  token?: string;
  id: string;
};

export type InspectorTarget = {
  requestId: string;
  tabId: number;
  windowId: number;
  frameId: number;
  documentId: string;
  componentId?: string;
  token?: string;
};

export type EditPresentation = 'inline' | 'modal' | 'quick';

export type EditTarget = {
  frame: InspectionFrame;
  id: string;
  scope: StateScope;
  field: StateField;
  presentation: EditPresentation;
};

export type UndoChange = {
  frame: InspectionFrame;
  id: string;
  scope: StateScope;
  key: string;
  before: StateValue;
  after: StateValue;
};

export type DevtoolsAttachment = {
  version: string;
  requested: boolean;
  alreadyRegistered: boolean;
  limited: boolean;
  events: string[];
};

export type ComponentRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type InspectionRequests = {
  scan: { op: 'scan' };
  detail: { op: 'detail'; id: string };
  fields: {
    op: 'fields';
    id: string;
    fields: { scope: StateScope; key: string }[];
  };
  attach: { op: 'attach'; id: string };
  bounds: { op: 'bounds'; id: string };
  exposeConsole: { op: 'exposeConsole'; id: string };
  releaseConsole: { op: 'releaseConsole' };
  set: {
    op: 'set';
    id: string;
    scope: StateScope;
    key: string;
    kind: ValueKind;
    text: string;
    expected: StateValue;
    expectedUrl?: string;
  };
};

export type InspectionResults = {
  scan: {
    ok: true;
    token: string;
    url: string;
    components: ComponentSummary[];
    truncated: boolean;
  };
  detail: { ok: true; component: ComponentDetail };
  fields: { ok: true; component: ComponentDetail };
  attach: { ok: true; attachment: DevtoolsAttachment };
  bounds: { ok: true; rects: ComponentRect[] };
  exposeConsole: { ok: true; name: string };
  releaseConsole: { ok: true; released: boolean };
  set: {
    ok: true;
    applied: boolean;
    before: StateValue;
    after: StateValue;
    component: ComponentDetail;
  };
};

export type InspectionRequest = InspectionRequests[keyof InspectionRequests] & {
  token?: string;
};
export type InspectionResult =
  InspectionResults[keyof InspectionResults] | { ok: false; error: string };
