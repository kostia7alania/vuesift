<template>
  <section id="inspector" class="state-panel" :aria-label="t('componentState')">
    <template v-if="component && frame">
      <h1 class="component-heading">{{ component.name }}</h1>
      <small class="state-note">Vue · #{{ component.id }} · iframe {{ frame.frameId }}</small>
      <UButton type="button" class="connect-devtools" color="neutral" variant="soft" size="xs" :disabled="isBusy" @click="emit('attach')">{{ t('connectDevtools') }}</UButton>
      <UButton v-if="undo" type="button" class="undo" color="neutral" variant="soft" size="xs" :disabled="isBusy" @click="emit('undo')">
        {{ t('undoField', [`${undo.scope}.${undo.key}`]) }}
      </UButton>
      <div v-for="section in component.sections" :key="section.name" class="scope">
        <h2 class="scope-heading">{{ section.name }} · {{ section.fields.length }}</h2>
        <small v-if="!section.fields.length" class="state-note">{{ t('noValues') }}</small>
        <div v-for="field in section.fields" :key="field.key" class="field">
          <div class="field-head">
            <span class="field-name">{{ field.key }}</span>
            <UButton type="button" color="neutral" variant="soft" size="xs" :disabled="isBusy" @click="emit('edit', section.name, field)">{{ t(field.editable ? 'edit' : 'view') }}</UButton>
          </div>
          <pre class="field-preview">{{ field.preview }}</pre>
        </div>
        <small v-if="section.truncated" class="state-note">{{ t('fieldsTruncated') }}</small>
      </div>
    </template>
    <p v-else class="empty">{{ emptyMessage }}</p>
  </section>
</template>

<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue';
import { t } from '@/shared/lib';
import type { ComponentDetail, InspectionFrame, StateField, StateScope, UndoChange } from '../types';

defineProps<{
  component: ComponentDetail | null;
  frame: InspectionFrame | null;
  undo: UndoChange | null;
  isBusy: boolean;
  emptyMessage: string;
}>();
const emit = defineEmits<{
  attach: [];
  undo: [];
  edit: [scope: StateScope, field: StateField];
}>();
</script>

<style scoped>
.state-panel { padding: 17px; overflow: auto; flex: 1; min-width: 0; }
.component-heading { font-size: 18px; font-weight: 600; letter-spacing: -.35px; margin: 0 0 4px; overflow-wrap: anywhere; }
.state-note { display: block; color: var(--ui-text-muted); margin-top: 3px; }
.scope { margin-top: 20px; }
.scope-heading { color: var(--ui-primary); font: 11px ui-monospace, monospace; text-transform: uppercase; letter-spacing: .12em; margin-bottom: 6px; }
.field { padding: 10px 0; border-top: 1px solid var(--ui-border); }
.field-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.field-name { font: 12px ui-monospace, monospace; overflow-wrap: anywhere; }
.field-preview { color: #acb9ff; white-space: pre-wrap; overflow-wrap: anywhere; font: 12px/1.5 ui-monospace, monospace; margin: 6px 0 0; }
.empty { padding: 20px; color: var(--ui-text-muted); }
.undo, .connect-devtools { margin: 12px 8px 0 0; }
</style>
