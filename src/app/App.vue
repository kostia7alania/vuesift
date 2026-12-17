<template>
  <UApp :locale="locale" :toaster="null" :tooltip="{ delayDuration: 200 }">
    <InspectorPage />
  </UApp>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { UApp } from '@/shared/ui';
import { en, ru } from '@nuxt/ui/locale';
import { getIsRussianLocale } from '@/shared/lib';
import { InspectorPage } from '@/pages/inspector';

const locale = computed(() => (getIsRussianLocale() ? ru : en));
</script>
