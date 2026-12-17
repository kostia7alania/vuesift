import { browser } from 'wxt/browser';
import { t } from '@/shared/lib';
import { inspectVue } from './probe';
import type {
  InspectionFrame,
  InspectionRequests,
  InspectionResult,
  InspectionResults,
} from '../types';

export const inspectFrame = async <Operation extends keyof InspectionRequests>(
  tabId: number,
  frame: InspectionFrame,
  request: InspectionRequests[Operation],
): Promise<InspectionResults[Operation]> => {
  if (
    (request.op === 'bounds' ||
      request.op === 'exposeConsole' ||
      request.op === 'releaseConsole' ||
      request.op === 'fields' ||
      (request.op === 'set' && request.expectedUrl !== undefined)) &&
    (!frame.documentId || !frame.token)
  )
    throw new Error(t('frameUnavailable'));
  const target = frame.documentId
    ? { tabId, documentIds: [frame.documentId] }
    : { tabId, frameIds: [frame.frameId] };
  const results = await browser.scripting.executeScript({
    target,
    world: 'MAIN',
    func: inspectVue,
    args: [{ ...request, token: frame.token }],
  });
  const injection = results[0];
  // The extension messaging boundary carries a JSON result from the page world.
  const result = injection?.result as InspectionResult | undefined;
  if (!result?.ok) throw new Error(result?.error || t('frameUnavailable'));
  if (!frame.documentId && injection?.documentId)
    frame.documentId = injection.documentId;
  return result as InspectionResults[Operation];
};

export const getFramePermission = (
  frame: InspectionFrame,
): { origin: string; host: string } | null => {
  try {
    const url = new URL(frame.url);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return { origin: `${url.origin}/*`, host: url.host };
    }
  } catch {
    /* Opaque and restricted frame URLs have no requestable origin. */
  }
  return null;
};
