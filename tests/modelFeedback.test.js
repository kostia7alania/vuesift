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

const fixture = (testContext, { inspectFrame, discoverFrames } = {}) => {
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
    navigate(nextDocumentId) {
      documentId = nextDocumentId;
      for (const listener of navigationListeners)
        listener({ tabId: 7, frameId: 0 });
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
