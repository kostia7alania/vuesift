import type { InspectionFrame, StateField, StateScope } from './types';

export const getQuickStateValue = (field: StateField) => {
  if (field.kind !== 'json' || field.isLossless === false) return null;
  switch (field.text.trim()) {
    case 'true':
      return true;
    case 'false':
      return false;
    case '0':
      return 0;
    case '1':
      return 1;
    default:
      return null;
  }
};

export type StateTreeItem = {
  label: string;
  path: string;
  text: string;
  valueClass?: string;
  clipboardValue: ClipboardValue;
  children?: StateTreeItem[];
  field?: StateField;
  booleanValue?: boolean;
};

type ClipboardValue = { isPreview: boolean } & (
  | { snapshot: unknown }
  | { text: string }
);

export const getClipboardValueText = ({ clipboardValue }: StateTreeItem) =>
  'text' in clipboardValue
    ? clipboardValue.text
    : JSON.stringify(clipboardValue.snapshot);

const valueClasses: Partial<Record<string, string>> = {
  string: 'tw:text-success',
  number: 'tw:text-info',
  boolean: 'tw:text-warning',
  literal: 'tw:text-warning',
};

const getChildPath = (parent: string, key: string, isArray = false) => {
  if (isArray) return `${parent}[${key}]`;
  if (/^[$_a-z][$_a-z\d]*$/i.test(key)) return `${parent}.${key}`;
  return `${parent}[${JSON.stringify(key)}]`;
};

const getValueItem = (
  label: string,
  path: string,
  value: unknown,
  isPreview: boolean,
): StateTreeItem => {
  const clipboardValue = { snapshot: value, isPreview };
  if (value === null || typeof value !== 'object') {
    return {
      label,
      path,
      clipboardValue,
      text: JSON.stringify(value),
      valueClass: valueClasses[value === null ? 'literal' : typeof value],
      booleanValue: typeof value === 'boolean' ? value : undefined,
    };
  }

  const entries = Object.entries(value);
  const text = Array.isArray(value)
    ? entries.length
      ? `[${entries.length}]`
      : '[]'
    : entries.length
      ? `{…} (${entries.length})`
      : '{}';
  if (!entries.length) return { label, path, text, clipboardValue };
  return {
    label,
    path,
    text,
    clipboardValue,
    children: entries.map(([key, child]) =>
      getValueItem(
        key,
        getChildPath(path, key, Array.isArray(value)),
        child,
        isPreview,
      ),
    ),
  };
};

export const getFieldItem = (
  scope: StateScope,
  field: StateField,
): StateTreeItem => {
  const path = getChildPath(scope, field.key);
  if (field.kind === 'json') {
    try {
      const value: unknown = JSON.parse(field.text);
      const isPreview = !(field.isLossless ?? field.editable);
      return {
        ...getValueItem(field.key, path, value, isPreview),
        clipboardValue: { text: field.text, isPreview },
        field,
      };
    } catch {
      // Oversize snapshots can end mid-value. Keep their preview and read-only viewer.
    }
  }

  return {
    path,
    label: field.key,
    text: field.preview,
    clipboardValue: {
      text: field.preview,
      isPreview: field.kind !== 'undefined',
    },
    valueClass: field.kind === 'undefined' ? valueClasses.literal : undefined,
    field,
  };
};

export const getStateFieldPath = (scope: StateScope, key: string) =>
  getChildPath(scope, key);

export const getFilteredStateItems = (
  items: StateTreeItem[],
  query: string,
) => {
  const expanded: string[] = [];
  const getMatches = (items: StateTreeItem[]): StateTreeItem[] =>
    items.flatMap((item) => {
      const children = item.children ? getMatches(item.children) : [];
      if (children.length) expanded.push(item.path);
      if (
        !children.length &&
        ![item.label, item.path, item.text].some((text) =>
          text.toLowerCase().includes(query),
        )
      )
        return [];
      return [{ ...item, children: children.length ? children : undefined }];
    });
  return { items: getMatches(items), expanded };
};

export const getStateComponentIdentity = (
  frame: InspectionFrame | null,
  componentId: string | undefined,
) =>
  frame && componentId
    ? JSON.stringify([
        frame.documentId,
        frame.frameId,
        frame.token,
        componentId,
      ])
    : null;

export const getPinnedStateItems = (
  items: StateTreeItem[],
  paths: ReadonlySet<string>,
) => {
  const byPath = new Map<string, StateTreeItem>();
  const collect = (items: StateTreeItem[]) => {
    for (const item of items) {
      if (paths.has(item.path)) byPath.set(item.path, item);
      if (item.children) collect(item.children);
    }
  };
  collect(items);
  return Array.from(paths, (path) => ({ path, item: byPath.get(path) }));
};
