import { computed, onScopeDispose, ref, type Ref, watch } from 'vue';

import type { PageWidgetGesture, PageWidgetLayout } from './pageControlTypes';
import {
  getPageWidgetPosition,
  getPageWidgetWidth,
  getResizedPageWidget,
  type Layout,
  type Point,
  type Size,
} from './pageWidgetGeometry.ts';

export {
  getPageWidgetPosition,
  getPageWidgetWidth,
  getResizedPageWidget,
} from './pageWidgetGeometry.ts';

type Gesture = {
  mode: PageWidgetGesture;
  pointerId: number;
  handle: HTMLElement;
  start: Point;
  layout: Layout;
};

const keyboardStep = 12;

const getViewport = (): Size => ({
  width: window.innerWidth,
  height: window.innerHeight,
});

const getArrowOffset = (key: string): Point | undefined => {
  switch (key) {
    case 'ArrowLeft':
      return { left: -keyboardStep, top: 0 };
    case 'ArrowRight':
      return { left: keyboardStep, top: 0 };
    case 'ArrowUp':
      return { left: 0, top: -keyboardStep };
    case 'ArrowDown':
      return { left: 0, top: keyboardStep };
  }
};

export const usePageWidgetWindow = (
  panel: Ref<HTMLElement | null>,
  layoutDriver?: PageWidgetLayout,
) => {
  const viewport = ref(getViewport());
  const preferredWidth = ref(288);
  const width = computed(
    () =>
      layoutDriver?.width ??
      getPageWidgetWidth(preferredWidth.value, viewport.value.width),
  );
  let position: Point | undefined;
  let gesture: Gesture | undefined;

  const place = (point: Point) => {
    const root = panel.value?.getRootNode();
    if (!(root instanceof ShadowRoot) || !(root.host instanceof HTMLElement))
      return;
    position = point;
    root.host.style.setProperty(
      '--vt-widget-inset',
      `${point.top}px auto auto ${point.left}px`,
    );
  };

  const keepInViewport = () => {
    if (!position || !panel.value?.getClientRects().length) return;
    const { width, height } = panel.value.getBoundingClientRect();
    place(
      getPageWidgetPosition({ ...position, width, height }, viewport.value),
    );
  };

  const updateViewport = () => {
    viewport.value = getViewport();
    keepInViewport();
  };

  const releaseGesture = () => {
    if (!gesture) return;
    const { handle, pointerId } = gesture;
    gesture = undefined;
    if (handle.hasPointerCapture(pointerId))
      handle.releasePointerCapture(pointerId);
  };

  const getPointer = (event: PointerEvent): Point =>
    layoutDriver
      ? { left: event.screenX, top: event.screenY }
      : { left: event.clientX, top: event.clientY };

  const startGesture = (mode: Gesture['mode'], event: PointerEvent) => {
    if (gesture && !gesture.handle.isConnected) releaseGesture();
    if (
      gesture ||
      !panel.value ||
      !event.isPrimary ||
      event.button !== 0 ||
      !(event.currentTarget instanceof HTMLElement)
    )
      return;
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    gesture = {
      mode,
      pointerId: event.pointerId,
      handle,
      start: getPointer(event),
      layout: panel.value.getBoundingClientRect(),
    };
  };

  const applyOffset = (
    mode: Gesture['mode'],
    layout: Layout,
    offset: Point,
  ) => {
    if (layoutDriver) {
      layoutDriver.offset(mode, offset);
      return;
    }
    if (mode === 'resize') {
      const resized = getResizedPageWidget(layout, offset.left, viewport.value);
      preferredWidth.value = resized.width;
      place(resized);
      return;
    }
    place(
      getPageWidgetPosition(
        {
          left: layout.left + offset.left,
          top: layout.top + offset.top,
          width: layout.width,
          height: layout.height,
        },
        viewport.value,
      ),
    );
  };

  const moveGesture = (event: PointerEvent) => {
    if (gesture?.pointerId !== event.pointerId) return;
    const { mode, layout, start } = gesture;
    const pointer = getPointer(event);
    applyOffset(mode, layout, {
      left: pointer.left - start.left,
      top: pointer.top - start.top,
    });
    if (layoutDriver) gesture.start = pointer;
  };

  const finishGesture = (event: PointerEvent) => {
    if (gesture?.pointerId === event.pointerId) releaseGesture();
  };

  const getHandleEvents = (mode: Gesture['mode']) => ({
    pointerdown: (event: PointerEvent) => startGesture(mode, event),
    pointermove: moveGesture,
    pointerup: finishGesture,
    pointercancel: finishGesture,
    lostpointercapture: finishGesture,
    keydown: (event: KeyboardEvent) => {
      const offset = getArrowOffset(event.key);
      if (!panel.value || !offset || (mode === 'resize' && !offset.left))
        return;
      event.preventDefault();
      applyOffset(mode, panel.value.getBoundingClientRect(), offset);
    },
  });

  watch(
    panel,
    (element, _, onCleanup) => {
      if (!element) return;
      const observer = new ResizeObserver(keepInViewport);
      observer.observe(element);
      onCleanup(() => {
        observer.disconnect();
        releaseGesture();
      });
    },
    { flush: 'post' },
  );
  window.addEventListener('resize', updateViewport);
  onScopeDispose(() => {
    window.removeEventListener('resize', updateViewport);
    releaseGesture();
  });

  return {
    width,
    moveEvents: getHandleEvents('move'),
    resizeEvents: getHandleEvents('resize'),
  };
};
