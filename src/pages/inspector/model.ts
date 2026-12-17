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

const getErrorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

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
  const selectedFrameId = ref<number | null>(null);
  const frameFocusRevision = ref(0);
  const search = ref('');
  const statusText = ref('');
  const isStatusError = ref(false);
  const editError = ref('');
  const summary = ref(t('scanning'));
  let tabId: number | null = null;
  let windowId: number | null = null;
  let revision = 0;
  let isDisposed = false;
  let isDiscoveringFrames = false;
  let autoScanTimer: ReturnType<typeof setInterval> | null = null;
  let pickerController: AbortController | null = null;
  let pendingInspectorTarget: InspectorTarget | null = null;
  let inspectorTargetRevision = 0;
  let isApplyingInspectorTarget = false;
  let stopInspectorTargetSubscription: (() => void) | null = null;
  let hoveredFrame: {
    tabId: number;
    frame: InspectionFrame;
    id: string;
    timer: ReturnType<typeof setInterval> | null;
    isPending: boolean;
  } | null = null;
  const isSidePanel = location.pathname.endsWith('/sidepanel.html');

  const componentCount = computed(() =>
    frames.value.reduce((sum, frame) => sum + frame.components.length, 0),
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

  const setStatus = (text = '', isError = false) => {
    statusText.value = text;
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
    if (tabId === null) throw new Error(t('noActiveTab'));
    return inspectFrame<Operation>(tabId, frame, request);
  };

  const getIsSameFrame = (previous: InspectionFrame, frame: InspectionFrame) =>
    previous.frameId === frame.frameId &&
    previous.documentId === frame.documentId &&
    previous.token === frame.token;

  const getSummaryText = () =>
    t('summary', [
      String(componentCount.value),
      String(
        frames.value.filter((frame) => frame.components.length > 0).length,
      ),
      String(frames.value.length),
    ]);

  const getFramesSnapshot = async () => {
    const [tab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (tab?.id === undefined) throw new Error(t('noActiveTab'));
    const snapshotTabId = tab.id;
    const discovered = await browser.webNavigation.getAllFrames({
      tabId: snapshotTabId,
    });
    if (!discovered?.length) throw new Error(t('restrictedPage'));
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
    return {
      tabId: snapshotTabId,
      windowId: tab.windowId,
      frames: snapshotFrames,
    };
  };

  const clearHoveredFrame = (frame?: InspectionFrame) => {
    const previous = hoveredFrame;
    if (
      !previous ||
      (frame &&
        (previous.frame.frameId !== frame.frameId ||
          previous.frame.documentId !== frame.documentId))
    )
      return;
    hoveredFrame = null;
    if (previous.timer !== null) clearInterval(previous.timer);
    void clearFrameHighlight(previous.tabId, previous.frame, previous.id).catch(
      () => {},
    );
  };

  const highlightHoveredFrame = (frame: InspectionFrame) => {
    if (tabId === null || isPickingFrame.value || isDisposed) return;
    if (
      hoveredFrame?.tabId === tabId &&
      hoveredFrame.frame.frameId === frame.frameId &&
      hoveredFrame.frame.documentId === frame.documentId
    )
      return;
    clearHoveredFrame();
    const current: NonNullable<typeof hoveredFrame> = {
      tabId,
      frame,
      id: crypto.randomUUID(),
      timer: null,
      isPending: false,
    };
    hoveredFrame = current;
    const renewHighlight = () => {
      if (current !== hoveredFrame || current.isPending) return;
      current.isPending = true;
      void highlightFrame(current.tabId, frame, current.id)
        .then(() => {
          if (current !== hoveredFrame)
            void clearFrameHighlight(current.tabId, frame, current.id).catch(
              () => {},
            );
        })
        .catch(() => {})
        .finally(() => {
          current.isPending = false;
        });
    };
    renewHighlight();
    current.timer = setInterval(renewHighlight, 750);
  };

  const select = async (
    frame: InspectionFrame,
    id: string,
    requestedRevision = ++revision,
  ) => {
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
      if (requestedRevision === revision) setStatus(getErrorText(error), true);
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
    selectedFrameId.value = frame.frameId;
    const first = frame.components[0];
    if (first) return await select(frame, first.id);
    else {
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

  const scan = async () => {
    if (isBusy.value) return;
    clearHoveredFrame();
    isBusy.value = true;
    setStatus(t('scanning'));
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
      summary.value = getSummaryText();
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
        selected.value = null;
        selectedFrameId.value =
          previousFrame &&
          frames.value.some((frame) => getIsSameFrame(previousFrame, frame))
            ? previousFrame.frameId
            : null;
        detail.value = null;
        detailFrame.value = null;
        isReadingState.value = false;
      }
      if (requestedRevision !== revision) return false;
      setStatus(
        t('scanCompleted', [summary.value, new Date().toLocaleTimeString()]),
      );
      return true;
    } catch (error) {
      if (requestedRevision === revision) setStatus(getErrorText(error), true);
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
      summary.value = getSummaryText();
      const currentHighlight = hoveredFrame;
      if (
        currentHighlight &&
        (currentHighlight.tabId !== tabId ||
          !frames.value.some((frame) =>
            getIsSameFrame(currentHighlight.frame, frame),
          ))
      )
        clearHoveredFrame();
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
        revision += 1;
        selected.value = null;
        detail.value = null;
        detailFrame.value = null;
        selectedFrameId.value =
          previousFrame &&
          frames.value.some((frame) => getIsSameFrame(previousFrame, frame))
            ? previousFrame.frameId
            : null;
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
      const frame =
        tabId === target.tabId
          ? frames.value.find(
              (candidate) =>
                candidate.frameId === target.frameId &&
                candidate.documentId === target.documentId &&
                (target.token === undefined ||
                  candidate.token === target.token),
            )
          : undefined;
      if (
        !frame ||
        (target.componentId !== undefined &&
          !frame.components.some(
            (component) => component.id === target.componentId,
          ))
      ) {
        setStatus(t('inspectorTargetChanged'), true);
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
      setStatus(t('inspectorTargetSelected'));
    } catch (error) {
      if (!isDisposed && requestedTargetRevision === inspectorTargetRevision)
        setStatus(getErrorText(error), true);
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
    if (target) void applyPendingInspectorTarget();
  };

  if (isSidePanel) {
    try {
      stopInspectorTargetSubscription =
        subscribeInspectorTarget(queueInspectorTarget);
      const initialTargetRevision = inspectorTargetRevision;
      void getInspectorTarget()
        .then((target) => {
          if (!isDisposed && initialTargetRevision === inspectorTargetRevision)
            queueInspectorTarget(target);
        })
        .catch((error) => {
          if (!isDisposed && initialTargetRevision === inspectorTargetRevision)
            setStatus(getErrorText(error), true);
        });
    } catch (error) {
      if (!getIsInspectorTargetAvailable()) isPanelReloadRequired.value = true;
      setStatus(getErrorText(error), true);
    }
  }

  watch([isBusy, isReadingState, edit, isPickingFrame], () => {
    void applyPendingInspectorTarget();
  });

  const cancelFramePicker = () => {
    pickerController?.abort();
    setStatus(t('framePickEnded'));
  };

  const startFramePicker = async () => {
    if (isBusy.value || isPickingFrame.value) return;
    if (!isSidePanel) {
      if (!browser.sidePanel?.open || !getIsInspectorTargetAvailable()) {
        isPanelReloadRequired.value = true;
        setStatus(t('reloadExtensionForPanel'), true);
        return;
      }
      if (windowId === null) {
        setStatus(t('noActiveTab'), true);
        return;
      }
      try {
        const target = getSelectedInspectorTarget();
        if (selectedFrameId.value !== null && !target) {
          setStatus(t('frameUnavailable'), true);
          return;
        }
        const targetWrite = setInspectorTarget(target);
        // Chrome requires this call directly in the toolbar click's gesture chain.
        const panelOpen = browser.sidePanel.open({ windowId });
        await Promise.all([targetWrite, panelOpen]);
        setStatus(t('framePickerPanelOpened'));
      } catch (error) {
        setStatus(getErrorText(error), true);
      }
      return;
    }
    const isScannedBeforePick = await scan();
    if (!isScannedBeforePick || isDisposed) return;
    if (tabId === null) {
      setStatus(t('noActiveTab'), true);
      return;
    }
    const pickingTabId = tabId;
    const candidates = frames.value;
    const controller = new AbortController();
    pickerController = controller;
    clearHoveredFrame();
    isPickingFrame.value = true;
    isBusy.value = true;
    setStatus(t('pickingFrame'));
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
        setStatus(t('framePickEnded'));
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
        setStatus(t('framePickChanged'), true);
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
      setStatus(t('framePicked'));
    } catch (error) {
      if (!isDisposed && !controller.signal.aborted)
        setStatus(getErrorText(error), true);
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
    clearHoveredFrame();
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
    summary.value = t('scanning');
    setStatus(t('tabChangedRefresh'));
    if (isAutoScanEnabled.value && document.visibilityState === 'visible')
      void discoverFrames();
  };
  const handleTabActivation = (active: { tabId: number; windowId: number }) => {
    if (windowId !== active.windowId || tabId === active.tabId) return;
    resetActivePage();
    tabId = active.tabId;
  };
  const handleNavigationCommitted = (navigation: {
    tabId: number;
    frameId: number;
  }) => {
    if (navigation.tabId === tabId && navigation.frameId === 0)
      resetActivePage();
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('pagehide', stopFrameInteractions);
  browser.tabs.onActivated.addListener(handleTabActivation);
  browser.webNavigation.onCommitted.addListener(handleNavigationCommitted);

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
      else setStatus(t('permissionDenied'), true);
    } catch (error) {
      setStatus(getErrorText(error), true);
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
    setStatus(t('requestingDevtools'));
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
      setStatus(t(key, [attachment.version]));
    } catch (error) {
      if (requestedRevision === revision) setStatus(getErrorText(error), true);
    } finally {
      if (requestedRevision === revision) isBusy.value = false;
    }
  };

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
    editError.value = field.editable ? '' : t('readOnlyValue');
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
        t(result.applied ? 'valueSaved' : 'valueRejected', [
          `${scope}.${field.key}`,
        ]),
        !result.applied,
      );
    } catch (error) {
      if (requestedRevision === revision) {
        editError.value = getErrorText(error);
        if (target.presentation === 'quick' && edit.value === target)
          edit.value = { ...target, presentation: 'inline' };
      }
    } finally {
      if (requestedRevision === revision) isBusy.value = false;
    }
  };

  const setBooleanValue = async (
    scope: StateScope,
    field: StateField,
    value: boolean,
  ) => {
    if (isBusy.value || !field.editable || field.kind !== 'json') return;
    try {
      const currentValue: unknown = JSON.parse(field.text);
      if (typeof currentValue !== 'boolean' || currentValue === value) return;
    } catch {
      return;
    }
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
        t(result.applied ? 'valueRestored' : 'restoreRejected'),
        !result.applied,
      );
    } catch (error) {
      if (requestedRevision === revision) setStatus(getErrorText(error), true);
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
    isPickingFrame,
    isAutoScanEnabled,
    isPanelReloadRequired,
    isSidePanel,
    search,
    summary,
    statusText,
    isStatusError,
    editError,
    emptyMessage,
    lastUndo,
    scan,
    selectComponent,
    allowFrame,
    attachDevtools,
    openEditor,
    closeEditor,
    saveValue,
    setBooleanValue,
    reloadExtension,
    undoLast,
    selectFrame,
    highlightHoveredFrame,
    clearHoveredFrame,
    startFramePicker,
    cancelFramePicker,
  };
};
