import {
  computed,
  onMounted,
  onScopeDispose,
  ref,
  shallowReactive,
  shallowRef,
} from 'vue';
import { browser } from 'wxt/browser';
import { t } from '@/shared/lib';
import { requestPageControl } from './api/pageControls';
import type {
  PageControlBinding,
  PageControlSnapshot,
  PageControlTransport,
} from './pageControlTypes';
import type { StateField, StateValue } from './types';

export type PageControlDraft = {
  id: string;
  binding: PageControlBinding;
  expected: StateValue;
  text: string;
  error: string;
};

type PageControlUndo = {
  binding: PageControlBinding;
  before: StateValue;
  after: StateValue;
};

export type PageControlNotice = { text: string; isError: boolean };
type PageControlNoticeState = {
  text: string | (() => string);
  isError: boolean;
};
type PageControlDraftState = Omit<PageControlDraft, 'error'> & {
  hasInvalidJson?: boolean;
};

const getIsSameBinding = (
  left: PageControlBinding,
  right: PageControlBinding,
) =>
  left.frameId === right.frameId &&
  left.documentId === right.documentId &&
  left.token === right.token &&
  left.componentId === right.componentId;

const getIsSameValue = (left: StateValue | null, right: StateValue) =>
  left?.kind === right.kind && left.text === right.text;

export const getPageControlValue = ({
  kind,
  text,
}: StateField): StateValue | null => (kind ? { kind, text } : null);

export const getPageControlQuickValue = (field: StateField) => {
  if (field.kind !== 'json') return null;
  switch (field.text) {
    case 'true':
      return true;
    case 'false':
      return false;
    case '0':
      return 0;
    case '1':
      return 1;
    default:
      return null;
  }
};

export const getPageControlDraftValue = (text: string): StateValue | null => {
  if (text.trim() === 'undefined')
    return { kind: 'undefined', text: 'undefined' };
  try {
    JSON.parse(text);
    return { kind: 'json', text };
  } catch {
    return null;
  }
};

export const getCanUndoPageControl = (
  row: PageControlSnapshot,
  undo: PageControlUndo,
) =>
  row.field.editable &&
  getIsSameBinding(row.control.binding, undo.binding) &&
  getIsSameValue(getPageControlValue(row.field), undo.after);

export const usePageWidget = (
  onEmpty: () => void,
  request: PageControlTransport = requestPageControl,
) => {
  const rows = shallowRef<PageControlSnapshot[]>([]);
  const isReading = ref(false);
  const pendingId = ref<string | null>(null);
  const draft = shallowRef<PageControlDraftState | null>(null);
  const hasReadError = ref(false);
  const changes = shallowReactive(new Map<string, PageControlUndo>());
  const notices = shallowReactive(new Map<string, PageControlNoticeState>());
  let timer: ReturnType<typeof setInterval> | undefined;
  let revision = 0;
  let isDisposed = false;
  let isRefreshQueued = false;

  const applyRows = (next: PageControlSnapshot[]) => {
    const before = new Map(rows.value.map((row) => [row.control.id, row]));
    const nextIds = new Set(next.map(({ control }) => control.id));
    for (const id of before.keys()) {
      if (nextIds.has(id)) continue;
      changes.delete(id);
      notices.delete(id);
    }
    for (const row of next) {
      const id = row.control.id;
      const previous = before.get(id);
      const undo = changes.get(id);
      if (
        previous &&
        !getIsSameBinding(previous.control.binding, row.control.binding)
      ) {
        notices.delete(id);
      }
      if (undo && !getCanUndoPageControl(row, undo)) changes.delete(id);
    }
    rows.value = next;
  };

  const stopPolling = () => {
    clearInterval(timer);
    timer = undefined;
  };

  const startPolling = () => {
    if (!isDisposed && document.visibilityState === 'visible')
      timer ??= setInterval(() => void startRead(), 2000);
  };

  const startRead = async () => {
    if (
      isDisposed ||
      document.visibilityState !== 'visible' ||
      isReading.value ||
      pendingId.value ||
      draft.value
    )
      return;
    if (!browser.runtime.id) {
      onEmpty();
      return;
    }
    isRefreshQueued = false;
    const requestedRevision = revision;
    isReading.value = true;
    try {
      const response = await request<'read'>({ op: 'read' });
      if (isDisposed || requestedRevision !== revision) return;
      hasReadError.value = false;
      applyRows(response.rows);
      // A re-export can refresh this mount while the last empty read is in flight.
      if (response.total === 0) stopPolling();
      else startPolling();
    } catch {
      if (!browser.runtime.id) onEmpty();
      if (!isDisposed && requestedRevision === revision)
        hasReadError.value = true;
    } finally {
      isReading.value = false;
      if (isRefreshQueued) void startRead();
    }
  };

  const refresh = () => {
    isRefreshQueued = true;
    startPolling();
    void startRead();
  };

  const visibilityChanged = () => {
    stopPolling();
    if (document.visibilityState === 'visible') refresh();
    else revision += 1;
  };

  onMounted(() => {
    document.addEventListener('visibilitychange', visibilityChanged);
    visibilityChanged();
  });
  onScopeDispose(() => {
    isDisposed = true;
    stopPolling();
    document.removeEventListener('visibilitychange', visibilityChanged);
  });

  const beginEdit = (row: PageControlSnapshot) => {
    const expected = getPageControlValue(row.field);
    if (
      !row.field.editable ||
      !expected ||
      pendingId.value ||
      draft.value ||
      hasReadError.value
    )
      return;
    revision += 1;
    draft.value = {
      id: row.control.id,
      binding: row.control.binding,
      expected,
      text: expected.text,
    };
    notices.delete(row.control.id);
  };

  const setDraft = (text: string) => {
    if (draft.value)
      draft.value = { ...draft.value, text, hasInvalidJson: false };
  };
  const cancelEdit = () => {
    draft.value = null;
    refresh();
  };

  const write = async (
    row: PageControlSnapshot,
    value: StateValue,
    expected: StateValue,
    binding = row.control.binding,
    isUndo = false,
  ) => {
    const id = row.control.id;
    if (
      pendingId.value ||
      hasReadError.value ||
      !row.field.editable ||
      !getIsSameBinding(binding, row.control.binding)
    )
      return;
    revision += 1;
    pendingId.value = id;
    draft.value = null;
    notices.delete(id);
    try {
      const response = await request<'write'>({
        op: 'write',
        controlId: id,
        binding,
        expected,
        value,
      });
      if (isDisposed) return;
      if (
        response.row.control.id !== id ||
        !getIsSameBinding(binding, response.row.control.binding)
      ) {
        changes.delete(id);
        notices.set(id, { text: () => t('pageControlChanged'), isError: true });
        refresh();
        return;
      }
      applyRows(
        rows.value.map((current) =>
          current.control.id === id ? response.row : current,
        ),
      );
      changes.delete(id);
      if (
        response.applied &&
        !isUndo &&
        response.row.field.editable &&
        !getIsSameValue(response.before, response.after)
      ) {
        changes.set(id, {
          binding,
          before: response.before,
          after: response.after,
        });
      }
      notices.set(id, {
        text: () =>
          t(
            response.applied
              ? isUndo
                ? 'pageControlRestored'
                : 'pageControlUpdated'
              : 'pageControlNotApplied',
          ),
        isError: !response.applied,
      });
    } catch (error) {
      if (!isDisposed) {
        changes.delete(id);
        notices.set(id, {
          text:
            error instanceof Error
              ? error.message
              : () => t('pageControlWriteFailed'),
          isError: true,
        });
        refresh();
      }
    } finally {
      pendingId.value = null;
      if (isRefreshQueued) void startRead();
    }
  };

  const quickWrite = (row: PageControlSnapshot, value: boolean | 0 | 1) => {
    const expected = getPageControlValue(row.field);
    if (draft.value || !expected) return;
    return write(row, { kind: 'json', text: JSON.stringify(value) }, expected);
  };

  const saveDraft = (row: PageControlSnapshot) => {
    const current = draft.value;
    if (!current || current.id !== row.control.id) return;
    const value = getPageControlDraftValue(current.text);
    if (!value) {
      draft.value = { ...current, hasInvalidJson: true };
      return;
    }
    return write(row, value, current.expected, current.binding);
  };

  const undo = (row: PageControlSnapshot) => {
    const change = changes.get(row.control.id);
    if (draft.value || !change || !getCanUndoPageControl(row, change)) return;
    return write(row, change.before, change.after, change.binding, true);
  };

  const remove = async (row: PageControlSnapshot) => {
    const id = row.control.id;
    if (pendingId.value || draft.value) return;
    revision += 1;
    pendingId.value = id;
    try {
      await request<'remove'>({ op: 'remove', controlId: id });
      if (!isDisposed)
        applyRows(rows.value.filter((current) => current.control.id !== id));
    } catch (error) {
      if (!isDisposed)
        notices.set(id, {
          text:
            error instanceof Error
              ? error.message
              : () => t('pageControlRemoveFailed'),
          isError: true,
        });
    } finally {
      pendingId.value = null;
      refresh();
    }
  };

  return {
    rows,
    isReading,
    pendingId,
    draft: computed<PageControlDraft | null>(
      () =>
        draft.value && {
          ...draft.value,
          error: draft.value.hasInvalidJson ? t('pageControlInvalidJson') : '',
        },
    ),
    readError: computed(() =>
      hasReadError.value ? t('pageControlReadFailed') : '',
    ),
    changes,
    notices: computed(
      () =>
        new Map<string, PageControlNotice>(
          Array.from(notices, ([id, message]) => [
            id,
            {
              text:
                typeof message.text === 'function'
                  ? message.text()
                  : message.text,
              isError: message.isError,
            },
          ]),
        ),
    ),
    refresh,
    beginEdit,
    setDraft,
    cancelEdit,
    quickWrite,
    saveDraft,
    undo,
    remove,
  };
};
