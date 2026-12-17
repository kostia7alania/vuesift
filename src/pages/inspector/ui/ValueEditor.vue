<template>
  <UModal
    :open="Boolean(edit)"
    :title="edit ? `${edit.scope}.${edit.field.key}` : ''"
    :close="false"
    :ui="{ content: 'w-[650px] max-w-[calc(100vw-24px)]', footer: 'justify-end' }"
    @update:open="updateOpen"
  >
    <template #body>
      <form id="edit-form" class="space-y-4" @submit.prevent="save">
        <UFormField :label="t('valueType')">
          <USelect id="edit-kind" v-model="kind" :items="valueTypes" :disabled="isBusy || !edit?.field.editable" class="w-full" />
        </UFormField>
        <UFormField :label="t('value')" :help="kind === 'json' ? t('jsonValueHint') : undefined">
          <UTextarea id="edit-value" v-model="text" :rows="11" :spellcheck="false" :readonly="isBusy || !edit?.field.editable" class="w-full" :ui="{ base: 'font-mono text-xs' }" />
        </UFormField>
        <p id="edit-error" role="alert" class="text-error whitespace-pre-wrap">{{ error }}</p>
      </form>
    </template>
    <template #footer>
      <div class="flex justify-end gap-2">
        <UButton id="cancel" type="button" color="neutral" variant="soft" @click="emit('close')">{{ t('cancel') }}</UButton>
        <UButton v-if="edit?.field.editable" id="save" type="submit" form="edit-form" color="primary" :disabled="isBusy">{{ t('save') }}</UButton>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import UButton from '@nuxt/ui/components/Button.vue';
import UFormField from '@nuxt/ui/components/FormField.vue';
import UModal from '@nuxt/ui/components/Modal.vue';
import USelect from '@nuxt/ui/components/Select.vue';
import UTextarea from '@nuxt/ui/components/Textarea.vue';
import { t } from '@/shared/lib';
import type { EditTarget, ValueKind } from '../types';

const props = defineProps<{ edit: EditTarget | null; isBusy: boolean; error: string }>();
const emit = defineEmits<{ close: []; save: [kind: ValueKind, text: string] }>();
const kind = ref<ValueKind>('json');
const text = ref('');
const valueTypes: { label: string; value: ValueKind }[] = [
  { label: 'JSON', value: 'json' },
  { label: 'undefined', value: 'undefined' },
];

watch(() => props.edit, target => {
  if (target) {
    kind.value = target.field.kind ?? 'json';
    text.value = target.field.text;
  }
}, { immediate: true });

const updateOpen = (isOpen: boolean) => {
  if (!isOpen) emit('close');
};

const save = () => {
  if (!props.isBusy && props.edit?.field.editable) emit('save', kind.value, text.value);
};
</script>
