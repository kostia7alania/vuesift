import { browser, type Browser } from 'wxt/browser';
import { connectLocale, t } from '@/shared/lib';
import {
  PAGE_CONTROL_CHANNEL,
  type PageControlBinding,
  type PageControlDefinition,
  type PageControlMessage,
  type PageControlResult,
  type PageControlSnapshot,
} from './pageControlTypes';
import {
  getExactStatePinTarget,
  getFramePinRoutes,
  getStatePinMatch,
} from './pinTargets';
import type { ComponentDetail, InspectionFrame, StateValue } from './types';
import { inspectFrame } from './api/frameBridge';
import {
  ensurePageWidget,
  getIsPageControlBinding,
  getIsPageControlScope,
  getIsTabId,
  getPageControlId,
  getPageControls,
  getPageControlsKey,
  PAGE_CONTROL_INSPECTOR_CHANNEL,
  PAGE_CONTROLS_STORAGE_PREFIX,
  type PageControlInspectorRequest,
} from './api/pageControls';

const MAX_CONTROLS = 12;
const BLOCKED_KEYS = new Set(['constructor', 'prototype', '__proto__']);
type Topology = {
  frames: InspectionFrame[];
  routes: Awaited<ReturnType<typeof getFramePinRoutes>>;
};
type TabRuntime = {
  topology?: Promise<Topology>;
};
type RuntimeMessage = PageControlMessage | PageControlInspectorRequest;

const getIsSameBinding = (
  left: PageControlBinding,
  right: PageControlBinding,
) =>
  left.frameId === right.frameId &&
  left.documentId === right.documentId &&
  left.token === right.token &&
  left.componentId === right.componentId;
const getIsValue = (value: unknown): value is StateValue => {
  if (!value || typeof value !== 'object') return false;
  const { kind, text } = value as Partial<StateValue>;
  return (
    typeof text === 'string' &&
    ((kind === 'json' && text.length <= 100000) ||
      (kind === 'undefined' && text === 'undefined'))
  );
};

const getBookmarkRoute = (tabId: number, target: string): string | null => {
  try {
    const value: unknown = JSON.parse(target);
    return Array.isArray(value) &&
      value.length === 4 &&
      value[0] === tabId &&
      value[1] === 'bookmark' &&
      typeof value[2] === 'string' &&
      Array.isArray(value[3])
      ? value[2]
      : null;
  } catch {
    return null;
  }
};

const getTopology = async (tabId: number): Promise<Topology> => {
  const current = await browser.webNavigation.getAllFrames({ tabId });
  const frames: InspectionFrame[] = (current ?? [])
    .filter((frame) => frame.documentLifecycle === 'active')
    .map((frame) => ({ ...frame, components: [] }));
  return { frames, routes: await getFramePinRoutes(frames) };
};

const getBoundFrame = (
  topology: Topology,
  binding: PageControlBinding,
): InspectionFrame | null => {
  const frame = topology.frames.find(
    (item) =>
      item.frameId === binding.frameId &&
      item.documentId === binding.documentId,
  );
  return frame ? { ...frame, token: binding.token } : null;
};

const getMatchesRoute = (
  tabId: number,
  topology: Topology,
  frame: InspectionFrame,
  control: PageControlDefinition,
) => {
  const current = topology.routes.get(frame.frameId);
  const isBookmark = Boolean(getBookmarkRoute(tabId, control.target));
  return Boolean(
    current &&
      current.digest === control.route &&
      (!isBookmark || current.isUnique),
  );
};

const getSnapshot = (
  control: PageControlDefinition,
  component: ComponentDetail,
): PageControlSnapshot | null => {
  const field = component.sections
    .find(({ name }) => name === control.scope)
    ?.fields.find(({ key }) => key === control.key);
  return field && component.id === control.binding.componentId
    ? { control, componentName: component.name, field }
    : null;
};

const getCanWrite = (snapshot: PageControlSnapshot | null) =>
  snapshot?.control.scope !== 'computed' &&
  Boolean(snapshot?.field.editable && snapshot.field.kind);

const saveControls = (tabId: number, definitions: PageControlDefinition[]) =>
  definitions.length
    ? browser.storage.session.set({ [getPageControlsKey(tabId)]: definitions })
    : browser.storage.session.remove(getPageControlsKey(tabId));

const getScannedFrame = async (tabId: number, frame: InspectionFrame) => {
  try {
    const scan = await inspectFrame<'scan'>(tabId, frame, { op: 'scan' });
    return scan.truncated || scan.url !== frame.url
      ? null
      : { ...frame, ...scan };
  } catch {
    return null;
  }
};

const getConfig = async (
  tabId: number,
  definition: Omit<PageControlDefinition, 'id'>,
): Promise<PageControlDefinition> => {
  const { target, key, scope, binding: input } = definition;
  if (
    !getIsPageControlBinding(input) ||
    typeof target !== 'string' ||
    target.length > 100000 ||
    typeof key !== 'string' ||
    key.length > 100000 ||
    BLOCKED_KEYS.has(key) ||
    !getIsPageControlScope(scope)
  )
    throw new Error(t('pageControlReadOnly'));
  const binding: PageControlBinding = {
    documentId: input.documentId,
    frameId: input.frameId,
    token: input.token,
    componentId: input.componentId,
  };
  const topology = await getTopology(tabId);
  const frame = getBoundFrame(topology, binding);
  const route = topology.routes.get(binding.frameId);
  if (!frame || !route) throw new Error(t('frameUnavailable'));
  if (getExactStatePinTarget(tabId, frame, binding.componentId) !== target) {
    const bookmarkRoute = getBookmarkRoute(tabId, target);
    if (!route.isUnique || route.digest !== bookmarkRoute)
      throw new Error(t('pageControlChanged'));
    const scanned = await getScannedFrame(tabId, frame);
    const match =
      scanned &&
      getStatePinMatch(tabId, [{ ...scanned, pinScope: route.digest }], target);
    if (match?.id !== binding.componentId || scanned?.token !== binding.token)
      throw new Error(t('pageControlChanged'));
  }
  const control: PageControlDefinition = {
    id: getPageControlId(target, scope, key),
    target,
    key,
    scope,
    binding,
    route: route.digest,
  };
  const { component } = await inspectFrame<'fields'>(tabId, frame, {
    op: 'fields',
    id: binding.componentId,
    fields: [{ scope, key }],
  });
  if (!getSnapshot(control, component))
    throw new Error(t('pageControlChanged'));
  return control;
};

export const registerPageControlRuntime = () => {
  const { ready: localeReady } = connectLocale();
  const runtimes = new Map<number, TabRuntime>();
  const queues = new Map<number, Promise<unknown>>();

  const getRuntime = (tabId: number) => {
    const runtime = runtimes.get(tabId) ?? {};
    runtimes.set(tabId, runtime);
    return runtime;
  };

  const enqueue = <T>(tabId: number, work: () => Promise<T>): Promise<T> => {
    const pending = (queues.get(tabId) ?? Promise.resolve())
      .catch(() => {})
      .then(work);
    queues.set(tabId, pending);
    const done = () => {
      if (queues.get(tabId) === pending) queues.delete(tabId);
    };
    void pending.then(done, done);
    return pending;
  };

  const readControls = async (tabId: number, rootDocumentId: string) => {
    const definitions = await getPageControls(tabId);
    const result = {
      ok: true as const,
      rows: [] as PageControlSnapshot[],
      total: definitions.length,
    };
    if (!definitions.length) return result;
    const runtime = getRuntime(tabId);
    runtime.topology ??= getTopology(tabId);
    const topology = await runtime.topology.catch((error) => {
      delete runtime.topology;
      throw error;
    });
    if (
      topology.frames.find(({ frameId }) => frameId === 0)?.documentId !==
      rootDocumentId
    ) {
      delete runtime.topology;
      throw new Error(t('frameUnavailable'));
    }
    const scannedFrames = new Map<number, InspectionFrame | null>();
    const groups = new Map<
      string,
      {
        frame: InspectionFrame;
        componentId: string;
        controls: PageControlDefinition[];
      }
    >();
    const updated: PageControlDefinition[] = [];

    for (const control of definitions) {
      const current = getBoundFrame(topology, control.binding);
      let frame = current;
      let candidate = control;
      if (
        !frame &&
        !topology.frames.some(
          ({ documentId }) => documentId === control.binding.documentId,
        )
      ) {
        const route = getBookmarkRoute(tabId, control.target);
        const source = route
          ? topology.frames.find(({ frameId }) => {
              const item = topology.routes.get(frameId);
              return item?.isUnique && item.digest === route;
            })
          : undefined;
        if (route && source?.documentId) {
          if (!scannedFrames.has(source.frameId))
            scannedFrames.set(
              source.frameId,
              await getScannedFrame(tabId, source),
            );
          const scanned = scannedFrames.get(source.frameId);
          const match =
            scanned &&
            getStatePinMatch(
              tabId,
              [{ ...scanned, pinScope: route }],
              control.target,
            );
          if (scanned?.token && match) {
            frame = scanned;
            candidate = {
              ...control,
              binding: {
                frameId: source.frameId,
                documentId: source.documentId,
                token: scanned.token,
                componentId: match.id,
              },
            };
          }
        }
      }
      updated.push(candidate);
      if (!frame || !getMatchesRoute(tabId, topology, frame, candidate)) {
        // A frame might have been inserted or removed without a commit event.
        delete runtime.topology;
        continue;
      }
      const { documentId, token, componentId } = candidate.binding;
      const componentKey = JSON.stringify([documentId, token, componentId]);
      const group = groups.get(componentKey);
      if (group) group.controls.push(candidate);
      else
        groups.set(componentKey, { frame, componentId, controls: [candidate] });
    }
    for (const { frame, componentId, controls } of groups.values()) {
      const detail = await inspectFrame<'fields'>(tabId, frame, {
        op: 'fields',
        id: componentId,
        fields: controls.map(({ scope, key }) => ({ scope, key })),
      }).catch(() => null);
      if (!detail) {
        delete runtime.topology;
        continue;
      }
      for (const control of controls) {
        const snapshot = getSnapshot(control, detail.component);
        if (snapshot) result.rows.push(snapshot);
      }
    }
    if (runtimes.get(tabId) !== runtime) return { ...result, rows: [] };
    if (updated.some((control, index) => control !== definitions[index]))
      await saveControls(tabId, updated);
    return result;
  };

  const writeControl = async (
    tabId: number,
    rootDocumentId: string,
    message: Extract<PageControlMessage, { op: 'write' }>,
  ) => {
    if (
      !getIsPageControlBinding(message.binding) ||
      !getIsValue(message.expected) ||
      !getIsValue(message.value)
    )
      throw new Error(t('pageControlReadOnly'));
    const definitions = await getPageControls(tabId);
    const control = definitions.find(({ id }) => id === message.controlId);
    if (!control || !getIsSameBinding(control.binding, message.binding))
      throw new Error(t('pageControlChanged'));
    const runtime = getRuntime(tabId);
    const topology = await getTopology(tabId);
    const root = topology.frames.find(({ frameId }) => frameId === 0);
    const frame = getBoundFrame(topology, control.binding);
    if (
      root?.documentId !== rootDocumentId ||
      !frame ||
      !getMatchesRoute(tabId, topology, frame, control)
    )
      throw new Error(t('pageControlChanged'));
    const { componentId } = control.binding;
    const { component } = await inspectFrame<'fields'>(tabId, frame, {
      op: 'fields',
      id: componentId,
      fields: [{ scope: control.scope, key: control.key }],
    });
    const previous = getSnapshot(control, component);
    if (!previous || !getCanWrite(previous))
      throw new Error(t('pageControlReadOnly'));
    if (runtimes.get(tabId) !== runtime)
      throw new Error(t('pageControlChanged'));
    const result = await inspectFrame<'set'>(tabId, frame, {
      op: 'set',
      id: componentId,
      scope: control.scope,
      key: control.key,
      expected: { kind: message.expected.kind, text: message.expected.text },
      expectedUrl: frame.url,
      kind: message.value.kind,
      text: message.value.text,
    });
    const row = getSnapshot(control, result.component) ?? {
      ...previous,
      field: {
        ...previous.field,
        ...result.after,
        preview: result.after.text.slice(0, 180),
        editable: false,
      },
    };
    return {
      ok: true as const,
      row,
      before: result.before,
      after: result.after,
      applied: result.applied,
    };
  };

  const processMessage = async (
    tabId: number,
    message: RuntimeMessage,
    sender: Browser.runtime.MessageSender,
  ): Promise<PageControlResult> => {
    if (message.channel === PAGE_CONTROL_CHANNEL) {
      const root = await browser.webNavigation.getFrame({ tabId, frameId: 0 });
      if (
        root?.documentId !== sender.documentId ||
        root?.documentLifecycle !== 'active'
      )
        throw new Error(t('frameUnavailable'));
      if (message.op === 'read') return readControls(tabId, root.documentId);
      if (message.op === 'write')
        return writeControl(tabId, root.documentId, message);
    }
    const controls = await getPageControls(tabId);
    if (message.op === 'add') {
      if (!message.definition || typeof message.definition !== 'object')
        throw new Error(t('pageControlReadOnly'));
      const id = getPageControlId(
        message.definition.target,
        message.definition.scope,
        message.definition.key,
      );
      if (
        !controls.some((item) => item.id === id) &&
        controls.length >= MAX_CONTROLS
      )
        throw new Error(t('pageControlsLimit'));
      const control = await getConfig(tabId, message.definition);
      runtimes.delete(tabId);
      await saveControls(tabId, [
        ...controls.filter((item) => item.id !== id),
        control,
      ]);
      return { ok: true };
    }
    if (message.op === 'remove') {
      const remaining = controls.filter(({ id }) => id !== message.controlId);
      if (remaining.length !== controls.length)
        await saveControls(tabId, remaining);
      return { ok: true };
    }
    throw new Error(t('frameUnavailable'));
  };

  const ensureRegisteredWidget = async (tabId: number) => {
    if ((await getPageControls(tabId)).length) await ensurePageWidget(tabId);
  };

  const inspectorUrls = [
    browser.runtime.getURL('/popup.html'),
    browser.runtime.getURL('/sidepanel.html'),
  ];
  browser.runtime.onMessage.addListener((input: unknown, sender, respond) => {
    if (!input || typeof input !== 'object' || sender.id !== browser.runtime.id)
      return;
    const message = input as RuntimeMessage;
    const isInspector = message.channel === PAGE_CONTROL_INSPECTOR_CHANNEL;
    if (!isInspector && message.channel !== PAGE_CONTROL_CHANNEL) return;
    if (isInspector) {
      if (
        !inspectorUrls.includes(sender.url ?? '') ||
        !['add', 'remove'].includes(message.op)
      )
        return;
    } else if (
      sender.frameId !== 0 ||
      !sender.documentId ||
      !['read', 'write', 'remove'].includes(message.op)
    )
      return;
    const tabId = isInspector ? message.tabId : sender.tab?.id;
    if (!getIsTabId(tabId)) return;
    void enqueue(tabId, async () => {
      await localeReady;
      return processMessage(tabId, message, sender);
    })
      .then(async (result) => {
        if (message.op === 'add') await ensurePageWidget(tabId);
        respond(result);
      })
      .catch((error) => {
        respond({
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        } satisfies PageControlResult);
      });
    return true;
  });

  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'session') return;
    for (const key of Object.keys(changes)) {
      if (!key.startsWith(PAGE_CONTROLS_STORAGE_PREFIX)) continue;
      const tabId = Number(key.slice(PAGE_CONTROLS_STORAGE_PREFIX.length));
      if (!getIsTabId(tabId)) continue;
      void ensurePageWidget(tabId).catch(() => {});
    }
  });
  const scheduleRestore = ({
    tabId,
    documentLifecycle,
  }: {
    tabId: number;
    documentLifecycle: string;
  }) => {
    if (documentLifecycle === 'active')
      void ensureRegisteredWidget(tabId).catch(() => {});
  };
  const handleNavigation = (navigation: {
    tabId: number;
    documentLifecycle: string;
  }) => {
    if (navigation.documentLifecycle !== 'active') return;
    runtimes.delete(navigation.tabId);
    scheduleRestore(navigation);
  };
  browser.webNavigation.onCommitted.addListener(handleNavigation);
  browser.webNavigation.onHistoryStateUpdated.addListener(handleNavigation);
  browser.webNavigation.onReferenceFragmentUpdated.addListener(
    handleNavigation,
  );
  browser.webNavigation.onDOMContentLoaded.addListener(scheduleRestore);
  browser.webNavigation.onCompleted.addListener(scheduleRestore);
  browser.tabs.onRemoved.addListener((tabId) => {
    runtimes.delete(tabId);
    void enqueue(tabId, () =>
      browser.storage.session.remove(getPageControlsKey(tabId)),
    ).catch(() => {});
  });
};
