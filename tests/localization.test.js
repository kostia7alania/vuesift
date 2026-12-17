import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { createContext, Script } from 'node:vm';
import en from '../public/_locales/en/messages.json' with { type: 'json' };
import ru from '../public/_locales/ru/messages.json' with { type: 'json' };

const source = stripTypeScriptTypes(
  readFileSync(new URL('../src/shared/lib.ts', import.meta.url), 'utf8'),
)
  .replace(/^import .*;\n/gm, '')
  .replace(/^export const /gm, 'const ');

const loadTranslator = (i18n) => {
  const context = createContext({ browser: { i18n }, en, ru });
  return new Script(`${source}\nt;`).runInContext(context);
};

test('native messages take precedence and receive the original substitutions', () => {
  const substitutions = ['8', '2', '3'];
  const t = loadTranslator({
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
  const getMessage = () => '';
  const russian = loadTranslator({ getMessage, getUILanguage: () => 'ru-RU' });
  const fallback = loadTranslator({ getMessage, getUILanguage: () => 'de-DE' });

  assert.equal(russian('pickFrame'), ru.pickFrame.message);
  assert.equal(fallback('pickFrame'), en.pickFrame.message);
});

test('catalog fallback substitutes named placeholders in the correct positions', () => {
  const t = loadTranslator({
    getMessage: () => '',
    getUILanguage: () => 'en-US',
  });

  assert.equal(
    t('summary', ['8', '2', '3']),
    '8 components · Vue in 2/3 frames',
  );
  assert.equal(t('summary', ['8', '2']), '8 components · Vue in 2/ frames');
});
