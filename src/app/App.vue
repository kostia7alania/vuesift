<template>
  <UApp :locale="locale" :toaster="null">
    <InspectorPage />
  </UApp>
</template>

<script setup lang="ts">
import UApp from '@nuxt/ui/components/App.vue';
import { en, ru } from '@nuxt/ui/locale';
import { browser } from 'wxt/browser';
import { InspectorPage } from '@/pages/inspector';

const locale = browser.i18n.getUILanguage().startsWith('ru') ? ru : en;
</script>
