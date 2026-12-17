import { browser } from 'wxt/browser';
import type messages from '../../public/_locales/en/messages.json';

export const t = (key: keyof typeof messages, substitutions?: string[]) =>
  browser.i18n.getMessage(key, substitutions) || key;
