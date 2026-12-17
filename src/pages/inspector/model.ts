import { computed, ref, shallowRef } from 'vue';
import { browser } from 'wxt/browser';
import { t } from '@/shared/lib';
import { getFramePermission, inspectFrame } from './api/frameBridge';
import type {
  ComponentDetail, ComponentSelection, EditTarget, InspectionFrame,
  InspectionRequests, StateField, StateScope, UndoChange, ValueKind,
} from './types';

const getErrorText = (error: unknown) => error instanceof Error ? error.message : String(error);

export const useInspector = () => {
  const frames = shallowRef<InspectionFrame[]>([]);
  const selected = shallowRef<ComponentSelection | null>(null);
  const detail = shallowRef<ComponentDetail | null>(null);
  const detailFrame = shallowRef<InspectionFrame | null>(null);
  const undo = shallowRef<UndoChange[]>([]);
  const edit = shallowRef<EditTarget | null>(null);
  const isBusy = ref(false);
  const isReadingState = ref(false);
  const search = ref('');
  const statusText = ref('');
  const isStatusError = ref(false);
  const editError = ref('');
  const summary = ref(t('scanning'));
  let tabId: number | null = null;
  let revision = 0;

  const componentCount = computed(() => frames.value.reduce((sum, frame) => sum + frame.components.length, 0));
  const emptyMessage = computed(() => t(isReadingState.value ? 'readingState' : componentCount.value ? 'selectComponent' : 'noComponents'));
  const lastUndo = computed(() => {
    const change = undo.value.at(-1);
    return change && getIsSelected(change.frame, change.id) ? change : null;
  });

  const setStatus = (text = '', isError = false) => {
    statusText.value = text;
    isStatusError.value = isError;
  };

  const getIsSelected = (frame: InspectionFrame, id: string) => {
    return selected.value?.frameId === frame.frameId && selected.value.token === frame.token && selected.value.id === id;
  };

  const call = <Operation extends keyof InspectionRequests>(frame: InspectionFrame, request: InspectionRequests[Operation]) => {
    if (tabId === null) throw new Error(t('noActiveTab'));
    return inspectFrame<Operation>(tabId, frame, request);
  };

  const select = async (frame: InspectionFrame, id: string, requestedRevision = ++revision) => {
    selected.value = { frameId: frame.frameId, token: frame.token, id };
    detail.value = null;
    detailFrame.value = null;
    isReadingState.value = true;
    try {
      const result = await call<'detail'>(frame, { op: 'detail', id });
      if (requestedRevision !== revision) return;
      detail.value = result.component;
      detailFrame.value = frame;
    } catch (error) {
      if (requestedRevision === revision) setStatus(getErrorText(error), true);
    } finally {
      if (requestedRevision === revision) isReadingState.value = false;
    }
  };

  const selectComponent = async (frame: InspectionFrame, id: string) => {
    if (!isBusy.value) await select(frame, id);
  };

  const scan = async () => {
    if (isBusy.value) return;
    isBusy.value = true;
    setStatus();
    const requestedRevision = ++revision;
    try {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (tab?.id === undefined) throw new Error(t('noActiveTab'));
      tabId = tab.id;
      const discovered = await browser.webNavigation.getAllFrames({ tabId });
      if (!discovered?.length) throw new Error(t('restrictedPage'));
      frames.value = await Promise.all(discovered.map(async discoveredFrame => {
        const frame: InspectionFrame = { ...discoveredFrame, components: [] };
        try {
          const result = await call<'scan'>(frame, { op: 'scan' });
          return { ...frame, ...result };
        } catch (error) {
          return { ...frame, error: getErrorText(error) };
        }
      }));
      summary.value = t('summary', [String(componentCount.value), String(frames.value.length)]);
      const previous = selected.value;
      const frame = previous && frames.value.find(item => item.frameId === previous.frameId && item.token === previous.token);
      if (frame && previous && frame.components.some(component => component.id === previous.id)) {
        await select(frame, previous.id, requestedRevision);
      } else {
        selected.value = null;
        detail.value = null;
        detailFrame.value = null;
        isReadingState.value = false;
      }
    } catch (error) {
      setStatus(getErrorText(error), true);
    } finally {
      isBusy.value = false;
    }
  };

  const allowFrame = async (frame: InspectionFrame) => {
    const permission = getFramePermission(frame);
    if (!permission || isBusy.value) return;
    try {
      // Keep this request in the direct click handler's user-gesture chain.
      const isPermissionGranted = await browser.permissions.request({ origins: [permission.origin] });
      if (isPermissionGranted) await scan();
      else setStatus(t('permissionDenied'), true);
    } catch (error) { setStatus(getErrorText(error), true); }
  };

  const attachDevtools = async () => {
    const frame = detailFrame.value;
    const component = detail.value;
    if (isBusy.value || !frame || !component || !getIsSelected(frame, component.id)) return;
    isBusy.value = true;
    setStatus(t('requestingDevtools'));
    try {
      const { attachment } = await call<'attach'>(frame, { op: 'attach', id: component.id });
      const key = attachment.alreadyRegistered ? 'devtoolsAlreadyRequested' : attachment.limited ? 'devtoolsRequestedLimited' : 'devtoolsRequested';
      setStatus(t(key, [attachment.version]));
    } catch (error) { setStatus(getErrorText(error), true); }
    finally { isBusy.value = false; }
  };

  const openEditor = (scope: StateScope, field: StateField) => {
    const frame = detailFrame.value;
    const component = detail.value;
    if (isBusy.value || !frame || !component || !getIsSelected(frame, component.id)) return;
    edit.value = { frame, id: component.id, scope, field };
    editError.value = field.editable ? '' : t('readOnlyValue');
  };

  const closeEditor = () => {
    edit.value = null;
    editError.value = '';
  };

  const saveValue = async (kind: ValueKind, text: string) => {
    const target = edit.value;
    if (isBusy.value || !target?.field.editable || !target.field.kind || !getIsSelected(target.frame, target.id)) return;
    const originalKind = target.field.kind;
    const { frame, id, scope, field } = target;
    try {
      if (kind === 'json') JSON.parse(text);
      isBusy.value = true;
      const result = await call<'set'>(frame, {
        op: 'set', id, scope, key: field.key, kind, text,
        expected: { kind: originalKind, text: field.text },
      });
      undo.value = [...undo.value, { frame, id, scope, key: field.key, before: result.before, after: result.after }];
      closeEditor();
      if (getIsSelected(frame, id)) detail.value = result.component;
      setStatus(t(result.applied ? 'valueSaved' : 'valueRejected', [`${scope}.${field.key}`]), !result.applied);
    } catch (error) { editError.value = getErrorText(error); }
    finally { isBusy.value = false; }
  };

  const undoLast = async () => {
    const change = lastUndo.value;
    if (isBusy.value || !change) return;
    isBusy.value = true;
    try {
      const result = await call<'set'>(change.frame, {
        op: 'set', id: change.id, scope: change.scope, key: change.key,
        kind: change.before.kind, text: change.before.text, expected: change.after,
      });
      undo.value = undo.value.slice(0, -1);
      if (getIsSelected(change.frame, change.id)) detail.value = result.component;
      setStatus(t(result.applied ? 'valueRestored' : 'restoreRejected'), !result.applied);
    } catch (error) { setStatus(getErrorText(error), true); }
    finally { isBusy.value = false; }
  };

  return {
    frames, selected, detail, detailFrame, edit, isBusy, search, summary, statusText,
    isStatusError, editError, emptyMessage, lastUndo, scan, selectComponent, allowFrame,
    attachDevtools, openEditor, closeEditor, saveValue, undoLast,
  };
};
