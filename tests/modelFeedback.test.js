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
  shallowRef,
  watch,
} from 'vue';

const source = stripTypeScriptTypes(
  readFileSync(
    new URL('../src/pages/inspector/model.ts', import.meta.url),
    'utf8',
  ),
)
  .replace(/^import [\s\S]*? from ['"][^'"\n]+['"];\n/gm, '')
  .replace('export const useInspector', 'const useInspector');
const script = new Script(`${source}\nuseInspector();`);

const fixture = (
  testContext,
  { inspectFrame, discoverFrames, highlightFrame, clearFrameHighlight } = {},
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
      shallowRef,
      watch,
      Error,
      location: { pathname: '/popup.html' },
      document: new EventTarget(),
      window: new EventTarget(),
      t: (key, substitutions = []) => [key, ...substitutions].join(':'),
      inspectFrame,
      highlightFrame,
      clearFrameHighlight,
      crypto,
      setInterval,
      clearInterval,
      browser: {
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
