<template>
  <UPopover
    v-if="controls.length"
    v-model:open="isOpen"
    :content="{ align: 'end', onEscapeKeyDown: closeOnEscape }"
    :ui="{ content: 'tw:z-[120]' }"
  >
    <UButton
      type="button"
      color="neutral"
      variant="soft"
      size="xs"
      icon="i-lucide-picture-in-picture-2"
      :aria-label="`${t('pageControlsManage')} (${controls.length})`"
      :title="t('pageControlsManage')"
    >
      <span class="state-code tw:text-xs tw:text-(--vt-iris)">{{
        controls.length
      }}</span>
    </UButton>
    <template #content>
      <section
        class="tw:w-72 tw:max-w-[calc(100vw-24px)] tw:p-2"
        :aria-label="t('pageControlsManage')"
      >
        <h2 class="tw:px-1 tw:py-1 tw:text-xs tw:font-semibold">
          {{ t('pageControlsTitle') }}
        </h2>
        <ul class="tw:max-h-72 tw:overflow-y-auto">
          <li
            v-for="control in controls"
            :key="control.id"
            class="tw:flex tw:items-center tw:gap-2 tw:rounded tw:px-1 tw:py-1 tw:hover:bg-elevated"
          >
            <div class="tw:min-w-0 tw:flex-1">
              <span
                class="state-code tw:block tw:truncate tw:text-xs"
                :title="getStateFieldPath(control.scope, control.key)"
                >{{
                  getStateFieldPath(control.scope, control.key)
                }}</span
              >
              <small class="tw:text-[11px] tw:text-muted"
                >#{{ control.binding.componentId }} · iframe
                {{ control.binding.frameId }}</small
              >
            </div>
            <UTooltip :text="t('pageControlsRemove')">
              <UButton
                type="button"
                color="neutral"
                variant="ghost"
                size="xs"
                icon="i-lucide-x"
                class="tw:size-6 tw:shrink-0 tw:justify-center tw:p-0"
                :aria-label="`${t('pageControlsRemove')} ${getStateFieldPath(control.scope, control.key)}`"
                :loading="pendingIds.has(control.id)"
                :disabled="pendingIds.has(control.id)"
                @click="emit('remove', control.id)"
              />
            </UTooltip>
          </li>
        </ul>
      </section>
    </template>
  </UPopover>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { UButton, UPopover, UTooltip } from '@/shared/ui';
import { t } from '@/shared/lib';
import { getStateFieldPath } from '../lib';
import type { PageControlDefinition } from '../pageControlTypes';

defineProps<{
  controls: PageControlDefinition[];
  pendingIds: ReadonlySet<string>;
}>();
const emit = defineEmits<{ remove: [id: string] }>();
const isOpen = ref(false);
const closeOnEscape = (event: KeyboardEvent) => {
  event.preventDefault();
  event.stopPropagation();
  isOpen.value = false;
};
</script>
