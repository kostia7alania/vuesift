<template>
  <UTooltip :text="t('pageControlToggleNumber')">
    <UButton
      type="button"
      color="primary"
      variant="soft"
      size="xs"
      class="tw:min-h-[24px] tw:min-w-[44px] tw:justify-center tw:px-[5px] tw:py-0 tw:font-(family-name:--vt-mono) tw:text-[11px]"
      :ui="{ leadingIcon: 'tw:size-3.5 tw:motion-reduce:animate-none' }"
      :aria-label="`${t('pageControlToggleNumber')} ${path}`"
      :disabled="isDisabled"
      :loading="isPending"
      @keydown.enter.space.stop
      @click.stop="emit('toggle', value === 0 ? 1 : 0)"
    >
      <template v-if="!isPending"
        >{{ value }} → {{ value === 0 ? 1 : 0 }}</template
      >
    </UButton>
  </UTooltip>
</template>

<script setup lang="ts">
import { t } from '@/shared/lib';
import { UButton, UTooltip } from '@/shared/ui';

defineProps<{
  value: 0 | 1;
  path: string;
  isDisabled: boolean;
  isPending: boolean;
}>();
const emit = defineEmits<{ toggle: [value: 0 | 1] }>();
</script>
