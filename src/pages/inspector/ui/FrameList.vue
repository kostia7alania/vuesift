<template>
  <aside
    ref="frameList"
    class="tw:max-h-[40dvh] tw:min-h-30 tw:w-full tw:shrink-0 tw:overflow-auto tw:border-b tw:border-default tw:bg-muted tw:sm:max-h-none tw:sm:min-h-0 tw:sm:w-60 tw:sm:border-e tw:sm:border-b-0"
  >
    <div class="tw:sticky tw:top-0 tw:z-10 tw:bg-muted tw:p-2">
      <UTooltip :text="t('helpSearch')">
        <UInput
          id="search"
          v-model="searchModel"
          type="search"
          size="sm"
          :aria-label="t('componentsFrames')"
          :placeholder="t('findComponent')"
          class="tw:w-full"
          :ui="{ base: 'tw:cursor-text' }"
        />
      </UTooltip>
      <UTooltip :text="t('helpShowAll')">
        <UCheckbox
          v-model="isShowingAllFrames"
          :label="t('showAllFrames')"
          class="tw:mt-1"
          :ui="{ label: 'tw:text-xs' }"
        />
      </UTooltip>
    </div>
    <div id="frames">
      <p v-if="!groups.length" class="tw:p-3 tw:text-xs tw:text-muted">
        {{ t(search.trim() ? 'noMatchingComponents' : 'noVueFrames') }}
      </p>
      <div
        v-for="({ frame, key, items, selectedItem, searchExpanded, permission }, index) in groups"
        :key="key"
        class="tw:grid tw:grid-cols-[auto_minmax(0,1fr)] tw:items-center tw:border-t tw:border-s-2 tw:border-default tw:px-2 tw:py-1"
        :class="
          selectedFrameId === frame.frameId
            ? 'tw:border-s-primary'
            : 'tw:border-s-transparent'
        "
        @pointerover="highlightFrameRow($event, frame)"
        @pointerleave="clearPointerHighlight($event, frame)"
        @focusin="highlightFrameRow($event, frame)"
        @focusout="clearFocusHighlight($event, frame)"
      >
        <UTooltip
          :text="isBusy ? t('helpBusy') : t('selectFrameHint', [frame.url])"
        >
          <span
            class="tw:col-start-2 tw:row-start-1 tw:min-w-0"
            :class="{ 'tw:cursor-not-allowed': isBusy }"
          >
            <UButton
              type="button"
              class="tw:min-h-6 tw:w-full tw:min-w-0 tw:justify-start tw:disabled:pointer-events-none tw:px-1 tw:py-0.5 tw:text-left tw:font-mono tw:text-xs/5 tw:enabled:hover:bg-primary/15"
              color="neutral"
              variant="ghost"
              :active="selectedFrameId === frame.frameId"
              active-color="primary"
              active-variant="soft"
              size="xs"
              :data-frame-id="frame.frameId"
              :aria-pressed="selectedFrameId === frame.frameId"
              :aria-label="
                t('selectFrameHint', [`${getFrameLabel(frame)} · ${frame.url}`])
              "
              :disabled="isBusy"
              @click="selectFrame(frame, key)"
            >
              <span class="tw:shrink-0">{{ getFrameLabel(frame) }}</span>
              <span class="tw:min-w-0 tw:truncate tw:text-info">{{
                frame.url
              }}</span>
            </UButton>
          </span>
        </UTooltip>
        <UCollapsible
          class="tw:contents"
          :ui="{ content: 'tw:col-span-2' }"
          :open="getView(key)?.isOpen ?? (Boolean(query) || index === 0)"
          @update:open="updateView(key, { isOpen: $event })"
        >
          <template #default="{ open }">
            <UTooltip
              :text="
                t(open ? 'collapseItem' : 'expandItem', [getFrameLabel(frame)])
              "
            >
              <UButton
                type="button"
                class="tw:col-start-1 tw:row-start-1 tw:me-1 tw:size-6 tw:justify-center tw:p-0"
                color="neutral"
                variant="soft"
                size="xs"
                :icon="
                  open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'
                "
                :ui="{ leadingIcon: 'tw:size-3.5' }"
                :aria-label="
                  t(open ? 'collapseItem' : 'expandItem', [
                    getFrameLabel(frame),
                  ])
                "
              />
            </UTooltip>
          </template>
          <template #content>
            <UTree
              v-if="items.length"
              :items="items"
              :model-value="selectedItem"
              :expanded="getView(key)?.expanded ?? searchExpanded"
              :get-key="getComponentKey"
              :aria-label="getFrameLabel(frame)"
              :disabled="isBusy"
              :ui="{
                link: 'tw:h-6 tw:gap-1 tw:px-1 tw:py-0 tw:font-mono tw:text-xs/6 tw:enabled:cursor-pointer tw:enabled:hover:before:bg-accented tw:aria-selected:before:bg-primary/20 tw:aria-selected:font-semibold tw:focus-visible:before:outline-primary',
                listWithChildren: 'tw:ms-2',
                itemWithChildren: 'tw:ps-2',
              }"
              size="xs"
              @select="
                (event: TreeAction, item: ComponentTreeItem) =>
                  selectTreeItem(event, frame, item)
              "
              @toggle="toggleTreeItem"
              @update:expanded="updateView(key, { expanded: $event })"
              @pointerover="highlightComponentRow($event, frame)"
              @pointerout="clearComponentRow($event, frame)"
              @focusin="highlightComponentRow($event, frame)"
              @focusout="clearComponentRow($event, frame)"
            >
              <template #item="{ item, expanded }">
                <UTooltip
                  v-if="item.children?.length"
                  :text="
                    t(expanded ? 'collapseItem' : 'expandItem', [item.label])
                  "
                >
                  <span
                    class="tw:flex tw:size-6 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-sm tw:bg-elevated tw:hover:bg-accented"
                    data-tree-toggle
                  >
                    <UIcon
                      :name="
                        expanded
                          ? 'i-lucide-chevron-down'
                          : 'i-lucide-chevron-right'
                      "
                      class="tw:size-3.5 tw:text-primary"
                    />
                  </span>
                </UTooltip>
                <span v-else class="tw:size-6 tw:shrink-0" aria-hidden="true" />
                <UTooltip :text="t('selectComponentHint', [item.label])">
                  <span
                    class="tw:flex tw:min-w-0 tw:flex-1 tw:items-center tw:justify-between tw:gap-1"
                    :data-component-id="item.id"
                  >
                    <span class="tw:min-w-0 tw:truncate">{{ item.label }}</span>
                    <span class="tw:shrink-0 tw:text-muted"
                      >v{{ item.version }} #{{ item.id }}</span
                    >
                  </span>
                </UTooltip>
              </template>
            </UTree>
            <template v-if="frame.error">
              <small
                class="tw:mt-0.5 tw:block tw:text-muted"
                :title="frame.error"
                >{{
                  t('noFrameAccess')
                }}</small
              >
              <UTooltip
                v-if="permission"
                :text="
                  isBusy ? t('helpBusy') : t('allowHost', [permission.host])
                "
              >
                <span
                  class="tw:mt-2 tw:inline-flex"
                  :class="{ 'tw:cursor-not-allowed': isBusy }"
                >
                  <UButton
                    type="button"
                    class="tw:disabled:pointer-events-none"
                    color="neutral"
                    variant="soft"
                    size="xs"
                    :disabled="isBusy"
                    @click="emit('allow', frame)"
                  >
                    {{ t('allowHost', [permission.host]) }}
                  </UButton>
                </span>
              </UTooltip>
            </template>
            <small
              v-else-if="!items.length"
              class="tw:mt-0.5 tw:block tw:text-muted"
            >
              {{ t('vueNotFound') }}
            </small>
            <small
              v-if="frame.truncated"
              class="tw:mt-0.5 tw:block tw:text-muted"
            >
              {{ t('scanTruncated') }}
            </small>
          </template>
        </UCollapsible>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import {
  UButton,
  UCheckbox,
  UCollapsible,
  UIcon,
  UInput,
  UTooltip,
  UTree,
} from '@/shared/ui';
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue';
import { t } from '@/shared/lib';
import { getFramePermission } from '../api/frameBridge';
import type {
  ComponentSelection,
  ComponentSummary,
  InspectionFrame,
} from '../types';

type ComponentTreeItem = {
  id: string;
  label: string;
  version: string;
  children?: ComponentTreeItem[];
};

type FrameView = { isOpen?: boolean; expanded?: string[] };
type TreeAction = CustomEvent<{ originalEvent: Event }>;

const props = defineProps<{
  frames: InspectionFrame[];
  selected: ComponentSelection | null;
  selectedFrameId: number | null;
  frameFocusRevision: number;
  search: string;
  isBusy: boolean;
}>();
const emit = defineEmits<{
  'update:search': [value: string];
  select: [frame: InspectionFrame, id: string];
  'select-frame': [frame: InspectionFrame];
  highlight: [frame: InspectionFrame];
  'clear-highlight': [frame: InspectionFrame];
  'highlight-component': [frame: InspectionFrame, id: string];
  'clear-component-highlight': [frame: InspectionFrame, id: string];
  allow: [frame: InspectionFrame];
}>();
const frameList = useTemplateRef<HTMLElement>('frameList');
const isShowingAllFrames = ref(false);

const searchModel = computed({
  get: () => props.search,
  set: (value: string) => emit('update:search', value),
});

const query = computed(() => props.search.trim().toLowerCase());
const frameViews = reactive(new Map<string, FrameView>());
const searchViews = reactive(new Map<string, FrameView>());
const getFrameKey = (frame: InspectionFrame) =>
  JSON.stringify([frame.frameId, frame.documentId ?? frame.url, frame.token]);
const getFrameLabel = (frame: InspectionFrame) =>
  frame.frameId === 0 ? t('page') : `iframe ${frame.frameId}`;
const getComponentKey = (item: ComponentTreeItem) => item.id;

const getView = (key: string) =>
  (query.value ? searchViews : frameViews).get(key);
const updateView = (key: string, patch: FrameView) => {
  const views = query.value ? searchViews : frameViews;
  views.set(key, { ...views.get(key), ...patch });
};

const getTree = (components: ComponentSummary[]) => {
  const items = new Map<string, ComponentTreeItem>(
    components.map(({ id, name, version }) => [
      id,
      { id, label: name, version },
    ]),
  );
  const roots: ComponentTreeItem[] = [];
  for (const { id, parentId } of components) {
    const item = items.get(id);
    if (!item) continue;
    const parent = parentId ? items.get(parentId) : undefined;
    if (parent) {
      parent.children ??= [];
      parent.children.push(item);
    } else roots.push(item);
  }
  return { items, roots };
};

const groups = computed(() =>
  props.frames.flatMap((frame) => {
    if (!isShowingAllFrames.value && !frame.components.length) return [];
    const { items, roots } = getTree(frame.components);
    const key = getFrameKey(frame);
    const hasUrlMatch = frame.url.toLowerCase().includes(query.value);
    const searchExpanded: string[] = [];
    const filterMatches = (
      branches: ComponentTreeItem[],
    ): ComponentTreeItem[] =>
      branches.flatMap((branch) => {
        const children = branch.children ? filterMatches(branch.children) : [];
        if (children.length) searchExpanded.push(branch.id);
        if (
          !children.length &&
          !`${branch.label} ${frame.url}`.toLowerCase().includes(query.value)
        )
          return [];
        return [
          { ...branch, children: children.length ? children : undefined },
        ];
      });
    const visibleItems = hasUrlMatch ? roots : filterMatches(roots);
    if (!hasUrlMatch && !visibleItems.length) return [];
    const selection = props.selected;
    const selectedItem =
      selection?.frameId === frame.frameId && selection.token === frame.token
        ? items.get(selection.id)
        : undefined;
    return [
      {
        frame,
        key,
        items: visibleItems,
        selectedItem,
        searchExpanded,
        permission: getFramePermission(frame),
      },
    ];
  }),
);

const selectedPath = computed(() => {
  const frame = props.frames.find(
    ({ frameId }) => frameId === props.selectedFrameId,
  );
  if (!frame) return;
  const selected = props.selected;
  const id =
    selected?.frameId === frame.frameId && selected.token === frame.token
      ? selected.id
      : null;
  const parents = new Map(
    frame.components.map(({ id, parentId }) => [id, parentId]),
  );
  const ancestors = new Set<string>();
  let parent = id ? parents.get(id) : null;
  while (parent && !ancestors.has(parent)) {
    ancestors.add(parent);
    parent = parents.get(parent);
  }
  return { key: getFrameKey(frame), id, ancestors };
});

const revealSelection = () => {
  const route = selectedPath.value;
  if (!route) return;
  const view = frameViews.get(route.key);
  frameViews.set(route.key, {
    isOpen: true,
    expanded: [...new Set([...(view?.expanded ?? []), ...route.ancestors])],
  });
  if (query.value) {
    const expanded =
      getView(route.key)?.expanded ??
      groups.value.find(({ key }) => key === route.key)?.searchExpanded ??
      [];
    updateView(route.key, {
      isOpen: true,
      expanded: [...new Set([...expanded, ...route.ancestors])],
    });
  }
};

const selectFrame = (frame: InspectionFrame, key: string) => {
  updateView(key, { isOpen: true });
  emit('select-frame', frame);
};

const getIsToggleClick = ({ detail }: TreeAction) => {
  const target = detail.originalEvent.target;
  return (
    detail.originalEvent.type === 'click' &&
    target instanceof Element &&
    Boolean(target.closest('[data-tree-toggle]'))
  );
};

const selectTreeItem = (
  event: TreeAction,
  frame: InspectionFrame,
  item: ComponentTreeItem,
) => {
  event.preventDefault();
  if (!getIsToggleClick(event)) emit('select', frame, item.id);
};

const toggleTreeItem = (event: TreeAction) => {
  if (event.detail.originalEvent.type === 'click' && !getIsToggleClick(event))
    event.preventDefault();
};

watch(query, () => searchViews.clear());
watch(
  () => props.frames,
  (frames) => {
    const keys = new Set(frames.map(getFrameKey));
    for (const views of [frameViews, searchViews]) {
      for (const key of views.keys()) if (!keys.has(key)) views.delete(key);
    }
  },
);
watch(
  () => {
    const route = selectedPath.value;
    return route && JSON.stringify([route.key, route.id, ...route.ancestors]);
  },
  revealSelection,
  { immediate: true },
);

const getComponentRow = (target: EventTarget | null) =>
  target instanceof Element ? target.closest('[role="treeitem"]') : null;

const getRowComponentId = (row: Element | null) =>
  row?.querySelector<HTMLElement>('[data-component-id]')?.dataset.componentId;

const highlightFrameRow = (event: Event, frame: InspectionFrame) => {
  if (!getComponentRow(event.target)) emit('highlight', frame);
};

const highlightComponentRow = (
  event: PointerEvent | FocusEvent,
  frame: InspectionFrame,
) => {
  const row = getComponentRow(event.target);
  if (row === getComponentRow(event.relatedTarget)) return;
  const id = getRowComponentId(row);
  if (id) emit('highlight-component', frame, id);
};

const clearComponentRow = (
  event: PointerEvent | FocusEvent,
  frame: InspectionFrame,
) => {
  const row = getComponentRow(event.target);
  if (
    !row ||
    row === getComponentRow(event.relatedTarget) ||
    (event.type === 'focusout'
      ? row.matches(':hover')
      : row === getComponentRow(document.activeElement))
  )
    return;
  const id = getRowComponentId(row);
  if (id) emit('clear-component-highlight', frame, id);
};

const clearPointerHighlight = (event: PointerEvent, frame: InspectionFrame) => {
  const group = event.currentTarget;
  if (group instanceof HTMLElement && !group.contains(document.activeElement))
    emit('clear-highlight', frame);
};

const clearFocusHighlight = (event: FocusEvent, frame: InspectionFrame) => {
  const group = event.currentTarget;
  if (
    group instanceof HTMLElement &&
    !(
      event.relatedTarget instanceof Node && group.contains(event.relatedTarget)
    ) &&
    !group.matches(':hover')
  ) {
    emit('clear-highlight', frame);
  }
};

watch(
  () => props.frameFocusRevision,
  async () => {
    const selectedFrame = props.frames.find(
      (frame) => frame.frameId === props.selectedFrameId,
    );
    if (selectedFrame && !selectedFrame.components.length)
      isShowingAllFrames.value = true;
    revealSelection();
    await nextTick();
    const heading = frameList.value?.querySelector<HTMLButtonElement>(
      `[data-frame-id="${props.selectedFrameId}"]`,
    );
    if (heading?.getClientRects().length) heading.focus();
  },
);
</script>
