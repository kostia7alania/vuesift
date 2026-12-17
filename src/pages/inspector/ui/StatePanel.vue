<template>
  <section
    id="inspector"
    class="tw:min-h-0 tw:min-w-0 tw:flex-1 tw:overflow-auto tw:px-2.5 tw:py-2"
    :aria-label="t('componentState')"
  >
    <header class="tw:flex tw:items-start tw:justify-between tw:gap-1">
      <h1
        v-if="component && frame"
        class="tw:min-w-0 tw:wrap-anywhere tw:text-sm tw:font-semibold"
      >
        {{ component.name }}
      </h1>
      <slot name="actions" />
    </header>
    <p
      v-if="pinError"
      role="status"
      class="tw:mt-1 tw:px-1 tw:text-xs tw:text-error"
    >
      {{ t(pinError) }}
    </p>
    <template v-if="component && frame">
      <small class="tw:text-muted"
        >Vue · #{{ component.id }} · iframe {{ frame.frameId }}</small
      >
      <UTooltip v-if="undo" :text="isBusy ? t('helpBusy') : t('helpUndo')">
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
            @click="emit('undo')"
          >
            {{ t('undoField', [`${undo.scope}.${undo.key}`]) }}
          </UButton>
        </span>
      </UTooltip>
      <div class="tw:mt-2 tw:flex tw:items-center tw:gap-1">
        <UInput
          v-model="search"
          size="sm"
          icon="i-lucide-search"
          class="tw:min-w-0 tw:flex-1"
          :aria-label="t('filterState')"
          :placeholder="t('filterState')"
          :disabled="Boolean(edit)"
        />
        <UTooltip v-if="search" :text="t('clearStateFilter')">
          <UButton
            type="button"
            color="neutral"
            variant="soft"
            size="xs"
            icon="i-lucide-x"
            class="tw:size-6 tw:shrink-0 tw:justify-center tw:p-0"
            :ui="{ leadingIcon: 'tw:size-3.5' }"
            :aria-label="t('clearStateFilter')"
            :disabled="Boolean(edit)"
            @click="search = ''"
          />
        </UTooltip>
      </div>
      <p
        v-if="clipboardStatus"
        role="status"
        class="tw:mt-1 tw:px-1 tw:text-xs"
        :class="
          clipboardStatus === 'stateCopyFailed'
            ? 'tw:text-error'
            : 'tw:text-muted'
        "
      >
        {{ t(clipboardStatus) }}
      </p>
      <p
        v-if="query && !visibleSections.length"
        role="status"
        class="tw:mt-2 tw:px-1 tw:text-xs tw:text-muted"
      >
        {{ t('noMatchingState') }}
      </p>
      <UCollapsible
        v-for="section in displayedSections"
        :key="section.id"
        class="tw:mt-2"
        :open="sectionView.get(section.id)?.isOpen ?? true"
        @update:open="updateSectionView(section.id, { isOpen: $event })"
        :unmount-on-hide="false"
      >
        <template #default="{ open }">
          <UTooltip
            :text="t(open ? 'collapseItem' : 'expandItem', [section.name])"
          >
            <UButton
              type="button"
              color="neutral"
              variant="soft"
              size="xs"
              :icon="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
              class="tw:min-h-6 tw:w-full tw:px-1 tw:py-0 tw:font-mono tw:text-xs/6 tw:font-semibold tw:text-primary"
              :ui="{ leadingIcon: 'tw:size-3.5' }"
            >
              {{ section.name }}
              <span class="tw:text-muted">{{ section.items.length }}</span>
            </UButton>
          </UTooltip>
        </template>
        <template #content>
          <UTree
            v-if="section.items.length"
            :items="section.items"
            :aria-label="section.name"
            :get-key="getItemId"
            :expanded="
              sectionView.get(section.id)?.expanded ?? section.expanded
            "
            @update:expanded="
              updateSectionView(section.id, { expanded: $event })
            "
            :ui="{ listWithChildren: 'tw:ms-2', itemWithChildren: 'tw:ps-2' }"
            @select="preventSelection"
            @toggle="preventActionToggle"
          >
            <template #item-wrapper="{ item, expanded, handleToggle }">
              <!-- biome-ignore lint/a11y/useFocusableInteractive: Reka TreeItem supplies roving tabindex through as-child. -->
              <div
                class="tw:flex tw:min-h-6 tw:items-center tw:gap-1 tw:rounded-sm tw:px-1 tw:font-mono tw:text-xs/6 tw:focus-within:bg-elevated tw:focus-visible:outline tw:focus-visible:-outline-offset-1 tw:focus-visible:outline-primary"
                role="treeitem"
                :class="{
                  'tw:cursor-pointer tw:hover:bg-accented':
                    item.children?.length,
                  'tw:hover:bg-elevated': item.field && !item.children?.length,
                }"
                @keydown.enter.space.self="
                  item.children?.length && handleToggle()
                "
              >
                <UTooltip
                  v-if="item.children?.length"
                  :text="
                    t(expanded ? 'collapseItem' : 'expandItem', [item.label])
                  "
                >
                  <span class="tw:flex tw:size-3.5 tw:shrink-0 tw:items-center">
                    <UIcon
                      :name="
                        expanded
                          ? 'i-lucide-chevron-down'
                          : 'i-lucide-chevron-right'
                      "
                      class="tw:size-3.5 tw:shrink-0 tw:text-primary"
                    />
                  </span>
                </UTooltip>
                <span
                  v-else
                  class="tw:size-3.5 tw:shrink-0"
                  aria-hidden="true"
                />
                <span
                  class="tw:max-w-1/2 tw:shrink-0 tw:overflow-hidden tw:text-ellipsis tw:whitespace-pre"
                  :title="item.children?.length ? undefined : item.label"
                  >{{ item.label || '""' }}:</span
                >
                <ValueEditor
                  v-if="
                    item.field &&
                    getIsEditingRow(section.id, item) &&
                    edit?.presentation === 'inline'
                  "
                  inline
                  :edit="edit"
                  :is-busy="isBusy"
                  :error="editError"
                  @close="emit('close-edit')"
                  @save="(kind, text) => emit('save', kind, text)"
                />
                <template v-else>
                  <UTooltip
                    v-if="item.field && item.booleanValue !== undefined"
                    :text="
                      isBusy
                        ? t('helpBusy')
                        : t(item.field.editable ? 'helpBoolean' : 'helpView', [
                            item.label,
                          ])
                    "
                  >
                    <div
                      class="tw:inline-flex tw:shrink-0"
                      :class="{
                        'tw:cursor-not-allowed': isBusy || !item.field.editable,
                      }"
                    >
                      <UCheckbox
                        :model-value="item.booleanValue"
                        :label="item.text"
                        :aria-label="`${item.label}: ${item.text}`"
                        :disabled="isBusy || !item.field.editable"
                        :ui="{
                          root: 'tw:shrink-0',
                          container: 'tw:h-6',
                          label: 'tw:font-mono tw:text-xs/6 tw:text-warning',
                          base: 'tw:size-3.5 tw:disabled:pointer-events-none tw:focus-visible:ring-2 tw:focus-visible:ring-primary',
                        }"
                        @click.stop
                        @keydown.stop
                        @update:model-value="
                          (value) => updateBoolean(section.id, item, value)
                        "
                      />
                    </div>
                  </UTooltip>
                  <span
                    v-else
                    class="tw:min-w-0 tw:overflow-hidden tw:text-ellipsis tw:whitespace-pre"
                    :class="item.valueClass ?? 'tw:text-muted'"
                    :title="item.children?.length ? undefined : item.text"
                    >{{
                      item.text
                    }}</span
                  >
                  <UTooltip
                    v-if="item.field"
                    :text="
                      isBusy
                        ? t('helpBusy')
                        : t(item.field.editable ? 'helpEdit' : 'helpView', [
                            item.label,
                          ])
                    "
                  >
                    <span
                      class="tw:inline-flex tw:shrink-0"
                      :class="{ 'tw:cursor-not-allowed': isBusy }"
                      data-state-action
                    >
                      <UButton
                        type="button"
                        color="neutral"
                        variant="soft"
                        size="xs"
                        :icon="
                          item.field.editable
                            ? 'i-lucide-pencil'
                            : 'i-lucide-eye'
                        "
                        class="tw:size-6 tw:shrink-0 tw:justify-center tw:p-0 tw:disabled:pointer-events-none"
                        :ui="{ leadingIcon: 'tw:size-3.5' }"
                        :aria-label="`${t(item.field.editable ? 'edit' : 'view')} ${item.label}`"
                        :disabled="isBusy"
                        :loading="
                          isBusy &&
                          edit?.presentation === 'quick' &&
                          getIsEditingRow(section.id, item)
                        "
                        @keydown.enter.space.stop
                        @click.stop="openEditor(section.id, item)"
                      />
                    </span>
                  </UTooltip>
                  <span
                    class="tw:ms-auto tw:inline-flex tw:shrink-0"
                    data-state-action
                  >
                    <UTooltip
                      v-if="!item.isUnavailable"
                      :text="t(getCopyValueLabel(item))"
                    >
                      <UButton
                        type="button"
                        color="neutral"
                        variant="ghost"
                        size="xs"
                        icon="i-lucide-copy"
                        class="tw:size-6 tw:justify-center tw:p-0"
                        :ui="{ leadingIcon: 'tw:size-3.5' }"
                        :aria-label="`${t(getCopyValueLabel(item))} ${item.path}`"
                        @keydown.enter.space.stop
                        @click.stop="copyItem(item, false)"
                      />
                    </UTooltip>
                    <UTooltip :text="t('copyStatePath')">
                      <UButton
                        type="button"
                        color="neutral"
                        variant="ghost"
                        size="xs"
                        icon="i-lucide-link"
                        class="tw:size-6 tw:justify-center tw:p-0"
                        :ui="{ leadingIcon: 'tw:size-3.5' }"
                        :aria-label="`${t('copyStatePath')} ${item.path}`"
                        @keydown.enter.space.stop
                        @click.stop="copyItem(item, true)"
                      />
                    </UTooltip>
                    <UTooltip
                      v-if="isPinSupported"
                      :text="
                        t(
                          pinnedPaths.has(item.path)
                            ? 'unpinStateField'
                            : isPinReloadLimited
                              ? 'pinStateDocumentOnly'
                              : 'pinStateField',
                        )
                      "
                    >
                      <UButton
                        type="button"
                        :color="
                          pinnedPaths.has(item.path) ? 'primary' : 'neutral'
                        "
                        variant="ghost"
                        size="xs"
                        :icon="
                          section.id === 'pinned'
                            ? 'i-lucide-pin-off'
                            : 'i-lucide-pin'
                        "
                        class="tw:size-6 tw:justify-center tw:p-0"
                        :ui="{ leadingIcon: 'tw:size-3.5' }"
                        :aria-label="`${t(section.id === 'pinned' ? 'unpinStateField' : 'pinStateField')} ${item.path}`"
                        :aria-pressed="
                          section.id === 'pinned'
                            ? undefined
                            : pinnedPaths.has(item.path)
                        "
                        :disabled="
                          isLoadingPins ||
                          pendingPinPaths.has(item.path) ||
                          getIsEditingRow('pinned', item)
                        "
                        :loading="pendingPinPaths.has(item.path)"
                        @keydown.enter.space.stop
                        @click.stop="emit('toggle-pin', item.path)"
                      />
                    </UTooltip>
                  </span>
                </template>
              </div>
            </template>
          </UTree>
          <small v-else class="tw:block tw:px-1.5 tw:text-muted">{{
            t('noValues')
          }}</small>
          <small
            v-if="section.truncated"
            class="tw:block tw:px-1.5 tw:text-muted"
            >{{
              t('fieldsTruncated')
            }}</small
          >
        </template>
      </UCollapsible>
    </template>
    <p v-else class="tw:p-3 tw:text-muted">{{ emptyMessage }}</p>
  </section>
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
import { computed, reactive, ref, watch } from 'vue';
import { t } from '@/shared/lib';
import {
  getClipboardValueText,
  getFieldItem,
  getFilteredStateItems,
  getPinnedStateItems,
  getStateComponentIdentity,
  type StateTreeItem,
} from '../lib';
import type {
  ComponentDetail,
  EditTarget,
  InspectionFrame,
  StateField,
  StateScope,
  UndoChange,
  ValueKind,
} from '../types';
import ValueEditor from './ValueEditor.vue';

const props = defineProps<{
  component: ComponentDetail | null;
  frame: InspectionFrame | null;
  undo: UndoChange | null;
  isBusy: boolean;
  isReadingState?: boolean;
  emptyMessage: string;
  edit: EditTarget | null;
  editError: string;
  pinnedPaths: ReadonlySet<string>;
  pendingPinPaths: ReadonlySet<string>;
  isLoadingPins: boolean;
  isPinReloadLimited: boolean;
  pinError: 'statePinsReadFailed' | 'statePinWriteFailed' | null;
}>();
const emit = defineEmits<{
  undo: [];
  edit: [scope: StateScope, field: StateField];
  'close-edit': [];
  'toggle-pin': [path: string];
  save: [kind: ValueKind, text: string];
  boolean: [scope: StateScope, field: StateField, value: boolean];
}>();

type SectionId = StateScope | 'pinned';
type PanelItem = StateTreeItem & { isUnavailable?: boolean };

const editingSection = ref<SectionId | null>(null);

const getItemScope = (section: SectionId, item: StateTreeItem) =>
  section === 'pinned'
    ? sections.value.find(
        ({ name }) =>
          item.path.startsWith(`${name}.`) || item.path.startsWith(`${name}[`),
      )?.id
    : section;

const getIsEditingRow = (section: SectionId, item: StateTreeItem) =>
  editingSection.value === section &&
  props.edit !== null &&
  item.field?.key === props.edit.field.key &&
  props.edit.scope === getItemScope(section, item) &&
  props.edit.id === props.component?.id &&
  props.edit.frame.documentId === props.frame?.documentId &&
  props.edit.frame.token === props.frame?.token;

const openEditor = (section: SectionId, item: StateTreeItem) => {
  const scope = getItemScope(section, item);
  if (!scope || !item.field) return;
  editingSection.value = section;
  emit('edit', scope, item.field);
};

const updateBoolean = (
  section: SectionId,
  item: StateTreeItem,
  value: boolean | 'indeterminate',
) => {
  const scope = getItemScope(section, item);
  if (!scope || !item.field || typeof value !== 'boolean') return;
  editingSection.value = section;
  emit('boolean', scope, item.field, value);
};

const getItemId = (item: StateTreeItem) => item.path;
const preventSelection = (event: Event) => event.preventDefault();
const preventActionToggle = (event: CustomEvent<{ originalEvent: Event }>) => {
  const target = event.detail.originalEvent.target;
  if (target instanceof Element && target.closest('[data-state-action]'))
    event.preventDefault();
};
const componentIdentity = computed(() =>
  getStateComponentIdentity(props.frame, props.component?.id),
);
const viewIdentity = computed<string | null>(
  (previous) =>
    // A manual rescan temporarily removes detail while the same selection is read.
    componentIdentity.value ??
    (props.isReadingState ? (previous ?? null) : null),
);

const isPinSupported = computed(() =>
  Boolean(props.frame?.documentId && props.frame.token),
);
type ClipboardStatus =
  | 'stateValueCopied'
  | 'statePreviewCopied'
  | 'statePathCopied'
  | 'stateCopyFailed';

const clipboardStatus = ref<ClipboardStatus | null>(null);
let clipboardRevision = 0;

const getCopyValueLabel = (item: StateTreeItem) =>
  item.clipboardValue.isPreview ? 'copyStatePreview' : 'copyStateValue';

const copyItem = async (item: StateTreeItem, isPath: boolean) => {
  const revision = ++clipboardRevision;
  clipboardStatus.value = null;
  try {
    await navigator.clipboard.writeText(
      isPath ? item.path : getClipboardValueText(item),
    );
    if (clipboardRevision !== revision) return;
    clipboardStatus.value = isPath
      ? 'statePathCopied'
      : item.clipboardValue.isPreview
        ? 'statePreviewCopied'
        : 'stateValueCopied';
  } catch {
    if (clipboardRevision === revision)
      clipboardStatus.value = 'stateCopyFailed';
  }
};

watch(
  componentIdentity,
  () => {
    clipboardRevision += 1;
    clipboardStatus.value = null;
  },
  { flush: 'sync' },
);

type SectionView = { isOpen?: boolean; expanded?: string[] };
const search = ref('');
const query = computed(() => search.value.trim().toLowerCase());
const normalSectionView = reactive(new Map<SectionId, SectionView>());
const filteredSectionView = reactive(new Map<SectionId, SectionView>());
const sectionView = computed(() =>
  query.value ? filteredSectionView : normalSectionView,
);
const updateSectionView = (scope: SectionId, view: SectionView) => {
  sectionView.value.set(scope, { ...sectionView.value.get(scope), ...view });
};

watch(query, () => filteredSectionView.clear());
watch(viewIdentity, () => {
  search.value = '';
  normalSectionView.clear();
  filteredSectionView.clear();
});

const sections = computed(
  () =>
    props.component?.sections.map(({ name, fields, truncated }) => ({
      id: name,
      name,
      truncated,
      items: fields.map((field) => getFieldItem(name, field)),
      expanded: [] as string[],
    })) ?? [],
);
const pinnedItems = computed(() =>
  isPinSupported.value && props.pinnedPaths.size
    ? getPinnedStateItems(
        sections.value.flatMap(({ items }) => items),
        props.pinnedPaths,
      ).map(
        ({ path, item }): PanelItem => ({
          ...item,
          path,
          label: path,
          children: undefined,
          text: item?.text ?? t('pinnedStateUnavailable'),
          isUnavailable: !item,
          clipboardValue: item?.clipboardValue ?? { text: '', isPreview: true },
        }),
      )
    : [],
);
const visibleSections = computed(() =>
  query.value
    ? sections.value
        .map((section) => ({
          ...section,
          ...getFilteredStateItems(section.items, query.value),
        }))
        .filter((section) => section.items.length)
    : sections.value,
);
type PanelSection = {
  id: SectionId;
  name: string;
  items: PanelItem[];
  expanded: string[];
  truncated?: boolean;
};

const displayedSections = computed<PanelSection[]>(() => {
  if (!pinnedItems.value.length) return visibleSections.value;
  return [
    {
      id: 'pinned',
      name: t('pinnedState'),
      items: pinnedItems.value,
      expanded: [],
    },
    ...visibleSections.value,
  ];
});
</script>
