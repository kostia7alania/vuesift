<template>
  <section
    id="inspector"
    class="tw:min-h-0 tw:min-w-0 tw:flex-1 tw:overflow-auto tw:px-2.5 tw:py-2"
    :aria-label="t('componentState')"
  >
    <template v-if="component && frame">
      <h1 class="tw:wrap-anywhere tw:text-sm tw:font-semibold">
        {{ component.name }}
      </h1>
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
      <UCollapsible
        v-for="section in sections"
        :key="section.id"
        class="tw:mt-2"
        default-open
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
            :default-expanded="[]"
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
                    getIsEditingField(section.name, item.field) &&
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
                          (value) =>
                            updateBoolean(section.name, item.field, value)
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
                          getIsEditingField(section.name, item.field)
                        "
                        @click.stop="emit('edit', section.name, item.field)"
                      />
                    </span>
                  </UTooltip>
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
  UTooltip,
  UTree,
} from '@/shared/ui';
import { computed } from 'vue';
import { t } from '@/shared/lib';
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

type StateTreeItem = {
  id: string;
  label: string;
  text: string;
  valueClass?: string;
  children?: StateTreeItem[];
  field?: StateField;
  booleanValue?: boolean;
};

const props = defineProps<{
  component: ComponentDetail | null;
  frame: InspectionFrame | null;
  undo: UndoChange | null;
  isBusy: boolean;
  emptyMessage: string;
  edit: EditTarget | null;
  editError: string;
}>();
const emit = defineEmits<{
  undo: [];
  edit: [scope: StateScope, field: StateField];
  'close-edit': [];
  save: [kind: ValueKind, text: string];
  boolean: [scope: StateScope, field: StateField, value: boolean];
}>();

const getIsEditingField = (scope: StateScope, field: StateField) =>
  props.edit?.scope === scope &&
  props.edit.field.key === field.key &&
  props.edit.id === props.component?.id &&
  props.edit.frame.documentId === props.frame?.documentId &&
  props.edit.frame.token === props.frame?.token;

const updateBoolean = (
  scope: StateScope,
  field: StateField | undefined,
  value: boolean | 'indeterminate',
) => {
  if (field && typeof value === 'boolean') emit('boolean', scope, field, value);
};

const getItemId = (item: StateTreeItem) => item.id;
const preventSelection = (event: Event) => event.preventDefault();
const preventActionToggle = (event: CustomEvent<{ originalEvent: Event }>) => {
  const target = event.detail.originalEvent.target;
  if (target instanceof Element && target.closest('[data-state-action]'))
    event.preventDefault();
};
const valueClasses: Partial<Record<string, string>> = {
  string: 'tw:text-success',
  number: 'tw:text-info',
  boolean: 'tw:text-warning',
  literal: 'tw:text-warning',
};

const getValueItem = (
  label: string,
  path: string[],
  value: unknown,
): StateTreeItem => {
  const id = JSON.stringify(path);
  if (value === null || typeof value !== 'object') {
    return {
      id,
      label,
      text: JSON.stringify(value),
      valueClass: valueClasses[value === null ? 'literal' : typeof value],
      booleanValue: typeof value === 'boolean' ? value : undefined,
    };
  }

  const entries = Object.entries(value);
  const text = Array.isArray(value)
    ? entries.length
      ? `[${entries.length}]`
      : '[]'
    : entries.length
      ? `{…} (${entries.length})`
      : '{}';
  if (!entries.length) return { id, label, text };
  return {
    id,
    label,
    text,
    children: entries.map(([key, child]) =>
      getValueItem(key, [...path, key], child),
    ),
  };
};

const getFieldItem = (field: StateField): StateTreeItem => {
  const path = [field.key];
  if (field.kind === 'json') {
    try {
      const value: unknown = JSON.parse(field.text);
      return { ...getValueItem(field.key, path, value), field };
    } catch {
      // Oversize snapshots can end mid-value. Keep their preview and read-only viewer.
    }
  }

  return {
    id: JSON.stringify(path),
    label: field.key,
    text: field.preview,
    valueClass: field.kind === 'undefined' ? valueClasses.literal : undefined,
    field,
  };
};

const sections = computed(
  () =>
    props.component?.sections.map(({ name, fields, truncated }) => ({
      id: JSON.stringify([
        props.frame?.documentId,
        props.frame?.frameId,
        props.frame?.token,
        props.component?.id,
        name,
      ]),
      name,
      truncated,
      items: fields.map(getFieldItem),
    })) ?? [],
);
</script>
