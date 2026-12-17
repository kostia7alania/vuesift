<template>
  <header class="inspector-header">
    <div class="identity">
      <img class="identity-logo" src="/icons/48.png" width="38" height="38" alt="">
      <div>
        <strong class="identity-name">VueSift<span class="identity-tagline">Vue State Inspector</span></strong>
        <small id="summary" class="summary">{{ summary }}</small>
      </div>
    </div>
    <UButton id="scan" type="button" color="primary" size="sm" :disabled="isBusy" @click="scan">{{ t('refresh') }}</UButton>
  </header>
  <div id="status" class="status" role="status" aria-live="polite" :class="{ error: isStatusError }">{{ statusText }}</div>
  <main class="inspector-layout">
    <FrameList v-model:search="search" :frames="frames" :selected="selected" :is-busy="isBusy" @select="selectComponent" @allow="allowFrame" />
    <StatePanel :component="detail" :frame="detailFrame" :undo="lastUndo" :is-busy="isBusy" :empty-message="emptyMessage" @attach="attachDevtools" @undo="undoLast" @edit="openEditor" />
  </main>
  <footer class="inspector-footer"><span class="live-dot" aria-hidden="true" /><span>{{ t('footer') }}</span></footer>
  <ValueEditor :edit="edit" :is-busy="isBusy" :error="editError" @close="closeEditor" @save="saveValue" />
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import UButton from '@nuxt/ui/components/Button.vue';
import { t } from '@/shared/lib';
import { useInspector } from '../model';
import FrameList from './FrameList.vue';
import StatePanel from './StatePanel.vue';
import ValueEditor from './ValueEditor.vue';

const {
  frames, selected, detail, detailFrame, edit, isBusy, search, summary, statusText,
  isStatusError, editError, emptyMessage, lastUndo, scan, selectComponent, allowFrame,
  attachDevtools, openEditor, closeEditor, saveValue, undoLast,
} = useInspector();

onMounted(scan);
</script>

<style scoped>
.inspector-header { padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--ui-border); background: var(--ui-bg-muted); }
.identity { display: flex; align-items: center; gap: 10px; }
.identity-logo { flex-shrink: 0; }
.identity-name { font-size: 20px; letter-spacing: -.7px; }
.identity-tagline { margin-left: 10px; font-size: 11px; font-weight: 500; letter-spacing: 0; color: var(--ui-text-muted); }
.summary { display: block; margin-top: 3px; color: var(--ui-text-muted); font: 11px ui-monospace, monospace; }
.inspector-layout { display: flex; flex: 1; min-height: 0; }
.status { font-size: 12px; padding: 0 16px; max-height: 55px; overflow: auto; }
.status:not(:empty) { padding: 8px 16px; background: #173d34; color: #b6f7df; }
.status.error { background: #542e35; color: #ffd5d5; }
.inspector-footer { display: flex; align-items: center; gap: 7px; font-size: 10px; color: var(--ui-text-muted); padding: 10px 15px; border-top: 1px solid var(--ui-border); }
.live-dot { width: 5px; height: 5px; background: var(--ui-primary); border-radius: 50%; flex-shrink: 0; }
</style>
