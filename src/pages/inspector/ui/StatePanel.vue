<template>
  <section
    id="inspector"
    class="state-panel tw:min-h-0 tw:min-w-0 tw:flex-1 tw:overflow-auto tw:px-3 tw:py-2.5"
    :aria-label="t('componentState')"
  >
    <header class="tw:flex tw:items-start tw:justify-between tw:gap-2">
      <div v-if="component && frame" class="tw:min-w-0">
        <div class="tw:flex tw:items-start tw:gap-1.5">
          <UIcon
            name="i-lucide-box"
            aria-hidden="true"
            class="tw:mt-1 tw:size-4 tw:shrink-0 tw:text-primary"
          />
          <h1
            class="tw:min-w-0 tw:wrap-anywhere tw:text-[15px]/6 tw:font-semibold"
          >
            {{ component.name }}
          </h1>
        </div>
        <small
          class="state-code tw:block tw:wrap-anywhere tw:text-[11px]/4 tw:text-muted"
        >
          Vue {{ vueVersion }} · #{{ component.id }} · iframe
          {{ frame.frameId }}
        </small>
      </div>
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
      <div class="state-tools tw:mt-1 tw:flex tw:items-center tw:gap-1.5">
        <UInput
          v-model="search"
          size="sm"
          icon="i-lucide-search"
          variant="subtle"
          :ui="{ base: 'tw:text-xs', leadingIcon: 'tw:size-3.5 tw:text-muted' }"
          class="tw:min-w-0 tw:flex-1"
          :aria-label="t('filterState')"
          :placeholder="t('filterState')"
          :disabled="Boolean(edit)"
        >
          <template v-if="search" #trailing>
            <UTooltip :text="t('clearStateFilter')">
              <UButton
                type="button"
                color="neutral"
                variant="ghost"
                size="xs"
                icon="i-lucide-x"
                class="tw:-me-1.5 tw:size-6 tw:shrink-0 tw:justify-center tw:p-0"
                :ui="{ leadingIcon: 'tw:size-3.5' }"
                :aria-label="t('clearStateFilter')"
                :disabled="Boolean(edit)"
                @click="search = ''"
              />
            </UTooltip>
          </template>
        </UInput>
        <UTooltip v-if="undo" :text="isBusy ? t('helpBusy') : t('helpUndo')">
          <span
            class="state-undo tw:inline-flex tw:min-w-0 tw:max-w-[46%]"
            :class="{ 'tw:cursor-not-allowed': isBusy }"
          >
            <UButton
              type="button"
              icon="i-lucide-undo-2"
              color="primary"
              variant="soft"
              size="xs"
              class="tw:min-h-7 tw:min-w-0 tw:font-semibold tw:disabled:pointer-events-none"
              :ui="{ leadingIcon: 'tw:size-4' }"
              :disabled="isBusy"
              @click="emit('undo')"
            >
              <span class="tw:truncate">{{
                t('undoField', [`${undo.scope}.${undo.key}`])
              }}</span>
            </UButton>
          </span>
        </UTooltip>
      </div>
      <p
        v-if="clipboardStatus"
        role="status"
        class="tw:mt-1.5 tw:flex tw:items-center tw:gap-1 tw:px-1 tw:text-xs"
        :class="
          clipboardStatus === 'stateCopyFailed'
            ? 'tw:text-error'
            : 'tw:text-muted'
        "
      >
        <UIcon
          :name="
            clipboardStatus === 'stateCopyFailed'
              ? 'i-lucide-circle-alert'
              : 'i-lucide-check'
          "
          class="tw:size-3.5 tw:shrink-0"
          aria-hidden="true"
        />
        {{ t(clipboardStatus) }}
      </p>
      <p
        v-if="query && !visibleSections.length"
        role="status"
        class="tw:flex tw:items-center tw:justify-center tw:gap-2 tw:py-4 tw:text-xs tw:text-muted"
      >
        <UIcon
          name="i-lucide-search-x"
          class="tw:size-4 tw:shrink-0"
          aria-hidden="true"
        />
        {{ t('noMatchingState') }}
      </p>
      <UCollapsible
        v-for="section in displayedSections"
        :key="section.id"
        class="tw:mt-2"
        :class="
          section.id === 'pinned'
            ? 'state-pinned'
            : 'tw:border-t tw:border-default tw:pt-1'
        "
        :ui="{
          content:
            'tw:data-[state=open]:animate-[collapsible-down_150ms_ease-out] tw:data-[state=closed]:animate-[collapsible-up_150ms_ease-out] tw:motion-reduce:data-[state=open]:animate-none tw:motion-reduce:data-[state=closed]:animate-none',
        }"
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
              variant="ghost"
              size="xs"
              :icon="sectionIcons[section.id]"
              class="tw:min-h-6 tw:w-full tw:gap-1.5 tw:px-1 tw:py-0 tw:text-xs tw:font-semibold"
              :class="
                section.id === 'pinned'
                  ? 'tw:text-(--vt-iris)'
                  : 'state-code tw:text-default'
              "
              :ui="{
                leadingIcon:
                  section.id === 'pinned'
                    ? 'tw:size-3.5'
                    : 'tw:size-3.5 tw:text-primary',
              }"
            >
              {{ section.name }}
              <span
                class="state-code tw:text-[11px] tw:font-normal tw:text-muted tw:tabular-nums"
                >{{
                  section.items.length
                }}</span
              >
              <UIcon
                name="i-lucide-chevron-right"
                aria-hidden="true"
                class="tw:ms-auto tw:size-3.5 tw:text-muted tw:motion-safe:transition-transform tw:duration-150"
                :class="{ 'tw:rotate-90': open }"
              />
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
            :ui="{
              listWithChildren: 'tw:ms-2.5',
              itemWithChildren: 'tw:ps-1.5',
            }"
            @select="preventSelection"
            @toggle="preventActionToggle"
          >
            <template #item-wrapper="{ item, expanded, handleToggle }">
              <!-- biome-ignore lint/a11y/useFocusableInteractive: Reka TreeItem supplies roving tabindex through as-child. -->
              <div
                class="state-row state-code tw:flex tw:min-h-6 tw:items-center tw:gap-1 tw:rounded-sm tw:px-1 tw:text-xs/6 tw:hover:bg-elevated tw:focus-within:bg-elevated tw:focus-visible:outline tw:focus-visible:-outline-offset-1 tw:focus-visible:outline-primary tw:motion-safe:transition-colors tw:duration-150"
                role="treeitem"
                :class="{
                  'tw:cursor-pointer': item.children?.length,
                  'state-editing':
                    edit?.presentation === 'inline' &&
                    getIsEditingRow(section.id, item),
                  'state-changed':
                    undo &&
                    item.field?.key === undo.key &&
                    getItemScope(section.id, item) === undo.scope,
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
                      name="i-lucide-chevron-right"
                      aria-hidden="true"
                      class="tw:size-3.5 tw:shrink-0 tw:text-muted tw:motion-safe:transition-transform tw:duration-150"
                      :class="{ 'tw:rotate-90': expanded }"
                    />
                  </span>
                </UTooltip>
                <span
                  v-else
                  class="tw:size-3.5 tw:shrink-0"
                  aria-hidden="true"
                />
                <span
                  class="state-key tw:min-w-0 tw:overflow-hidden tw:text-ellipsis tw:whitespace-pre"
                  :title="item.label"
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
                      class="state-value tw:inline-flex tw:shrink-0"
                      :class="{
                        'tw:cursor-not-allowed': isBusy || !item.field.editable,
                      }"
                    >
                      <UCheckbox
                        :model-value="item.booleanValue"
                        :label="item.text"
                        :aria-label="`${item.label}: ${item.text}`"
                        :disabled="isBusy || !item.field.editable"
                        size="sm"
                        :ui="{
                          root: 'tw:shrink-0',
                          wrapper: 'tw:ms-1',
                          label: 'tw:text-[13px]/6 tw:text-warning',
                          base: 'tw:disabled:pointer-events-none',
                        }"
                        @click.stop
                        @keydown.stop
                        @update:model-value="
                          (value) => updateQuickValue(section.id, item, value)
                        "
                      />
                    </div>
                  </UTooltip>
                  <span
                    v-else-if="
                      item.field?.editable &&
                      typeof getQuickStateValue(item.field) === 'number'
                    "
                    class="state-value tw:inline-flex tw:shrink-0"
                    data-state-action
                  >
                    <NumberToggle
                      :value="item.text === '0' ? 0 : 1"
                      :path="item.path"
                      :is-disabled="isBusy"
                      :is-pending="
                        isBusy &&
                        edit?.presentation === 'quick' &&
                        getIsEditingRow(section.id, item)
                      "
                      @toggle="updateQuickValue(section.id, item, $event)"
                    />
                  </span>
                  <span
                    v-else
                    class="state-value tw:min-w-0 tw:overflow-hidden tw:text-[13px]/6 tw:font-medium tw:text-ellipsis tw:whitespace-pre"
                    :class="item.valueClass ?? 'tw:text-muted'"
                    :title="item.text"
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
                        variant="ghost"
                        size="xs"
                        :icon="
                          item.field.editable
                            ? 'i-lucide-pencil'
                            : 'i-lucide-eye'
                        "
                        class="tw:size-6 tw:shrink-0 tw:justify-center tw:p-0 tw:text-muted tw:hover:text-primary tw:focus-visible:text-primary tw:disabled:pointer-events-none"
                        :ui="{
                          leadingIcon:
                            'tw:size-3.5 tw:motion-reduce:animate-none',
                        }"
                        :aria-label="`${t(item.field.editable ? 'edit' : 'view')} ${item.label}`"
                        :disabled="isBusy"
                        :loading="
                          isBusy &&
                          edit?.presentation === 'quick' &&
                          typeof getQuickStateValue(item.field) !== 'number' &&
                          getIsEditingRow(section.id, item)
                        "
                        @keydown.enter.space.stop
                        @click.stop="openEditor(section.id, item)"
                      />
                    </span>
                  </UTooltip>
                  <span
                    class="state-actions tw:ms-auto tw:inline-flex tw:shrink-0"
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
                        loading-auto
                        class="tw:size-6 tw:justify-center tw:p-0 tw:text-muted tw:hover:text-default tw:focus-visible:text-default"
                        :ui="{
                          leadingIcon:
                            'tw:size-3.5 tw:motion-reduce:animate-none',
                        }"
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
                        loading-auto
                        class="tw:size-6 tw:justify-center tw:p-0 tw:text-muted tw:hover:text-default tw:focus-visible:text-default"
                        :ui="{
                          leadingIcon:
                            'tw:size-3.5 tw:motion-reduce:animate-none',
                        }"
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
                        color="neutral"
                        variant="ghost"
                        size="xs"
                        :icon="
                          section.id === 'pinned'
                            ? 'i-lucide-pin-off'
                            : 'i-lucide-pin'
                        "
                        class="tw:size-6 tw:justify-center tw:p-0 tw:hover:text-(--vt-iris) tw:focus-visible:text-(--vt-iris)"
                        :class="
                          pinnedPaths.has(item.path)
                            ? 'tw:text-(--vt-iris)'
                            : 'tw:text-muted'
                        "
                        :ui="{
                          leadingIcon:
                            'tw:size-3.5 tw:motion-reduce:animate-none',
                        }"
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
                    <UTooltip
                      v-if="item.field"
                      :text="
                        t(
                          pageControlPaths.has(item.path)
                            ? 'pageControlsRemove'
                            : 'pageControlsAdd',
                        )
                      "
                    >
                      <UButton
                        type="button"
                        color="neutral"
                        variant="ghost"
                        size="xs"
                        icon="i-lucide-picture-in-picture-2"
                        class="tw:size-6 tw:justify-center tw:p-0 tw:hover:text-primary tw:focus-visible:text-primary"
                        :class="
                          pageControlPaths.has(item.path)
                            ? 'tw:text-primary'
                            : 'tw:text-muted'
                        "
                        :ui="{
                          leadingIcon:
                            'tw:size-3.5 tw:motion-reduce:animate-none',
                        }"
                        :aria-label="`${t(pageControlPaths.has(item.path) ? 'pageControlsRemove' : 'pageControlsAdd')} ${item.path}`"
                        :aria-pressed="pageControlPaths.has(item.path)"
                        :loading="pendingPageControlPaths.has(item.path)"
                        :disabled="
                          isBusy || pendingPageControlPaths.has(item.path)
                        "
                        @keydown.enter.space.stop
                        @click.stop="togglePageControl(section.id, item)"
                      />
                    </UTooltip>
                  </span>
                </template>
              </div>
            </template>
          </UTree>
          <small
            v-else
            class="tw:block tw:py-1 tw:ps-6 tw:text-xs tw:text-muted"
            >{{
              t('noValues')
            }}</small
          >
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
    <div
      v-else
      class="tw:flex tw:min-h-24 tw:flex-col tw:items-center tw:justify-center tw:gap-2 tw:py-5 tw:text-center tw:text-muted"
      role="status"
    >
      <UIcon
        :name="
          isReadingState ? 'i-lucide-loader-circle' : 'i-lucide-mouse-pointer-2'
        "
        aria-hidden="true"
        class="tw:size-6 tw:text-primary"
        :class="{ 'tw:motion-safe:animate-spin': isReadingState }"
      />
      <p class="tw:max-w-64 tw:text-pretty tw:text-xs">{{ emptyMessage }}</p>
    </div>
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
  getQuickStateValue,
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
import NumberToggle from './NumberToggle.vue';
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
  pageControlPaths: ReadonlySet<string>;
  pendingPageControlPaths: ReadonlySet<string>;
  isLoadingPins: boolean;
  isPinReloadLimited: boolean;
  pinError: 'statePinsReadFailed' | 'statePinWriteFailed' | null;
}>();
const emit = defineEmits<{
  undo: [];
  edit: [scope: StateScope, field: StateField];
  'close-edit': [];
  'toggle-pin': [path: string];
  'page-control': [scope: StateScope, field: StateField];
  save: [kind: ValueKind, text: string];
  'quick-write': [scope: StateScope, field: StateField, value: boolean | 0 | 1];
}>();

type SectionId = StateScope | 'pinned';
type PanelItem = StateTreeItem & { isUnavailable?: boolean };

const sectionIcons: Record<SectionId, string> = {
  pinned: 'i-lucide-pin',
  props: 'i-lucide-arrow-down-to-line',
  data: 'i-lucide-database',
  setup: 'i-lucide-braces',
  computed: 'i-lucide-square-function',
};

const vueVersion = computed(
  () =>
    props.frame?.components.find(({ id }) => id === props.component?.id)
      ?.version,
);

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

const togglePageControl = (section: SectionId, item: StateTreeItem) => {
  const scope = getItemScope(section, item);
  if (scope && item.field) emit('page-control', scope, item.field);
};

const openEditor = (section: SectionId, item: StateTreeItem) => {
  const scope = getItemScope(section, item);
  if (!scope || !item.field) return;
  editingSection.value = section;
  emit('edit', scope, item.field);
};

const updateQuickValue = (
  section: SectionId,
  item: StateTreeItem,
  value: boolean | 0 | 1 | 'indeterminate',
) => {
  const scope = getItemScope(section, item);
  if (!scope || !item.field || value === 'indeterminate') return;
  editingSection.value = section;
  emit('quick-write', scope, item.field, value);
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

<style scoped>
.state-panel {
  container-type: inline-size;
  scroll-padding-block-start: 5rem;
}

.state-tools {
  position: sticky;
  top: -0.625rem;
  z-index: 2;
  padding-block: 0.375rem;
  background: var(--ui-bg);
}

.state-tools + * {
  margin-top: 0.125rem;
}

.state-code {
  font-family: var(--vt-mono);
}

.state-pinned {
  border-inline-start: 2px solid var(--vt-iris);
  background: color-mix(in srgb, var(--vt-iris) 6%, transparent);
}

.state-changed,
.state-editing {
  box-shadow: inset 2px 0 var(--ui-primary);
  background: color-mix(in srgb, var(--ui-primary) 7%, transparent);
}

.state-editing {
  flex-wrap: wrap;
  padding-block: 2px;
}

.state-key {
  flex-shrink: 0;
  max-width: clamp(20%, 100% - 12.25rem, 40%);
}

@media (hover: hover) {
  .state-row:not(:hover, :focus-within) .state-actions {
    opacity: 0.75;
  }
}

@container (max-width: 25rem) {
  .state-editing .state-key {
    max-width: calc(100% - 1.125rem);
  }

  .state-tools {
    flex-wrap: wrap;
  }

  .state-undo {
    flex-basis: 100%;
    max-width: 100%;
  }
}

@container (max-width: 16rem) {
  .state-row:not(.state-editing) {
    display: grid;
    grid-template-columns: 14px minmax(0, 1fr) auto auto;
    row-gap: 0;
  }

  .state-key {
    grid-column: 2 / -1;
    max-width: 100%;
  }

  .state-value {
    grid-column: 1 / 3;
  }

  .state-actions {
    grid-column: 4;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .state-actions {
    transition: opacity 150ms ease-out;
  }

  .state-undo,
  .state-pinned {
    animation: state-appear 160ms ease-out;
  }
}

@keyframes state-appear {
  from {
    opacity: 0;
    transform: translateY(-3px);
  }
}
</style>
