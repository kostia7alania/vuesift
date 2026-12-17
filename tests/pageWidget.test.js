import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { Script } from 'node:vm';
import { computed, ref, shallowReactive, shallowRef } from 'vue';

const source = stripTypeScriptTypes(
  readFileSync(
    new URL('../src/pages/inspector/pageWidget.ts', import.meta.url),
    'utf8',
  ),
)
  .replace(/^import [\s\S]*? from ['"][^'"\n]+['"];\n/gm, '')
  .replace(/^export const /gm, 'const ');
const script = new Script(
  `${source}\n({ getPageControlQuickValue, getPageControlDraftValue, getCanUndoPageControl, usePageWidget })`,
);

const binding = {
  frameId: 1,
  documentId: 'doc',
  token: 'token',
  componentId: 'row',
};
const field = (text, editable = true) => ({
  key: 'count',
  kind: 'json',
  text,
  preview: text,
  editable,
});
const snapshot = (text, currentBinding = binding) => ({
  control: { id: 'id', binding: currentBinding, scope: 'data', key: 'count' },
  componentName: 'Row',
  field: field(text),
});
const getValue = (text) => ({ kind: 'json', text });

test('quick controls distinguish booleans and numeric 0 and 1 from strings', () => {
  const { getPageControlQuickValue } = script.runInNewContext();
  assert.equal(getPageControlQuickValue(field('true')), true);
  assert.equal(getPageControlQuickValue(field('false')), false);
  assert.equal(getPageControlQuickValue(field('0')), 0);
  assert.equal(getPageControlQuickValue(field('1')), 1);
  for (const text of ['"true"', '"0"', '"1"', '2', '{}', 'null'])
    assert.equal(getPageControlQuickValue(field(text)), null);
});

test('inline drafts preserve JSON type and distinguish literal undefined', () => {
  const { getPageControlDraftValue } = script.runInNewContext();
  for (const text of ['"1"', '1', 'false', '{ "enabled": true }']) {
    const value = getPageControlDraftValue(text);
    assert.equal(value.kind, 'json');
    assert.equal(value.text, text);
  }
  const missing = getPageControlDraftValue(' undefined ');
  assert.equal(missing.kind, 'undefined');
  assert.equal(getPageControlDraftValue('"undefined"').kind, 'json');
  assert.equal(getPageControlDraftValue('{malformed'), null);
});

test('undo accepts only the actual last result on the same writable binding', () => {
  const { getCanUndoPageControl } = script.runInNewContext();
  const change = { binding, before: getValue('0'), after: getValue('1') };
  assert.equal(getCanUndoPageControl(snapshot('1'), change), true);
  assert.equal(getCanUndoPageControl(snapshot('"1"'), change), false);
  assert.equal(getCanUndoPageControl(snapshot('2'), change), false);
  assert.equal(
    getCanUndoPageControl(
      snapshot('1', { ...binding, token: 'new-token' }),
      change,
    ),
    false,
  );
  assert.equal(
    getCanUndoPageControl(
      { ...snapshot('1'), field: field('1', false) },
      change,
    ),
    false,
  );
});

test('editing pauses reads and keeps the exact displayed value as the write guard', async () => {
  let mount;
  let dispose;
  const delayedRead = Promise.withResolvers();
  const requests = [];
  let readCount = 0;
  const language = ref('en');
  const { usePageWidget } = script.runInNewContext({
    browser: { runtime: { id: 'fixture' } },
    document: Object.assign(new EventTarget(), { visibilityState: 'visible' }),
    onMounted(callback) {
      mount = callback;
    },
    onScopeDispose(callback) {
      dispose = callback;
    },
    clearInterval() {},
    setInterval() {},
    computed,
    ref,
    shallowReactive,
    shallowRef,
    t: (key) => `${language.value}:${key}`,
    async requestPageControl(request) {
      requests.push(request);
      if (request.op === 'write') {
        return {
          applied: false,
          row: snapshot('4'),
          before: getValue('4'),
          after: getValue('4'),
        };
      }
      readCount += 1;
      return readCount === 2
        ? delayedRead.promise
        : { rows: [snapshot(readCount === 1 ? '1' : '4')], total: 1 };
    },
  });
  const model = usePageWidget(() => {});
  try {
    mount();
    await new Promise(setImmediate);
    model.refresh();
    model.beginEdit(model.rows.value[0]);
    model.setDraft('invalid JSON');
    await model.saveDraft(model.rows.value[0]);
    assert.equal(model.draft.value.error, 'en:pageControlInvalidJson');
    language.value = 'ru';
    assert.equal(model.draft.value.error, 'ru:pageControlInvalidJson');
    assert.equal(model.draft.value.text, 'invalid JSON');
    model.setDraft('2');
    model.refresh();
    delayedRead.resolve({ rows: [snapshot('4')], total: 1 });
    await new Promise(setImmediate);
    assert.equal(readCount, 2);
    assert.equal(model.rows.value[0].field.text, '1');
    await model.saveDraft(model.rows.value[0]);
    const written = requests.find(({ op }) => op === 'write');
    assert.equal(written.binding, binding);
    assert.equal(written.expected.text, '1');
    assert.equal(written.value.text, '2');
    assert.equal(model.rows.value[0].field.text, '4');
    assert.equal(model.notices.value.get('id').isError, true);
    assert.equal(
      model.notices.value.get('id').text,
      'ru:pageControlNotApplied',
    );
    language.value = 'en';
    assert.equal(
      model.notices.value.get('id').text,
      'en:pageControlNotApplied',
    );
    assert.equal(model.changes.has('id'), false);
  } finally {
    dispose();
  }
});

test('removing and re-exporting the last field wakes the same widget without an app write', async () => {
  let mount;
  let dispose;
  let emptyCallbacks = 0;
  const delayedEmpty = Promise.withResolvers();
  const requests = [];
  const timers = new Set();
  const row = snapshot('1');
  let nextRead = { rows: [row], total: 1 };
  const { usePageWidget } = script.runInNewContext({
    browser: { runtime: { id: 'fixture' } },
    document: Object.assign(new EventTarget(), { visibilityState: 'visible' }),
    onMounted(callback) {
      mount = callback;
    },
    onScopeDispose(callback) {
      dispose = callback;
    },
    clearInterval(id) {
      timers.delete(id);
    },
    setInterval() {
      const id = Symbol();
      timers.add(id);
      return id;
    },
    computed,
    ref,
    shallowReactive,
    shallowRef,
    t: (key) => key,
    requestPageControl(request) {
      requests.push(request.op);
      return request.op === 'read' ? nextRead : { ok: true };
    },
  });
  const model = usePageWidget(() => emptyCallbacks++);
  const settle = () => new Promise(setImmediate);
  try {
    mount();
    await settle();
    assert.equal(model.rows.value[0], row);

    nextRead = delayedEmpty.promise;
    await model.remove(row);
    assert.equal(model.rows.value.length, 0);
    nextRead = { rows: [row], total: 1 };
    model.refresh();
    delayedEmpty.resolve({ rows: [], total: 0 });
    await settle();
    assert.equal(model.rows.value[0].control.binding, binding);
    assert.equal(timers.size, 1);

    nextRead = { rows: [], total: 0 };
    await model.remove(row);
    await settle();
    assert.equal(model.rows.value.length, 0);
    assert.equal(timers.size, 0);

    nextRead = { rows: [row], total: 1 };
    model.refresh();
    await settle();
    assert.equal(model.rows.value[0], row);
    assert.equal(timers.size, 1);
    assert.equal(emptyCallbacks, 0);
    assert.equal(requests.includes('write'), false);
  } finally {
    dispose();
  }
});
