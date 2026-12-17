<template>
  <UPopover v-model:open="isOpen" :content="{ align: 'end', sideOffset: 5 }">
    <UButton
      type="button"
      color="neutral"
      variant="ghost"
      size="xs"
      icon="i-lucide-globe"
      class="tw:h-6 tw:shrink-0 tw:gap-1 tw:px-1.5 tw:py-0 tw:font-mono tw:text-xs"
      :ui="{ leadingIcon: 'tw:size-3.5' }"
      :title="t('localeLabel')"
      :aria-label="`${t('localeLabel')} · ${getLocaleLanguage().toUpperCase()}`"
    >
      {{ getLocaleLanguage().toUpperCase() }}
    </UButton>
    <template #content>
      <fieldset
        class="tw:grid tw:min-w-36 tw:gap-0.5 tw:p-1"
        :aria-label="t('localeLabel')"
      >
        <UButton
          v-for="option in options"
          :key="option.value"
          type="button"
          color="neutral"
          variant="ghost"
          size="xs"
          class="tw:min-h-6 tw:justify-between tw:px-1.5 tw:py-0.5"
          :lang="option.value === 'auto' ? getLocaleLanguage() : option.value"
          :aria-pressed="localePreference === option.value"
          :disabled="isSaving"
          :loading="isSaving && localePreference === option.value"
          @click="selectLocale(option.value)"
        >
          {{ option.label }}
          <UIcon
            v-if="localePreference === option.value && !isSaving"
            name="i-lucide-check"
            class="tw:size-3.5 tw:text-primary"
            aria-hidden="true"
          />
        </UButton>
        <p
          v-if="hasError"
          role="status"
          class="tw:max-w-44 tw:px-1.5 tw:py-0.5 tw:text-xs tw:text-error"
        >
          {{ t('localeSaveFailed') }}
        </p>
      </fieldset>
    </template>
  </UPopover>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  getLocaleLanguage,
  localePreference,
  setLocalePreference,
  t,
  type LocalePreference,
} from '@/shared/lib';
import { UButton, UIcon, UPopover } from '@/shared/ui';

const isOpen = ref(false);
const isSaving = ref(false);
const hasError = ref(false);

const options = computed<{ value: LocalePreference; label: string }[]>(() => [
  { value: 'auto', label: t('localeAuto') },
  { value: 'ru', label: 'Русский' },
  { value: 'en', label: 'English' },
]);

const selectLocale = async (value: LocalePreference) => {
  isSaving.value = true;
  hasError.value = !(await setLocalePreference(value));
  isSaving.value = false;
  if (!hasError.value) isOpen.value = false;
};
</script>
