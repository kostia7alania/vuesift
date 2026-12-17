import {
  useDraggable,
  useEventListener,
  useResizeObserver,
} from '@vueuse/core';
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
  moveHandle: Readonly<Ref<HTMLElement | null>>,
  resizeHandle: Readonly<Ref<HTMLElement | null>>,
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

  const applyOffset = (
    mode: PageWidgetGesture,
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

  const useHandle = (
    mode: PageWidgetGesture,
    handle: Readonly<Ref<HTMLElement | null>>,
  ) => {
    let captured: { element: HTMLElement; pointerId: number } | undefined;
    let startLayout: Layout;
    let previousScreen: Point;

    const release = () => {
      if (!captured) return;
      const { element, pointerId } = captured;
      captured = undefined;
      if (element.hasPointerCapture(pointerId))
        element.releasePointerCapture(pointerId);
    };

    useDraggable(panel, {
      handle,
      draggingElement: handle,
      axis: mode === 'resize' ? 'x' : 'both',
      preventDefault: true,
      disabled: () => !panel.value || !handle.value,
      onStart(_, event) {
        if (!event.isPrimary || !panel.value || !handle.value) return false;
        release();
        const element = handle.value;
        element.setPointerCapture(event.pointerId);
        captured = { element, pointerId: event.pointerId };
        startLayout = panel.value.getBoundingClientRect();
        previousScreen = { left: event.screenX, top: event.screenY };
      },
      onMove({ x, y }, event) {
        if (captured?.pointerId !== event.pointerId) return;
        if (layoutDriver) {
          // The iframe follows the cursor, so its client coordinates shift during a drag.
          const current = { left: event.screenX, top: event.screenY };
          layoutDriver.offset(mode, {
            left: current.left - previousScreen.left,
            top: mode === 'move' ? current.top - previousScreen.top : 0,
          });
          previousScreen = current;
          return;
        }
        applyOffset(mode, startLayout, {
          left: x - startLayout.left,
          top: mode === 'move' ? y - startLayout.top : 0,
        });
      },
      onEnd: release,
    });
    useEventListener(handle, 'lostpointercapture', (event) => {
      if (captured?.pointerId === event.pointerId) release();
    });
    watch([panel, handle], release, { flush: 'sync' });
    onScopeDispose(release);

    return (event: KeyboardEvent) => {
      const offset = getArrowOffset(event.key);
      if (!panel.value || !offset || (mode === 'resize' && !offset.left))
        return;
      event.preventDefault();
      applyOffset(mode, panel.value.getBoundingClientRect(), offset);
    };
  };

  useResizeObserver(panel, keepInViewport);
  useEventListener(window, 'resize', updateViewport);

  return {
    width,
    moveWithKeyboard: useHandle('move', moveHandle),
    resizeWithKeyboard: useHandle('resize', resizeHandle),
  };
};
