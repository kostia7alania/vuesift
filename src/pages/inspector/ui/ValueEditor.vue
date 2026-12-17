<template>
  <form
    v-if="inline && edit"
    id="edit-form"
    class="tw:flex tw:min-w-0 tw:basis-68 tw:grow tw:flex-wrap tw:items-center tw:gap-1"
    @submit.prevent.stop="save"
    @keydown.stop
    @click.stop
  >
    <UTooltip
      v-bind="getHelpProps('type')"
      :text="isBusy ? t('helpBusy') : t('helpValueType')"
    >
      <span
        class="tw:flex tw:w-22 tw:shrink-0"
        :class="{ 'tw:cursor-not-allowed': isBusy || !edit.field.editable }"
      >
        <USelect
          id="edit-kind"
          v-model="kind"
          v-model:open="isTypeMenuOpen"
          :items="valueTypes"
          :content="{ onEscapeKeyDown: closeTypeMenu }"
          :disabled="isBusy || !edit.field.editable"
          :aria-label="t('valueType')"
          class="tw:w-full"
          :ui="{
            base: 'tw:h-6.5 tw:px-1.5 tw:py-0 tw:text-xs tw:disabled:pointer-events-none',
            content: 'tw:z-[102]',
          }"
        />
      </span>
    </UTooltip>
    <UTooltip v-bind="getHelpProps('json')" :text="t('helpJson')">
      <div class="tw:min-w-[4.5rem] tw:flex-1">
        <UInput
          ref="inlineInput"
          id="edit-value"
          v-model="text"
          :spellcheck="false"
          :readonly="isBusy || !edit.field.editable || kind === 'undefined'"
          :aria-label="`${edit.scope}.${edit.field.key}`"
          class="tw:w-full"
          :ui="{
            base: 'tw:h-6.5 tw:px-1.5 tw:py-0 tw:[font-family:var(--vt-mono)] tw:text-[13px]',
          }"
        />
      </div>
    </UTooltip>
    <UTooltip
      v-if="edit.field.editable"
      v-bind="getHelpProps('save')"
      :text="isBusy ? t('helpBusy') : t('helpSave')"
      :kbds="isBusy ? undefined : ['Enter']"
    >
      <span
        class="tw:inline-flex tw:shrink-0"
        :class="{ 'tw:cursor-not-allowed': isBusy }"
      >
        <UButton
          id="save"
          type="submit"
          icon="i-lucide-check"
          color="primary"
          variant="solid"
          size="xs"
          class="tw:size-6.5 tw:shrink-0 tw:justify-center tw:p-1 tw:disabled:pointer-events-none"
          :aria-label="t('save')"
          :disabled="isBusy"
          :loading="isBusy"
          :ui="{ leadingIcon: 'tw:motion-reduce:animate-none' }"
        />
      </span>
    </UTooltip>
    <UTooltip
      v-bind="getHelpProps('cancel')"
      :text="t('helpCancel')"
      :kbds="['Escape']"
    >
      <UButton
        id="cancel"
        type="button"
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        size="xs"
        class="tw:size-6.5 tw:shrink-0 tw:justify-center tw:p-1"
        :aria-label="t('cancel')"
        @click="emit('close')"
      />
    </UTooltip>
    <p
      v-if="error"
      id="edit-error"
      role="alert"
      class="tw:w-full tw:wrap-anywhere tw:whitespace-pre-wrap tw:text-xs tw:text-error"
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
      header: 'tw:min-h-11 tw:bg-muted tw:px-3 tw:py-2',
      wrapper: 'tw:min-w-0',
      title:
        'tw:wrap-anywhere tw:[font-family:var(--vt-mono)] tw:text-[13px] tw:text-primary',
      body: 'tw:min-h-0 tw:overflow-auto tw:p-3',
      footer: 'tw:justify-end tw:px-3 tw:py-2',
    }"
    @update:open="updateOpen"
  >
    <template #body>
      <form id="edit-form" class="tw:space-y-2" @submit.prevent="save">
        <UFormField :label="t('valueType')">
          <UTooltip
            v-bind="getHelpProps('type')"
            :text="
              isBusy
                ? t('helpBusy')
                : edit?.field.editable
                  ? t('helpValueType')
                  : t('helpView', [edit?.field.key ?? ''])
            "
            :content="{ onEscapeKeyDown: closeModal }"
          >
            <span
              class="tw:block"
              :class="{
                'tw:cursor-not-allowed': isBusy || !edit?.field.editable,
              }"
            >
              <USelect
                id="edit-kind"
                v-model="kind"
                v-model:open="isTypeMenuOpen"
                :items="valueTypes"
                :content="{ onEscapeKeyDown: closeTypeMenu }"
                :disabled="isBusy || !edit?.field.editable"
                class="tw:w-full"
                :ui="{
                  base: 'tw:disabled:pointer-events-none',
                  content: 'tw:z-[102]',
                }"
              />
            </span>
          </UTooltip>
        </UFormField>
        <UFormField
          :label="t('value')"
          :help="kind === 'json' ? t('jsonValueHint') : undefined"
        >
          <UTooltip
            v-bind="getHelpProps('json')"
            :text="t('helpJson')"
            :content="{ onEscapeKeyDown: closeModal }"
          >
            <UTextarea
              id="edit-value"
              v-model="text"
              :rows="editorRows"
              :spellcheck="false"
              :readonly="
                isBusy || !edit?.field.editable || kind === 'undefined'
              "
              class="tw:w-full"
              :ui="{
                base: 'tw:max-h-[45dvh] tw:resize-none tw:[font-family:var(--vt-mono)] tw:text-[13px]',
              }"
            />
          </UTooltip>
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
      <UTooltip
        v-bind="getHelpProps('cancel')"
        :text="t('helpCancel')"
        :kbds="['Escape']"
        :content="{ onEscapeKeyDown: closeModal }"
      >
        <UButton
          id="cancel"
          type="button"
          color="neutral"
          variant="ghost"
          size="sm"
          @click="emit('close')"
        >
          {{ t('cancel') }}
        </UButton>
      </UTooltip>
      <UTooltip
        v-if="edit?.field.editable"
        v-bind="getHelpProps('save')"
        :text="isBusy ? t('helpBusy') : t('helpSave')"
        :content="{ onEscapeKeyDown: closeModal }"
      >
        <span
          class="tw:inline-flex"
          :class="{ 'tw:cursor-not-allowed': isBusy }"
        >
          <UButton
            id="save"
            type="submit"
            form="edit-form"
            icon="i-lucide-check"
            color="primary"
            size="sm"
            class="tw:disabled:pointer-events-none"
            :disabled="isBusy"
            :loading="isBusy"
            :ui="{ leadingIcon: 'tw:motion-reduce:animate-none' }"
          >
            {{ t('save') }}
          </UButton>
        </span>
      </UTooltip>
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
  UTooltip,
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
type EditorHelp = 'type' | 'json' | 'save' | 'cancel';
const activeHelp = ref<EditorHelp | null>(null);

const getHelpProps = (help: EditorHelp) => {
  const isDisabled =
    isTypeMenuOpen.value || (help === 'json' && kind.value !== 'json');
  return {
    disabled: isDisabled,
    open: !isDisabled && activeHelp.value === help,
    'onUpdate:open': (isOpen: boolean) => {
      if (isDisabled || isTypeMenuOpen.value) return;
      if (isOpen) activeHelp.value = help;
      else if (activeHelp.value === help) activeHelp.value = null;
    },
  };
};

// A disabled Reka tooltip can still complete an already scheduled opening.
watch(
  isTypeMenuOpen,
  (isOpen) => {
    if (isOpen) activeHelp.value = null;
  },
  { flush: 'sync' },
);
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
    activeHelp.value = null;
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
