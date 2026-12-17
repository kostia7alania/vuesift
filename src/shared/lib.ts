import { readonly, shallowRef } from 'vue';
import { browser } from 'wxt/browser';
import en from '../../public/_locales/en/messages.json';
import ru from '../../public/_locales/ru/messages.json';

type Message = {
  message: string;
  placeholders?: Record<string, { content: string }>;
};

export type LocalePreference = 'auto' | 'en' | 'ru';
const LOCALE_KEY = 'vuetweak.localePreference.v1';
const preference = shallowRef<LocalePreference>('auto');
export const localePreference = readonly(preference);
let revision = 0;

const getLocalePreference = (value: unknown): LocalePreference =>
  value === 'ru' || value === 'en' ? value : 'auto';

export const getLocaleLanguage = () =>
  preference.value === 'auto'
    ? browser.i18n.getUILanguage().toLowerCase().startsWith('ru')
      ? 'ru'
      : 'en'
    : preference.value;

export const getIsRussianLocale = () => getLocaleLanguage() === 'ru';

export const connectLocale = () => {
  let isDisposed = false;
  const originalRevision = revision;
  const handleChange = (
    changes: Record<string, { newValue?: unknown }>,
    area: string,
  ) => {
    if (isDisposed || area !== 'local' || !Object.hasOwn(changes, LOCALE_KEY))
      return;
    revision += 1;
    preference.value = getLocalePreference(changes[LOCALE_KEY]?.newValue);
  };
  const ready = (async () => {
    try {
      browser.storage?.onChanged?.addListener?.(handleChange);
      const stored = await browser.storage?.local?.get(LOCALE_KEY);
      if (!isDisposed && revision === originalRevision)
        preference.value = getLocalePreference(stored?.[LOCALE_KEY]);
    } catch {
      // Keep the current in-memory language if local storage is unavailable.
    }
  })();
  const dispose = () => {
    isDisposed = true;
    try {
      browser.storage?.onChanged?.removeListener?.(handleChange);
    } catch {
      // Chrome may invalidate the widget context before it unmounts.
    }
  };
  return { ready, dispose };
};

export const setLocalePreference = async (value: LocalePreference) => {
  revision += 1;
  preference.value = value;
  try {
    if (!browser.storage?.local?.set) return false;
    await browser.storage.local.set({ [LOCALE_KEY]: value });
    return true;
  } catch {
    return false;
  }
};

export const t = (key: keyof typeof en, substitutions: string[] = []) => {
  if (preference.value === 'auto') {
    const native = browser.i18n.getMessage(key, substitutions);
    if (native) return native;
  }
  // Chrome caches its catalog until extension reload; HMR can introduce new keys sooner.
  const messages = getIsRussianLocale() ? ru : en;
  const entry: Message = messages[key];
  return entry.message.replace(/\$(\w+)\$/g, (placeholder, name: string) => {
    const content = entry.placeholders?.[name.toLowerCase()]?.content;
    return (
      content?.replace(
        /\$(\d+)/g,
        (_, index: string) => substitutions[Number(index) - 1] ?? '',
      ) ?? placeholder
    );
  });
};
