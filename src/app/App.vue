<template>
  <UApp :locale="locale" :toaster="null" :tooltip="{ delayDuration: 200 }">
    <InspectorPage />
  </UApp>
</template>

<script setup lang="ts">
import { UApp } from '@/shared/ui';
import { en, ru } from '@nuxt/ui/locale';
import { getIsRussianLocale } from '@/shared/lib';
import { InspectorPage } from '@/pages/inspector';

const locale = getIsRussianLocale() ? ru : en;
</script>
