<template>
  <form
    v-if="inline && edit"
    id="edit-form"
    class="tw:flex tw:min-w-0 tw:flex-1 tw:flex-wrap tw:items-center tw:gap-1"
    @submit.prevent.stop="save"
    @keydown.stop
    @click.stop
  >
    <USelect
      id="edit-kind"
      v-model="kind"
      v-model:open="isTypeMenuOpen"
      :items="valueTypes"
      :content="{ onEscapeKeyDown: closeTypeMenu }"
      :disabled="isBusy || !edit.field.editable"
      :aria-label="t('valueType')"
      class="tw:w-24 tw:shrink-0"
      :ui="{
        base: 'tw:h-6 tw:px-1.5 tw:py-0 tw:text-xs',
        content: 'tw:z-[102]',
      }"
    />
    <UInput
      ref="inlineInput"
      id="edit-value"
      v-model="text"
      :spellcheck="false"
      :readonly="isBusy || !edit.field.editable || kind === 'undefined'"
      :aria-label="`${edit.scope}.${edit.field.key}`"
      class="tw:min-w-24 tw:flex-1"
      :ui="{ base: 'tw:h-6 tw:px-1.5 tw:py-0 tw:font-mono tw:text-xs' }"
    />
    <UButton
      v-if="edit.field.editable"
      id="save"
      type="submit"
      icon="i-lucide-check"
      color="primary"
      variant="soft"
      size="xs"
      class="tw:size-6 tw:shrink-0 tw:p-1"
      :aria-label="t('save')"
      :title="t('save')"
      :disabled="isBusy"
    />
    <UButton
      id="cancel"
      type="button"
      icon="i-lucide-x"
      color="neutral"
      variant="ghost"
      size="xs"
      class="tw:size-6 tw:shrink-0 tw:p-1"
      :aria-label="t('cancel')"
      :title="t('cancel')"
      @click="emit('close')"
    />
    <p
      v-if="error"
      id="edit-error"
      role="alert"
      class="tw:w-full tw:whitespace-pre-wrap tw:text-xs tw:text-error"
    >
      {{ error }}
    </p>
  </form>
  <UModal
    v-else
    :open="Boolean(edit)"
    :title="edit ? `${edit.scope}.${edit.field.key}` : ''"
    :close="false"
    :content="{ onEscapeKeyDown: closeModal }"
    :ui="{
      overlay: 'tw:z-[100]',
      content:
        'tw:z-[101] tw:flex tw:max-h-[calc(100dvh-16px)] tw:w-[560px] tw:max-w-[calc(100vw-24px)] tw:flex-col',
      header: 'tw:px-3 tw:py-2',
      body: 'tw:min-h-0 tw:overflow-auto tw:p-3',
      footer: 'tw:justify-end tw:px-3 tw:py-2',
    }"
    @update:open="updateOpen"
  >
    <template #body>
      <form id="edit-form" class="tw:space-y-2" @submit.prevent="save">
        <UFormField :label="t('valueType')">
          <USelect
            id="edit-kind"
            v-model="kind"
            v-model:open="isTypeMenuOpen"
            :items="valueTypes"
            :content="{ onEscapeKeyDown: closeTypeMenu }"
            :disabled="isBusy || !edit?.field.editable"
            class="tw:w-full"
            :ui="{ content: 'tw:z-[102]' }"
          />
        </UFormField>
        <UFormField
          :label="t('value')"
          :help="kind === 'json' ? t('jsonValueHint') : undefined"
        >
          <UTextarea
            id="edit-value"
            v-model="text"
            :rows="editorRows"
            :spellcheck="false"
            :readonly="isBusy || !edit?.field.editable || kind === 'undefined'"
            class="tw:w-full"
            :ui="{
              base: 'tw:max-h-[45dvh] tw:resize-none tw:font-mono tw:text-xs',
            }"
          />
        </UFormField>
        <p
          v-if="error"
          id="edit-error"
          role="alert"
          class="tw:whitespace-pre-wrap tw:text-xs tw:text-error"
        >
          {{ error }}
        </p>
      </form>
    </template>
    <template #footer>
      <UButton
        id="cancel"
        type="button"
        color="neutral"
        variant="soft"
        size="xs"
        @click="emit('close')"
        >{{
          t('cancel')
        }}</UButton
      >
      <UButton
        v-if="edit?.field.editable"
        id="save"
        type="submit"
        form="edit-form"
        color="primary"
        size="xs"
        :disabled="isBusy"
        >{{
          t('save')
        }}</UButton
      >
    </template>
  </UModal>
</template>

<script setup lang="ts">
import {
  UButton,
  UFormField,
  UInput,
  UModal,
  USelect,
  UTextarea,
} from '@/shared/ui';
import {
  computed,
  onMounted,
  onScopeDispose,
  ref,
  useTemplateRef,
  watch,
} from 'vue';
import { t } from '@/shared/lib';
import type { EditTarget, ValueKind } from '../types';

const props = withDefaults(
  defineProps<{
    edit: EditTarget | null;
    isBusy: boolean;
    error: string;
    inline?: boolean;
  }>(),
  { inline: false },
);
const emit = defineEmits<{
  close: [];
  save: [kind: ValueKind, text: string];
}>();
const kind = ref<ValueKind>('json');
const text = ref('');
const isTypeMenuOpen = ref(false);
const inlineInput = useTemplateRef<{ inputRef: HTMLInputElement | null }>(
  'inlineInput',
);
// The inline editor mounts after Edit, so keyboard focus follows that user action.
onMounted(() => {
  if (props.inline) inlineInput.value?.inputRef?.focus();
});
const editorRows = computed(() =>
  Math.min(8, Math.max(3, text.value.split('\n').length)),
);
const valueTypes: { label: string; value: ValueKind }[] = [
  { label: 'JSON', value: 'json' },
  { label: 'undefined', value: 'undefined' },
];

watch(
  () => props.edit,
  (target) => {
    isTypeMenuOpen.value = false;
    if (target) {
      kind.value = target.field.kind ?? 'json';
      text.value = target.field.text;
    }
  },
  { immediate: true },
);

const closeTypeMenu = (event: KeyboardEvent) => {
  event.preventDefault();
  event.stopImmediatePropagation();
  isTypeMenuOpen.value = false;
};

const closeModal = (event: KeyboardEvent) => {
  if (isTypeMenuOpen.value) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  emit('close');
};

const handleInlineEscape = (event: KeyboardEvent) => {
  if (
    event.key !== 'Escape' ||
    !props.inline ||
    !props.edit ||
    isTypeMenuOpen.value
  )
    return;
  event.preventDefault();
  event.stopImmediatePropagation();
  emit('close');
};
window.addEventListener('keydown', handleInlineEscape, true);
onScopeDispose(() => {
  window.removeEventListener('keydown', handleInlineEscape, true);
});

const updateOpen = (isOpen: boolean) => {
  if (!isOpen) emit('close');
};
const save = () => {
  if (!props.isBusy && props.edit?.field.editable)
    emit('save', kind.value, text.value);
};
</script>
