import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { createContext, Script } from 'node:vm';

const source = stripTypeScriptTypes(
  readFileSync(
    new URL('../src/pages/inspector/api/frameVisuals.ts', import.meta.url),
    'utf8',
  ),
)
  .replace(/^import .*;\n/gm, '')
  .replaceAll('export const ', 'const ');

const frameFixture = () => {
  const listeners = new Map();
  const timers = new Map();
  const timerDelays = new Map();
  const overlays = new Set();
  let timerId = 0;
  const document = {
    createElement: () => ({
      style: {},
      setAttribute() {},
      children: [],
      append(element) {
        this.children.push(element);
      },
      remove() {
        overlays.delete(this);
      },
    }),
    documentElement: { append: (element) => overlays.add(element) },
    addEventListener: (name, listener) => {
      const items = listeners.get(name) || new Set();
      items.add(listener);
      listeners.set(name, items);
    },
    removeEventListener: (name, listener) =>
      listeners.get(name)?.delete(listener),
  };
  const context = createContext({
    document,
    Date,
    Symbol,
    Map,
    Promise,
    setTimeout: (fn, delay) => {
      timers.set(++timerId, fn);
      timerDelays.set(timerId, delay);
      return timerId;
    },
    clearTimeout: (id) => {
      timers.delete(id);
      timerDelays.delete(id);
    },
  });
  new Script(`${source}\nglobalThis.run = runFrameVisuals;`).runInContext(
    context,
  );
  return {
    run: context.run,
    context,
    timers,
    timerDelays,
    overlays,
    listenerCount: () =>
      [...listeners.values()].reduce((count, items) => count + items.size, 0),
    dispatch: (name, extra = {}) => {
      const event = {
        prevented: false,
        stopped: false,
        preventDefault() {
          this.prevented = true;
        },
        stopImmediatePropagation() {
          this.stopped = true;
        },
        ...extra,
      };
      for (const listener of [...(listeners.get(name) || [])]) listener(event);
      return event;
    },
  };
};

test('highlight renewal replaces its timer and stale leave cannot clear a newer highlight', async () => {
  const frame = frameFixture();
  await frame.run({ op: 'highlight', id: 'a' });
  await frame.run({ op: 'highlight', id: 'a' });
  assert.equal(frame.overlays.size, 1);
  assert.equal(frame.timers.size, 1);
  await frame.run({ op: 'highlight', id: 'b' });
  await frame.run({ op: 'clear', id: 'a' });
  assert.equal(frame.overlays.size, 1);
  [...frame.timers.values()][0]();
  assert.equal(frame.overlays.size, 0);
  assert.equal(frame.timers.size, 0);
});

test('component outlines draw their bounds without capturing input and respect stale cleanup and picker ownership', async () => {
  const frame = frameFixture();
  const request = {
    op: 'highlight',
    id: 'component',
    rects: [{ x: 10, y: 12, width: 30, height: 40 }],
  };
  assert.equal(await frame.run(request), 'done');
  const [overlay] = frame.overlays;
  assert.match(overlay.style.cssText, /pointer-events:none/);
  assert.match(
    overlay.children[0].style.cssText,
    /left:10px;top:12px;width:30px;height:40px/,
  );
  assert.equal(frame.listenerCount(), 0);
  await frame.run({ op: 'clear', id: 'component' });
  assert.equal(await frame.run(request), 'cancelled');
  assert.equal(frame.overlays.size, 0);

  const picker = frame.run({
    op: 'pick',
    id: 'pick',
    deadline: Date.now() + 1000,
  });
  frame.dispatch('pointermove');
  assert.equal(
    await frame.run({ ...request, id: 'new-component' }),
    'cancelled',
  );
  assert.equal(frame.overlays.size, 1);
  frame.dispatch('click');
  assert.equal(await picker, 'picked');
  assert.equal(frame.overlays.size, 0);
});

test('picker intercepts selection and removes overlay, listeners and timer', async () => {
  const frame = frameFixture();
  const picking = frame.run({
    op: 'pick',
    id: 'pick',
    deadline: Date.now() + 30_000,
  });
  frame.dispatch('pointermove');
  assert.equal(frame.overlays.size, 1);
  frame.dispatch('pointerout', { relatedTarget: null });
  assert.equal(frame.overlays.size, 0);
  const click = frame.dispatch('click');
  assert.equal(await picking, 'picked');
  assert.equal(click.prevented, true);
  assert.equal(click.stopped, true);
  assert.equal(frame.listenerCount(), 0);
  assert.equal(frame.timers.size, 0);
});

test('Escape, timeout and a stop arriving before injection all cleanly cancel', async () => {
  const frame = frameFixture();
  const picking = frame.run({
    op: 'pick',
    id: 'escape',
    deadline: Date.now() + 30_000,
  });
  frame.dispatch('keydown', { key: 'Escape' });
  assert.equal(await picking, 'cancelled');
  const timeout = frame.run({
    op: 'pick',
    id: 'timeout',
    deadline: Date.now() + 30_000,
  });
  [...frame.timers.values()][0]();
  assert.equal(await timeout, 'cancelled');
  await frame.run({ op: 'stop', id: 'late' });
  assert.equal(
    await frame.run({ op: 'pick', id: 'late', deadline: Date.now() + 30_000 }),
    'cancelled',
  );
  assert.equal(frame.listenerCount(), 0);
  assert.equal(frame.timers.size, 0);
});

test('picker lease renews only its own ID and expires if its host disappears', async () => {
  const frame = frameFixture();
  const picking = frame.run({
    op: 'pick',
    id: 'lease',
    deadline: Date.now() + 30_000,
  });
  const originalTimer = [...frame.timers.keys()][0];
  assert.equal(frame.timerDelays.get(originalTimer), 1500);
  await frame.run({ op: 'renew', id: 'other' });
  assert.equal([...frame.timers.keys()][0], originalTimer);
  await frame.run({ op: 'renew', id: 'lease' });
  assert.notEqual([...frame.timers.keys()][0], originalTimer);
  [...frame.timers.values()][0]();
  assert.equal(await picking, 'cancelled');
  assert.equal(frame.listenerCount(), 0);
  assert.equal(frame.timers.size, 0);
  await frame.run({ op: 'renew', id: 'lease' });
  assert.equal(frame.listenerCount(), 0);
  assert.equal(frame.timers.size, 0);
});

const hostFixture = (frames, denied = []) => {
  const injections = [];
  const browser = {
    scripting: {
      executeScript: async ({ target, world, func, args }) => {
        injections.push({ target, world, op: args[0].op });
        const id =
          target.frameIds?.[0] ?? Number(target.documentIds[0].split('-')[1]);
        if (denied.includes(id)) throw new Error('Missing host permission');
        const frame = frames.get(id);
        // Emulate Chrome serialization, so accidental imported closures fail here.
        const injected = new Script(`(${func.toString()})`).runInContext(
          frame.context,
        );
        return [
          {
            frameId: id,
            documentId: `document-${id}`,
            result: await injected(args[0]),
          },
        ];
      },
    },
  };
  const context = createContext({
    browser,
    crypto: { randomUUID: () => 'pick-id' },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Promise,
    Date,
  });
  new Script(`${source}\nglobalThis.pick = pickFrame;`).runInContext(context);
  return { pick: context.pick, injections };
};
const metadata = (frameId) => ({
  frameId,
  parentFrameId: -1,
  url: 'https://fixture.test',
  components: [],
});

test('first selected frame uses actual injection IDs and cleans other permitted frames', async () => {
  const frames = new Map([
    [1, frameFixture()],
    [2, frameFixture()],
    [3, frameFixture()],
  ]);
  const host = hostFixture(frames, [1]);
  const controller = new AbortController();
  const picking = host.pick(
    99,
    [metadata(1), { ...metadata(2), documentId: 'document-2' }, metadata(3)],
    controller.signal,
  );
  frames.get(2).dispatch('click');
  const selected = await picking;
  assert.equal(selected.frameId, 2);
  assert.equal(selected.documentId, 'document-2');
  assert.equal(frames.get(3).listenerCount(), 0);
  assert.equal(frames.get(2).timers.size, 0);
  assert.equal(
    host.injections.every((item) => item.world === 'ISOLATED'),
    true,
  );
  assert.equal(
    host.injections.find(
      (item) => item.op === 'pick' && item.target.documentIds,
    )?.target.documentIds[0],
    'document-2',
  );
});

test('host abort returns null and removes every picker; all inaccessible frames report an error', async () => {
  const frames = new Map([
    [1, frameFixture()],
    [2, frameFixture()],
  ]);
  const host = hostFixture(frames);
  const controller = new AbortController();
  const picking = host.pick(99, [metadata(1), metadata(2)], controller.signal);
  controller.abort();
  assert.equal(await picking, null);
  for (const frame of frames.values()) {
    assert.equal(frame.listenerCount(), 0);
    assert.equal(frame.timers.size, 0);
  }
  const denied = hostFixture(frames, [1, 2]);
  await assert.rejects(
    denied.pick(99, [metadata(1), metadata(2)], new AbortController().signal),
    /unavailable/,
  );
});
