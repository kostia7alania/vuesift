import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { Script } from 'node:vm';
import { computed, readonly, shallowRef } from 'vue';
import en from '../public/_locales/en/messages.json' with { type: 'json' };
import ru from '../public/_locales/ru/messages.json' with { type: 'json' };

const source = stripTypeScriptTypes(
  readFileSync(new URL('../src/shared/lib.ts', import.meta.url), 'utf8'),
)
  .replace(/^import .*;\n/gm, '')
  .replace(/^export const /gm, 'const ');
const script = new Script(`${source}
({ connectLocale, localePreference, getLocaleLanguage, setLocalePreference, t });
`);

const LOCALE_KEY = 'vuetweak.localePreference.v1';
const getI18n = (locale) => ({
  getMessage: () => '',
  getUILanguage: () => locale,
});

const loadTranslator = (i18n, storage) =>
  script.runInNewContext({
    browser: { i18n, storage },
    en,
    ru,
    readonly,
    shallowRef,
  });

const getStorage = (initial) => {
  const stored = { [LOCALE_KEY]: initial };
  const listeners = new Set();
  const publish = (value, area = 'local') => {
    for (const listener of listeners)
      listener({ [LOCALE_KEY]: { newValue: value } }, area);
  };
  return {
    publish,
    local: {
      async get() {
        return { ...stored };
      },
      async set(values) {
        Object.assign(stored, values);
        publish(values[LOCALE_KEY]);
      },
    },
    onChanged: {
      addListener(listener) {
        listeners.add(listener);
      },
      removeListener(listener) {
        listeners.delete(listener);
      },
    },
  };
};

test('native messages take precedence in Auto and receive the original substitutions', () => {
  const substitutions = ['8', '2', '3'];
  const { t } = loadTranslator({
    getMessage(key, values) {
      assert.equal(key, 'summary');
      assert.equal(values, substitutions);
      return 'Native Chrome message';
    },
    getUILanguage() {
      assert.fail('A native hit should not look up the fallback locale');
    },
  });

  assert.equal(t('summary', substitutions), 'Native Chrome message');
});

test('missing native messages use the Russian catalog or the English default', () => {
  const russian = loadTranslator(getI18n('ru-RU'));
  const fallback = loadTranslator(getI18n('de-DE'));

  assert.equal(russian.t('pickFrame'), ru.pickFrame.message);
  assert.equal(russian.getLocaleLanguage(), 'ru');
  assert.equal(fallback.t('pickFrame'), en.pickFrame.message);
  assert.equal(fallback.getLocaleLanguage(), 'en');
});

test('catalog fallback substitutes named placeholders in the correct positions', () => {
  const { t } = loadTranslator(getI18n('en-US'));

  assert.equal(
    t('summary', ['8', '2', '3']),
    '8 components · Vue in 2/3 frames',
  );
  assert.equal(t('summary', ['8', '2']), '8 components · Vue in 2/ frames');
});

test('stored overrides bypass Chrome catalogs and synchronize open surfaces', async () => {
  const storage = getStorage('ru');
  const nativeRussian = 'Строка из Chrome';
  const i18n = { ...getI18n('ru-RU'), getMessage: () => nativeRussian };
  const popup = loadTranslator(i18n, storage);
  const widget = loadTranslator(i18n, storage);
  const popupConnection = popup.connectLocale();
  const widgetConnection = widget.connectLocale();
  const widgetText = computed(() => widget.t('pickFrame'));
  await Promise.all([popupConnection.ready, widgetConnection.ready]);

  assert.equal(widget.localePreference.value, 'ru');
  assert.equal(widgetText.value, ru.pickFrame.message);
  assert.equal(await popup.setLocalePreference('en'), true);
  assert.equal(widgetText.value, en.pickFrame.message);
  const reopened = loadTranslator(i18n, storage);
  await reopened.connectLocale().ready;
  assert.equal(reopened.localePreference.value, 'en');

  assert.equal(await popup.setLocalePreference('auto'), true);
  assert.equal(widget.getLocaleLanguage(), 'ru');
  assert.equal(widgetText.value, nativeRussian);
  widgetConnection.dispose();
  await popup.setLocalePreference('en');
  assert.equal(widgetText.value, nativeRussian);
  popupConnection.dispose();
});

test('late hydration cannot replace a newer local preference event', async () => {
  const storage = getStorage('en');
  const deferred = Promise.withResolvers();
  const surface = loadTranslator(getI18n('en-US'), {
    ...storage,
    local: { ...storage.local, get: () => deferred.promise },
  });
  const { ready, dispose } = surface.connectLocale();
  storage.publish('ru');
  storage.publish('en', 'session');
  deferred.resolve({ [LOCALE_KEY]: 'en' });
  await ready;
  assert.equal(surface.localePreference.value, 'ru');
  dispose();
});

test('invalid stored data defaults to Auto and an unavailable write keeps the current language', async () => {
  const storage = getStorage('bad data');
  storage.local.set = async () => {
    throw new Error('Unavailable');
  };
  const surface = loadTranslator(getI18n('ru-RU'), storage);
  const { ready, dispose } = surface.connectLocale();
  await ready;
  assert.equal(surface.localePreference.value, 'auto');
  assert.equal(await surface.setLocalePreference('en'), false);
  assert.equal(surface.t('pickFrame'), en.pickFrame.message);
  dispose();
});
