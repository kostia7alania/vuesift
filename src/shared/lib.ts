import { browser } from 'wxt/browser';
import en from '../../public/_locales/en/messages.json';
import ru from '../../public/_locales/ru/messages.json';

type Message = {
  message: string;
  placeholders?: Record<string, { content: string }>;
};

export const getIsRussianLocale = () =>
  browser.i18n.getUILanguage().startsWith('ru');

export const t = (key: keyof typeof en, substitutions: string[] = []) => {
  const native = browser.i18n.getMessage(key, substitutions);
  if (native) return native;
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
