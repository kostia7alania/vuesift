import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { Script } from 'node:vm';
import {
  getQuickStateValue,
  getStateFieldPath,
} from '../src/pages/inspector/lib.ts';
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
  'pageControlTypes.ts',
  'api/pageControls.ts',
  'api/inspectorTarget.ts',
  'api/statePins.ts',
  'pinTargets.ts',
  'statePins.ts',
  'pageControls.ts',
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
  .join('\n')
  .replace(
    'const pageControls = usePageControls(',
    'const pageControls = (isPageControlsFixture ? usePageControls : getEmptyPageControls)(',
  );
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
    isPageControlsFixture = false,
    t = (key, substitutions = []) => [key, ...substitutions].join(':'),
  } = {},
) => {
  const scope = effectScope();
  testContext.after(() => scope.stop());
  const navigationListeners = new Set();
  const tabActivationListeners = new Set();
  const managementMessages = [];
  let activeTabId = 7;
  let documentId = 'initial';
  const historyListeners = new Set();
  const fragmentListeners = new Set();
  const model = scope.run(() =>
    script.runInNewContext({
      computed,
      onScopeDispose,
      ref,
      shallowReactive,
      shallowRef,
      watch,
      isPageControlsFixture,
      getQuickStateValue,
      getStateFieldPath,
      getEmptyPageControls: () => ({
        definitions: ref([]),
        pendingIds: ref(new Set()),
        paths: ref(new Set()),
        pendingPaths: ref(new Set()),
        toggle: async () => {},
        remove: async () => {},
      }),
      Error,
      location: { pathname: isSidePanel ? '/sidepanel.html' : '/popup.html' },
      document: Object.assign(new EventTarget(), {
        visibilityState: 'visible',
      }),
      window: new EventTarget(),
      t,
      inspectFrame,
      highlightFrame,
      clearFrameHighlight,
      crypto,
      TextEncoder,
      setInterval,
      clearInterval,
      browser: {
        runtime: {
          async sendMessage(message) {
            managementMessages.push(message);
            if (message.op === 'remove') {
              const key = `vuetweak.pageControls.v1:${message.tabId}`;
              const stored = (await storage.session.get(key))[key] ?? [];
              await storage.session.set({
                [key]: stored.filter(({ id }) => id !== message.controlId),
              });
            }
            return { ok: true };
          },
        },
        storage,
        tabs: {
          query: async () => [{ id: activeTabId, windowId: 1 }],
          onActivated: {
            addListener: (listener) => tabActivationListeners.add(listener),
            removeListener: (listener) =>
              tabActivationListeners.delete(listener),
          },
        },
        webNavigation: {
          getAllFrames:
            discoverFrames ?? (async () => [{ frameId: 0, documentId }]),
          onCommitted: {
            addListener: (listener) => navigationListeners.add(listener),
            removeListener: (listener) => navigationListeners.delete(listener),
          },
          onHistoryStateUpdated: {
            addListener: (listener) => historyListeners.add(listener),
            removeListener: (listener) => historyListeners.delete(listener),
          },
          onReferenceFragmentUpdated: {
            addListener: (listener) => fragmentListeners.add(listener),
            removeListener: (listener) => fragmentListeners.delete(listener),
          },
        },
      },
    }),
  );
  return {
    model,
    managementMessages,
    activateTab(tabId) {
      activeTabId = tabId;
      for (const listener of tabActivationListeners)
        listener({ tabId, windowId: 1 });
    },
    close: () => scope.stop(),
    updateRoute(frameId, documentId, url, { isFragment = false } = {}) {
      const listeners = isFragment ? fragmentListeners : historyListeners;
      for (const listener of listeners)
        listener({ tabId: 7, frameId, documentId, url });
    },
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
  assert.equal(model.summary.value, 'summary:0:0:1');
  assert.match(model.statusText.value, /^scanUpdatedAt:.+$/);
  assert.ok(!model.statusText.value.includes(model.summary.value));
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

test('open inspector feedback follows the locale without replacing the editor', async (context) => {
  const language = ref('en');
  let shouldFail = false;
  const field = {
    key: 'answer',
    kind: 'json',
    text: '42',
    preview: '42',
    editable: false,
  };
  const { model } = fixture(context, {
    t: (key, substitutions = []) =>
      [language.value, key, ...substitutions].join(':'),
    discoverFrames: async () => {
      if (shouldFail) throw new Error('Network browser error');
      return [{ frameId: 0, documentId: 'initial' }];
    },
    inspectFrame(_tabId, _frame, request) {
      return request.op === 'scan'
        ? { token: 'token', components: [{ id: 'current' }] }
        : { component: { id: 'current', sections: [] } };
    },
  });
  await model.scan();
  const scanTime = model.statusText.value.replace(/^en:scanUpdatedAt:/, '');
  await model.selectComponent(model.frames.value[0], 'current');
  model.openEditor('computed', field);
  const edit = model.edit.value;

  assert.equal(model.editError.value, 'en:readOnlyValue');
  language.value = 'ru';
  assert.equal(model.statusText.value, `ru:scanUpdatedAt:${scanTime}`);
  assert.equal(model.editError.value, 'ru:readOnlyValue');
  assert.equal(model.edit.value, edit);

  shouldFail = true;
  await model.scan();
  language.value = 'en';
  assert.equal(model.statusText.value, 'Network browser error');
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
  assert.match(model.statusText.value, /^scanUpdatedAt:/);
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

test('page control manager follows an idle tab switch without a selected component', async (context) => {
  const storage = createStorage();
  const target = JSON.stringify([7, 0, 'initial', 'token', 'first']);
  const id = JSON.stringify([target, 'data', 'counter']);
  const key = 'vuetweak.pageControls.v1:7';
  await storage.session.set({
    [key]: [
      {
        id,
        target,
        scope: 'data',
        key: 'counter',
        route: 'a'.repeat(64),
        binding: {
          frameId: 0,
          documentId: 'initial',
          token: 'token',
          componentId: 'first',
        },
      },
    ],
  });
  const state = fixture(context, {
    storage,
    isPageControlsFixture: true,
    inspectFrame: async () => ({ components: [] }),
  });
  await state.model.initialize();
  await new Promise(setImmediate);
  assert.equal(state.model.detail.value, null);
  assert.equal(state.model.pageControlDefinitions.value.length, 1);
  state.activateTab(8);
  await new Promise(setImmediate);
  assert.equal(state.model.pageControlDefinitions.value.length, 0);
  await state.model.removePageControl(id);
  assert.equal(state.managementMessages.at(-1).tabId, 8);
  assert.equal((await storage.session.get(key))[key].length, 1);
});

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
  assert.match(model.statusText.value, /^scanUpdatedAt:/);
  await pinField(model, 'first', 'data.counter');
  assert.equal(model.pinError.value, 'statePinWriteFailed');
  assert.deepEqual([...model.pinnedPaths.value], []);
});

const getBookmarkPage = (
  epoch,
  {
    rootUrl = 'https://example.test/app?account=1#home',
    frameUrl = 'https://widgets.example.test/list?view=active',
    secondName = 'Row',
    isDuplicate = false,
  } = {},
) => {
  const frameId = epoch + 4;
  const frames = [
    {
      frameId: 0,
      parentFrameId: -1,
      documentId: `page-${epoch}`,
      url: rootUrl,
    },
    { frameId, parentFrameId: 0, documentId: `child-${epoch}`, url: frameUrl },
  ];
  if (isDuplicate)
    frames.push({
      frameId: frameId + 100,
      parentFrameId: 0,
      documentId: `duplicate-${epoch}`,
      url: frameUrl,
    });

  const root = `root-${epoch}`;
  return {
    frames,
    id: `second-${epoch}`,
    token: `token-${epoch}`,
    components: [
      { id: root, parentId: null, name: 'App' },
      { id: `first-${epoch}`, parentId: root, name: 'Row' },
      { id: `second-${epoch}`, parentId: root, name: secondName },
    ],
    text: String(epoch * 12),
  };
};

const getBookmarkFixture = (context, storage, getPage, getDetailBarrier) => {
  const details = [];
  const instance = fixture(context, {
    storage,
    discoverFrames: async () => getPage().frames,
    async inspectFrame(_tabId, frame, request) {
      const page = getPage();
      if (request.op === 'scan') {
        return {
          token: page.token,
          components: frame.frameId === 0 ? [] : page.components,
        };
      }
      details.push({
        frameId: frame.frameId,
        documentId: frame.documentId,
        token: frame.token,
        id: request.id,
      });
      await getDetailBarrier?.();
      return {
        component: {
          id: request.id,
          name: 'Row',
          sections: [
            { name: 'data', fields: [{ key: 'counter', text: page.text }] },
          ],
        },
      };
    },
  });
  return { ...instance, details };
};

const pinBookmark = async (model, page) => {
  const frame = model.frames.value.find(
    ({ frameId }) => frameId === page.frames[1].frameId,
  );
  await model.selectComponent(frame, page.id);
  await model.togglePin('data.counter');
};

test('reopening after page reload restores the same named sibling and reads fresh state', async (context) => {
  const storage = createStorage();
  const previous = getBookmarkPage(1);
  const popup = getBookmarkFixture(context, storage, () => previous);
  await popup.model.initialize();
  await pinBookmark(popup.model, previous);
  assert.equal(popup.model.isPinReloadLimited.value, false);
  popup.close();

  const current = getBookmarkPage(2);
  const reopened = getBookmarkFixture(context, storage, () => current);
  await reopened.model.initialize();
  assert.deepEqual(reopened.details, [
    {
      frameId: current.frames[1].frameId,
      documentId: 'child-2',
      token: 'token-2',
      id: 'second-2',
    },
  ]);
  assert.deepEqual([...reopened.model.pinnedPaths.value], ['data.counter']);
  assert.equal(reopened.model.detail.value.sections[0].fields[0].text, '24');
  const stored = JSON.stringify(await storage.session.get(null));
  assert.doesNotMatch(stored, /https?:|child-1|token-1|second-1/);
  assert.match(stored, /data\.counter/);
});

test('manual refresh restores pins after navigation with fresh frame and component IDs', async (context) => {
  const storage = createStorage();
  let page = getBookmarkPage(1);
  const popup = getBookmarkFixture(context, storage, () => page);
  await popup.model.initialize();
  await pinBookmark(popup.model, page);

  page = getBookmarkPage(2);
  popup.navigate('page-2');
  assert.equal(popup.model.detail.value, null);
  await popup.model.scan();
  assert.equal(popup.model.detail.value.id, 'second-2');
  assert.deepEqual([...popup.model.pinnedPaths.value], ['data.counter']);
});

test('different parent queries, frame URLs, or component paths do not match a bookmark', async (context) => {
  const storage = createStorage();
  const page = getBookmarkPage(1);
  const popup = getBookmarkFixture(context, storage, () => page);
  await popup.model.initialize();
  await pinBookmark(popup.model, page);

  for (const changes of [
    { rootUrl: 'https://example.test/app?account=2#home' },
    { frameUrl: 'https://widgets.example.test/list?view=active#other' },
    { secondName: 'OtherRow' },
    { isDuplicate: true },
  ]) {
    const current = getBookmarkPage(2, changes);
    const reopened = getBookmarkFixture(context, storage, () => current);
    await reopened.model.initialize();
    assert.equal(reopened.model.detail.value, null);
    await reopened.model.selectComponent(
      reopened.model.frames.value[1],
      current.id,
    );
    assert.deepEqual([...reopened.model.pinnedPaths.value], []);
  }
});

test('duplicate sibling frame URLs only restore pins in the original live document', async (context) => {
  const storage = createStorage();
  const page = getBookmarkPage(1, { isDuplicate: true });
  const popup = getBookmarkFixture(context, storage, () => page);
  await popup.model.initialize();
  await pinBookmark(popup.model, page);
  assert.equal(popup.model.isPinReloadLimited.value, true);

  const sameDocument = getBookmarkFixture(context, storage, () => page);
  await sameDocument.model.initialize();
  assert.equal(sameDocument.model.detailFrame.value.documentId, 'child-1');
  assert.deepEqual([...sameDocument.model.pinnedPaths.value], ['data.counter']);

  const current = getBookmarkPage(2, { isDuplicate: true });
  const reloaded = getBookmarkFixture(context, storage, () => current);
  await reloaded.model.initialize();
  assert.equal(reloaded.model.detail.value, null);
  for (const frame of reloaded.model.frames.value.slice(1)) {
    await reloaded.model.selectComponent(frame, current.id);
    assert.deepEqual([...reloaded.model.pinnedPaths.value], []);
  }
});

test('a corrupted session bookmark is ignored during startup', async (context) => {
  const storage = createStorage();
  await storage.session.set({
    'vuetweak.lastPinnedState.v2:7': 'broken',
    'vuetweak.statePin.v2:broken:data.counter': true,
  });
  const { model } = fixture(context, {
    storage,
    inspectFrame: inspectPinFixture,
  });
  await model.initialize();
  assert.equal(model.detail.value, null);
  assert.match(model.statusText.value, /^scanUpdatedAt:/);
});

test('history and hash navigation change open-panel bookmarks without a scan', async (context) => {
  const storage = createStorage();
  const routeA = getBookmarkPage(1);
  const popup = getBookmarkFixture(context, storage, () => routeA);
  await popup.model.initialize();
  await pinBookmark(popup.model, routeA);
  const child = routeA.frames[1];
  const routeB = `${child.url}&filter=second`;
  const routeC = `${routeB}#details`;

  for (const [index, url] of [routeB, routeC].entries()) {
    const scoped = Promise.withResolvers();
    const stop = watch(popup.model.isLoadingPins, (isLoading) => {
      if (!isLoading) scoped.resolve();
    });
    popup.updateRoute(child.frameId, child.documentId, url, {
      isFragment: index === 1,
    });
    assert.equal(popup.model.isLoadingPins.value, true);
    assert.deepEqual([...popup.model.pinnedPaths.value], []);
    await popup.model.togglePin('data.blocked');
    await scoped.promise;
    stop();
    assert.equal(popup.model.isPinReloadLimited.value, false);
    assert.deepEqual([...popup.model.pinnedPaths.value], []);
    await popup.model.togglePin(`data.route${index}`);
  }

  const relocated = getBookmarkPage(2, { frameUrl: routeC });
  const reopened = getBookmarkFixture(context, storage, () => relocated);
  await reopened.model.initialize();
  assert.deepEqual([...reopened.model.pinnedPaths.value], ['data.route1']);
  const original = getBookmarkFixture(context, storage, () => routeA);
  await original.model.initialize();
  assert.equal(original.model.detail.value, null);
  await original.model.selectComponent(
    original.model.frames.value[1],
    routeA.id,
  );
  assert.deepEqual([...original.model.pinnedPaths.value], ['data.counter']);
});

test('reloading while the selected detail is being reread keeps its bookmark', async (context) => {
  const storage = createStorage();
  let page = getBookmarkPage(1);
  let shouldDelay = false;
  const started = Promise.withResolvers();
  const reread = Promise.withResolvers();
  const popup = getBookmarkFixture(
    context,
    storage,
    () => page,
    () => {
      if (!shouldDelay) return;
      started.resolve();
      return reread.promise;
    },
  );
  await popup.model.initialize();
  await pinBookmark(popup.model, page);

  shouldDelay = true;
  const oldScan = popup.model.scan();
  await started.promise;
  assert.equal(popup.model.detail.value, null);
  page = getBookmarkPage(2);
  popup.navigate('page-2');
  shouldDelay = false;
  await popup.model.scan();
  reread.resolve();
  assert.equal(await oldScan, false);
  assert.equal(popup.model.detail.value.id, 'second-2');
  assert.deepEqual([...popup.model.pinnedPaths.value], ['data.counter']);
});

test('auto scan restores the selected bookmark after the inspected page reloads', {
  timeout: 4000,
}, async (context) => {
  const storage = createStorage();
  let page = getBookmarkPage(1);
  const popup = getBookmarkFixture(context, storage, () => page);
  await popup.model.initialize();
  await pinBookmark(popup.model, page);

  page = getBookmarkPage(2);
  const restored = Promise.withResolvers();
  const stop = watch(popup.model.detail, (detail) => {
    if (detail?.id === page.id) restored.resolve();
  });
  context.after(stop);
  popup.model.isAutoScanEnabled.value = true;
  popup.navigate('page-2');
  await restored.promise;
  assert.deepEqual([...popup.model.pinnedPaths.value], ['data.counter']);
});

test('numeric quick toggle writes the displayed JSON number and uses guarded undo', async (context) => {
  const requests = [];
  let text = '0';
  const getField = () => ({
    key: 'flag',
    kind: 'json',
    text,
    preview: text,
    editable: true,
  });
  const getDetail = () => ({
    id: 'current',
    name: 'Widget',
    sections: [{ name: 'data', fields: [getField()] }],
  });
  const { model } = fixture(context, {
    inspectFrame(_tabId, _frame, request) {
      if (request.op === 'scan')
        return { token: 'token', components: [{ id: 'current' }] };
      if (request.op === 'detail') return { component: getDetail() };
      requests.push(request);
      const before = { kind: 'json', text };
      text = request.text;
      return {
        before,
        after: { kind: 'json', text },
        component: getDetail(),
        applied: true,
      };
    },
  });
  await model.scan();
  await model.selectComponent(model.frames.value[0], 'current');
  const field = model.detail.value.sections[0].fields[0];
  await model.setQuickValue('data', { ...field, text: '"0"' }, 1);
  await model.setQuickValue('data', { ...field, editable: false }, 1);
  await model.setQuickValue('data', field, true);
  await model.setQuickValue('data', field, 2);
  assert.equal(requests.length, 0);

  await model.setQuickValue('data', field, 1);
  assert.equal(requests[0].expected.kind, 'json');
  assert.equal(requests[0].expected.text, '0');
  assert.equal(requests[0].text, '1');
  assert.equal(model.detail.value.sections[0].fields[0].text, '1');

  await model.undoLast();
  assert.equal(requests[1].expected.text, '1');
  assert.equal(requests[1].text, '0');
  assert.equal(model.detail.value.sections[0].fields[0].text, '0');
});
