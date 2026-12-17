import { browser } from 'wxt/browser';
import type { InspectionFrame } from '../types';

const PIN_PREFIX = 'vuetweak.statePin.v1:';
const LAST_PIN_PREFIX = 'vuetweak.lastPinnedState.v1:';

export const getStatePinTarget = (
  tabId: number | null,
  frame: InspectionFrame | null,
  componentId: string | undefined,
) =>
  tabId !== null && frame?.documentId && frame.token && componentId
    ? JSON.stringify([
        tabId,
        frame.frameId,
        frame.documentId,
        frame.token,
        componentId,
      ])
    : null;

export const getStatePinPrefix = (target: string) => `${PIN_PREFIX}${target}:`;
export const getLastStatePinKey = (tabId: number) =>
  `${LAST_PIN_PREFIX}${tabId}`;

const getIsStatePinKey = (key: string) =>
  key.startsWith(PIN_PREFIX) || key.startsWith(LAST_PIN_PREFIX);

export const getStatePinEntries = async () =>
  Object.entries(await browser.storage.session.get(null)).filter(([key]) =>
    getIsStatePinKey(key),
  );

export const writeStatePin = (
  tabId: number,
  target: string,
  path: string,
  isPinned: boolean,
) => {
  const key = getStatePinPrefix(target) + path;
  return isPinned
    ? browser.storage.session.set({
        [key]: true,
        [getLastStatePinKey(tabId)]: target,
      })
    : browser.storage.session.remove(key);
};

export const subscribeStatePinEntries = (
  onChange: (key: string, value: unknown) => void,
) => {
  const handleChange = (
    changes: Record<string, { newValue?: unknown }>,
    areaName: string,
  ) => {
    if (areaName !== 'session') return;
    for (const [key, change] of Object.entries(changes)) {
      if (getIsStatePinKey(key)) onChange(key, change.newValue);
    }
  };
  browser.storage.onChanged.addListener(handleChange);
  return () => browser.storage.onChanged.removeListener(handleChange);
};
