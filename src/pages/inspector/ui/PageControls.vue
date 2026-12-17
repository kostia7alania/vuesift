<template>
  <section
    v-if="rows.length"
    class="tw:relative tw:overflow-hidden tw:rounded-[9px] tw:border tw:border-default tw:bg-default tw:text-default tw:shadow-[0_9px_32px_rgba(0,0,0,.45)]"
    :class="
      isCollapsed ? 'tw:w-max' : 'tw:w-[288px] tw:max-w-[calc(100vw_-_24px)]'
    "
    :aria-label="t('pageControlsTitle')"
  >
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      class="tw:pointer-events-none tw:absolute tw:start-[7px] tw:size-[22px]"
      :class="isCollapsed ? 'tw:top-[5px]' : 'tw:top-[7px]'"
    >
      <rect width="100" height="100" rx="23" fill="#101820" />
      <path d="M10 20h20l30 60H40Z" fill="#36BB8B" />
      <path d="M70 20h20L60 80H40Z" fill="#62E4B7" />
      <circle cx="69" cy="42" r="16" fill="#101820" />
      <circle cx="69" cy="42" r="12" fill="#A49AFF" />
      <circle cx="69" cy="42" r="4" fill="#F5F7F2" />
    </svg>
    <UTooltip v-if="isCollapsed" :text="t('pageControlsExpand')">
      <UButton
        ref="collapseButton"
        type="button"
        color="neutral"
        variant="ghost"
        size="xs"
        class="tw:min-h-[32px] tw:gap-[7px] tw:pe-[9px] tw:ps-[33px] tw:py-[3px]"
        :aria-label="`${t('pageControlsExpand')} (${rows.length})`"
        :aria-expanded="false"
        @click="toggleCollapsed"
      >
        <span class="tw:text-[12px] tw:text-(--vt-iris)">{{
          rows.length
        }}</span>
        <UIcon
          name="i-lucide-chevron-up"
          class="tw:size-[13px] tw:text-muted"
        />
      </UButton>
    </UTooltip>
    <template v-else>
      <header
        class="tw:flex tw:min-h-[36px] tw:items-center tw:gap-[5px] tw:border-b tw:border-default tw:bg-muted tw:pe-[7px] tw:ps-[31px]"
      >
        <h1
          class="tw:min-w-0 tw:flex-1 tw:truncate tw:ps-[2px] tw:text-[12px]/[16px] tw:font-semibold"
        >
          VueTweak
        </h1>
        <UTooltip :text="t('pageControlsRefresh')">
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
        <UTooltip :text="t('pageControlsCollapse')">
          <UButton
            ref="collapseButton"
            type="button"
            color="neutral"
            variant="ghost"
            size="xs"
            icon="i-lucide-chevron-down"
            :class="headerButtonClass"
            :ui="headerButtonUi"
            :disabled="Boolean(draft)"
            :aria-label="t('pageControlsCollapse')"
            :aria-expanded="true"
            @click="toggleCollapsed"
          />
        </UTooltip>
      </header>
      <p
        v-if="readError"
        role="status"
        class="tw:border-b tw:border-default tw:px-[9px] tw:py-[5px] tw:text-[11px]/[15px] tw:text-error"
      >
        {{ readError }}
      </p>
      <ul
        class="tw:max-h-[min(360px,65dvh)] tw:divide-y tw:divide-default tw:overflow-y-auto tw:overscroll-contain"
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
    </template>
  </section>
</template>

<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue';
import { t } from '@/shared/lib';
import { UButton, UIcon, UTooltip } from '@/shared/ui';
import { usePageWidget } from '../pageWidget';
import PageControlRow from './PageControlRow.vue';

const emit = defineEmits<{
  visibility: [isVisible: boolean];
  empty: [];
}>();
const isCollapsed = ref(false);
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
} = usePageWidget(() => emit('empty'));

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
