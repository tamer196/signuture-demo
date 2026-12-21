import type { PointGroup } from 'signature_pad';

/**
 * Strokes are kept in a fixed "reference" space, independent of the pad's size on screen. When the
 * window is resized or the phone rotates, they are drawn again through a view that fits the
 * reference space into the new canvas, so the signature is kept and scaled, never erased
 * (UX Spec §3 "Resize / rotate"). Widths scale with the drawing.
 */
export const REFERENCE_WIDTH = 600;
export const REFERENCE_HEIGHT = 200;

export interface PadView {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** The view that fits the reference space, centred, into a canvas of `width` × `height` CSS px. */
export function viewFor(width: number, height: number): PadView {
  const scale = Math.min(width / REFERENCE_WIDTH, height / REFERENCE_HEIGHT);
  return {
    scale,
    offsetX: (width - REFERENCE_WIDTH * scale) / 2,
    offsetY: (height - REFERENCE_HEIGHT * scale) / 2,
  };
}

function mapGroup(
  group: PointGroup,
  point: (x: number, y: number) => { x: number; y: number },
  size: (value: number) => number,
): PointGroup {
  return {
    ...group,
    dotSize: size(group.dotSize),
    minWidth: size(group.minWidth),
    maxWidth: size(group.maxWidth),
    points: group.points.map((p) => ({ ...p, ...point(p.x, p.y) })),
  };
}

/** Strokes drawn on a canvas seen through `view` → reference space. */
export function toReference(groups: readonly PointGroup[], view: PadView): PointGroup[] {
  return groups.map((g) =>
    mapGroup(
      g,
      (x, y) => ({ x: (x - view.offsetX) / view.scale, y: (y - view.offsetY) / view.scale }),
      (v) => v / view.scale,
    ),
  );
}

/** Strokes in reference space → canvas coordinates as seen through `view`. */
export function fromReference(groups: readonly PointGroup[], view: PadView): PointGroup[] {
  return groups.map((g) =>
    mapGroup(
      g,
      (x, y) => ({ x: x * view.scale + view.offsetX, y: y * view.scale + view.offsetY }),
      (v) => v * view.scale,
    ),
  );
}
