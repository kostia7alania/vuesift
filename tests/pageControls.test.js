import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { createContext, Script } from 'node:vm';

const source = (file) =>
  stripTypeScriptTypes(
    readFileSync(
      new URL(`../src/pages/inspector/${file}.ts`, import.meta.url),
      'utf8',
    ),
  )
    .replace(/^import [\s\S]*? from ['"][^'"\n]+['"];\n/gm, '')
    .replace(/^export /gm, '');

const worker = new Script(
  [
    'pageControlTypes',
    'pinTargets',
    'api/frameBridge',
    'api/probe',
    'api/pageControls',
    'pageControlRuntime',
  ]
    .map(source)
    .join('\n'),
);
const app = new Script(`
  globalThis.unrelatedReads = 0;
  const editor = () => ({
    _isVue: true, $options: {name:'Editor', computed: { costly() {} }}, $children: [],
    $props: {}, $data: { count: 1, flag: false },
    get costly() { return ++unrelatedReads; },
    $set(object, key, value) { object[key] = value },
  });
  globalThis.vm = editor();
  globalThis.document = {querySelectorAll: () => [{__vue__: vm}]};
`);

const fixture = (localeReady = Promise.resolve()) => {
  const storage = new Map();
  const storageEvents = new Set();
  const onMessage = new Set();
  const event = () => {
    const listeners = new Set();
    return {
      addListener: (listener) => listeners.add(listener),
      emit: (details) => {
        for (const listener of listeners) listener(details);
      },
    };
  };
  const onCommitted = event();
  const onHistoryStateUpdated = event();
  const onRemoved = event();
  const frames = new Map();
  const documents = new Map();
  const calls = [];
  const tabId = 7;
  let beforeNextSet;

  const newDocument = (frameId, documentId, url) => {
    frames.set(frameId, {
      frameId,
      documentId,
      url,
      parentFrameId: frameId === 0 ? -1 : 0,
      documentLifecycle: 'active',
    });
    const realm = createContext({
      crypto: { randomUUID: () => `token-${documentId}` },
      location: { href: url },
    });
    app.runInContext(realm);
    documents.set(documentId, realm);
    return realm;
  };
  newDocument(0, 'top', 'https://fixture.test/app');
  newDocument(2, 'child', 'https://embed.test/counter');

  const browser = {
    runtime: {
      id: 'test-extension',
      getURL: (path) => `chrome-extension://test-extension${path}`,
      onMessage: {
        addListener: (listener) => onMessage.add(listener),
      },
    },
    tabs: { onRemoved },
    webNavigation: {
      getFrame: async ({ frameId }) => frames.get(frameId),
      getAllFrames: async () => Array.from(frames.values()),
      onCommitted,
      onHistoryStateUpdated,
      onReferenceFragmentUpdated: event(),
      onDOMContentLoaded: event(),
      onCompleted: event(),
    },
    storage: {
      session: {
        get: async (key) => ({ [key]: structuredClone(storage.get(key)) }),
        set: async (entries) => {
          const changes = {};
          for (const [key, value] of Object.entries(entries)) {
            changes[key] = { newValue: value, oldValue: storage.get(key) };
            storage.set(key, structuredClone(value));
          }
          for (const listener of storageEvents) listener(changes, 'session');
        },
        remove: async (key) => {
          storage.delete(key);
          for (const listener of storageEvents)
            listener({ [key]: {} }, 'session');
        },
      },
      onChanged: {
        addListener: (listener) => storageEvents.add(listener),
      },
    },
    scripting: {
      executeScript: async ({ target, world, func, args, files }) => {
        const documentId = target.documentIds?.[0];
        calls.push({ documentId, world, request: args?.[0], files });
        if (files) return [];
        assert.equal(world, 'MAIN');
        assert.ok(documentId, 'widget inspection must target a document');
        if (args[0].op === 'set' && beforeNextSet) {
          const change = beforeNextSet;
          beforeNextSet = undefined;
          change();
        }
        const realm = documents.get(documentId);
        const injection = new Script(`(${func.toString()})`).runInContext(
          realm,
        );
        return [{ documentId, result: await injection(args[0]) }];
      },
    },
  };

  const realm = createContext({
    browser,
    crypto,
    TextEncoder,
    t: (key) => key,
    connectLocale: () => ({ ready: localeReady }),
  });
  worker.runInContext(realm);
  const evaluate = (text) => new Script(text).runInContext(realm);
  const restart = () => {
    onMessage.clear();
    storageEvents.clear();
    evaluate('registerPageControlRuntime()');
  };
  restart();
  const widgetSender = () => ({
    id: 'test-extension',
    frameId: 0,
    tab: { id: tabId },
    documentId: frames.get(0).documentId,
  });
  const send = (message, sender) => {
    return new Promise((resolve) => {
      for (const listener of onMessage)
        if (listener(message, sender, resolve)) return;
      resolve(undefined);
    });
  };
  const request = (payload, sender = widgetSender()) =>
    send({ channel: 'vuetweak.page-controls.v1', ...payload }, sender);
  const inspector = (payload) =>
    send(
      { channel: 'vuetweak.page-controls.inspector.v1', tabId, ...payload },
      { id: 'test-extension', url: browser.runtime.getURL('/popup.html') },
    );
  const definitionFor = async (key = 'count') => {
    const getTopology = evaluate('getTopology');
    const getScannedFrame = evaluate('getScannedFrame');
    const getStatePinTarget = evaluate('getStatePinTarget');
    const topology = await getTopology(tabId);
    const frame = topology.frames.find(({ frameId }) => frameId === 2);
    const scan = await getScannedFrame(tabId, frame);
    const route = topology.routes.get(2);
    const component = scan.components[0];
    return {
      scope: 'data',
      key,
      binding: {
        frameId: frame.frameId,
        documentId: frame.documentId,
        token: scan.token,
        componentId: component.id,
      },
      target: getStatePinTarget(
        tabId,
        { ...scan, pinScope: route.digest },
        component.id,
      ),
    };
  };
  const navigate = (frameId, documentId, url) => {
    newDocument(frameId, documentId, url);
    onCommitted.emit({
      tabId,
      frameId,
      documentId,
      documentLifecycle: 'active',
    });
  };
  const history = (frameId, url) => {
    const frame = frames.get(frameId);
    frame.url = url;
    documents.get(frame.documentId).location.href = url;
    onHistoryStateUpdated.emit({
      tabId,
      frameId,
      documentId: frame.documentId,
      documentLifecycle: 'active',
    });
  };
  const page = (documentId, js) =>
    new Script(js).runInContext(documents.get(documentId));
  return {
    request,
    inspector,
    definitionFor,
    widgetSender,
    storage,
    calls,
    restart,
    page,
    navigate,
    history,
    changeBeforeNextSet: (change) => {
      beforeNextSet = change;
    },
  };
};

const edit = (row, text = '2') => ({
  op: 'write',
  controlId: row.control.id,
  binding: row.control.binding,
  expected: { kind: row.field.kind, text: row.field.text },
  value: { kind: 'json', text },
});

test('page controls group live detail reads and only mutate a registered field on explicit writes', async () => {
  const f = fixture();
  for (const key of ['count', 'flag'])
    assert.equal(
      (await f.inspector({ op: 'add', definition: await f.definitionFor(key) }))
        .ok,
      true,
    );
  const originalCalls = f.calls.length;
  const read = await f.request({ op: 'read' });
  assert.equal(read.total, 2);
  assert.equal(read.rows.length, 2);
  assert.equal(
    f.calls
      .slice(originalCalls)
      .filter(({ request }) => request?.op === 'fields').length,
    1,
  );
  assert.equal(
    f.calls.filter(({ request }) => request?.op === 'set').length,
    0,
  );
  assert.ok(
    f.calls.some(
      ({ world, files, documentId }) =>
        world === 'ISOLATED' &&
        documentId === 'top' &&
        files[0] === '/page-widget.js',
    ),
  );
  const count = read.rows.find(({ field }) => field.key === 'count');
  const saved = await f.request({
    ...edit(count),
    value: {
      kind: 'json',
      text: '2',
      scope: 'data',
      key: 'flag',
      id: 'forged',
    },
  });
  assert.equal(saved.applied, true);
  assert.equal(saved.row.field.text, '2');
  assert.equal(f.page('child', 'vm.$data.count'), 2);
  assert.equal(f.page('child', 'vm.$data.flag'), false);
  assert.equal(f.page('child', 'unrelatedReads'), 0);
  const undo = await f.request({
    ...edit(saved.row, saved.before.text),
    expected: saved.after,
  });
  assert.equal(undo.applied, true);
  assert.equal(f.page('child', 'vm.$data.count'), 1);

  const savedMetadata = JSON.stringify([...f.storage.values()]);
  assert.doesNotMatch(
    savedMetadata,
    /fixture\.test|embed\.test|"text"|"expected"|"preview"/,
  );
});

test('page control rejects foreign senders, wrong bindings and stale or read-only values', async () => {
  const f = fixture();
  assert.equal(
    (await f.inspector({ op: 'add', definition: await f.definitionFor() })).ok,
    true,
  );
  const definition = await f.definitionFor('costly');
  assert.equal(
    (
      await f.inspector({
        op: 'add',
        definition: { ...definition, scope: 'computed' },
      })
    ).ok,
    true,
  );
  const sender = f.widgetSender();
  assert.equal(
    await f.request({ op: 'read' }, { ...sender, id: 'foreign' }),
    undefined,
  );
  assert.equal(
    await f.request({ op: 'read' }, { ...sender, frameId: 2 }),
    undefined,
  );
  assert.equal(
    (await f.request({ op: 'read' }, { ...sender, documentId: 'obsolete' })).ok,
    false,
  );
  assert.equal(
    await f.request({ op: 'add', definition: await f.definitionFor() }),
    undefined,
  );
  const {
    rows: [count],
  } = await f.request({ op: 'read' });
  assert.equal(
    (
      await f.request({
        ...edit(count),
        binding: { ...count.control.binding, token: 'bad' },
      })
    ).ok,
    false,
  );
  f.page('child', 'vm.$data.count = 9');
  assert.match((await f.request(edit(count))).error, /Value changed/);
  assert.equal(f.page('child', 'vm.$data.count'), 9);
  f.page('child', 'vm.$data.__v_isReadonly = true');
  const {
    rows: [readonly],
  } = await f.request({ op: 'read' });
  assert.equal(readonly.field.editable, false);
  assert.equal((await f.request(edit(readonly))).error, 'pageControlReadOnly');
  assert.equal(
    f.calls.filter(({ request }) => request?.op === 'set').length,
    1,
  );
});

test('same-document replacement stays hidden across worker restart, and a new document restores a fresh binding', async () => {
  const f = fixture();
  assert.equal(
    (await f.inspector({ op: 'add', definition: await f.definitionFor() })).ok,
    true,
  );
  const {
    rows: [original],
  } = await f.request({ op: 'read' });
  f.page('child', 'vm._isDestroyed = true; vm = editor()');
  await f.definitionFor();
  f.restart();
  assert.equal((await f.request({ op: 'read' })).rows.length, 0);
  assert.equal((await f.request(edit(original))).ok, false);
  f.navigate(2, 'new-child', 'https://embed.test/counter');
  const {
    rows: [restored],
  } = await f.request({ op: 'read' });
  assert.equal(restored.control.binding.documentId, 'new-child');
  assert.equal((await f.request(edit(original))).ok, false);
  assert.equal(
    f.calls.filter(({ request }) => request?.op === 'set').length,
    0,
  );

  const saved = await f.request(edit(restored));
  assert.equal(saved.applied, true);
  assert.equal(f.page('new-child', 'vm.$data.count'), 2);
  f.history(0, 'https://fixture.test/different');
  assert.equal((await f.request({ op: 'read' })).rows.length, 0);
  assert.equal((await f.request(edit(saved.row, '3'))).ok, false);
  assert.equal(f.page('new-child', 'vm.$data.count'), 2);
});

test('an in-flight edit cannot write after the frame URL changes inside the same document', async () => {
  const f = fixture();
  assert.equal(
    (await f.inspector({ op: 'add', definition: await f.definitionFor() })).ok,
    true,
  );
  const {
    rows: [count],
  } = await f.request({ op: 'read' });
  f.changeBeforeNextSet(() => f.history(2, 'https://embed.test/different'));
  assert.match((await f.request(edit(count))).error, /Page location changed/);
  assert.equal(f.page('child', 'vm.$data.count'), 1);
  assert.equal((await f.request({ op: 'read' })).rows.length, 0);
});

test('malformed storage entries are ignored on read and cannot become write targets', async () => {
  const f = fixture();
  assert.equal(
    (await f.inspector({ op: 'add', definition: await f.definitionFor() })).ok,
    true,
  );
  const [key, valid] = [...f.storage.entries()][0];
  f.storage.set(key, [
    null,
    { id: 'malformed' },
    { ...valid[0], binding: null },
    ...valid,
  ]);
  const read = await f.request({ op: 'read' });
  assert.equal(read.total, 1);
  assert.equal(read.rows.length, 1);
});

test('worker registers messages immediately and hydrates locale before processing them', async () => {
  const locale = Promise.withResolvers();
  const f = fixture(locale.promise);
  let completed = false;
  const reading = f.request({ op: 'read' }).then((result) => {
    completed = true;
    return result;
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(completed, false);
  assert.equal(f.calls.length, 0);
  locale.resolve();
  assert.equal((await reading).ok, true);
});
