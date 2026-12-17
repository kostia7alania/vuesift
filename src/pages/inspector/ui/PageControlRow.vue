<template>
  <li
    class="tw:min-w-0 tw:px-[9px] tw:py-[6px]"
    :aria-busy="isPending"
    :class="notice && !notice.isError ? 'tw:bg-primary/5' : undefined"
  >
    <div
      class="tw:flex tw:min-w-0 tw:items-center tw:justify-between tw:gap-[4px]"
    >
      <div class="tw:min-w-0">
        <p
          class="tw:truncate tw:text-[11px]/[14px] tw:text-muted"
          :title="row.componentName"
        >
          {{ row.componentName }}
        </p>
        <p
          class="tw:truncate tw:font-(family-name:--vt-mono) tw:text-[12px]/[17px] tw:font-medium"
          :title="path"
        >
          {{ path }}
        </p>
      </div>
      <div
        v-if="!draft"
        class="tw:flex tw:shrink-0 tw:items-center tw:gap-[1px]"
      >
        <USwitch
          v-if="typeof quickValue === 'boolean' && row.field.editable"
          size="md"
          :model-value="quickValue"
          :disabled="isDisabled"
          :loading="isPending"
          :aria-label="path"
          class="tw:min-h-[24px] tw:cursor-pointer"
          :ui="{
            base: 'tw:min-h-[24px] tw:cursor-pointer',
            container: 'tw:h-[24px]',
          }"
          @update:model-value="(value) => emit('quick-write', value)"
        />
        <UTooltip
          v-else-if="typeof quickValue === 'number' && row.field.editable"
          :text="t('pageControlToggleNumber')"
        >
          <UButton
            type="button"
            color="primary"
            variant="soft"
            size="xs"
            class="tw:min-h-[24px] tw:px-[5px] tw:py-0 tw:font-(family-name:--vt-mono) tw:text-[11px]"
            :aria-label="`${t('pageControlToggleNumber')} ${path}`"
            :disabled="isDisabled"
            :loading="isPending"
            @click="emit('quick-write', quickValue === 0 ? 1 : 0)"
          >
            {{ quickValue }} → {{ quickValue === 0 ? 1 : 0 }}
          </UButton>
        </UTooltip>
        <UTooltip
          v-if="row.field.editable && row.field.kind"
          :text="t('pageControlEditValue')"
        >
          <UButton
            type="button"
            color="neutral"
            variant="ghost"
            size="xs"
            ref="editButton"
            icon="i-lucide-pencil"
            :class="buttonClass"
            :ui="buttonUi"
            :aria-label="`${t('pageControlEditValue')} ${path}`"
            :disabled="isDisabled"
            :loading="isPending && quickValue === null"
            @click="emit('edit')"
          />
        </UTooltip>
        <UTooltip v-else :text="t('pageControlReadOnly')">
          <span
            class="tw:flex tw:size-[24px] tw:items-center tw:justify-center tw:text-muted"
            :title="t('pageControlReadOnly')"
          >
            <UIcon name="i-lucide-lock-keyhole" class="tw:size-[13px]" />
            <span class="tw:sr-only">{{ t('pageControlReadOnly') }}</span>
          </span>
        </UTooltip>
        <UTooltip v-if="canUndo" :text="t('pageControlUndo')">
          <UButton
            type="button"
            color="neutral"
            variant="ghost"
            size="xs"
            icon="i-lucide-undo-2"
            :class="[buttonClass, 'tw:text-(--vt-iris)']"
            :ui="buttonUi"
            :aria-label="`${t('pageControlUndo')} ${path}`"
            :disabled="isDisabled"
            @click="emit('undo')"
          />
        </UTooltip>
        <UTooltip :text="t('pageControlsRemove')">
          <UButton
            type="button"
            color="neutral"
            variant="ghost"
            size="xs"
            icon="i-lucide-x"
            :class="[buttonClass, 'tw:text-muted tw:hover:text-error']"
            :ui="buttonUi"
            :aria-label="`${t('pageControlsRemove')} ${path}`"
            :disabled="isRemoveDisabled"
            @click="emit('remove')"
          />
        </UTooltip>
      </div>
    </div>
    <template v-if="draft">
      <form
        ref="editor"
        class="tw:mt-[4px] tw:min-w-0"
        @submit.prevent="emit('save')"
        @keydown.esc.stop.prevent="emit('cancel')"
      >
        <UTextarea
          v-if="isStructured"
          :model-value="draft.text"
          class="tw:w-full"
          :ui="{
            base: 'tw:font-(family-name:--vt-mono) tw:text-[12px]/[16px]',
          }"
          :rows="3"
          :aria-label="`${t('pageControlEditValue')} ${path}`"
          @update:model-value="emit('draft', $event)"
          @keydown.ctrl.enter.stop.prevent="emit('save')"
          @keydown.meta.enter.stop.prevent="emit('save')"
        />
        <UInput
          v-else
          :model-value="draft.text"
          class="tw:w-full"
          :ui="{
            base: 'tw:font-(family-name:--vt-mono) tw:text-[12px]/[16px]',
          }"
          :aria-label="`${t('pageControlEditValue')} ${path}`"
          @update:model-value="emit('draft', $event)"
        />
        <p
          v-if="draft.error"
          role="alert"
          class="tw:mt-[4px] tw:text-[11px]/[14px] tw:text-error"
        >
          {{ draft.error }}
        </p>
        <div class="tw:mt-[4px] tw:flex tw:justify-end tw:gap-[4px]">
          <UButton
            type="button"
            color="neutral"
            variant="ghost"
            size="xs"
            class="tw:min-h-[24px] tw:px-[7px] tw:py-0 tw:text-[12px]/[16px]"
            @click="emit('cancel')"
          >
            {{ t('cancel') }}
          </UButton>
          <UButton
            type="submit"
            color="primary"
            variant="soft"
            size="xs"
            class="tw:min-h-[24px] tw:px-[7px] tw:py-0 tw:text-[12px]/[16px]"
          >
            {{ t('save') }}
          </UButton>
        </div>
      </form>
    </template>
    <p
      v-else
      class="tw:truncate tw:font-(family-name:--vt-mono) tw:text-[11px]/[15px] tw:text-toned"
      :title="row.field.preview"
    >
      {{ row.field.preview || row.field.text }}
    </p>
    <p
      v-if="notice"
      role="status"
      class="tw:mt-[3px] tw:flex tw:items-start tw:gap-[4px] tw:wrap-anywhere tw:text-[11px]/[14px]"
      :class="notice.isError ? 'tw:text-error' : 'tw:text-primary'"
    >
      <UIcon
        :name="notice.isError ? 'i-lucide-circle-alert' : 'i-lucide-check'"
        class="tw:size-[13px] tw:shrink-0"
      />
      {{ notice.text }}
    </p>
  </li>
</template>

<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';
import { t } from '@/shared/lib';
import {
  UButton,
  UIcon,
  UInput,
  USwitch,
  UTextarea,
  UTooltip,
} from '@/shared/ui';
import { getStateFieldPath } from '../lib';
import type { PageControlSnapshot } from '../pageControlTypes';
import {
  getPageControlQuickValue,
  type PageControlDraft,
  type PageControlNotice,
} from '../pageWidget';

const props = defineProps<{
  row: PageControlSnapshot;
  draft: PageControlDraft | null;
  notice?: PageControlNotice;
  isPending: boolean;
  isDisabled: boolean;
  isRemoveDisabled: boolean;
  canUndo: boolean;
}>();

const emit = defineEmits<{
  'quick-write': [value: boolean | 0 | 1];
  edit: [];
  draft: [text: string];
  save: [];
  cancel: [];
  undo: [];
  remove: [];
}>();

const path = computed(() =>
  getStateFieldPath(props.row.control.scope, props.row.control.key),
);
const quickValue = computed(() => getPageControlQuickValue(props.row.field));
const isStructured = computed(() =>
  /^[{[]/.test(props.draft?.expected.text ?? ''),
);
const editor = useTemplateRef<HTMLFormElement>('editor');
const editButton = useTemplateRef('editButton');
watch(
  () => Boolean(props.draft),
  (isEditing) => {
    if (isEditing)
      editor.value
        ?.querySelector<HTMLElement>('input, textarea')
        ?.focus({ preventScroll: true });
    else editButton.value?.$el.focus({ preventScroll: true });
  },
  { flush: 'post' },
);
const buttonClass =
  'tw:size-[24px] tw:min-h-[24px] tw:min-w-[24px] tw:justify-center tw:p-0';
const buttonUi = {
  leadingIcon: 'tw:size-[13px] tw:motion-reduce:animate-none',
};
</script>
