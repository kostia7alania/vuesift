import { onScopeDispose, ref, shallowReactive } from 'vue';
import {
  getLastStatePinKey,
  getStatePinEntries,
  getStatePinPrefix,
  subscribeStatePinEntries,
  writeStatePin,
} from './api/statePins';

type PinError = 'statePinsReadFailed' | 'statePinWriteFailed';

export const useStatePins = () => {
  const entries = shallowReactive(new Map<string, unknown>());
  const pendingKeys = shallowReactive(new Set<string>());
  const error = ref<PinError | null>(null);
  const isLoading = ref(true);
  let changedDuringRead: Set<string> | null = new Set();
  // Observe only in-flight local writes. A later storage event takes precedence.
  const observedWrites = new Map<string, boolean>();
  let unsubscribe: (() => void) | undefined;
  let isDisposed = false;

  const apply = (key: string, value: unknown) => {
    if (value === undefined) entries.delete(key);
    else entries.set(key, value);
  };

  const load = async () => {
    try {
      unsubscribe = subscribeStatePinEntries((key, value) => {
        changedDuringRead?.add(key);
        if (observedWrites.has(key)) observedWrites.set(key, true);
        apply(key, value);
      });
      const stored = await getStatePinEntries();
      if (isDisposed) return;
      for (const [key, value] of stored) {
        if (!changedDuringRead?.has(key)) apply(key, value);
      }
    } catch {
      if (!isDisposed) error.value = 'statePinsReadFailed';
    } finally {
      changedDuringRead = null;
      isLoading.value = false;
    }
  };

  const loaded = load();
  onScopeDispose(() => {
    isDisposed = true;
    unsubscribe?.();
  });

  const getPaths = (target: string | null) => {
    const prefix = target ? getStatePinPrefix(target) : null;
    const paths = new Set<string>();
    if (prefix) {
      for (const [key, value] of entries) {
        if (value === true && key.startsWith(prefix))
          paths.add(key.slice(prefix.length));
      }
    }
    return paths;
  };

  const getPendingPaths = (target: string | null) => {
    const prefix = target ? getStatePinPrefix(target) : null;
    const paths = new Set<string>();
    if (prefix) {
      for (const key of pendingKeys) {
        if (key.startsWith(prefix)) paths.add(key.slice(prefix.length));
      }
    }
    return paths;
  };

  const getLastTarget = (tabId: number) => {
    const target = entries.get(getLastStatePinKey(tabId));
    return typeof target === 'string' && getPaths(target).size ? target : null;
  };

  const toggle = async (tabId: number, target: string, path: string) => {
    const key = getStatePinPrefix(target) + path;
    if (isLoading.value || pendingKeys.has(key)) return;
    error.value = null;
    pendingKeys.add(key);
    observedWrites.set(key, false);
    const isPinned = entries.get(key) !== true;
    try {
      // Start the storage write from the click, before the popup can be closed.
      await writeStatePin(tabId, target, path, isPinned);
      if (!isDisposed && !observedWrites.get(key))
        apply(key, isPinned ? true : undefined);
    } catch {
      if (!isDisposed) error.value = 'statePinWriteFailed';
    } finally {
      observedWrites.delete(key);
      pendingKeys.delete(key);
    }
  };

  return {
    loaded,
    isLoading,
    error,
    getPaths,
    getPendingPaths,
    getLastTarget,
    toggle,
  };
};
