import { browser } from 'wxt/browser';
import { t } from '@/shared/lib';
import {
  PAGE_CONTROL_CHANNEL,
  type PageControlDefinition,
  type PageControlRequests,
  type PageControlResult,
  type PageControlResults,
} from '../pageControlTypes';

export const PAGE_CONTROLS_STORAGE_PREFIX = 'vuetweak.pageControls.v1:';
export const PAGE_CONTROL_INSPECTOR_CHANNEL =
  'vuetweak.page-controls.inspector.v1';

export type PageControlInspectorRequest = (
  | { op: 'add'; definition: Omit<PageControlDefinition, 'id'> }
  | { op: 'remove'; controlId: string }
) & {
  channel: typeof PAGE_CONTROL_INSPECTOR_CHANNEL;
  tabId: number;
};

export const getPageControlsKey = (tabId: number) =>
  `${PAGE_CONTROLS_STORAGE_PREFIX}${tabId}`;

export const getPageControlId = (
  target: string,
  scope: PageControlDefinition['scope'],
  key: string,
) => JSON.stringify([target, scope, key]);

export const getPageControls = async (
  tabId: number,
): Promise<PageControlDefinition[]> => {
  const key = getPageControlsKey(tabId);
  const entries = (await browser.storage.session.get(key))[key];
  return Array.isArray(entries) ? entries : [];
};

export const subscribePageControls = (
  tabId: number,
  onChange: (definitions: PageControlDefinition[]) => void,
) => {
  const key = getPageControlsKey(tabId);
  const handleChange = (
    changes: Record<string, { newValue?: unknown }>,
    areaName: string,
  ) => {
    if (areaName !== 'session' || !Object.hasOwn(changes, key)) return;
    const entries = changes[key]?.newValue;
    onChange(Array.isArray(entries) ? entries : []);
  };
  browser.storage.onChanged.addListener(handleChange);
  return () => browser.storage.onChanged.removeListener(handleChange);
};

const request = async (message: object): Promise<PageControlResult> => {
  const result: PageControlResult | undefined =
    await browser.runtime.sendMessage(message);
  if (!result?.ok) throw new Error(result?.error || t('frameUnavailable'));
  return result;
};

export const addPageControl = async (
  tabId: number,
  definition: Omit<PageControlDefinition, 'id'>,
): Promise<void> => {
  await request({
    channel: PAGE_CONTROL_INSPECTOR_CHANNEL,
    op: 'add',
    tabId,
    definition,
  } satisfies PageControlInspectorRequest);
};

export const removePageControl = async (
  tabId: number,
  controlId: string,
): Promise<void> => {
  await request({
    channel: PAGE_CONTROL_INSPECTOR_CHANNEL,
    op: 'remove',
    tabId,
    controlId,
  } satisfies PageControlInspectorRequest);
};

export const requestPageControl = async <
  Operation extends keyof PageControlRequests,
>(
  payload: PageControlRequests[Operation],
): Promise<PageControlResults[Operation]> =>
  (await request({
    ...payload,
    channel: PAGE_CONTROL_CHANNEL,
  })) as PageControlResults[Operation];

const pendingInjections = new Map<number, Promise<void>>();

export const ensurePageWidget = (tabId: number): Promise<void> => {
  const pending = pendingInjections.get(tabId);
  if (pending) return pending;
  const injection = (async () => {
    const root = await browser.webNavigation.getFrame({ tabId, frameId: 0 });
    if (!root?.documentId || root.documentLifecycle !== 'active')
      throw new Error(t('frameUnavailable'));
    await browser.scripting.executeScript({
      target: { tabId, documentIds: [root.documentId] },
      world: 'ISOLATED',
      files: ['/page-widget.js'],
    });
  })();
  const tracked = injection.finally(() => pendingInjections.delete(tabId));
  pendingInjections.set(tabId, tracked);
  return tracked;
};
