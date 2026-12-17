<template>
  <aside
    ref="frameList"
    :aria-label="t('componentsFrames')"
    class="tw:flex tw:max-h-[40dvh] tw:min-h-30 tw:w-full tw:min-w-0 tw:shrink-0 tw:flex-col tw:border-b tw:border-default tw:bg-muted tw:sm:max-h-none tw:sm:min-h-0 tw:sm:w-60 tw:sm:border-e tw:sm:border-b-0"
  >
    <div
      class="tw:shrink-0 tw:border-b tw:border-default tw:px-2 tw:pt-2 tw:pb-1"
    >
      <UTooltip :text="t('helpSearch')">
        <UInput
          id="search"
          v-model="searchModel"
          type="search"
          size="sm"
          icon="i-lucide-search"
          aria-keyshortcuts="/"
          :aria-label="t('componentsFrames')"
          :placeholder="t('findComponent')"
          class="tw:group tw:w-full"
          :ui="{
            base: 'tw:h-7 tw:text-xs tw:placeholder:text-muted tw:ring-default tw:duration-150 tw:motion-reduce:transition-none',
            leadingIcon:
              'tw:size-3.5 tw:text-muted tw:transition-colors tw:duration-150 tw:group-focus-within:text-primary tw:motion-reduce:transition-none',
            trailing: 'tw:pointer-events-none tw:pe-2',
          }"
        >
          <template v-if="!search" #trailing>
            <kbd
              aria-hidden="true"
              class="tw:rounded tw:border tw:border-default tw:bg-muted tw:px-1 tw:font-(family-name:--vt-mono) tw:text-[11px]/4 tw:text-muted"
              >/</kbd
            >
          </template>
        </UInput>
      </UTooltip>
      <UTooltip :text="t('helpShowAll')">
        <UCheckbox
          v-model="isShowingAllFrames"
          :label="t('showAllFrames')"
          size="sm"
          class="tw:mt-1"
          :ui="{
            wrapper: 'tw:ms-1',
            label:
              'tw:text-xs tw:leading-6 tw:text-muted tw:transition-colors tw:duration-150 tw:hover:text-default tw:motion-reduce:transition-none',
          }"
        />
      </UTooltip>
    </div>
    <div id="frames" class="tw:min-h-0 tw:overflow-auto tw:overscroll-contain">
      <p
        v-if="!groups.length"
        role="status"
        class="tw:p-3 tw:text-xs/5 tw:text-muted"
      >
        {{ t(search.trim() ? 'noMatchingComponents' : 'noVueFrames') }}
      </p>
      <div
        v-for="({ frame, key, items, selectedItem, searchExpanded, permission }, index) in groups"
        :key="key"
        class="tw:grid tw:grid-cols-[auto_minmax(0,1fr)] tw:items-center tw:border-b tw:border-default tw:px-1.5 tw:py-1.5 tw:transition-colors tw:duration-150 tw:motion-reduce:transition-none"
        :class="{ 'tw:bg-elevated/35': selectedFrameId === frame.frameId }"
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
              class="tw:h-7 tw:w-full tw:min-w-0 tw:justify-start tw:gap-1.5 tw:px-1 tw:py-0 tw:text-left tw:text-xs tw:duration-150 tw:enabled:hover:bg-elevated tw:disabled:pointer-events-none tw:motion-reduce:transition-none"
              :icon="
                frame.frameId === 0
                  ? 'i-lucide-app-window'
                  : 'i-lucide-panels-top-left'
              "
              :ui="{ leadingIcon: 'tw:size-3.5' }"
              color="neutral"
              variant="ghost"
              :active="selectedFrameId === frame.frameId"
              active-color="primary"
              active-variant="ghost"
              size="xs"
              :data-frame-id="frame.frameId"
              :aria-pressed="selectedFrameId === frame.frameId"
              :aria-label="
                t('selectFrameHint', [`${getFrameLabel(frame)} · ${frame.url}`])
              "
              :disabled="isBusy"
              @click="selectFrame(frame, key)"
            >
              <span class="tw:shrink-0 tw:font-semibold">{{
                getFrameLabel(frame)
              }}</span>
              <span
                class="tw:min-w-0 tw:truncate tw:font-(family-name:--vt-mono) tw:text-[11px] tw:font-normal tw:text-muted"
                >{{
                  frame.url
                }}</span
              >
            </UButton>
          </span>
        </UTooltip>
        <UCollapsible
          class="tw:contents"
          :ui="{
            content:
              'tw:col-span-2 tw:min-w-0 tw:data-[state=open]:animate-[collapsible-down_160ms_ease-out] tw:data-[state=closed]:animate-[collapsible-up_160ms_ease-out] tw:motion-reduce:data-[state=open]:animate-none tw:motion-reduce:data-[state=closed]:animate-none',
          }"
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
                class="tw:col-start-1 tw:row-start-1 tw:size-6 tw:justify-center tw:p-0 tw:text-muted tw:duration-150 tw:hover:bg-elevated tw:hover:text-default tw:motion-reduce:transition-none"
                color="neutral"
                variant="ghost"
                size="xs"
                icon="i-lucide-chevron-right"
                :ui="{
                  leadingIcon: [
                    'tw:size-3.5 tw:transition-transform tw:duration-150 tw:ease-out tw:motion-reduce:transition-none',
                    open && 'tw:rotate-90',
                  ],
                }"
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
                root: 'tw:mt-0.5',
                link: 'tw:h-6.5 tw:min-w-32 tw:gap-0.5 tw:ps-0 tw:pe-1.5 tw:py-0 tw:font-(family-name:--vt-mono) tw:text-xs/6 tw:enabled:cursor-pointer tw:before:rounded tw:before:transition-colors tw:before:duration-150 tw:motion-reduce:before:transition-none tw:enabled:hover:before:bg-elevated tw:aria-selected:before:bg-primary/15 tw:aria-selected:enabled:hover:before:bg-primary/20 tw:focus-visible:before:outline-2 tw:focus-visible:before:-outline-offset-2 tw:focus-visible:before:outline-primary',
                listWithChildren: 'tw:ms-3 tw:border-s-0',
                itemWithChildren: 'tree-branch tw:relative tw:ms-0 tw:ps-1',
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
              <template #item="{ item, expanded, selected: isSelected }">
                <span
                  aria-hidden="true"
                  class="tw:pointer-events-none tw:absolute tw:start-0 tw:h-4 tw:w-0.5 tw:rounded-full tw:bg-primary tw:transition-transform tw:duration-150 tw:ease-out tw:motion-reduce:transition-none"
                  :class="{ 'tw:scale-y-0': !isSelected }"
                />
                <UTooltip
                  v-if="item.children?.length"
                  :text="
                    t(expanded ? 'collapseItem' : 'expandItem', [item.label])
                  "
                >
                  <span
                    class="tw:flex tw:size-6 tw:shrink-0 tw:items-center tw:justify-center tw:rounded tw:text-muted tw:transition-colors tw:duration-150 tw:hover:bg-primary/10 tw:hover:text-primary tw:motion-reduce:transition-none"
                    data-tree-toggle
                  >
                    <UIcon
                      name="i-lucide-chevron-right"
                      class="tw:size-3.5 tw:transition-transform tw:duration-150 tw:ease-out tw:motion-reduce:transition-none"
                      :class="{ 'tw:rotate-90': expanded }"
                    />
                  </span>
                </UTooltip>
                <span
                  v-else
                  class="tw:grid tw:size-6 tw:shrink-0 tw:place-items-center"
                  aria-hidden="true"
                >
                  <span
                    class="tw:size-1.5 tw:rotate-45 tw:rounded-[1px] tw:border tw:border-current"
                    :class="{
                      'tw:text-muted': !isSelected,
                      'tw:bg-primary': isSelected,
                    }"
                  />
                </span>
                <UTooltip :text="t('selectComponentHint', [item.label])">
                  <span
                    class="tw:flex tw:min-w-0 tw:flex-1 tw:items-center tw:justify-between tw:gap-1"
                    :data-component-id="item.id"
                  >
                    <span
                      class="tw:min-w-0 tw:truncate"
                      :class="{ 'tw:font-semibold': isSelected }"
                      >{{
                        item.label
                      }}</span
                    >
                    <span
                      class="tw:max-w-1/2 tw:shrink-0 tw:truncate tw:text-[11px] tw:tabular-nums tw:text-muted"
                    >
                      <span class="tw:text-(--vt-iris)"
                        >v{{ item.version }}</span
                      >
                      #{{ item.id }}
                    </span>
                  </span>
                </UTooltip>
              </template>
            </UTree>
            <template v-if="frame.error">
              <small
                class="tw:mt-0.5 tw:block tw:px-1.5 tw:text-xs/5 tw:text-muted"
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
                  class="tw:mt-1 tw:inline-flex tw:max-w-full tw:px-1.5"
                  :class="{ 'tw:cursor-not-allowed': isBusy }"
                >
                  <UButton
                    type="button"
                    class="tw:min-w-0 tw:wrap-anywhere tw:text-left tw:whitespace-normal tw:disabled:pointer-events-none"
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
              class="tw:mt-0.5 tw:block tw:px-1.5 tw:text-xs/5 tw:text-muted"
            >
              {{ t('vueNotFound') }}
            </small>
            <small
              v-if="frame.truncated"
              class="tw:mt-0.5 tw:block tw:px-1.5 tw:text-xs/5 tw:text-muted"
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

<style scoped>
/* The branch meets the center of each 26px row, under its parent's chevron. */
:deep(.tree-branch)::before,
:deep(.tree-branch)::after {
  content: "";
  position: absolute;
  inset-inline-start: 0;
  background: var(--ui-border);
  pointer-events: none;
}
:deep(.tree-branch)::before {
  inset-block: 0;
  width: 1px;
}
:deep(.tree-branch:last-child)::before {
  height: 13px;
}
:deep(.tree-branch)::after {
  top: 13px;
  width: 9px;
  height: 1px;
}
</style>
