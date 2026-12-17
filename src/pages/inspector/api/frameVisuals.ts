import { browser } from 'wxt/browser';
import type { ComponentRect, InspectionFrame } from '../types';

type VisualRequest = {
  op: 'highlight' | 'clear' | 'pick' | 'renew' | 'stop';
  id: string;
  label?: string;
  rects?: ComponentRect[];
  deadline?: number;
};
type VisualResult = 'picked' | 'cancelled' | 'done';
type FrameSelection = { frameId: number; documentId?: string };
type VisualRegistry = {
  overlay?: {
    id: string;
    element: HTMLDivElement;
    timer: ReturnType<typeof setTimeout>;
  };
  picker?: {
    id: string;
    stop: () => void;
    renew: () => void;
    promise: Promise<VisualResult>;
  };
  stopped: Map<string, number>;
};

// Chrome serializes this function; runtime helpers must remain inside it.
async function runFrameVisuals(request: VisualRequest): Promise<VisualResult> {
  const key = Symbol.for('vuetweak.frameVisuals.v1');
  const scope = globalThis as typeof globalThis & {
    [key: symbol]: VisualRegistry | undefined;
  };
  const registry: VisualRegistry = scope[key] ?? {
    stopped: new Map<string, number>(),
  };
  scope[key] = registry;
  const clear = (id: string): void => {
    if (registry.overlay?.id !== id) return;
    clearTimeout(registry.overlay.timer);
    registry.overlay.element.remove();
    delete registry.overlay;
  };
  const show = (): void => {
    if (registry.overlay?.id === request.id && !request.rects) {
      clearTimeout(registry.overlay.timer);
      registry.overlay.timer = setTimeout(() => clear(request.id), 1500);
      return;
    }
    if (registry.overlay) clear(registry.overlay.id);
    const element = document.createElement('div');
    element.setAttribute('aria-hidden', 'true');
    const outline =
      'box-sizing:border-box;border:3px solid #34d399;background:rgba(52,211,153,.06);';
    element.style.cssText =
      'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
    if (request.rects) {
      for (const { x, y, width, height } of request.rects) {
        const box = document.createElement('div');
        box.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${width}px;height:${height}px;pointer-events:none;${outline}`;
        element.append(box);
      }
    } else element.style.cssText += outline;
    const label = document.createElement('div');
    label.textContent = request.label || 'VueTweak · Pick frame';
    label.style.cssText =
      'position:absolute;top:4px;left:4px;max-width:90%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:4px 8px;border-radius:4px;background:#064e3b;color:#d1fae5;font:12px/1.4 system-ui,sans-serif;pointer-events:none;';
    const firstRect = request.rects?.[0];
    if (firstRect) {
      const { x, y } = firstRect;
      label.style.cssText += `left:${Math.max(4, x + 4)}px;top:${Math.max(4, y + 4)}px;`;
    }
    element.append(label);
    document.documentElement.append(element);
    registry.overlay = {
      id: request.id,
      element,
      timer: setTimeout(() => clear(request.id), 1500),
    };
  };

  if (request.op === 'highlight') {
    if (
      registry.picker ||
      (registry.stopped.get(request.id) ?? 0) > Date.now() ||
      (request.deadline ?? Infinity) <= Date.now()
    )
      return 'cancelled';
    show();
    return 'done';
  }
  if (request.op === 'renew') {
    if (registry.picker?.id === request.id) registry.picker.renew();
    return 'done';
  }
  if (request.op === 'stop' || request.op === 'clear') {
    // Cleanup can arrive before a queued injection starts.
    const now = Date.now();
    for (const [id, expires] of registry.stopped)
      if (expires <= now) registry.stopped.delete(id);
    registry.stopped.set(request.id, now + 35_000);
    if (request.op === 'stop' && registry.picker?.id === request.id)
      registry.picker.stop();
    clear(request.id);
    return 'done';
  }
  if (registry.stopped.has(request.id) || (request.deadline ?? 0) <= Date.now())
    return 'cancelled';
  if (registry.picker?.id === request.id) return registry.picker.promise;
  registry.picker?.stop();

  let finish: (result: VisualResult) => void = () => {};
  const promise = new Promise<VisualResult>((resolve) => {
    finish = resolve;
  });
  const move = (): void => {
    show();
  };
  const leave = (event: PointerEvent): void => {
    if (!event.relatedTarget) clear(request.id);
  };
  const suppress = (event: Event): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const stop = (result: VisualResult = 'cancelled'): void => {
    clearTimeout(timer);
    document.removeEventListener('pointermove', move, true);
    document.removeEventListener('pointerout', leave, true);
    document.removeEventListener('pointerdown', suppress, true);
    document.removeEventListener('click', click, true);
    document.removeEventListener('keydown', keydown, true);
    clear(request.id);
    if (registry.picker?.id === request.id) delete registry.picker;
    finish(result);
  };
  const click = (event: MouseEvent): void => {
    suppress(event);
    stop('picked');
  };
  const keydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    suppress(event);
    stop();
  };
  let timer: ReturnType<typeof setTimeout>;
  const renew = (): void => {
    clearTimeout(timer);
    // A closed inspector cannot run finally; its capture lease must expire quickly.
    timer = setTimeout(
      () => stop(),
      Math.max(0, Math.min(1500, (request.deadline ?? 0) - Date.now())),
    );
  };
  registry.picker = { id: request.id, stop: () => stop(), renew, promise };
  renew();
  document.addEventListener('pointermove', move, true);
  document.addEventListener('pointerout', leave, true);
  document.addEventListener('pointerdown', suppress, true);
  document.addEventListener('click', click, true);
  document.addEventListener('keydown', keydown, true);
  return promise;
}

const runVisual = (
  tabId: number,
  frame: InspectionFrame,
  request: VisualRequest,
) =>
  browser.scripting.executeScript({
    target: frame.documentId
      ? { tabId, documentIds: [frame.documentId] }
      : { tabId, frameIds: [frame.frameId] },
    world: 'ISOLATED',
    func: runFrameVisuals,
    args: [request],
  });

export const highlightFrame = async (
  tabId: number,
  frame: InspectionFrame,
  highlightId: string,
  component?: { name: string; rects: ComponentRect[] },
): Promise<boolean> => {
  const [injection] = await runVisual(tabId, frame, {
    op: 'highlight',
    id: highlightId,
    label: `VueTweak · ${component?.name ?? `Frame ${frame.frameId}`}`,
    rects: component?.rects,
    deadline: Date.now() + 1500,
  });
  return injection?.result === 'done';
};

export const clearFrameHighlight = async (
  tabId: number,
  frame: InspectionFrame,
  highlightId: string,
): Promise<void> => {
  // Navigation can remove the document between pointer enter and leave.
  await runVisual(tabId, frame, { op: 'clear', id: highlightId }).catch(
    () => {},
  );
};

export const pickFrame = async (
  tabId: number,
  frames: InspectionFrame[],
  signal: AbortSignal,
): Promise<FrameSelection | null> => {
  if (signal.aborted || frames.length === 0) return null;
  const id = crypto.randomUUID();
  const deadline = Date.now() + 30_000;
  let cancel: () => void = () => {};
  const cancelled = new Promise<null>((resolve) => {
    cancel = () => resolve(null);
  });
  signal.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(cancel, 30_000);
  const heartbeat = setInterval(() => {
    void Promise.allSettled(
      frames.map((frame) => runVisual(tabId, frame, { op: 'renew', id })),
    );
  }, 750);
  const picks = frames.map(async (frame): Promise<FrameSelection | null> => {
    const results = await runVisual(tabId, frame, { op: 'pick', id, deadline });
    const injection = results[0];
    if (injection?.result === 'cancelled') return null;
    if (injection?.result !== 'picked')
      throw new Error('Frame picker did not start.');
    return {
      frameId: injection.frameId,
      ...(injection.documentId ? { documentId: injection.documentId } : {}),
    };
  });
  try {
    return await Promise.race([
      Promise.any(picks).catch(() => {
        throw new Error('Frame picker is unavailable in these frames.');
      }),
      cancelled,
    ]);
  } finally {
    clearTimeout(timer);
    clearInterval(heartbeat);
    signal.removeEventListener('abort', cancel);
    await Promise.allSettled(
      frames.map((frame) => runVisual(tabId, frame, { op: 'stop', id })),
    );
  }
};
