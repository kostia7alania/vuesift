import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import {
  addPageControl,
  getPageControlId,
  getPageControls,
  removePageControl,
  subscribePageControls,
} from './api/pageControls';
import { getStateFieldPath } from './lib';
import type { PageControlDefinition } from './pageControlTypes';
import { getStatePinTarget } from './pinTargets';
import { t } from '@/shared/lib';
import type {
  ComponentDetail,
  InspectionFrame,
  StateField,
  StateScope,
} from './types';

type ControlContext = {
  tabId: number | null;
  frame: InspectionFrame | null;
  component: ComponentDetail | null;
  isBusy: boolean;
};

export const usePageControls = (
  getContext: () => ControlContext,
  setStatus: (text: string | (() => string), isError?: boolean) => void,
) => {
  const definitions = shallowRef<PageControlDefinition[]>([]);
  const pending = ref(new Set<string>());
  let stopSubscription: (() => void) | undefined;
  let loadRevision = 0;
  let isDisposed = false;
  const context = computed(getContext);
  const target = computed(() =>
    getStatePinTarget(
      context.value.tabId,
      context.value.frame,
      context.value.component?.id,
    ),
  );

  const getIsCurrentControl = (definition: PageControlDefinition) => {
    const { frame, component } = context.value;
    return (
      definition.target === target.value &&
      frame !== null &&
      component !== null &&
      (definition.binding.documentId !== frame.documentId ||
        (definition.binding.frameId === frame.frameId &&
          definition.binding.token === frame.token &&
          definition.binding.componentId === component.id))
    );
  };

  const paths = computed(
    () =>
      new Set(
        definitions.value
          .filter(getIsCurrentControl)
          .map(({ scope, key }) => getStateFieldPath(scope, key)),
      ),
  );
  const pendingPaths = computed(() => {
    const currentTarget = target.value;
    const paths = new Set<string>();
    for (const { name, fields } of context.value.component?.sections ?? []) {
      for (const field of fields) {
        if (
          context.value.isBusy ||
          (currentTarget &&
            pending.value.has(getPageControlId(currentTarget, name, field.key)))
        )
          paths.add(getStateFieldPath(name, field.key));
      }
    }
    return paths;
  });

  watch(
    () => context.value.tabId,
    (tabId) => {
      stopSubscription?.();
      stopSubscription = undefined;
      definitions.value = [];
      const revision = ++loadRevision;
      if (tabId === null) return;
      let didChange = false;
      try {
        stopSubscription = subscribePageControls(tabId, (updated) => {
          if (isDisposed || revision !== loadRevision) return;
          didChange = true;
          definitions.value = updated;
        });
      } catch (error) {
        setStatus(error instanceof Error ? error.message : String(error), true);
      }
      void getPageControls(tabId)
        .then((stored) => {
          if (!isDisposed && revision === loadRevision && !didChange)
            definitions.value = stored;
        })
        .catch((error) => {
          if (!isDisposed && revision === loadRevision)
            setStatus(
              error instanceof Error ? error.message : String(error),
              true,
            );
        });
    },
    { immediate: true },
  );

  const toggle = async (scope: StateScope, field: StateField) => {
    const { tabId, frame, component, isBusy } = context.value;
    const currentTarget = target.value;
    if (
      isDisposed ||
      isBusy ||
      tabId === null ||
      !frame?.documentId ||
      !frame.token ||
      !component ||
      !currentTarget
    )
      return;
    const id = getPageControlId(currentTarget, scope, field.key);
    if (pending.value.has(id)) return;
    const currentIdentity = JSON.stringify([
      tabId,
      frame.documentId,
      frame.token,
      component.id,
    ]);
    const getIsCurrent = () => {
      const current = context.value;
      return (
        !isDisposed &&
        target.value === currentTarget &&
        currentIdentity ===
          JSON.stringify([
            current.tabId,
            current.frame?.documentId,
            current.frame?.token,
            current.component?.id,
          ])
      );
    };
    const isRemoving = definitions.value.some(
      (definition) => definition.id === id && getIsCurrentControl(definition),
    );
    pending.value = new Set([...pending.value, id]);
    try {
      if (isRemoving) await removePageControl(tabId, id);
      else
        await addPageControl(tabId, {
          target: currentTarget,
          scope,
          key: field.key,
          binding: {
            frameId: frame.frameId,
            documentId: frame.documentId,
            token: frame.token,
            componentId: component.id,
          },
        });
      if (getIsCurrent())
        setStatus(() =>
          t(isRemoving ? 'pageControlRemoved' : 'pageControlAdded'),
        );
    } catch (error) {
      if (getIsCurrent())
        setStatus(error instanceof Error ? error.message : String(error), true);
    } finally {
      const updated = new Set(pending.value);
      updated.delete(id);
      pending.value = updated;
    }
  };

  const remove = async (id: string) => {
    const tabId = context.value.tabId;
    if (isDisposed || tabId === null || pending.value.has(id)) return;
    pending.value = new Set([...pending.value, id]);
    try {
      await removePageControl(tabId, id);
      if (!isDisposed && context.value.tabId === tabId)
        setStatus(() => t('pageControlRemoved'));
    } catch (error) {
      if (!isDisposed && context.value.tabId === tabId)
        setStatus(error instanceof Error ? error.message : String(error), true);
    } finally {
      const updated = new Set(pending.value);
      updated.delete(id);
      pending.value = updated;
    }
  };

  onScopeDispose(() => {
    isDisposed = true;
    loadRevision += 1;
    stopSubscription?.();
  });

  return {
    definitions,
    pendingIds: pending,
    paths,
    pendingPaths,
    toggle,
    remove,
  };
};
