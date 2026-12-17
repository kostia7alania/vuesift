export type Point = { left: number; top: number };
export type Size = { width: number; height: number };
export type Layout = Point & Size;
export const viewportMargin = 12;

export const getPageWidgetWidth = (width: number, viewportWidth: number) => {
  const maxWidth = Math.max(
    0,
    Math.min(640, viewportWidth - viewportMargin * 2),
  );
  return Math.min(Math.max(240, width), maxWidth);
};

export const getPageWidgetPosition = (
  layout: Layout,
  viewport: Size,
): Point => ({
  left: Math.max(
    viewportMargin,
    Math.min(layout.left, viewport.width - viewportMargin - layout.width),
  ),
  top: Math.max(
    viewportMargin,
    Math.min(layout.top, viewport.height - viewportMargin - layout.height),
  ),
});

export const getResizedPageWidget = (
  layout: Layout,
  deltaX: number,
  viewport: Size,
) => {
  const width = getPageWidgetWidth(layout.width - deltaX, viewport.width);
  return {
    width,
    ...getPageWidgetPosition(
      {
        left: layout.left + layout.width - width,
        top: layout.top,
        width,
        height: layout.height,
      },
      viewport,
    ),
  };
};
