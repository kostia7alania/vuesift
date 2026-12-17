import assert from 'node:assert/strict';
import { test } from 'node:test';
import { effectScope, nextTick, shallowRef } from 'vue';
import {
  getPageWidgetPosition,
  getPageWidgetWidth,
  getResizedPageWidget,
} from '../src/pages/inspector/pageWidgetGeometry.ts';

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

test('removing a drag handle releases capture and the layout driver uses incremental viewport deltas', async (t) => {
  class Handle extends EventTarget {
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

  const window = Object.assign(new EventTarget(), {
    innerWidth: viewport.width,
    innerHeight: viewport.height,
  });
  const globals = { HTMLElement: Handle, window, document: new EventTarget() };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else Reflect.deleteProperty(globalThis, name);
    });
  }

  const { usePageWidgetWindow } = await import(
    '../src/pages/inspector/pageWidgetWindow.ts'
  );
  const panel = shallowRef(null);
  const moveHandle = shallowRef(null);
  const resizeHandle = shallowRef(null);
  const scope = effectScope();
  const offsets = [];
  const controls = scope.run(() =>
    usePageWidgetWindow(panel, moveHandle, resizeHandle, {
      width: 288,
      offset: (mode, point) => offsets.push({ mode, ...point }),
    }),
  );
  const pointer = (handle, type, pointerId, clientX, clientY) =>
    handle.dispatchEvent(
      Object.assign(new Event(type, { cancelable: true }), {
        pointerId,
        isPrimary: true,
        button: 0,
        clientX,
        clientY,
        screenX: 20,
        screenY: 30,
      }),
    );

  try {
    panel.value = { getBoundingClientRect: () => docked };
    const left = Object.assign(new Event('keydown', { cancelable: true }), {
      key: 'ArrowLeft',
    });
    controls.resizeWithKeyboard(left);
    assert.equal(left.defaultPrevented, true);
    assert.deepEqual(offsets.splice(0), [
      { mode: 'resize', left: -12, top: 0 },
    ]);

    const resize = new Handle();
    resizeHandle.value = resize;
    await nextTick();
    pointer(resize, 'pointerdown', 1, 900, 680);
    assert.equal(resize.captured, 1);
    pointer(window, 'pointermove', 1, 886, 685);
    assert.deepEqual(offsets.splice(0), [
      { mode: 'resize', left: -14, top: 0 },
    ]);

    resizeHandle.value = null;
    await nextTick();
    assert.equal(resize.captured, null);
    pointer(window, 'pointermove', 1, 930, 690);
    assert.deepEqual(offsets, []);

    const move = new Handle();
    moveHandle.value = move;
    await nextTick();
    pointer(move, 'pointerdown', 2, 900, 680);
    assert.equal(move.captured, 2);
    pointer(window, 'pointermove', 2, 910, 685);
    pointer(window, 'pointermove', 2, 925, 677);
    assert.deepEqual(offsets, [
      { mode: 'move', left: 10, top: 5 },
      { mode: 'move', left: 15, top: -8 },
    ]);
    pointer(window, 'pointercancel', 2, 925, 677);
    assert.equal(move.captured, null);
    pointer(window, 'pointermove', 2, 940, 690);
    assert.equal(offsets.length, 2);

    pointer(move, 'pointerdown', 3, 940, 690);
    panel.value = null;
    assert.equal(move.captured, null);
  } finally {
    scope.stop();
  }
});
