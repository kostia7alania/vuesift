<template>
  <section
    v-if="rows.length"
    class="tw:overflow-hidden tw:rounded-[9px] tw:border tw:border-default tw:bg-default tw:text-default tw:shadow-[0_9px_32px_rgba(0,0,0,.45)]"
    :class="
      isCollapsed ? 'tw:w-max' : 'tw:w-[288px] tw:max-w-[calc(100vw-24px)]'
    "
    :aria-label="t('pageControlsTitle')"
  >
    <UTooltip v-if="isCollapsed" :text="t('pageControlsExpand')">
      <UButton
        type="button"
        color="neutral"
        variant="ghost"
        size="xs"
        class="tw:min-h-[32px] tw:gap-[7px] tw:px-[9px] tw:py-[3px]"
        :aria-label="`${t('pageControlsExpand')} (${rows.length})`"
        @click="isCollapsed = false"
      >
        <span
          class="tw:font-mono tw:text-[14px] tw:font-semibold tw:text-primary"
          aria-hidden="true"
          >V</span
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
        class="tw:flex tw:min-h-[36px] tw:items-center tw:gap-[5px] tw:border-b tw:border-default tw:bg-muted tw:px-[7px]"
      >
        <span
          class="tw:flex tw:size-[22px] tw:shrink-0 tw:items-center tw:justify-center tw:rounded-[5px] tw:bg-primary/10 tw:font-mono tw:text-[15px]/[1] tw:font-semibold tw:text-primary"
          aria-hidden="true"
          >V</span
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
            type="button"
            color="neutral"
            variant="ghost"
            size="xs"
            icon="i-lucide-chevron-down"
            :class="headerButtonClass"
            :ui="headerButtonUi"
            :disabled="Boolean(draft)"
            :aria-label="t('pageControlsCollapse')"
            @click="isCollapsed = true"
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
import { ref, watch } from 'vue';
import { t } from '@/shared/lib';
import { UButton, UIcon, UTooltip } from '@/shared/ui';
import { usePageWidget } from '../pageWidget';
import PageControlRow from './PageControlRow.vue';

const emit = defineEmits<{
  visibility: [isVisible: boolean];
  empty: [];
}>();
const isCollapsed = ref(false);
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
