import type { ComponentSummary, InspectionFrame } from './types';

type ComponentStep = [name: string, ordinal: number];

export const getExactStatePinTarget = (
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

const getComponentSiblings = (
  frame: InspectionFrame,
  parentId: string | null,
  name: string,
) =>
  frame.components.filter(
    (component) => component.parentId === parentId && component.name === name,
  );

const getComponentPath = (frame: InspectionFrame, componentId: string) => {
  let current = frame.components.find(({ id }) => id === componentId);
  const steps: ComponentStep[] = [];
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    const { parentId, name } = current;
    if (!name) return null;
    const ordinal = getComponentSiblings(frame, parentId, name).indexOf(
      current,
    );
    steps.push([name, ordinal]);
    if (parentId === null) return steps.reverse();
    current = frame.components.find(({ id }) => id === parentId);
  }
  return null;
};

export const getStatePinTarget = (
  tabId: number | null,
  frame: InspectionFrame | null,
  componentId: string | undefined,
) => {
  const exact = getExactStatePinTarget(tabId, frame, componentId);
  if (!exact || !frame?.pinScope || !componentId) return exact;
  const path = getComponentPath(frame, componentId);
  return path
    ? JSON.stringify([tabId, 'bookmark', frame.pinScope, path])
    : exact;
};

export const getStatePinMatch = (
  tabId: number,
  frames: InspectionFrame[],
  target: string,
) => {
  let locator: unknown;
  try {
    locator = JSON.parse(target);
  } catch {
    return null;
  }
  if (!Array.isArray(locator) || locator[0] !== tabId) return null;
  if (locator[1] !== 'bookmark') {
    const frame = frames.find((frame) => frame.frameId === locator[1]);
    const id: unknown = locator[4];
    return frame &&
      typeof id === 'string' &&
      frame.components.some((component) => component.id === id) &&
      getExactStatePinTarget(tabId, frame, id) === target
      ? { frame, id }
      : null;
  }

  const matchingFrames = frames.filter(
    (frame) => frame.pinScope === locator[2],
  );
  if (
    matchingFrames.length !== 1 ||
    locator.length !== 4 ||
    typeof locator[2] !== 'string'
  )
    return null;
  const [frame] = matchingFrames;
  const path: unknown = locator[3];
  if (!frame?.documentId || !frame.token || !Array.isArray(path)) return null;

  let component: ComponentSummary | undefined;
  for (const step of path) {
    if (
      !Array.isArray(step) ||
      step.length !== 2 ||
      typeof step[0] !== 'string' ||
      !Number.isSafeInteger(step[1]) ||
      step[1] < 0
    )
      return null;
    component = getComponentSiblings(frame, component?.id ?? null, step[0])[
      step[1]
    ];
    if (!component) return null;
  }
  return component ? { frame, id: component.id } : null;
};

export const getFramePinRoutes = async (
  frames: InspectionFrame[],
  shouldHash = (_frame: InspectionFrame) => true,
) => {
  const byId = new Map(frames.map((frame) => [frame.frameId, frame]));
  const siblingCounts = new Map<string, number>();
  const getSiblingKey = (frame: InspectionFrame) =>
    JSON.stringify([frame.parentFrameId, frame.url]);

  for (const frame of frames) {
    const key = getSiblingKey(frame);
    siblingCounts.set(key, (siblingCounts.get(key) ?? 0) + 1);
  }

  const getFrameChain = (frame: InspectionFrame) => {
    const urls: string[] = [];
    const seen = new Set<number>();
    let isUnique = true;
    let current: InspectionFrame | undefined = frame;
    while (current?.url && !seen.has(current.frameId)) {
      if (
        !/^(https?|file):\/\//i.test(current.url) ||
        siblingCounts.get(getSiblingKey(current)) !== 1
      )
        isUnique = false;
      seen.add(current.frameId);
      urls.push(current.url);
      if (current.frameId === 0) return { urls: urls.reverse(), isUnique };
      current = byId.get(current.parentFrameId);
    }
    return null;
  };

  const routes = new Map<number, { digest: string; isUnique: boolean }>();
  await Promise.all(
    frames.map(async (frame) => {
      if (!shouldHash(frame)) return;
      const chain = getFrameChain(frame);
      if (!chain) return;
      try {
        const digest = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(JSON.stringify(chain.urls)),
        );
        routes.set(frame.frameId, {
          digest: Array.from(new Uint8Array(digest), (byte) =>
            byte.toString(16).padStart(2, '0'),
          ).join(''),
          isUnique: chain.isUnique,
        });
      } catch {
        // Hashing failure retains exact-document state pins.
      }
    }),
  );
  return routes;
};

export const getFramesWithPinScopes = async (frames: InspectionFrame[]) => {
  const routes = await getFramePinRoutes(
    frames,
    (frame) => frame.components.length > 0 && !frame.truncated,
  );
  return frames.map((frame) => {
    const route = routes.get(frame.frameId);
    return route?.isUnique ? { ...frame, pinScope: route.digest } : frame;
  });
};
