import { browser } from 'wxt/browser';
import { t } from '@/shared/lib';
import type { InspectorTarget } from '../types';

const TARGET_KEY = 'vuetweak.inspectorTarget.v1';
const TARGET_FIELDS = new Set([
  'requestId',
  'tabId',
  'windowId',
  'frameId',
  'documentId',
  'componentId',
  'token',
]);

const getIsInspectorTarget = (value: unknown): value is InspectorTarget => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const target = value as Record<string, unknown>;
  return (
    Object.keys(target).every((key) => TARGET_FIELDS.has(key)) &&
    typeof target.requestId === 'string' &&
    target.requestId.length > 0 &&
    Number.isInteger(target.tabId) &&
    Number(target.tabId) >= 0 &&
    Number.isInteger(target.windowId) &&
    Number(target.windowId) >= 0 &&
    Number.isInteger(target.frameId) &&
    Number(target.frameId) >= 0 &&
    typeof target.documentId === 'string' &&
    target.documentId.length > 0 &&
    (target.componentId === undefined ||
      (typeof target.componentId === 'string' &&
        target.componentId.length > 0)) &&
    (target.token === undefined ||
      (typeof target.token === 'string' && target.token.length > 0))
  );
};

export const getIsInspectorTargetAvailable = () =>
  typeof browser.storage?.session?.get === 'function' &&
  typeof browser.storage?.session?.set === 'function' &&
  typeof browser.storage?.session?.remove === 'function' &&
  typeof browser.storage?.onChanged?.addListener === 'function';

const getSessionStorage = () => {
  if (!getIsInspectorTargetAvailable())
    throw new Error(t('reloadExtensionForPanel'));
  return browser.storage.session;
};

export const getInspectorTarget = async (): Promise<InspectorTarget | null> => {
  const stored = await getSessionStorage().get(TARGET_KEY);
  const target: unknown = stored[TARGET_KEY];
  return getIsInspectorTarget(target) ? target : null;
};

export const setInspectorTarget = async (
  target: InspectorTarget | null,
): Promise<void> => {
  const session = getSessionStorage();
  if (!target) {
    await session.remove(TARGET_KEY);
    return;
  }
  // Explicit projection keeps URLs and inspected component state out of storage.
  const metadata: InspectorTarget = {
    requestId: target.requestId,
    tabId: target.tabId,
    windowId: target.windowId,
    frameId: target.frameId,
    documentId: target.documentId,
    ...(target.componentId ? { componentId: target.componentId } : {}),
    ...(target.token ? { token: target.token } : {}),
  };
  if (!getIsInspectorTarget(metadata)) throw new Error(t('frameUnavailable'));
  // The native set call starts before the popup's sidePanel.open call can close it.
  await session.set({ [TARGET_KEY]: metadata });
};

export const subscribeInspectorTarget = (
  onTarget: (target: InspectorTarget | null) => void,
) => {
  getSessionStorage();
  const handleChange = (
    changes: Record<string, { newValue?: unknown }>,
    areaName: string,
  ) => {
    if (areaName !== 'session' || !Object.hasOwn(changes, TARGET_KEY)) return;
    const target = changes[TARGET_KEY]?.newValue;
    onTarget(getIsInspectorTarget(target) ? target : null);
  };
  browser.storage.onChanged.addListener(handleChange);
  return () => {
    browser.storage.onChanged.removeListener(handleChange);
  };
};
