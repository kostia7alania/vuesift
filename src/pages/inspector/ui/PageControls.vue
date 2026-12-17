<template>
  <section
    v-if="rows.length"
    ref="panel"
    class="tw:relative tw:overflow-hidden tw:rounded-[9px] tw:border tw:border-default tw:bg-default tw:text-default tw:shadow-[0_9px_32px_rgba(0,0,0,.45)]"
    :class="{ 'tw:w-max': isCollapsed }"
    :style="isCollapsed ? undefined : { width: `${width}px` }"
    :aria-label="t('pageControlsTitle')"
  >
    <header
      class="tw:flex tw:min-h-[32px] tw:items-center tw:gap-[3px] tw:bg-muted tw:px-[5px]"
      :class="{ 'tw:min-h-[36px] tw:border-b tw:border-default': !isCollapsed }"
    >
      <UTooltip :text="t('pageControlsMoveHint')">
        <UButton
          type="button"
          color="neutral"
          variant="ghost"
          size="xs"
          class="tw:min-h-[24px] tw:min-w-[24px] tw:shrink-0 tw:cursor-grab tw:touch-none tw:select-none tw:gap-1 tw:px-0.5 tw:py-0 tw:active:cursor-grabbing"
          :class="{ 'tw:min-w-0 tw:flex-1 tw:justify-start': !isCollapsed }"
          :aria-label="t('pageControlsMove')"
          ref="moveButton"
          data-vt-widget-move
          @keydown="moveWithKeyboard"
        >
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            class="tw:size-[22px] tw:shrink-0"
          >
            <rect width="100" height="100" rx="23" fill="#101820" />
            <path d="M10 20h20l30 60H40Z" fill="#36BB8B" />
            <path d="M70 20h20L60 80H40Z" fill="#62E4B7" />
            <circle cx="69" cy="42" r="16" fill="#101820" />
            <circle cx="69" cy="42" r="12" fill="#A49AFF" />
            <circle cx="69" cy="42" r="4" fill="#F5F7F2" />
          </svg>
          <span
            v-if="!isCollapsed"
            class="tw:truncate tw:text-[12px]/[16px] tw:font-semibold"
            >VueTweak</span
          >
          <UIcon
            name="i-lucide-grip-horizontal"
            aria-hidden="true"
            class="tw:size-[13px] tw:shrink-0 tw:text-muted"
          />
        </UButton>
      </UTooltip>
      <UTooltip v-if="!isCollapsed" :text="t('pageControlsRefresh')">
        <UButton
          type="button"
          color="neutral"
          variant="ghost"
          size="xs"
          icon="i-lucide-refresh-cw"
          :class="headerButtonClass"
          :ui="headerButtonUi"
          :loading="isReading"
          :disabled="Boolean(draft || pendingId)"
          :aria-label="t('pageControlsRefresh')"
          @click="refresh"
        />
      </UTooltip>
      <UTooltip
        :text="t(isCollapsed ? 'pageControlsExpand' : 'pageControlsCollapse')"
      >
        <UButton
          ref="collapseButton"
          type="button"
          color="neutral"
          variant="ghost"
          size="xs"
          :class="
            isCollapsed
              ? 'tw:min-h-[24px] tw:min-w-[24px] tw:gap-1 tw:px-1 tw:py-0'
              : headerButtonClass
          "
          :disabled="Boolean(draft)"
          :aria-label="
            isCollapsed
              ? `${t('pageControlsExpand')} (${rows.length})`
              : t('pageControlsCollapse')
          "
          :aria-expanded="!isCollapsed"
          @click="toggleCollapsed"
        >
          <span v-if="isCollapsed" class="tw:text-[12px] tw:text-(--vt-iris)">{{
            rows.length
          }}</span>
          <UIcon
            :name="
              isCollapsed ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'
            "
            aria-hidden="true"
            class="tw:size-[13px] tw:text-muted"
          />
        </UButton>
      </UTooltip>
    </header>
    <template v-if="!isCollapsed">
      <p
        v-if="readError"
        role="status"
        class="tw:border-b tw:border-default tw:px-[9px] tw:py-[5px] tw:text-[11px]/[15px] tw:text-error"
      >
        {{ readError }}
      </p>
      <ul
        class="tw:max-h-[var(--vt-widget-list-height,min(360px,65dvh))] tw:divide-y tw:divide-default tw:overflow-y-auto tw:overscroll-contain"
      >
        <PageControlRow
          v-for="row in rows"
          :key="row.control.id"
          :row="row"
          :draft="draft?.id === row.control.id ? draft : null"
          :notice="notices.get(row.control.id)"
          :is-pending="pendingId === row.control.id"
          :is-disabled="Boolean(draft || pendingId || readError)"
          :is-remove-disabled="Boolean(draft || pendingId)"
          :can-undo="changes.has(row.control.id)"
          @quick-write="quickWrite(row, $event)"
          @edit="beginEdit(row)"
          @draft="setDraft"
          @save="saveDraft(row)"
          @cancel="cancelEdit"
          @undo="undo(row)"
          @remove="remove(row)"
        />
      </ul>
      <footer
        class="tw:flex tw:border-t tw:border-default tw:bg-muted tw:px-[2px]"
      >
        <UTooltip :text="t('pageControlsResizeHint')">
          <UButton
            type="button"
            color="neutral"
            variant="ghost"
            size="xs"
            class="tw:size-[24px] tw:cursor-ew-resize tw:touch-none tw:select-none tw:justify-center tw:p-0 tw:text-muted tw:hover:text-default"
            :aria-label="t('pageControlsResize')"
            ref="resizeButton"
            data-vt-widget-resize
            @keydown="resizeWithKeyboard"
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              aria-hidden="true"
              class="tw:size-[12px]"
            >
              <path d="M3 3 13 13M3 8 8 13M3 13h.01" />
            </svg>
          </UButton>
        </UTooltip>
      </footer>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { t } from '@/shared/lib';
import { UButton, UIcon, UTooltip } from '@/shared/ui';
import type {
  PageControlTransport,
  PageWidgetLayout,
} from '../pageControlTypes';
import { usePageWidget } from '../pageWidget';
import { usePageWidgetWindow } from '../pageWidgetWindow';
import PageControlRow from './PageControlRow.vue';

const props = defineProps<{
  transport?: PageControlTransport;
  layout?: PageWidgetLayout;
}>();
const emit = defineEmits<{
  visibility: [isVisible: boolean];
  empty: [];
}>();
const isCollapsed = ref(false);
const panel = useTemplateRef<HTMLElement>('panel');
const moveButton = useTemplateRef('moveButton');
const resizeButton = useTemplateRef('resizeButton');
const { width, moveWithKeyboard, resizeWithKeyboard } = usePageWidgetWindow(
  panel,
  // The moving development iframe delegates pointer grips to its parent.
  computed(() => (props.layout ? null : (moveButton.value?.$el ?? null))),
  computed(() => (props.layout ? null : (resizeButton.value?.$el ?? null))),
  props.layout,
);
const collapseButton = useTemplateRef('collapseButton');
const toggleCollapsed = async () => {
  isCollapsed.value = !isCollapsed.value;
  await nextTick();
  collapseButton.value?.$el.focus({ preventScroll: true });
};
const {
  rows,
  isReading,
  pendingId,
  draft,
  readError,
  changes,
  notices,
  refresh,
  beginEdit,
  setDraft,
  cancelEdit,
  quickWrite,
  saveDraft,
  undo,
  remove,
} = usePageWidget(() => emit('empty'), props.transport);

const headerButtonClass =
  'tw:size-[24px] tw:min-h-[24px] tw:min-w-[24px] tw:justify-center tw:p-0 tw:text-muted tw:hover:text-default';
const headerButtonUi = {
  leadingIcon: 'tw:size-[13px] tw:motion-reduce:animate-none',
};
watch(
  () => rows.value.length > 0,
  (isVisible) => emit('visibility', isVisible),
  { flush: 'post' },
);
defineExpose({ refresh });
</script>
