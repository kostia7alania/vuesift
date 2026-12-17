import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { Script } from 'node:vm';
import {
  computed,
  effectScope,
  onScopeDispose,
  ref,
  shallowReactive,
  shallowRef,
  watch,
} from 'vue';

const source = [
  'api/inspectorTarget.ts',
  'api/statePins.ts',
  'statePins.ts',
  'model.ts',
]
  .map((name) =>
    stripTypeScriptTypes(
      readFileSync(
        new URL(`../src/pages/inspector/${name}`, import.meta.url),
        'utf8',
      ),
    )
      .replace(/^import [\s\S]*? from ['"][^'"\n]+['"];\n/gm, '')
      .replace(/^export const /gm, 'const '),
  )
  .join('\n');
const script = new Script(`${source}\nuseInspector();`);

const createStorage = () => {
  const entries = {};
  const listeners = new Set();
  const publish = (changes) => {
    for (const listener of listeners) listener(changes, 'session');
  };
  return {
    session: {
      async get(key) {
        return key === null ? { ...entries } : { [key]: entries[key] };
      },
      async set(values) {
        Object.assign(entries, values);
        publish(
          Object.fromEntries(
            Object.entries(values).map(([key, newValue]) => [
              key,
              { newValue },
            ]),
          ),
        );
      },
      async remove(key) {
        delete entries[key];
        publish({ [key]: {} });
      },
    },
    onChanged: {
      addListener: (listener) => listeners.add(listener),
      removeListener: (listener) => listeners.delete(listener),
    },
  };
};

const fixture = (
  testContext,
  {
    inspectFrame,
    discoverFrames,
    highlightFrame,
    clearFrameHighlight,
    storage = createStorage(),
    isSidePanel = false,
  } = {},
) => {
  const scope = effectScope();
  testContext.after(() => scope.stop());
  const navigationListeners = new Set();
  let documentId = 'initial';
  const model = scope.run(() =>
    script.runInNewContext({
      computed,
      onScopeDispose,
      ref,
      shallowReactive,
      shallowRef,
      watch,
      Error,
      location: { pathname: isSidePanel ? '/sidepanel.html' : '/popup.html' },
      document: Object.assign(new EventTarget(), {
        visibilityState: 'visible',
      }),
      window: new EventTarget(),
      t: (key, substitutions = []) => [key, ...substitutions].join(':'),
      inspectFrame,
      highlightFrame,
      clearFrameHighlight,
      crypto,
      setInterval,
      clearInterval,
      browser: {
        storage,
        tabs: {
          query: async () => [{ id: 7, windowId: 1 }],
          onActivated: { addListener() {}, removeListener() {} },
        },
        webNavigation: {
          getAllFrames:
            discoverFrames ?? (async () => [{ frameId: 0, documentId }]),
          onCommitted: {
            addListener: (listener) => navigationListeners.add(listener),
            removeListener: (listener) => navigationListeners.delete(listener),
          },
        },
      },
    }),
  );
  return {
    model,
    close: () => scope.stop(),
    navigate(nextDocumentId, frameId = 0) {
      if (frameId === 0) documentId = nextDocumentId;
      for (const listener of navigationListeners)
        listener({ tabId: 7, frameId, documentId: nextDocumentId });
    },
  };
};

test('manual scan reports progress while inspection is pending and completion after it settles', async (context) => {
  const inspection = Promise.withResolvers();
  const { model } = fixture(context, {
    inspectFrame: () => inspection.promise,
  });
  const scan = model.scan();

  assert.equal(model.isBusy.value, true);
  assert.equal(model.statusText.value, 'scanning');

  inspection.resolve({ components: [] });
  assert.equal(await scan, true);
  assert.equal(model.isBusy.value, false);
  assert.equal(model.isStatusError.value, false);
  assert.match(model.statusText.value, /^scanCompleted:summary:0:0:1:.+$/);
});

test('failed frame discovery clears the busy state and reports its error', async (context) => {
  const discovery = Promise.withResolvers();
  const { model } = fixture(context, {
    discoverFrames: () => discovery.promise,
  });
  const scan = model.scan();

  discovery.reject(new Error('Frame discovery failed'));
  assert.equal(await scan, false);
  assert.equal(model.isBusy.value, false);
  assert.equal(model.isStatusError.value, true);
  assert.equal(model.statusText.value, 'Frame discovery failed');
});

test('a scan from the previous document cannot finish a newer scan after navigation', async (context) => {
  const oldInspection = Promise.withResolvers();
  const oldStarted = Promise.withResolvers();
  const newInspection = Promise.withResolvers();
  const { model, navigate } = fixture(context, {
    inspectFrame(_tabId, frame) {
      if (frame.documentId === 'stale') {
        oldStarted.resolve();
        return oldInspection.promise;
      }
      return frame.documentId === 'current'
        ? newInspection.promise
        : Promise.resolve({ components: [] });
    },
  });

  assert.equal(await model.scan(), true);
  navigate('stale');
  const staleScan = model.scan();
  await oldStarted.promise;

  navigate('current');
  assert.equal(model.isBusy.value, false);
  assert.equal(model.statusText.value, 'tabChangedRefresh');
  const currentScan = model.scan();
  oldInspection.resolve({ components: [] });

  assert.equal(await staleScan, false);
  assert.equal(model.isBusy.value, true);
  assert.equal(model.statusText.value, 'scanning');
  assert.equal(model.frames.value.length, 0);

  newInspection.resolve({ components: [] });
  assert.equal(await currentScan, true);
  assert.equal(model.frames.value[0]?.documentId, 'current');
  assert.equal(model.isBusy.value, false);
  assert.match(model.statusText.value, /^scanCompleted:/);
});

test('a stale component hover neither replaces a newer outline nor clears it', async (context) => {
  const staleBounds = Promise.withResolvers();
  const currentOutline = Promise.withResolvers();
  const outlines = [];
  const clears = [];
  const { model, navigate } = fixture(context, {
    inspectFrame(_tabId, _frame, request) {
      if (request.op === 'scan')
        return {
          token: 'token',
          components: [{ id: 'first' }, { id: 'next' }],
        };
      if (request.id === 'first') return staleBounds.promise;
      return Promise.resolve({
        rects: [{ x: 1, y: 2, width: 10, height: 20 }],
      });
    },
    async highlightFrame(_tabId, _frame, id) {
      outlines.push(id);
      currentOutline.resolve();
      return true;
    },
    async clearFrameHighlight(_tabId, _frame, id) {
      clears.push(id);
    },
  });
  await model.scan();
  const [frame] = model.frames.value;
  model.highlightHoveredComponent(frame, 'first');
  model.highlightHoveredComponent(frame, 'next');
  await currentOutline.promise;
  model.clearHoveredComponent(frame, 'first');
  staleBounds.resolve({ rects: [{ x: 0, y: 0, width: 5, height: 5 }] });
  await staleBounds.promise;
  await Promise.resolve();
  assert.equal(outlines.length, 1);
  assert.equal(clears.includes(outlines[0]), false);
  navigate('new-document');
  assert.equal(clears.includes(outlines[0]), true);
});

test('iframe navigation clears state and discards a late save while preserving unrelated frames and undo', async (context) => {
  const lateSave = Promise.withResolvers();
  const field = { key: 'count', kind: 'json', text: '1', editable: true };
  const component = { id: 'selected', name: 'Editor', sections: [] };
  const saveResult = {
    applied: true,
    before: { kind: 'json', text: '1' },
    after: { kind: 'json', text: '2' },
    component,
  };
  const { model, navigate } = fixture(context, {
    discoverFrames: async () => [
      { frameId: 0, parentFrameId: -1, documentId: 'root' },
      { frameId: 2, parentFrameId: 0, documentId: 'parent' },
      { frameId: 3, parentFrameId: 2, documentId: 'child' },
      { frameId: 4, parentFrameId: 0, documentId: 'unrelated' },
    ],
    async inspectFrame(_tabId, frame, request) {
      if (request.op === 'scan')
        return { token: frame.documentId, components: [component] };
      if (request.op === 'detail') return { component };
      return request.text === '3' ? lateSave.promise : saveResult;
    },
  });
  await model.scan();
  const [root, , child, unrelated] = model.frames.value;
  await model.selectComponent(root, component.id);
  model.openEditor('data', field);
  await model.saveValue('json', '2');

  await model.selectComponent(child, component.id);
  model.openEditor('data', field);
  await model.saveValue('json', '2');
  assert.equal(model.lastUndo.value.frame, child);
  model.openEditor('data', field);
  const saving = model.saveValue('json', '3');
  navigate('new-parent', 2);

  assert.equal(model.selected.value, null);
  assert.equal(model.selectedFrameId.value, null);
  assert.equal(model.detail.value, null);
  assert.equal(model.detailFrame.value, null);
  assert.equal(model.edit.value, null);
  assert.equal(model.isBusy.value, false);
  assert.deepEqual(Array.from(model.frames.value), [root, unrelated]);

  await model.selectComponent(root, component.id);
  lateSave.resolve(saveResult);
  await saving;
  assert.equal(model.detailFrame.value, root);
  assert.equal(model.lastUndo.value.frame, root);
});

test('iframe navigation also cancels a selection whose state has not arrived', async (context) => {
  const staleDetail = Promise.withResolvers();
  const { model, navigate } = fixture(context, {
    discoverFrames: async () => [{ frameId: 1, documentId: 'old-child' }],
    async inspectFrame(_tabId, _frame, request) {
      return request.op === 'scan'
        ? { token: 'old-child', components: [{ id: 'child' }] }
        : staleDetail.promise;
    },
  });
  await model.scan();
  const reading = model.selectComponent(model.frames.value[0], 'child');
  assert.equal(model.isReadingState.value, true);
  assert.equal(model.detailFrame.value, null);
  navigate('new-child', 1);
  staleDetail.resolve({ component: { id: 'child' } });
  await reading;
  assert.equal(model.selected.value, null);
  assert.equal(model.isReadingState.value, false);
  assert.equal(model.detail.value, null);
  assert.equal(model.frames.value.length, 0);
});

test('a scan in flight cannot bring back a navigated child frame', async (context) => {
  const oldChildScan = Promise.withResolvers();
  const childScanStarted = Promise.withResolvers();
  let isFirstScan = true;
  const { model, navigate } = fixture(context, {
    discoverFrames: async () => [
      { frameId: 0, parentFrameId: -1, documentId: 'root' },
      { frameId: 1, parentFrameId: 0, documentId: 'old-child' },
    ],
    async inspectFrame(_tabId, frame) {
      if (!isFirstScan && frame.frameId === 1) {
        childScanStarted.resolve();
        return oldChildScan.promise;
      }
      return { token: frame.documentId, components: [] };
    },
  });
  await model.scan();
  isFirstScan = false;
  const refresh = model.scan();
  await childScanStarted.promise;
  navigate('new-child', 1);
  oldChildScan.resolve({ token: 'old-child', components: [] });
  assert.equal(await refresh, true);
  assert.deepEqual(
    Array.from(model.frames.value, (frame) => frame.documentId),
    ['root'],
  );
});

const inspectPinFixture = (_tabId, frame, request) =>
  request.op === 'scan'
    ? { token: 'token', components: [{ id: 'first' }, { id: 'second' }] }
    : { component: { id: request.id, sections: [], name: frame.documentId } };

const pinField = async (model, id, path) => {
  await model.selectComponent(model.frames.value[0], id);
  await model.togglePin(path);
};

test('reopening restores the last pinned component and retains independent pin sets', async (context) => {
  const storage = createStorage();
  const options = { storage, inspectFrame: inspectPinFixture };
  const firstPopup = fixture(context, options);
  await firstPopup.model.initialize();
  await pinField(firstPopup.model, 'first', 'data.counter');
  await pinField(firstPopup.model, 'second', 'setup.items[0]');
  firstPopup.close();

  const { model } = fixture(context, options);
  await model.initialize();
  assert.equal(model.detail.value.id, 'second');
  assert.deepEqual([...model.pinnedPaths.value], ['setup.items[0]']);
  await model.selectComponent(model.frames.value[0], 'first');
  assert.deepEqual([...model.pinnedPaths.value], ['data.counter']);
});

test('different documents or tokens never restore a matching component ID', async (context) => {
  const storage = createStorage();
  const options = { storage, inspectFrame: inspectPinFixture };
  const { model } = fixture(context, options);
  await model.initialize();
  await pinField(model, 'first', 'data.counter');

  const nextDocument = fixture(context, {
    ...options,
    discoverFrames: async () => [{ frameId: 0, documentId: 'replacement' }],
  });
  const nextToken = fixture(context, {
    storage,
    inspectFrame(...args) {
      const result = inspectPinFixture(...args);
      return args[2].op === 'scan'
        ? { ...result, token: 'replacement' }
        : result;
    },
  });
  for (const next of [nextDocument, nextToken]) {
    await next.model.initialize();
    assert.equal(next.model.detail.value, null);
    await next.model.selectComponent(next.model.frames.value[0], 'first');
    assert.deepEqual([...next.model.pinnedPaths.value], []);
  }
});

test('late pin hydration keeps storage changes and respects a newer selection', async (context) => {
  const storage = createStorage();
  const options = { storage, inspectFrame: inspectPinFixture };
  const first = fixture(context, options);
  await first.model.initialize();
  await pinField(first.model, 'first', 'data.removed');
  const staleSnapshot = await storage.session.get(null);

  const read = Promise.withResolvers();
  const later = fixture(context, {
    ...options,
    storage: {
      ...storage,
      session: { ...storage.session, get: () => read.promise },
    },
  });
  const initialized = later.model.initialize();
  await new Promise(setImmediate);
  assert.equal(later.model.isLoadingPins.value, true);
  await later.model.selectComponent(later.model.frames.value[0], 'second');
  await first.model.togglePin('data.removed');
  await first.model.togglePin('data.added');
  read.resolve(staleSnapshot);
  await initialized;

  assert.equal(later.model.detail.value.id, 'second');
  await later.model.selectComponent(later.model.frames.value[0], 'first');
  assert.deepEqual([...later.model.pinnedPaths.value], ['data.added']);
});

test('concurrent view updates preserve different paths and remove the last pin', async (context) => {
  const storage = createStorage();
  const options = { storage, inspectFrame: inspectPinFixture };
  const first = fixture(context, options);
  const second = fixture(context, options);
  for (const { model } of [first, second]) {
    await model.initialize();
    await model.selectComponent(model.frames.value[0], 'first');
  }
  await Promise.all([
    first.model.togglePin('data.one'),
    second.model.togglePin('data.two'),
  ]);
  for (const { model } of [first, second]) {
    assert.deepEqual([...model.pinnedPaths.value], ['data.one', 'data.two']);
  }
  await Promise.all([
    second.model.togglePin('data.one'),
    first.model.togglePin('data.two'),
  ]);
  const { model } = fixture(context, options);
  await model.initialize();
  assert.equal(model.detail.value, null);
  assert.deepEqual([...model.pinnedPaths.value], []);
  assert.equal(
    Object.values(await storage.session.get(null)).includes(true),
    false,
  );
});

test('an explicit side-panel handoff takes precedence over stored pins', async (context) => {
  const storage = createStorage();
  const options = { storage, inspectFrame: inspectPinFixture };
  const { model } = fixture(context, options);
  await model.initialize();
  await pinField(model, 'first', 'data.counter');
  await storage.session.set({
    'vuetweak.inspectorTarget.v1': {
      requestId: 'explicit',
      tabId: 7,
      windowId: 1,
      frameId: 0,
      documentId: 'initial',
      token: 'token',
      componentId: 'second',
    },
  });
  const panel = fixture(context, { ...options, isSidePanel: true });
  await panel.model.initialize();
  await new Promise(setImmediate);
  assert.equal(panel.model.detail.value.id, 'second');
  assert.equal(panel.model.statusText.value, 'inspectorTargetSelected');
});

test('an unrelated stored handoff does not block current-document pin restoration', async (context) => {
  const storage = createStorage();
  const options = { storage, inspectFrame: inspectPinFixture };
  const { model } = fixture(context, options);
  await model.initialize();
  await pinField(model, 'first', 'data.counter');
  await storage.session.set({
    'vuetweak.inspectorTarget.v1': {
      requestId: 'unrelated',
      tabId: 8,
      windowId: 1,
      frameId: 0,
      documentId: 'other-tab',
      token: 'other-token',
      componentId: 'second',
    },
  });
  const panel = fixture(context, { ...options, isSidePanel: true });
  await panel.model.initialize();
  assert.equal(panel.model.detail.value.id, 'first');
  assert.deepEqual([...panel.model.pinnedPaths.value], ['data.counter']);
});

test('clearing a stored handoff during startup prevents restoring that handoff', async (context) => {
  const storage = createStorage();
  const options = { storage, inspectFrame: inspectPinFixture };
  const popup = fixture(context, options);
  await popup.model.initialize();
  await pinField(popup.model, 'first', 'data.counter');

  const targetKey = 'vuetweak.inspectorTarget.v1';
  await storage.session.set({
    [targetKey]: {
      requestId: 'cleared',
      tabId: 7,
      windowId: 1,
      frameId: 0,
      documentId: 'initial',
      token: 'token',
      componentId: 'second',
    },
  });

  const scan = Promise.withResolvers();
  const panel = fixture(context, {
    ...options,
    isSidePanel: true,
    discoverFrames: () => scan.promise,
  });
  const initialization = panel.model.initialize();
  await new Promise(setImmediate);
  assert.equal(panel.model.isBusy.value, true);
  await storage.session.remove(targetKey);
  scan.resolve([{ frameId: 0, documentId: 'initial' }]);
  await initialization;
  await new Promise(setImmediate);

  assert.equal(panel.model.detail.value.id, 'first');
  assert.deepEqual([...panel.model.pinnedPaths.value], ['data.counter']);
});

test('pin storage failures are separate from scanning and leave pin state unchanged', async (context) => {
  const storage = createStorage();
  const { model } = fixture(context, {
    inspectFrame: inspectPinFixture,
    storage: {
      ...storage,
      session: {
        ...storage.session,
        async get() {
          throw new Error('Read failed');
        },
        async set() {
          throw new Error('Write failed');
        },
      },
    },
  });
  await model.initialize();
  assert.equal(model.pinError.value, 'statePinsReadFailed');
  assert.match(model.statusText.value, /^scanCompleted:/);
  await pinField(model, 'first', 'data.counter');
  assert.equal(model.pinError.value, 'statePinWriteFailed');
  assert.deepEqual([...model.pinnedPaths.value], []);
});
