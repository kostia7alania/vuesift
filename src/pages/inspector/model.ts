import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { browser } from 'wxt/browser';
import { t } from '@/shared/lib';
import { getFramePermission, inspectFrame } from './api/frameBridge';
import {
  clearFrameHighlight,
  highlightFrame,
  pickFrame,
} from './api/frameVisuals';
import {
  getInspectorTarget,
  getIsInspectorTargetAvailable,
  setInspectorTarget,
  subscribeInspectorTarget,
} from './api/inspectorTarget';
import {
  getExactStatePinTarget,
  getFramesWithPinScopes,
  getStatePinMatch,
  getStatePinTarget,
} from './pinTargets';
import { getQuickStateValue } from './lib';
import { useStatePins } from './statePins';
import { usePageControls } from './pageControls';
import type {
  ComponentDetail,
  ComponentSelection,
  EditTarget,
  EditPresentation,
  InspectionFrame,
  InspectionRequests,
  InspectorTarget,
  StateField,
  StateScope,
  UndoChange,
  ValueKind,
} from './types';

type Feedback = string | (() => string);

const getFeedbackText = (feedback: Feedback) =>
  typeof feedback === 'function' ? feedback() : feedback;

const getErrorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const localErrors = new WeakMap<Error, () => string>();
const getLocalError = (key: Parameters<typeof t>[0]) => {
  const error = new Error(t(key));
  localErrors.set(error, () => t(key));
  return error;
};
const getErrorFeedback = (error: unknown): Feedback =>
  (error instanceof Error && localErrors.get(error)) || getErrorText(error);

const getFieldEditorPresentation = (field: StateField): EditPresentation => {
  if (field.kind === 'undefined') return 'inline';
  if (field.kind === 'json') {
    try {
      const value: unknown = JSON.parse(field.text);
      if (
        value === null ||
        ['string', 'number', 'boolean'].includes(typeof value)
      )
        return 'inline';
    } catch {
      /* Unsupported snapshots retain their read-only JSON viewer. */
    }
  }
  return 'modal';
};

const getFrameBranchIds = (
  frames: InspectionFrame[],
  roots: Iterable<number>,
) => {
  const children = new Map<number, number[]>();
  for (const frame of frames) {
    const siblings = children.get(frame.parentFrameId) ?? [];
    siblings.push(frame.frameId);
    children.set(frame.parentFrameId, siblings);
  }
  const branch = new Set(roots);
  for (const frameId of branch)
    for (const child of children.get(frameId) ?? []) branch.add(child);
  return branch;
};

type FrameRoute = {
  tabId: number;
  frameId: number;
  documentId?: string;
  url: string;
};

const getFramesWithRoutes = (
  frames: InspectionFrame[],
  routes: ReadonlyMap<number, FrameRoute>,
) =>
  frames.map((frame) => {
    const route = routes.get(frame.frameId);
    return {
      ...frame,
      url:
        route && route.documentId === frame.documentId ? route.url : frame.url,
      pinScope: undefined,
    };
  });

export const useInspector = () => {
  const frames = shallowRef<InspectionFrame[]>([]);
  const selected = shallowRef<ComponentSelection | null>(null);
  const detail = shallowRef<ComponentDetail | null>(null);
  const detailFrame = shallowRef<InspectionFrame | null>(null);
  const undo = shallowRef<UndoChange[]>([]);
  const edit = shallowRef<EditTarget | null>(null);
  const isBusy = ref(false);
  const isReadingState = ref(false);
  const isPickingFrame = ref(false);
  const isAutoScanEnabled = ref(false);
  const isPanelReloadRequired = ref(false);
  const isUpdatingPinScopes = ref(false);
  const selectedFrameId = ref<number | null>(null);
  const frameFocusRevision = ref(0);
  const search = ref('');
  const status = ref<Feedback>('');
  const isStatusError = ref(false);
  const editError = ref<Feedback>('');
  let tabId: number | null = null;
  let windowId: number | null = null;
  let revision = 0;
  let isDisposed = false;
  let isDiscoveringFrames = false;
  let pinScopeRevision = 0;
  const pendingFrameSnapshots = new Set<{
    tabId: number;
    navigatedFrames: Set<number>;
    routes: Map<number, FrameRoute>;
    routeRevision: number;
  }>();
  let autoScanTimer: ReturnType<typeof setInterval> | null = null;
  let pickerController: AbortController | null = null;
  let reloadPinTarget: string | null = null;
  let pendingInspectorTarget: InspectorTarget | null = null;
  let inspectorTargetRevision = 0;
  let isApplyingInspectorTarget = false;
  let stopInspectorTargetSubscription: (() => void) | null = null;
  type ActiveHighlight = {
    tabId: number;
    frame: InspectionFrame;
    id: string;
    componentId?: string;
    isTransient: boolean;
    timer?: ReturnType<typeof setInterval>;
  };
  let activeHighlight: ActiveHighlight | null = null;
  const statePins = useStatePins();
  const isSidePanel = location.pathname.endsWith('/sidepanel.html');

  const exactPinTarget = computed(() =>
    getExactStatePinTarget(tabId, detailFrame.value, detail.value?.id),
  );
  const pinTarget = computed(() => {
    const exact = exactPinTarget.value;
    const currentFrame =
      detailFrame.value &&
      frames.value.find(
        (frame) =>
          detailFrame.value && getIsSameFrame(detailFrame.value, frame),
      );
    return exact && statePins.getPaths(exact).size
      ? exact
      : getStatePinTarget(
          tabId,
          currentFrame ?? detailFrame.value,
          detail.value?.id,
        );
  });
  const isPinReloadLimited = computed(
    () => pinTarget.value !== null && pinTarget.value === exactPinTarget.value,
  );
  const pinnedPaths = computed(() => statePins.getPaths(pinTarget.value));
  const pendingPinPaths = computed(() =>
    statePins.getPendingPaths(pinTarget.value),
  );
  const isLoadingPins = computed(
    () => statePins.isLoading.value || isUpdatingPinScopes.value,
  );
  const togglePin = async (path: string) => {
    if (!isLoadingPins.value && tabId !== null && pinTarget.value)
      await statePins.toggle(tabId, pinTarget.value, path);
  };

  const componentCount = computed(() =>
    frames.value.reduce((sum, frame) => sum + frame.components.length, 0),
  );
  const consoleFrame = computed(() => {
    const frame = frames.value.find(
      (frame) => frame.frameId === selectedFrameId.value,
    );
    return frame?.documentId && frame.token ? frame : null;
  });
  const canReleaseConsoleComponent = computed(() =>
    Boolean(consoleFrame.value),
  );
  const emptyMessage = computed(() => {
    if (isReadingState.value) return t('readingState');
    const selectedFrame = frames.value.find(
      (frame) => frame.frameId === selectedFrameId.value,
    );
    if (selectedFrame && !selectedFrame.components.length)
      return t('frameHasNoComponents');
    return t(componentCount.value ? 'selectComponent' : 'noComponents');
  });
  const lastUndo = computed(() => {
    const change = undo.value.at(-1);
    return change && getIsSelected(change.frame, change.id) ? change : null;
  });

  const setStatus = (text: Feedback = '', isError = false) => {
    status.value = text;
    isStatusError.value = isError;
  };

  const getIsSelected = (frame: InspectionFrame, id: string) => {
    return (
      selected.value?.frameId === frame.frameId &&
      selected.value.token === frame.token &&
      selected.value.id === id
    );
  };

  const call = <Operation extends keyof InspectionRequests>(
    frame: InspectionFrame,
    request: InspectionRequests[Operation],
  ) => {
    if (tabId === null) throw getLocalError('noActiveTab');
    return inspectFrame<Operation>(tabId, frame, request);
  };

  const getIsSameFrame = (previous: InspectionFrame, frame: InspectionFrame) =>
    previous.frameId === frame.frameId &&
    previous.documentId === frame.documentId &&
    previous.token === frame.token;

  const pageControls = usePageControls(() => {
    // The manager follows tab resets even when no component is selected.
    const currentFrames = frames.value;
    const frame = detailFrame.value;
    return {
      tabId,
      frame: frame
        ? (currentFrames.find((candidate) =>
            getIsSameFrame(frame, candidate),
          ) ?? null)
        : null,
      component: detail.value,
      isBusy: isBusy.value || isUpdatingPinScopes.value || isReadingState.value,
    };
  }, setStatus);

  const summary = computed(() =>
    frames.value.length === 0
      ? t('scanning')
      : t('summary', [
          String(componentCount.value),
          String(
            frames.value.filter((frame) => frame.components.length > 0).length,
          ),
          String(frames.value.length),
        ]),
  );

  const getFramesSnapshot = async () => {
    const [tab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (tab?.id === undefined) throw getLocalError('noActiveTab');
    const snapshotTabId = tab.id;
    const pending = {
      tabId: snapshotTabId,
      navigatedFrames: new Set<number>(),
      routes: new Map<number, FrameRoute>(),
      routeRevision: 0,
    };
    pendingFrameSnapshots.add(pending);
    try {
      const discovered = await browser.webNavigation.getAllFrames({
        tabId: snapshotTabId,
      });
      if (!discovered?.length) throw getLocalError('restrictedPage');
      const snapshotFrames = await Promise.all(
        discovered.map(async (discoveredFrame) => {
          const frame: InspectionFrame = { ...discoveredFrame, components: [] };
          try {
            const result = await inspectFrame<'scan'>(snapshotTabId, frame, {
              op: 'scan',
            });
            return { ...frame, ...result };
          } catch (error) {
            return { ...frame, error: getErrorText(error) };
          }
        }),
      );
      let framesWithPinScopes: InspectionFrame[];
      let routeRevision: number;
      do {
        routeRevision = pending.routeRevision;
        framesWithPinScopes = await getFramesWithPinScopes(
          getFramesWithRoutes(snapshotFrames, pending.routes),
        );
      } while (routeRevision !== pending.routeRevision);
      const invalidated = pending.navigatedFrames.size
        ? getFrameBranchIds(framesWithPinScopes, pending.navigatedFrames)
        : pending.navigatedFrames;
      return {
        tabId: snapshotTabId,
        windowId: tab.windowId,
        frames: framesWithPinScopes.filter(
          (frame) => !invalidated.has(frame.frameId),
        ),
      };
    } finally {
      pendingFrameSnapshots.delete(pending);
    }
  };

  const clearHighlight = () => {
    const previous = activeHighlight;
    if (!previous) return;
    activeHighlight = null;
    clearInterval(previous.timer);
    void clearFrameHighlight(previous.tabId, previous.frame, previous.id);
  };

  const clearHoveredFrame = (frame: InspectionFrame) => {
    if (
      activeHighlight &&
      !activeHighlight.componentId &&
      getIsSameFrame(activeHighlight.frame, frame)
    )
      clearHighlight();
  };

  const clearHoveredComponent = (frame?: InspectionFrame, id?: string) => {
    if (
      activeHighlight?.componentId &&
      !activeHighlight.isTransient &&
      (!frame || getIsSameFrame(activeHighlight.frame, frame)) &&
      (!id || activeHighlight.componentId === id)
    )
      clearHighlight();
  };

  const showHighlight = async (
    current: ActiveHighlight,
  ): Promise<'shown' | 'unavailable' | 'cancelled'> => {
    const { tabId, frame, componentId, id } = current;
    let geometry: Parameters<typeof highlightFrame>[3];
    if (componentId) {
      const { rects } = await inspectFrame<'bounds'>(tabId, frame, {
        op: 'bounds',
        id: componentId,
      });
      if (activeHighlight !== current) return 'cancelled';
      if (!rects.length) return 'unavailable';
      geometry = {
        name:
          frame.components.find((item) => item.id === componentId)?.name ??
          'Vue',
        rects,
      };
    }
    const isShown = await highlightFrame(tabId, frame, id, geometry);
    if (activeHighlight !== current) {
      await clearFrameHighlight(tabId, frame, id);
      return 'cancelled';
    }
    return isShown ? 'shown' : 'cancelled';
  };

  const startHighlight = (
    targetTabId: number,
    frame: InspectionFrame,
    componentId?: string,
    isTransient = false,
  ) => {
    clearHighlight();
    const current: ActiveHighlight = {
      tabId: targetTabId,
      frame,
      id: crypto.randomUUID(),
      componentId,
      isTransient,
    };
    activeHighlight = current;
    return current;
  };

  const highlightHovered = (frame: InspectionFrame, componentId?: string) => {
    if (tabId === null || isPickingFrame.value || isDisposed || isBusy.value)
      return;
    if (
      activeHighlight?.tabId === tabId &&
      !activeHighlight.isTransient &&
      activeHighlight.componentId === componentId &&
      getIsSameFrame(activeHighlight.frame, frame)
    )
      return;
    const current = startHighlight(tabId, frame, componentId);
    let isPending = false;
    const renewHighlight = async () => {
      if (activeHighlight !== current || isPending) return;
      isPending = true;
      try {
        const result = await showHighlight(current);
        if (activeHighlight === current && result === 'unavailable')
          clearHighlight();
      } catch {
        if (activeHighlight === current && componentId) clearHighlight();
      } finally {
        isPending = false;
      }
    };
    current.timer = setInterval(renewHighlight, 750);
    void renewHighlight();
  };

  const highlightHoveredFrame = (frame: InspectionFrame) => {
    highlightHovered(frame);
  };
  const highlightHoveredComponent = (frame: InspectionFrame, id: string) => {
    if (frame.documentId && frame.token) highlightHovered(frame, id);
  };
  const highlightSelectedComponent = async () => {
    const frame = detailFrame.value;
    const component = detail.value;
    if (
      tabId === null ||
      isBusy.value ||
      isPickingFrame.value ||
      isDisposed ||
      !frame ||
      !component ||
      !getIsSelected(frame, component.id)
    )
      return;
    const current = startHighlight(tabId, frame, component.id, true);
    try {
      const result = await showHighlight(current);
      if (activeHighlight !== current || result === 'cancelled') return;
      setStatus(
        () =>
          t(
            result === 'shown'
              ? 'componentHighlighted'
              : 'componentBoundsUnavailable',
          ),
        result === 'unavailable',
      );
      if (result === 'unavailable') clearHighlight();
    } catch (error) {
      if (activeHighlight === current) {
        clearHighlight();
        setStatus(getErrorFeedback(error), true);
      }
    }
  };

  watch(search, () => clearHoveredComponent());

  const select = async (
    frame: InspectionFrame,
    id: string,
    requestedRevision = ++revision,
  ) => {
    reloadPinTarget = null;
    if (activeHighlight?.isTransient) clearHighlight();
    edit.value = null;
    editError.value = '';
    selectedFrameId.value = frame.frameId;
    selected.value = { frameId: frame.frameId, token: frame.token, id };
    detail.value = null;
    detailFrame.value = null;
    isReadingState.value = true;
    try {
      const result = await call<'detail'>(frame, { op: 'detail', id });
      if (requestedRevision !== revision) return false;
      detail.value = result.component;
      detailFrame.value = frame;
      return true;
    } catch (error) {
      if (requestedRevision === revision)
        setStatus(getErrorFeedback(error), true);
      return false;
    } finally {
      if (requestedRevision === revision) isReadingState.value = false;
    }
  };

  const selectComponent = async (frame: InspectionFrame, id: string) => {
    if (!isBusy.value) await select(frame, id);
  };

  const selectFrame = async (frame: InspectionFrame) => {
    if (isBusy.value) return false;
    reloadPinTarget = null;
    selectedFrameId.value = frame.frameId;
    const first = frame.components[0];
    if (first) return await select(frame, first.id);
    else {
      if (activeHighlight?.isTransient) clearHighlight();
      revision += 1;
      edit.value = null;
      editError.value = '';
      selected.value = null;
      detail.value = null;
      detailFrame.value = null;
      isReadingState.value = false;
      return true;
    }
  };

  const rememberReloadPin = (
    frame = frames.value.find(
      ({ frameId }) => frameId === selectedFrameId.value,
    ),
  ) => {
    const selection = selected.value;
    if (!frame || !selection || frame.token !== selection.token) return;
    const exact = getExactStatePinTarget(tabId, frame, selection.id);
    const target = getStatePinTarget(tabId, frame, selection.id);
    if (
      target &&
      target !== exact &&
      !statePins.getPaths(exact).size &&
      statePins.getPaths(target).size
    )
      reloadPinTarget = target;
  };

  const restoreReloadPin = (requestedRevision?: number) => {
    if (
      tabId === null ||
      !reloadPinTarget ||
      pendingInspectorTarget ||
      isApplyingInspectorTarget ||
      !statePins.getPaths(reloadPinTarget).size
    )
      return null;
    const match = getStatePinMatch(tabId, frames.value, reloadPinTarget);
    return match ? select(match.frame, match.id, requestedRevision) : null;
  };

  const scan = async () => {
    if (isBusy.value) return;
    clearHighlight();
    isBusy.value = true;
    setStatus(() => t('scanning'));
    const requestedRevision = ++revision;
    try {
      const snapshot = await getFramesSnapshot();
      if (isDisposed || requestedRevision !== revision) return false;
      const previousFrame =
        tabId === snapshot.tabId
          ? frames.value.find(
              (frame) => frame.frameId === selectedFrameId.value,
            )
          : undefined;
      tabId = snapshot.tabId;
      windowId = snapshot.windowId;
      frames.value = snapshot.frames;
      const previous = selected.value;
      const frame =
        previous &&
        previousFrame &&
        frames.value.find(
          (item) =>
            getIsSameFrame(previousFrame, item) &&
            item.token === previous.token,
        );
      if (
        frame &&
        previous &&
        frame.components.some((component) => component.id === previous.id)
      ) {
        if (!(await select(frame, previous.id, requestedRevision)))
          return false;
      } else {
        if (previousFrame && !frame) rememberReloadPin(previousFrame);
        selected.value = null;
        selectedFrameId.value =
          previousFrame &&
          frames.value.some((frame) => getIsSameFrame(previousFrame, frame))
            ? previousFrame.frameId
            : null;
        detail.value = null;
        detailFrame.value = null;
        isReadingState.value = false;
        const restored = restoreReloadPin(requestedRevision);
        if (restored && !(await restored)) return false;
      }
      if (requestedRevision !== revision) return false;
      const scanTime = new Date().toLocaleTimeString();
      setStatus(() => t('scanUpdatedAt', [scanTime]));
      return true;
    } catch (error) {
      if (requestedRevision === revision)
        setStatus(getErrorFeedback(error), true);
      return false;
    } finally {
      if (requestedRevision === revision) {
        isBusy.value = false;
      }
    }
  };

  const discoverFrames = async () => {
    if (
      !isAutoScanEnabled.value ||
      isDisposed ||
      document.visibilityState !== 'visible' ||
      isDiscoveringFrames ||
      isBusy.value ||
      isReadingState.value ||
      edit.value ||
      isPickingFrame.value
    )
      return;
    const requestedRevision = revision;
    isDiscoveringFrames = true;
    try {
      const snapshot = await getFramesSnapshot();
      if (
        !isAutoScanEnabled.value ||
        isDisposed ||
        document.visibilityState !== 'visible' ||
        requestedRevision !== revision ||
        isBusy.value ||
        isReadingState.value ||
        edit.value ||
        isPickingFrame.value
      )
        return;
      const previousFrame =
        tabId === snapshot.tabId
          ? frames.value.find(
              (frame) => frame.frameId === selectedFrameId.value,
            )
          : undefined;
      const previousSelection =
        tabId === snapshot.tabId ? selected.value : null;
      tabId = snapshot.tabId;
      windowId = snapshot.windowId;
      frames.value = snapshot.frames;
      const currentHighlight = activeHighlight;
      if (
        currentHighlight &&
        (currentHighlight.tabId !== tabId ||
          !frames.value.some(
            (frame) =>
              getIsSameFrame(currentHighlight.frame, frame) &&
              (!currentHighlight.componentId ||
                frame.components.some(
                  (item) => item.id === currentHighlight.componentId,
                )),
          ))
      )
        clearHighlight();
      const currentFrame =
        previousSelection &&
        previousFrame &&
        frames.value.find(
          (frame) =>
            getIsSameFrame(previousFrame, frame) &&
            frame.components.some(
              (component) => component.id === previousSelection.id,
            ),
        );
      if (currentFrame) detailFrame.value = currentFrame;
      else {
        if (
          previousFrame &&
          !frames.value.some((frame) => getIsSameFrame(previousFrame, frame))
        )
          rememberReloadPin();
        revision += 1;
        selected.value = null;
        detail.value = null;
        detailFrame.value = null;
        selectedFrameId.value =
          previousFrame &&
          frames.value.some((frame) => getIsSameFrame(previousFrame, frame))
            ? previousFrame.frameId
            : null;
        await restoreReloadPin();
      }
    } catch {
      /* Optional discovery is quiet; Refresh reports access and transport failures. */
    } finally {
      isDiscoveringFrames = false;
    }
  };

  watch(isAutoScanEnabled, (isEnabled) => {
    if (autoScanTimer !== null) clearInterval(autoScanTimer);
    autoScanTimer = isEnabled
      ? setInterval(() => {
          void discoverFrames();
        }, 2000)
      : null;
    if (isEnabled) void discoverFrames();
  });

  const getSelectedInspectorTarget = (): InspectorTarget | null => {
    const frame = frames.value.find(
      (candidate) => candidate.frameId === selectedFrameId.value,
    );
    if (!frame?.documentId || tabId === null || windowId === null) return null;
    return {
      requestId: crypto.randomUUID(),
      tabId,
      windowId,
      frameId: frame.frameId,
      documentId: frame.documentId,
      ...(frame.token ? { token: frame.token } : {}),
      ...(selected.value && getIsSelected(frame, selected.value.id)
        ? { componentId: selected.value.id }
        : {}),
    };
  };

  const getInspectorTargetFrame = (target: InspectorTarget) =>
    tabId === target.tabId
      ? frames.value.find(
          (frame) =>
            frame.frameId === target.frameId &&
            frame.documentId === target.documentId &&
            (target.token === undefined || frame.token === target.token) &&
            (target.componentId === undefined ||
              frame.components.some(({ id }) => id === target.componentId)),
        )
      : undefined;

  const applyPendingInspectorTarget = async () => {
    if (
      !isSidePanel ||
      !pendingInspectorTarget ||
      isDisposed ||
      document.visibilityState !== 'visible' ||
      isApplyingInspectorTarget ||
      isBusy.value ||
      isReadingState.value ||
      edit.value ||
      isPickingFrame.value
    )
      return;
    const target = pendingInspectorTarget;
    const requestedTargetRevision = inspectorTargetRevision;
    pendingInspectorTarget = null;
    isApplyingInspectorTarget = true;
    try {
      const isScanned = await scan();
      if (
        !isScanned ||
        isDisposed ||
        requestedTargetRevision !== inspectorTargetRevision
      )
        return;
      if (document.visibilityState !== 'visible') {
        pendingInspectorTarget = target;
        return;
      }
      if (windowId !== target.windowId) return;
      const frame = getInspectorTargetFrame(target);
      if (!frame) {
        setStatus(() => t('inspectorTargetChanged'), true);
        return;
      }
      search.value = '';
      const expectedRevision = revision + 1;
      const isSelected =
        target.componentId === undefined
          ? await selectFrame(frame)
          : await select(frame, target.componentId);
      if (
        !isSelected ||
        revision !== expectedRevision ||
        isDisposed ||
        requestedTargetRevision !== inspectorTargetRevision
      )
        return;
      frameFocusRevision.value += 1;
      setStatus(() => t('inspectorTargetSelected'));
    } catch (error) {
      if (!isDisposed && requestedTargetRevision === inspectorTargetRevision)
        setStatus(getErrorFeedback(error), true);
    } finally {
      isApplyingInspectorTarget = false;
      if (pendingInspectorTarget && !isDisposed)
        void applyPendingInspectorTarget();
    }
  };

  const queueInspectorTarget = (target: InspectorTarget | null) => {
    if (target && windowId !== null && target.windowId !== windowId) return;
    inspectorTargetRevision += 1;
    pendingInspectorTarget = target;
    if (target) {
      reloadPinTarget = null;
      void applyPendingInspectorTarget();
    }
  };

  let initialInspectorTarget = Promise.resolve<InspectorTarget | null>(null);
  const initialTargetRevision = inspectorTargetRevision;
  if (isSidePanel) {
    try {
      stopInspectorTargetSubscription =
        subscribeInspectorTarget(queueInspectorTarget);
      initialInspectorTarget = getInspectorTarget()
        .then((target) =>
          !isDisposed && initialTargetRevision === inspectorTargetRevision
            ? target
            : null,
        )
        .catch((error) => {
          if (!isDisposed && initialTargetRevision === inspectorTargetRevision)
            setStatus(getErrorFeedback(error), true);
          return null;
        });
    } catch (error) {
      if (!getIsInspectorTargetAvailable()) isPanelReloadRequired.value = true;
      setStatus(getErrorFeedback(error), true);
    }
  }

  const initialize = async () => {
    const expectedRevision = revision + 1;
    if (!(await scan())) return;
    const canRestore = () =>
      !isDisposed &&
      expectedRevision === revision &&
      !pendingInspectorTarget &&
      !isApplyingInspectorTarget &&
      !selected.value;

    const initialTarget = await initialInspectorTarget;
    if (!canRestore()) return;
    if (
      initialTarget &&
      initialTargetRevision === inspectorTargetRevision &&
      windowId === initialTarget.windowId &&
      getInspectorTargetFrame(initialTarget)
    ) {
      queueInspectorTarget(initialTarget);
      return;
    }

    await statePins.loaded;
    if (!canRestore() || tabId === null) return;
    const lastTarget = statePins.getLastTarget(tabId);
    if (!lastTarget) return;
    reloadPinTarget = lastTarget;
    await restoreReloadPin();
  };

  watch([isBusy, isReadingState, edit, isPickingFrame], () => {
    void applyPendingInspectorTarget();
  });

  const cancelFramePicker = () => {
    pickerController?.abort();
    setStatus(() => t('framePickEnded'));
  };

  const startFramePicker = async () => {
    if (isBusy.value || isPickingFrame.value) return;
    if (!isSidePanel) {
      if (!browser.sidePanel?.open || !getIsInspectorTargetAvailable()) {
        isPanelReloadRequired.value = true;
        setStatus(() => t('reloadExtensionForPanel'), true);
        return;
      }
      if (windowId === null) {
        setStatus(() => t('noActiveTab'), true);
        return;
      }
      try {
        const target = getSelectedInspectorTarget();
        if (selectedFrameId.value !== null && !target) {
          setStatus(() => t('frameUnavailable'), true);
          return;
        }
        const targetWrite = setInspectorTarget(target);
        // Chrome requires this call directly in the toolbar click's gesture chain.
        const panelOpen = browser.sidePanel.open({ windowId });
        await Promise.all([targetWrite, panelOpen]);
        setStatus(() => t('framePickerPanelOpened'));
      } catch (error) {
        setStatus(getErrorFeedback(error), true);
      }
      return;
    }
    const isScannedBeforePick = await scan();
    if (!isScannedBeforePick || isDisposed) return;
    if (tabId === null) {
      setStatus(() => t('noActiveTab'), true);
      return;
    }
    const pickingTabId = tabId;
    const candidates = frames.value;
    const controller = new AbortController();
    pickerController = controller;
    clearHighlight();
    isPickingFrame.value = true;
    isBusy.value = true;
    setStatus(() => t('pickingFrame'));
    try {
      const picked = await pickFrame(
        pickingTabId,
        candidates,
        controller.signal,
      );
      if (
        isDisposed ||
        controller.signal.aborted ||
        pickerController !== controller
      )
        return;
      isPickingFrame.value = false;
      isBusy.value = false;
      if (!picked) {
        setStatus(() => t('framePickEnded'));
        return;
      }
      const expectedDocumentId =
        picked.documentId ??
        candidates.find((frame) => frame.frameId === picked.frameId)
          ?.documentId;
      const isScanned = await scan();
      if (
        isDisposed ||
        controller.signal.aborted ||
        pickerController !== controller
      )
        return;
      if (!isScanned) return;
      const frame =
        tabId === pickingTabId && expectedDocumentId
          ? frames.value.find(
              (candidate) =>
                candidate.frameId === picked.frameId &&
                candidate.documentId === expectedDocumentId,
            )
          : undefined;
      if (!frame) {
        setStatus(() => t('framePickChanged'), true);
        return;
      }
      search.value = '';
      const expectedRevision = revision + 1;
      const isFrameSelected = await selectFrame(frame);
      if (
        !isFrameSelected ||
        revision !== expectedRevision ||
        isDisposed ||
        controller.signal.aborted
      )
        return;
      frameFocusRevision.value += 1;
      setStatus(() => t('framePicked'));
    } catch (error) {
      if (!isDisposed && !controller.signal.aborted)
        setStatus(getErrorFeedback(error), true);
    } finally {
      if (pickerController === controller) {
        pickerController = null;
        if (isPickingFrame.value) isBusy.value = false;
        isPickingFrame.value = false;
      }
    }
  };

  const stopFrameInteractions = () => {
    pickerController?.abort();
    clearHighlight();
  };
  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') stopFrameInteractions();
    else void applyPendingInspectorTarget();
  };
  const resetActivePage = () => {
    revision += 1;
    inspectorTargetRevision += 1;
    pendingInspectorTarget = null;
    stopFrameInteractions();
    pickerController = null;
    isPickingFrame.value = false;
    isBusy.value = false;
    isReadingState.value = false;
    selected.value = null;
    selectedFrameId.value = null;
    detail.value = null;
    detailFrame.value = null;
    edit.value = null;
    editError.value = '';
    undo.value = [];
    frames.value = [];
    setStatus(() => t('tabChangedRefresh'));
    if (isAutoScanEnabled.value && document.visibilityState === 'visible')
      void discoverFrames();
  };
  const handleTabActivation = (active: { tabId: number; windowId: number }) => {
    if (windowId !== active.windowId || tabId === active.tabId) return;
    reloadPinTarget = null;
    tabId = active.tabId;
    resetActivePage();
  };
  const handleNavigationCommitted = (navigation: {
    tabId: number;
    frameId: number;
    documentId?: string;
  }) => {
    if (
      navigation.tabId === tabId &&
      navigation.frameId !== 0 &&
      navigation.documentId &&
      frames.value.some(
        (frame) =>
          frame.frameId === navigation.frameId &&
          frame.documentId === navigation.documentId,
      )
    )
      return;
    for (const snapshot of pendingFrameSnapshots)
      if (snapshot.tabId === navigation.tabId)
        snapshot.navigatedFrames.add(navigation.frameId);
    if (navigation.tabId !== tabId) return;
    if (navigation.frameId === 0) {
      rememberReloadPin();
      resetActivePage();
      return;
    }
    const invalidated = getFrameBranchIds(frames.value, [navigation.frameId]);
    if (
      selectedFrameId.value !== null &&
      invalidated.has(selectedFrameId.value)
    )
      rememberReloadPin();
    if (activeHighlight && invalidated.has(activeHighlight.frame.frameId))
      clearHighlight();
    const remaining = frames.value.filter(
      (frame) => !invalidated.has(frame.frameId),
    );
    if (remaining.length !== frames.value.length) {
      frames.value = remaining;
    }
    undo.value = undo.value.filter(
      (change) => !invalidated.has(change.frame.frameId),
    );
    if (
      selectedFrameId.value === null ||
      !invalidated.has(selectedFrameId.value)
    )
      return;
    revision += 1;
    if (!isPickingFrame.value) isBusy.value = false;
    isReadingState.value = false;
    selected.value = null;
    selectedFrameId.value = null;
    detail.value = null;
    detailFrame.value = null;
    edit.value = null;
    editError.value = '';
    if (!isPickingFrame.value) setStatus(() => t('frameNavigatedRefresh'));
  };
  const handleSameDocumentNavigation = (route: FrameRoute) => {
    for (const pending of pendingFrameSnapshots) {
      if (pending.tabId !== route.tabId) continue;
      pending.routes.set(route.frameId, route);
      pending.routeRevision += 1;
    }
    if (
      route.tabId !== tabId ||
      !frames.value.some(
        (frame) =>
          frame.frameId === route.frameId &&
          frame.documentId === route.documentId &&
          frame.url !== route.url,
      )
    )
      return;

    const updatedFrames = getFramesWithRoutes(
      frames.value,
      new Map([[route.frameId, route]]),
    );
    const scopeRevision = ++pinScopeRevision;
    frames.value = updatedFrames;
    isUpdatingPinScopes.value = true;
    void getFramesWithPinScopes(updatedFrames).then((scoped) => {
      if (isDisposed || scopeRevision !== pinScopeRevision) return;
      if (frames.value === updatedFrames) frames.value = scoped;
      isUpdatingPinScopes.value = false;
    });
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('pagehide', stopFrameInteractions);
  browser.tabs.onActivated.addListener(handleTabActivation);
  browser.webNavigation.onCommitted.addListener(handleNavigationCommitted);
  browser.webNavigation.onHistoryStateUpdated.addListener(
    handleSameDocumentNavigation,
  );
  browser.webNavigation.onReferenceFragmentUpdated.addListener(
    handleSameDocumentNavigation,
  );

  onScopeDispose(() => {
    isDisposed = true;
    inspectorTargetRevision += 1;
    pendingInspectorTarget = null;
    stopInspectorTargetSubscription?.();
    stopFrameInteractions();
    if (autoScanTimer !== null) clearInterval(autoScanTimer);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('pagehide', stopFrameInteractions);
    browser.tabs.onActivated.removeListener(handleTabActivation);
    browser.webNavigation.onCommitted.removeListener(handleNavigationCommitted);
    browser.webNavigation.onHistoryStateUpdated.removeListener(
      handleSameDocumentNavigation,
    );
    browser.webNavigation.onReferenceFragmentUpdated.removeListener(
      handleSameDocumentNavigation,
    );
  });

  const allowFrame = async (frame: InspectionFrame) => {
    const permission = getFramePermission(frame);
    if (!permission || isBusy.value) return;
    try {
      // Keep this request in the direct click handler's user-gesture chain.
      const isPermissionGranted = await browser.permissions.request({
        origins: [permission.origin],
      });
      if (isPermissionGranted) await scan();
      else setStatus(() => t('permissionDenied'), true);
    } catch (error) {
      setStatus(getErrorFeedback(error), true);
    }
  };

  const attachDevtools = async () => {
    const frame = detailFrame.value;
    const component = detail.value;
    if (
      isBusy.value ||
      !frame ||
      !component ||
      !getIsSelected(frame, component.id)
    )
      return;
    const requestedRevision = revision;
    isBusy.value = true;
    setStatus(() => t('requestingDevtools'));
    try {
      const { attachment } = await call<'attach'>(frame, {
        op: 'attach',
        id: component.id,
      });
      if (requestedRevision !== revision) return;
      const key = attachment.alreadyRegistered
        ? 'devtoolsAlreadyRequested'
        : attachment.limited
          ? 'devtoolsRequestedLimited'
          : 'devtoolsRequested';
      setStatus(() => t(key, [attachment.version]));
    } catch (error) {
      if (requestedRevision === revision)
        setStatus(getErrorFeedback(error), true);
    } finally {
      if (requestedRevision === revision) isBusy.value = false;
    }
  };

  const updateConsoleComponent = async (shouldRelease: boolean) => {
    const frame = consoleFrame.value;
    if (isBusy.value || isDisposed || !frame) return;
    const component = detail.value;
    if (!shouldRelease && (!component || !getIsSelected(frame, component.id)))
      return;
    const requestedRevision = revision;
    isBusy.value = true;
    try {
      if (shouldRelease) {
        const { released } = await call<'releaseConsole'>(frame, {
          op: 'releaseConsole',
        });
        if (!isDisposed && requestedRevision === revision)
          setStatus(() =>
            t(released ? 'consoleComponentReleased' : 'consoleComponentAbsent'),
          );
      } else if (component) {
        const { name } = await call<'exposeConsole'>(frame, {
          op: 'exposeConsole',
          id: component.id,
        });
        if (!isDisposed && requestedRevision === revision)
          setStatus(() =>
            t('componentExposed', [name, frame.url, 'window.$vs0']),
          );
      }
    } catch (error) {
      if (!isDisposed && requestedRevision === revision)
        setStatus(getErrorFeedback(error), true);
    } finally {
      if (requestedRevision === revision) isBusy.value = false;
    }
  };

  const exposeSelectedComponent = () => updateConsoleComponent(false);
  const releaseConsoleComponent = () => updateConsoleComponent(true);

  const openEditor = (
    scope: StateScope,
    field: StateField,
    presentation = getFieldEditorPresentation(field),
  ) => {
    const frame = detailFrame.value;
    const component = detail.value;
    if (
      isBusy.value ||
      !frame ||
      !component ||
      !getIsSelected(frame, component.id)
    )
      return;
    edit.value = { frame, id: component.id, scope, field, presentation };
    editError.value = field.editable ? '' : () => t('readOnlyValue');
  };

  const closeEditor = () => {
    edit.value = null;
    editError.value = '';
  };

  const reloadExtension = () => {
    browser.runtime.reload();
  };

  const saveValue = async (kind: ValueKind, text: string) => {
    const target = edit.value;
    if (
      isBusy.value ||
      !target?.field.editable ||
      !target.field.kind ||
      !getIsSelected(target.frame, target.id)
    )
      return;
    const originalKind = target.field.kind;
    const requestedRevision = revision;
    const { frame, id, scope, field } = target;
    try {
      if (kind === 'json') JSON.parse(text);
      isBusy.value = true;
      const result = await call<'set'>(frame, {
        op: 'set',
        id,
        scope,
        key: field.key,
        kind,
        text,
        expected: { kind: originalKind, text: field.text },
      });
      if (requestedRevision !== revision) return;
      undo.value = [
        ...undo.value,
        {
          frame,
          id,
          scope,
          key: field.key,
          before: result.before,
          after: result.after,
        },
      ];
      closeEditor();
      if (getIsSelected(frame, id)) detail.value = result.component;
      setStatus(
        () =>
          t(result.applied ? 'valueSaved' : 'valueRejected', [
            `${scope}.${field.key}`,
          ]),
        !result.applied,
      );
    } catch (error) {
      if (requestedRevision === revision) {
        editError.value = getErrorFeedback(error);
        if (target.presentation === 'quick' && edit.value === target)
          edit.value = { ...target, presentation: 'inline' };
      }
    } finally {
      if (requestedRevision === revision) isBusy.value = false;
    }
  };

  const setQuickValue = async (
    scope: StateScope,
    field: StateField,
    value: boolean | 0 | 1,
  ) => {
    const current = getQuickStateValue(field);
    if (
      isBusy.value ||
      !field.editable ||
      current === null ||
      typeof current !== typeof value ||
      (typeof value === 'number' && value !== 0 && value !== 1) ||
      current === value
    )
      return;
    openEditor(scope, field, 'quick');
    if (edit.value?.field === field && edit.value.presentation === 'quick')
      await saveValue('json', JSON.stringify(value));
  };

  const undoLast = async () => {
    const change = lastUndo.value;
    if (isBusy.value || !change) return;
    const requestedRevision = revision;
    isBusy.value = true;
    try {
      const result = await call<'set'>(change.frame, {
        op: 'set',
        id: change.id,
        scope: change.scope,
        key: change.key,
        kind: change.before.kind,
        text: change.before.text,
        expected: change.after,
      });
      if (requestedRevision !== revision) return;
      undo.value = undo.value.slice(0, -1);
      if (getIsSelected(change.frame, change.id))
        detail.value = result.component;
      setStatus(
        () => t(result.applied ? 'valueRestored' : 'restoreRejected'),
        !result.applied,
      );
    } catch (error) {
      if (requestedRevision === revision)
        setStatus(getErrorFeedback(error), true);
    } finally {
      if (requestedRevision === revision) isBusy.value = false;
    }
  };

  return {
    frames,
    selected,
    selectedFrameId,
    frameFocusRevision,
    detail,
    detailFrame,
    edit,
    isBusy,
    isReadingState,
    isPickingFrame,
    isAutoScanEnabled,
    isPanelReloadRequired,
    isSidePanel,
    search,
    summary,
    statusText: computed(() => getFeedbackText(status.value)),
    isStatusError,
    editError: computed(() => getFeedbackText(editError.value)),
    emptyMessage,
    lastUndo,
    pinnedPaths,
    pendingPinPaths,
    isLoadingPins,
    isPinReloadLimited,
    pinError: statePins.error,
    togglePin,
    pageControlPaths: pageControls.paths,
    pendingPageControlPaths: pageControls.pendingPaths,
    togglePageControl: pageControls.toggle,
    pageControlDefinitions: pageControls.definitions,
    pendingPageControlIds: pageControls.pendingIds,
    removePageControl: pageControls.remove,
    initialize,
    scan,
    selectComponent,
    allowFrame,
    attachDevtools,
    canReleaseConsoleComponent,
    exposeSelectedComponent,
    releaseConsoleComponent,
    openEditor,
    closeEditor,
    saveValue,
    setQuickValue,
    reloadExtension,
    undoLast,
    selectFrame,
    highlightHoveredFrame,
    clearHoveredFrame,
    highlightHoveredComponent,
    clearHoveredComponent,
    highlightSelectedComponent,
    startFramePicker,
    cancelFramePicker,
  };
};
