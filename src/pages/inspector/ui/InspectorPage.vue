<template>
  <header
    class="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:sm:flex-nowrap tw:border-b tw:border-default tw:bg-muted tw:px-3 tw:py-2 tw:sm:px-3"
  >
    <div class="tw:flex tw:min-w-0 tw:items-center tw:gap-2 tw:sm:max-w-64">
      <img
        class="tw:size-7 tw:shrink-0"
        src="/icons/48.png"
        width="38"
        height="38"
        alt=""
      >
      <div class="tw:min-w-0">
        <strong class="tw:text-base tw:tracking-tight">VueTweak</strong>
        <small
          id="summary"
          class="tw:block tw:truncate tw:font-mono tw:text-[11px] tw:text-muted"
          :title="summary"
          >{{
            summary
          }}</small
        >
      </div>
    </div>
    <div class="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-1.5">
      <UTooltip :text="t('autoScanHint')">
        <UCheckbox
          v-model="isAutoScanEnabled"
          :label="t('autoScanLabel')"
          :aria-label="t('autoScan')"
          :ui="{ label: 'tw:text-xs' }"
        />
      </UTooltip>
      <UTooltip
        v-if="isPickingFrame"
        :text="t('cancelFramePick')"
        :kbds="['Escape']"
      >
        <UButton
          type="button"
          color="neutral"
          variant="soft"
          size="xs"
          @click="cancelFramePicker"
        >
          {{ t('cancelFramePick') }}
        </UButton>
      </UTooltip>
      <UTooltip v-else :text="isBusy ? t('helpBusy') : frameActionHint">
        <span class="tw:inline-flex">
          <UButton
            id="pick-frame"
            type="button"
            :icon="isSidePanel ? 'i-lucide-scan' : 'i-lucide-panel-right-open'"
            color="neutral"
            variant="soft"
            size="xs"
            loading-auto
            :disabled="isBusy"
            @click="startFramePicker"
            >{{
              t(isSidePanel ? 'pickFrame' : 'inspectorLabel')
            }}</UButton
          >
        </span>
      </UTooltip>
      <UTooltip
        :text="
          isBusy
            ? t('helpBusy')
            : t(detail ? 'helpConnectDevtools' : 'selectComponentForDevtools')
        "
      >
        <span class="tw:inline-flex">
          <UButton
            id="connect-devtools"
            type="button"
            icon="i-lucide-plug"
            color="neutral"
            variant="soft"
            size="xs"
            loading-auto
            :disabled="!detail || isBusy"
            @click="attachDevtools"
            >{{
              t('devtoolsLabel')
            }}</UButton
          >
        </span>
      </UTooltip>
      <UTooltip :text="isBusy ? t('helpBusy') : t('helpRefresh')">
        <span class="tw:inline-flex">
          <UButton
            id="scan"
            type="button"
            icon="i-lucide-refresh-cw"
            loading-icon="i-lucide-refresh-cw"
            loading-auto
            :ui="{ leadingIcon: 'tw:motion-reduce:animate-none' }"
            color="primary"
            size="xs"
            :disabled="isBusy"
            @click="scan"
            >{{
              t('refresh')
            }}</UButton
          >
        </span>
      </UTooltip>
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
      @highlight-component="highlightHoveredComponent"
      @clear-component-highlight="clearHoveredComponent"
      @allow="allowFrame"
    />
    <StatePanel
      :component="detail"
      :frame="detailFrame"
      :undo="lastUndo"
      :is-busy="isBusy"
      :is-reading-state="isReadingState"
      :empty-message="emptyMessage"
      :edit="edit"
      :edit-error="editError"
      :pinned-paths="pinnedPaths"
      :pending-pin-paths="pendingPinPaths"
      :is-loading-pins="isLoadingPins"
      :is-pin-reload-limited="isPinReloadLimited"
      :pin-error="pinError"
      @toggle-pin="togglePin"
      @undo="undoLast"
      @edit="openEditor"
      @close-edit="closeEditor"
      @save="saveValue"
      @boolean="setBooleanValue"
    >
      <template #actions>
        <div
          v-if="selectedFrameId !== null"
          class="tw:flex tw:shrink-0 tw:items-center tw:gap-1"
        >
          <UTooltip
            :text="
              isBusy
                ? t('helpBusy')
                : t(detail ? 'helpHighlightComponent' : 'selectComponent')
            "
          >
            <span class="tw:inline-flex">
              <UButton
                type="button"
                icon="i-lucide-scan-eye"
                color="neutral"
                variant="soft"
                size="xs"
                class="tw:size-6 tw:justify-center tw:p-0 tw:disabled:pointer-events-none"
                :ui="{ leadingIcon: 'tw:size-3.5' }"
                :aria-label="t('highlightComponent')"
                :disabled="!detail || isBusy"
                loading-auto
                @click="highlightSelectedComponent"
              />
            </span>
          </UTooltip>
          <UTooltip
            :text="
              isBusy
                ? t('helpBusy')
                : t(detail ? 'helpExposeComponent' : 'selectComponent')
            "
          >
            <span class="tw:inline-flex">
              <UButton
                type="button"
                icon="i-lucide-terminal"
                color="neutral"
                variant="soft"
                size="xs"
                class="tw:size-6 tw:justify-center tw:p-0 tw:disabled:pointer-events-none"
                :ui="{ leadingIcon: 'tw:size-3.5' }"
                :aria-label="t('exposeComponent')"
                :disabled="!detail || isBusy"
                loading-auto
                @click="exposeSelectedComponent"
              />
            </span>
          </UTooltip>
          <UTooltip
            :text="isBusy ? t('helpBusy') : t('helpReleaseConsoleComponent')"
          >
            <span class="tw:inline-flex">
              <UButton
                type="button"
                icon="i-lucide-eraser"
                color="neutral"
                variant="ghost"
                size="xs"
                class="tw:size-6 tw:justify-center tw:p-0 tw:disabled:pointer-events-none"
                :ui="{ leadingIcon: 'tw:size-3.5' }"
                :aria-label="t('releaseConsoleComponent')"
                :disabled="!canReleaseConsoleComponent || isBusy"
                loading-auto
                @click="releaseConsoleComponent"
              />
            </span>
          </UTooltip>
        </div>
      </template>
    </StatePanel>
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
import { UButton, UCheckbox, UTooltip } from '@/shared/ui';
import { computed, onMounted } from 'vue';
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
  isReadingState,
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
  pinnedPaths,
  pendingPinPaths,
  isLoadingPins,
  isPinReloadLimited,
  pinError,
  togglePin,
  initialize,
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
  highlightHoveredComponent,
  clearHoveredComponent,
  highlightSelectedComponent,
  canReleaseConsoleComponent,
  exposeSelectedComponent,
  releaseConsoleComponent,
  startFramePicker,
  cancelFramePicker,
  reloadExtension,
} = useInspector();

const frameActionHint = computed(() =>
  t(
    isSidePanel
      ? 'pickFrame'
      : selectedFrameId.value !== null
        ? 'openSelectedInspector'
        : 'openFramePicker',
  ),
);

onMounted(initialize);
</script>
