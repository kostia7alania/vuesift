import assert from 'node:assert/strict';
import { test } from 'node:test';
import { effectScope, nextTick, shallowRef } from 'vue';
import {
  getPageWidgetPosition,
  getPageWidgetWidth,
  getResizedPageWidget,
  usePageWidgetWindow,
} from '../src/pages/inspector/pageWidgetWindow.ts';

const viewport = { width: 1024, height: 768 };
const docked = { left: 724, top: 570, width: 288, height: 186 };

test('floating controls keep their nominal width within the viewport', () => {
  assert.equal(getPageWidgetWidth(288, 1024), 288);
  assert.equal(getPageWidgetWidth(120, 1024), 240);
  assert.equal(getPageWidgetWidth(900, 1024), 640);
  assert.equal(getPageWidgetWidth(288, 280), 256);
  assert.equal(getPageWidgetWidth(288, 220), 196);
});

test('moving or recovering after a viewport change keeps the panel visible', () => {
  assert.deepEqual(
    getPageWidgetPosition({ ...docked, left: -100, top: 1200 }, viewport),
    { left: 12, top: 570 },
  );
  assert.deepEqual(
    getPageWidgetPosition(
      { ...docked, width: 256 },
      { width: 280, height: 200 },
    ),
    { left: 12, top: 12 },
  );
  assert.deepEqual(
    getPageWidgetPosition({ ...docked, width: 82, height: 32 }, viewport),
    { left: 724, top: 570 },
  );
});

test('the lower-left grip changes width and keeps the right edge in place', () => {
  assert.deepEqual(getResizedPageWidget(docked, -112, viewport), {
    left: 612,
    top: 570,
    width: 400,
  });
  assert.deepEqual(getResizedPageWidget(docked, 200, viewport), {
    left: 772,
    top: 570,
    width: 240,
  });
  assert.deepEqual(
    getResizedPageWidget({ ...docked, left: 30 }, -500, viewport),
    { left: 12, top: 570, width: 640 },
  );
});

test('resize accepts native bounding boxes with inherited coordinates', () => {
  const rect = Object.create(docked);
  assert.deepEqual(getResizedPageWidget(rect, 12, viewport), {
    left: 736,
    top: 570,
    width: 276,
  });
});

test('a removed panel or resize handle cannot block the next drag', async (t) => {
  class Handle {
    isConnected = true;
    captured = null;

    setPointerCapture(pointerId) {
      this.captured = pointerId;
    }

    hasPointerCapture(pointerId) {
      return this.captured === pointerId;
    }

    releasePointerCapture() {
      this.captured = null;
    }
  }

  const globals = {
    HTMLElement: Handle,
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    window: {
      innerWidth: viewport.width,
      innerHeight: viewport.height,
      addEventListener() {},
      removeEventListener() {},
    },
  };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else Reflect.deleteProperty(globalThis, name);
    });
  }

  const panel = shallowRef(null);
  const scope = effectScope();
  const { moveEvents, resizeEvents } = scope.run(() =>
    usePageWidgetWindow(panel),
  );
  const pointerDown = (handle, pointerId) => ({
    currentTarget: handle,
    pointerId,
    isPrimary: true,
    button: 0,
    clientX: docked.left,
    clientY: docked.top,
    preventDefault() {},
  });

  try {
    panel.value = { getBoundingClientRect: () => docked };
    await nextTick();

    const initial = new Handle();
    moveEvents.pointerdown(pointerDown(initial, 1));
    assert.equal(initial.captured, 1);
    initial.isConnected = false;
    panel.value = null;
    await nextTick();
    assert.equal(initial.captured, null);

    panel.value = { getBoundingClientRect: () => docked };
    await nextTick();
    const resize = new Handle();
    resizeEvents.pointerdown(pointerDown(resize, 2));
    assert.equal(resize.captured, 2);

    resize.isConnected = false;
    const collapsed = new Handle();
    moveEvents.pointerdown(pointerDown(collapsed, 3));
    assert.equal(resize.captured, null);
    assert.equal(collapsed.captured, 3);

    const offsets = [];
    const remote = scope.run(() =>
      usePageWidgetWindow(panel, {
        width: 288,
        offset: (mode, point) => offsets.push({ mode, ...point }),
      }),
    );
    const remoteHandle = new Handle();
    remote.moveEvents.pointerdown({
      ...pointerDown(remoteHandle, 4),
      screenX: 900,
      screenY: 680,
    });
    remote.moveEvents.pointermove({
      pointerId: 4,
      clientX: 20,
      clientY: 30,
      screenX: 910,
      screenY: 685,
    });
    remote.moveEvents.pointermove({
      pointerId: 4,
      clientX: 20,
      clientY: 30,
      screenX: 925,
      screenY: 677,
    });
    assert.deepEqual(offsets, [
      { mode: 'move', left: 10, top: 5 },
      { mode: 'move', left: 15, top: -8 },
    ]);
  } finally {
    scope.stop();
  }
});
