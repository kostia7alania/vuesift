<template>
  <UApp
    v-if="isLocaleReady"
    :locale="locale"
    :toaster="null"
    :portal="false"
    :tooltip="{ delayDuration: 200 }"
  >
    <PageControls
      ref="controls"
      :transport="transport"
      :layout="layout"
      :lang="getLocaleLanguage()"
      @visibility="emit('visibility', $event)"
      @empty="emit('empty')"
    />
  </UApp>
</template>

<script setup lang="ts">
import { en, ru } from '@nuxt/ui/locale';
import { computed, onScopeDispose, ref, useTemplateRef } from 'vue';
import {
  PageControls,
  type PageControlTransport,
  type PageWidgetLayout,
} from '@/pages/inspector';
import {
  connectLocale,
  getIsRussianLocale,
  getLocaleLanguage,
} from '@/shared/lib';
import { UApp } from '@/shared/ui';

defineProps<{ transport?: PageControlTransport; layout?: PageWidgetLayout }>();
const emit = defineEmits<{ visibility: [isVisible: boolean]; empty: [] }>();
const locale = computed(() => (getIsRussianLocale() ? ru : en));
const isLocaleReady = ref(false);
const { ready, dispose } = connectLocale();
void ready.then(() => {
  isLocaleReady.value = true;
});
onScopeDispose(dispose);
const controls = useTemplateRef('controls');
defineExpose({ refresh: () => controls.value?.refresh() });
</script>
