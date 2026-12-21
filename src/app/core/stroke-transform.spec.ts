import type { PointGroup } from 'signature_pad';
import {
  fromReference,
  REFERENCE_HEIGHT,
  REFERENCE_WIDTH,
  toReference,
  viewFor,
} from './stroke-transform';

const stroke: PointGroup = {
  dotSize: 0,
  minWidth: 1,
  maxWidth: 2.5,
  penColor: '#1D3FBF',
  velocityFilterWeight: 0.7,
  compositeOperation: 'source-over',
  points: [
    { x: 100, y: 60, pressure: 0.5, time: 1 },
    { x: 200, y: 90, pressure: 0.5, time: 2 },
  ],
};

describe('stroke transform', () => {
  it('fits the reference space into a wider canvas without cropping, centred', () => {
    const view = viewFor(REFERENCE_WIDTH * 2, REFERENCE_HEIGHT);
    expect(view.scale).toBe(1);
    expect(view.offsetX).toBe(REFERENCE_WIDTH / 2);
    expect(view.offsetY).toBe(0);
  });

  it('scales to the limiting side on a narrow phone canvas', () => {
    const view = viewFor(REFERENCE_WIDTH / 2, REFERENCE_HEIGHT);
    expect(view.scale).toBe(0.5);
    expect(view.offsetY).toBe(REFERENCE_HEIGHT / 4);
  });

  it('keeps a drawing when the pad is resized: round trip through two sizes', () => {
    const phone = viewFor(360, 180);
    const desktop = viewFor(960, 288);
    const drawnOnPhone = fromReference([stroke], phone);
    const reference = toReference(drawnOnPhone, phone);
    expect(reference[0].points[1].x).toBeCloseTo(200);
    expect(reference[0].points[1].y).toBeCloseTo(90);
    const onDesktop = fromReference(reference, desktop);
    expect(onDesktop[0].points[0].x).toBeCloseTo(100 * desktop.scale + desktop.offsetX);
    expect(onDesktop).toHaveLength(1);
  });

  it('scales the pen widths with the drawing and keeps colour and timing', () => {
    const view = viewFor(REFERENCE_WIDTH * 2, REFERENCE_HEIGHT * 2);
    const [scaled] = fromReference([stroke], view);
    expect(scaled.minWidth).toBe(2);
    expect(scaled.maxWidth).toBe(5);
    expect(scaled.penColor).toBe('#1D3FBF');
    expect(scaled.points[1].time).toBe(2);
  });

  it('does not mutate its input', () => {
    const copy = structuredClone(stroke);
    fromReference([stroke], viewFor(300, 100));
    expect(stroke).toEqual(copy);
  });
});
