<template>
  <header
    class="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:border-b tw:border-default tw:bg-muted tw:px-3 tw:py-2 tw:sm:px-4"
  >
    <div class="tw:flex tw:min-w-0 tw:items-center tw:gap-2">
      <img
        class="tw:size-8 tw:shrink-0 tw:sm:size-9"
        src="/icons/48.png"
        width="38"
        height="38"
        alt=""
      >
      <div class="tw:min-w-0">
        <strong class="tw:text-lg tw:tracking-tight"
          >VueSift<span
            class="tw:ms-2 tw:hidden tw:text-xs tw:font-medium tw:tracking-normal tw:text-muted tw:sm:inline"
            >Vue State Inspector</span
          ></strong
        >
        <small
          id="summary"
          class="tw:block tw:wrap-anywhere tw:font-mono tw:text-xs tw:text-muted"
          >{{
            summary
          }}</small
        >
      </div>
    </div>
    <div class="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
      <UCheckbox
        v-model="isAutoScanEnabled"
        :label="t('autoScan')"
        :title="t('autoScanHint')"
      />
      <UButton
        v-if="isPickingFrame"
        type="button"
        color="neutral"
        variant="soft"
        size="sm"
        @click="cancelFramePicker"
        >{{
          t('cancelFramePick')
        }}</UButton
      >
      <UButton
        v-else
        id="pick-frame"
        type="button"
        :icon="isSidePanel ? 'i-lucide-scan' : 'i-lucide-panel-right-open'"
        color="neutral"
        variant="soft"
        size="sm"
        :disabled="isBusy"
        :title="
          t(
            isSidePanel
              ? 'pickFrame'
              : selectedFrameId !== null
                ? 'openSelectedInspector'
                : 'openFramePicker',
          )
        "
        @click="startFramePicker"
        >{{
          t(isSidePanel ? 'pickFrame' : 'openInspector')
        }}</UButton
      >
      <UButton
        id="connect-devtools"
        type="button"
        icon="i-lucide-plug"
        color="neutral"
        variant="soft"
        size="sm"
        :disabled="!detail || isBusy"
        :title="t(detail ? 'connectDevtools' : 'selectComponentForDevtools')"
        @click="attachDevtools"
        >{{
          t('connectDevtools')
        }}</UButton
      >
      <UButton
        id="scan"
        type="button"
        icon="i-lucide-refresh-cw"
        color="primary"
        size="sm"
        :disabled="isBusy"
        @click="scan"
        >{{
          t('refresh')
        }}</UButton
      >
    </div>
  </header>
  <div
    id="status"
    class="tw:max-h-14 tw:overflow-auto tw:text-xs tw:not-empty:px-3 tw:not-empty:py-1.5"
    role="status"
    aria-live="polite"
    :class="
      isStatusError
        ? 'tw:not-empty:bg-error/15 tw:text-error'
        : 'tw:not-empty:bg-primary/15 tw:text-primary'
    "
  >
    {{ statusText }}
  </div>
  <div v-if="isPanelReloadRequired" class="tw:shrink-0 tw:px-3 tw:pb-2">
    <UButton
      type="button"
      icon="i-lucide-rotate-cw"
      color="neutral"
      variant="soft"
      size="xs"
      @click="reloadExtension"
    >
      {{ t('reloadExtension') }}
    </UButton>
  </div>
  <main class="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:sm:flex-row">
    <FrameList
      v-model:search="search"
      :frames="frames"
      :selected="selected"
      :selected-frame-id="selectedFrameId"
      :frame-focus-revision="frameFocusRevision"
      :is-busy="isBusy"
      @select="selectComponent"
      @select-frame="selectFrame"
      @highlight="highlightHoveredFrame"
      @clear-highlight="clearHoveredFrame"
      @allow="allowFrame"
    />
    <StatePanel
      :component="detail"
      :frame="detailFrame"
      :undo="lastUndo"
      :is-busy="isBusy"
      :empty-message="emptyMessage"
      :edit="edit"
      :edit-error="editError"
      @undo="undoLast"
      @edit="openEditor"
      @close-edit="closeEditor"
      @save="saveValue"
      @boolean="setBooleanValue"
    />
  </main>
  <footer
    class="tw:flex tw:shrink-0 tw:items-center tw:gap-1.5 tw:border-t tw:border-default tw:px-3 tw:py-2 tw:text-xs tw:text-muted tw:sm:px-4"
  >
    <span
      class="tw:size-1.5 tw:shrink-0 tw:rounded-full tw:bg-primary"
      aria-hidden="true"
    /><span>{{ t('footer') }}</span>
  </footer>
  <ValueEditor
    :edit="edit?.presentation === 'modal' ? edit : null"
    :is-busy="isBusy"
    :error="editError"
    @close="closeEditor"
    @save="saveValue"
  />
</template>

<script setup lang="ts">
import { UButton, UCheckbox } from '@/shared/ui';
import { onMounted } from 'vue';
import { t } from '@/shared/lib';
import { useInspector } from '../model';
import FrameList from './FrameList.vue';
import StatePanel from './StatePanel.vue';
import ValueEditor from './ValueEditor.vue';

const {
  frames,
  selected,
  selectedFrameId,
  frameFocusRevision,
  detail,
  detailFrame,
  edit,
  isBusy,
  isPickingFrame,
  isAutoScanEnabled,
  isSidePanel,
  isPanelReloadRequired,
  search,
  summary,
  statusText,
  isStatusError,
  editError,
  emptyMessage,
  lastUndo,
  scan,
  selectComponent,
  allowFrame,
  attachDevtools,
  openEditor,
  closeEditor,
  saveValue,
  setBooleanValue,
  undoLast,
  selectFrame,
  highlightHoveredFrame,
  clearHoveredFrame,
  startFramePicker,
  cancelFramePicker,
  reloadExtension,
} = useInspector();

onMounted(scan);
</script>
