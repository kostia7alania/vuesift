<template>
  <UApp
    :locale="locale"
    :toaster="null"
    :portal="false"
    :tooltip="{ delayDuration: 200 }"
  >
    <PageControls
      ref="controls"
      @visibility="emit('visibility', $event)"
      @empty="emit('empty')"
    />
  </UApp>
</template>

<script setup lang="ts">
import { en, ru } from '@nuxt/ui/locale';
import { useTemplateRef } from 'vue';
import { PageControls } from '@/pages/inspector';
import { getIsRussianLocale } from '@/shared/lib';
import { UApp } from '@/shared/ui';

const emit = defineEmits<{ visibility: [isVisible: boolean]; empty: [] }>();
const locale = getIsRussianLocale() ? ru : en;
const controls = useTemplateRef('controls');
defineExpose({ refresh: () => controls.value?.refresh() });
</script>
