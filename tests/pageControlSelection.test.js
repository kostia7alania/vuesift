import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { Script } from 'node:vm';
import {
  computed,
  effectScope,
  nextTick,
  onScopeDispose,
  ref,
  shallowRef,
  watch,
} from 'vue';
import { getStateFieldPath } from '../src/pages/inspector/lib.ts';

const source = stripTypeScriptTypes(
  readFileSync(
    new URL('../src/pages/inspector/pageControls.ts', import.meta.url),
    'utf8',
  ),
)
  .replace(/^import [\s\S]*? from ['"][^'"\n]+['"];\n/gm, '')
  .replace('export const usePageControls', 'const usePageControls');
const script = new Script(
  `${source}\nusePageControls(() => context.value, setStatus);`,
);
const getId = (target, scope, key) => JSON.stringify([target, scope, key]);
const getContext = (componentId = 'instance-a') => ({
  tabId: 7,
  frame: { frameId: 1, documentId: 'doc', token: 'token', pinScope: 'route' },
  component: {
    id: componentId,
    sections: [
      {
        name: 'props',
        fields: [{ key: 'a.b', kind: 'json', text: '1', editable: true }],
      },
    ],
  },
  isBusy: false,
});

const fixture = (testContext, getStored) => {
  const scope = effectScope();
  testContext.after(() => scope.stop());
  const context = ref(getContext());
  const listeners = new Map();
  const writes = [];
  const statuses = [];
  const definitions = [];
  const publish = () => listeners.get(context.value.tabId)?.([...definitions]);
  const controls = scope.run(() =>
    script.runInNewContext({
      computed,
      onScopeDispose,
      ref,
      shallowRef,
      watch,
      context,
      getStateFieldPath,
      getStatePinTarget: (tabId, frame) =>
        frame ? JSON.stringify([tabId, frame.pinScope]) : null,
      getPageControlId: getId,
      getPageControls: getStored ?? (async () => [...definitions]),
      subscribePageControls: (tabId, listener) => {
        listeners.set(tabId, listener);
        return () => listeners.delete(tabId);
      },
      addPageControl: async (tabId, definition) => {
        writes.push({ tabId, definition });
        const id = getId(definition.target, definition.scope, definition.key);
        const previous = definitions.findIndex((entry) => entry.id === id);
        if (previous >= 0) definitions.splice(previous, 1);
        definitions.push({ ...definition, id });
        publish();
      },
      removePageControl: async (tabId, id) => {
        writes.push({ tabId, remove: id });
        definitions.splice(
          definitions.findIndex((entry) => entry.id === id),
          1,
        );
        publish();
      },
      setStatus: (...args) => statuses.push(args),
      t: (key) => key,
    }),
  );
  return {
    context,
    controls,
    listeners,
    writes,
    statuses,
    scope,
    definitions,
    publish,
  };
};

test('export stores field metadata without values, reports it, and can remove it', async (context) => {
  const { controls, writes, statuses } = fixture(context);
  await nextTick();
  await controls.toggle('props', {
    key: 'a.b',
    text: 'private inspected value',
  });
  assert.deepEqual([...controls.paths.value], ['props["a.b"]']);
  assert.equal(
    JSON.stringify(writes).includes('private inspected value'),
    false,
  );
  assert.equal(writes[0].definition.binding.componentId, 'instance-a');
  assert.deepEqual(Object.keys(writes[0].definition).sort(), [
    'binding',
    'key',
    'scope',
    'target',
  ]);
  assert.equal(statuses.at(-1)[0](), 'pageControlAdded');
  await controls.toggle('props', { key: 'a.b' });
  assert.deepEqual([...controls.paths.value], []);
  assert.equal(statuses.at(-1)[0](), 'pageControlRemoved');
});

test('a replacement instance in the same document needs an explicit export', async (context) => {
  const fixtureState = fixture(context);
  await nextTick();
  await fixtureState.controls.toggle('props', { key: 'a.b' });
  fixtureState.context.value = getContext('instance-b');
  await nextTick();
  assert.deepEqual([...fixtureState.controls.paths.value], []);
  await fixtureState.controls.toggle('props', { key: 'a.b' });
  assert.equal(
    fixtureState.writes.at(-1).definition.binding.componentId,
    'instance-b',
  );
  assert.deepEqual([...fixtureState.controls.paths.value], ['props["a.b"]']);
});

test('late metadata hydration cannot overwrite subscription updates or another tab', async (context) => {
  const read = Promise.withResolvers();
  const state = fixture(context, () => read.promise);
  await state.controls.toggle('props', { key: 'a.b' });
  read.resolve([]);
  await nextTick();
  assert.deepEqual([...state.controls.paths.value], ['props["a.b"]']);
  state.context.value = { ...getContext(), tabId: 8 };
  await nextTick();
  assert.deepEqual([...state.controls.paths.value], []);
  assert.equal(state.listeners.has(7), false);
  state.scope.stop();
  assert.equal(state.listeners.size, 0);
});

test('configured controls can be removed even when their component is unavailable', async (context) => {
  const state = fixture(context);
  await state.controls.toggle('props', { key: 'a.b' });
  const id = state.definitions[0].id;
  state.context.value = { ...getContext(), component: null, frame: null };
  await nextTick();
  assert.equal(state.controls.definitions.value.length, 1);
  assert.deepEqual([...state.controls.paths.value], []);
  await state.controls.remove(id);
  assert.equal(state.controls.definitions.value.length, 0);
  assert.equal(state.writes.at(-1).remove, id);
});
