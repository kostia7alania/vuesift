<template>
  <header
    class="vt-toolbar tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:border-b tw:border-default tw:px-3 tw:py-2"
  >
    <div class="tw:flex tw:min-w-0 tw:items-center tw:gap-1.5">
      <img
        class="tw:size-9 tw:shrink-0"
        src="/icons/48.png"
        width="36"
        height="36"
        alt=""
      >
      <div class="tw:min-w-0">
        <strong class="tw:text-[17px] tw:leading-5 tw:tracking-[-.045em]"
          >VueTweak</strong
        >
        <small
          id="summary"
          class="tw:block tw:truncate tw:text-[11px] tw:text-muted"
          :title="summary"
          >{{
            summary
          }}</small
        >
      </div>
    </div>
    <div
      class="vt-options tw:ms-auto tw:flex tw:shrink-0 tw:items-center tw:gap-1"
    >
      <LocalePicker />
      <UPopover :content="{ align: 'end', sideOffset: 5 }">
        <UButton
          type="button"
          color="neutral"
          variant="ghost"
          size="xs"
          icon="i-lucide-ellipsis"
          class="tw:size-6 tw:shrink-0 tw:justify-center tw:p-0"
          :ui="{ leadingIcon: 'tw:size-4' }"
          :aria-label="t('inspectorOptions')"
          :title="t('inspectorOptions')"
        />
        <template #content>
          <USwitch
            v-model="isAutoScanEnabled"
            size="xs"
            class="tw:w-64 tw:max-w-[calc(100vw-24px)] tw:p-2"
            :label="t('autoScanLabel')"
            :description="t('autoScanHint')"
            :ui="{
              base: 'tw:relative tw:inline-flex tw:h-6 tw:w-7 tw:shrink-0 tw:cursor-pointer tw:items-center tw:rounded-full tw:border-2 tw:border-transparent tw:focus-visible:outline-primary tw:before:pointer-events-none tw:before:absolute tw:before:-inset-x-0.5 tw:before:inset-y-0.5 tw:before:rounded-full tw:before:border tw:before:border-accented tw:data-[state=unchecked]:bg-transparent tw:data-[state=unchecked]:before:bg-elevated tw:data-[state=checked]:bg-transparent tw:data-[state=checked]:before:border-primary tw:data-[state=checked]:before:bg-primary',
              container: 'tw:flex tw:h-6 tw:shrink-0 tw:items-center',
              thumb:
                'tw:relative tw:size-3 tw:shrink-0 tw:rounded-full tw:bg-default tw:data-[state=unchecked]:bg-inverted tw:data-[state=checked]:translate-x-3',
              label: 'tw:cursor-pointer tw:text-xs/6',
              description: 'tw:text-xs/4',
            }"
          />
        </template>
      </UPopover>
    </div>
    <div class="vt-actions tw:flex tw:flex-wrap tw:items-center tw:gap-1.5">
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
            :aria-label="t('devtoolsLabel')"
            type="button"
            icon="i-lucide-plug"
            color="neutral"
            variant="soft"
            size="xs"
            loading-auto
            :disabled="!detail || isBusy"
            @click="attachDevtools"
            ><span class="vt-devtools-label">{{
              t('devtoolsLabel')
            }}</span></UButton
          >
        </span>
      </UTooltip>
      <PageControlManager
        :controls="pageControlDefinitions"
        :pending-ids="pendingPageControlIds"
        @remove="removePageControl"
      />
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
    class="tw:max-h-14 tw:shrink-0 tw:overflow-auto tw:text-xs"
    role="status"
    aria-live="polite"
    :class="isStatusError ? 'tw:text-error' : 'tw:text-primary'"
  >
    <div
      v-if="statusText"
      class="vt-feedback tw:flex tw:items-center tw:gap-2 tw:border-b tw:border-default tw:px-3 tw:py-1.5"
    >
      <UIcon
        :key="statusText"
        :name="
          isStatusError
            ? 'i-lucide-circle-alert'
            : isBusy
              ? 'i-lucide-activity'
              : 'i-lucide-circle-check'
        "
        aria-hidden="true"
        class="vt-indicator tw:size-3.5 tw:shrink-0"
      />
      <span class="tw:min-w-0 tw:wrap-anywhere">{{ statusText }}</span>
    </div>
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
      :page-control-paths="pageControlPaths"
      :pending-page-control-paths="pendingPageControlPaths"
      @page-control="togglePageControl"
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
    <UIcon
      name="i-lucide-info"
      aria-hidden="true"
      class="tw:size-3.5 tw:shrink-0"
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
import { UButton, UIcon, UPopover, USwitch, UTooltip } from '@/shared/ui';
import { computed, onMounted, onUnmounted } from 'vue';
import { t } from '@/shared/lib';
import { useInspector } from '../model';
import FrameList from './FrameList.vue';
import LocalePicker from './LocalePicker.vue';
import PageControlManager from './PageControlManager.vue';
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
  pageControlPaths,
  pendingPageControlPaths,
  togglePageControl,
  pageControlDefinitions,
  pendingPageControlIds,
  removePageControl,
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

const focusSearch = (event: KeyboardEvent) => {
  if (
    event.key !== '/' ||
    event.defaultPrevented ||
    event.isComposing ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.repeat ||
    edit.value ||
    isPickingFrame.value ||
    !(event.target instanceof Element) ||
    event.target.closest(
      'input, textarea, select, [contenteditable], [role="dialog"], [role="combobox"], [role="listbox"]',
    )
  )
    return;
  const searchInput = document.getElementById('search');
  if (!(searchInput instanceof HTMLInputElement) || searchInput.disabled)
    return;
  event.preventDefault();
  searchInput.focus();
  searchInput.select();
};

onMounted(initialize);
onMounted(() => window.addEventListener('keydown', focusSearch));
onUnmounted(() => window.removeEventListener('keydown', focusSearch));
</script>

<style scoped>
.vt-toolbar {
  background: var(--ui-bg-muted);
}
.vt-actions :deep(button) {
  min-height: 30px;
  border-radius: 7px;
  padding-inline: 0.58rem;
  white-space: nowrap;
}
.vt-feedback {
  background: color-mix(in srgb, currentColor 6%, var(--ui-bg));
  font-variant-numeric: tabular-nums;
}
@media (max-width: 740px) {
  .vt-actions {
    width: 100%;
  }
  .vt-actions :deep(#scan) {
    margin-inline-start: auto;
  }
  .vt-actions > :last-child {
    margin-inline-start: auto;
  }
}
@media (max-width: 416px) {
  .vt-devtools-label {
    display: none;
  }
  .vt-actions :deep(#connect-devtools) {
    gap: 0;
    padding-inline: 0.45rem;
  }
  .vt-actions :deep(button) {
    padding-inline: 0.38rem;
  }
}
@media (max-width: 379px) {
  .vt-toolbar {
    position: relative;
    padding-inline: 8px;
    row-gap: 5px;
  }
  .vt-options {
    position: absolute;
    inset-block-start: 3px;
    inset-inline-end: 6px;
  }
  .vt-actions {
    gap: 4px;
  }
  .vt-actions :deep(button) {
    gap: 4px;
    padding-inline: 5px;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .vt-actions :deep(button) {
    transition:
      background-color 150ms,
      transform 150ms ease-out;
  }
  .vt-actions :deep(button:enabled:active) {
    transform: scale(0.97);
  }
  .vt-indicator {
    animation: acknowledge 180ms ease-out;
  }
  @keyframes acknowledge {
    from {
      transform: scale(0.8);
      opacity: 0.45;
    }
  }
}
</style>
