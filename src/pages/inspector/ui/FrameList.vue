<template>
  <aside class="frame-list">
    <UFormField class="search" :label="t('componentsFrames')" :ui="{ label: 'text-[11px] text-muted' }">
      <UInput id="search" v-model="searchModel" type="search" :placeholder="t('findComponent')" class="w-full" />
    </UFormField>
    <div id="frames">
      <div v-for="{ frame, components, permission } in groups" :key="`${frame.frameId}:${frame.token ?? frame.documentId ?? frame.url}`" class="frame">
        <div class="frame-title" :title="frame.error">
          {{ frame.frameId === 0 ? t('page') : `iframe ${frame.frameId}` }} · {{ frame.url }}
        </div>
        <UButton
          v-for="component in components"
          :key="component.id"
          type="button"
          class="component"
          color="neutral"
          variant="ghost"
          size="sm"
          :class="{ active: getIsSelected(frame, component.id) }"
          :style="{ paddingLeft: `${8 + Math.min(component.depth, 8) * 10}px` }"
          :disabled="isBusy"
          @click="emit('select', frame, component.id)"
        >
          <span class="component-name">{{ component.name }}</span>
          <span class="version"> v{{ component.version }} #{{ component.id }}</span>
        </UButton>
        <template v-if="frame.error">
          <small class="frame-note">{{ t('noFrameAccess') }}</small>
          <UButton v-if="permission" type="button" class="permission" color="neutral" variant="soft" size="xs" :disabled="isBusy" @click="emit('allow', frame)">
            {{ t('allowHost', [permission.host]) }}
          </UButton>
        </template>
        <small v-else-if="!components.length" class="frame-note">{{ t('vueNotFound') }}</small>
        <small v-if="frame.truncated" class="frame-note">{{ t('scanTruncated') }}</small>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import UButton from '@nuxt/ui/components/Button.vue';
import UFormField from '@nuxt/ui/components/FormField.vue';
import UInput from '@nuxt/ui/components/Input.vue';
import { t } from '@/shared/lib';
import { getFramePermission } from '../api/frameBridge';
import type { ComponentSelection, InspectionFrame } from '../types';

const props = defineProps<{
  frames: InspectionFrame[];
  selected: ComponentSelection | null;
  search: string;
  isBusy: boolean;
}>();
const emit = defineEmits<{
  'update:search': [value: string];
  select: [frame: InspectionFrame, id: string];
  allow: [frame: InspectionFrame];
}>();

const searchModel = computed({
  get: () => props.search,
  set: (value: string) => emit('update:search', value),
});

const groups = computed(() => {
  const query = props.search.trim().toLowerCase();
  return props.frames.map(frame => ({
    frame,
    permission: getFramePermission(frame),
    components: frame.components.filter(component => `${component.name} ${frame.url}`.toLowerCase().includes(query)),
  })).filter(group => !query || group.components.length);
});

const getIsSelected = (frame: InspectionFrame, id: string) => {
  return props.selected?.frameId === frame.frameId && props.selected.token === frame.token && props.selected.id === id;
};

</script>

<style scoped>
.frame-list { width: 290px; border-right: 1px solid var(--ui-border); overflow: auto; flex-shrink: 0; background: #111c25; }
.search { display: block; padding: 12px; position: sticky; top: 0; background: #111c25; z-index: 1; }
.frame { padding: 10px 12px; border-top: 1px solid var(--ui-border); }
.frame-title { font: 10px/1.6 ui-monospace, monospace; color: #8d9bff; overflow-wrap: anywhere; margin-bottom: 7px; }
.component { display: flex; width: 100%; justify-content: flex-start; text-align: left; margin: 3px 0; overflow: hidden; }
.component.active { background: #173d34; color: #b6f7df; }
.component-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.version { font-size: 10px; color: var(--ui-text-muted); flex-shrink: 0; }
.frame-note { display: block; color: var(--ui-text-muted); margin-top: 3px; }
.permission { margin-top: 8px; }
</style>
