import type { StateField, StateScope } from './types';

export type StateTreeItem = {
  label: string;
  path: string;
  text: string;
  valueClass?: string;
  children?: StateTreeItem[];
  field?: StateField;
  booleanValue?: boolean;
};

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
): StateTreeItem => {
  if (value === null || typeof value !== 'object') {
    return {
      label,
      path,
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
  if (!entries.length) return { label, path, text };
  return {
    label,
    path,
    text,
    children: entries.map(([key, child]) =>
      getValueItem(key, getChildPath(path, key, Array.isArray(value)), child),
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
      return { ...getValueItem(field.key, path, value), field };
    } catch {
      // Oversize snapshots can end mid-value. Keep their preview and read-only viewer.
    }
  }

  return {
    path,
    label: field.key,
    text: field.preview,
    valueClass: field.kind === 'undefined' ? valueClasses.literal : undefined,
    field,
  };
};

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
      return [{ ...item, children }];
    });
  return { items: getMatches(items), expanded };
};
