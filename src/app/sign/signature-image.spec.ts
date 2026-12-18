import { opaqueBounds } from './signature-image';

function rgba(width: number, height: number, opaque: [number, number][]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y] of opaque) {
    data[(y * width + x) * 4 + 3] = 255;
  }
  return data;
}

describe('opaqueBounds', () => {
  it('returns the box around the non-transparent pixels', () => {
    const data = rgba(10, 8, [
      [2, 3],
      [6, 5],
    ]);
    expect(opaqueBounds(data, 10, 8)).toEqual({ x: 2, y: 3, width: 5, height: 3 });
  });

  it('returns null for a fully transparent image', () => {
    expect(opaqueBounds(rgba(4, 4, []), 4, 4)).toBeNull();
  });

  it('treats a faint pixel as part of the signature', () => {
    const data = rgba(3, 3, []);
    data[(1 * 3 + 1) * 4 + 3] = 1;
    expect(opaqueBounds(data, 3, 3)).toEqual({ x: 1, y: 1, width: 1, height: 1 });
  });
});
