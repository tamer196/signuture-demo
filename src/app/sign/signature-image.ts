import { SignatureImage } from './pdf-writer';

/** Bounding box (in pixels) of the non-transparent pixels of RGBA `data`, or null when all clear. */
export function opaqueBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): { x: number; y: number; width: number; height: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The signature image could not be read.'));
    img.src = src;
  });
}

/** Trims the transparent edges of a PNG data URL so the signature fits its box tightly. */
export async function trimSignature(dataUrl: string): Promise<SignatureImage> {
  const img = await loadImage(dataUrl);
  const source = document.createElement('canvas');
  source.width = img.naturalWidth;
  source.height = img.naturalHeight;
  const sctx = source.getContext('2d', { willReadFrequently: true });
  if (!sctx) {
    return { dataUrl, width: img.naturalWidth, height: img.naturalHeight };
  }
  sctx.drawImage(img, 0, 0);
  const bounds = opaqueBounds(
    sctx.getImageData(0, 0, source.width, source.height).data,
    source.width,
    source.height,
  );
  if (!bounds) {
    return { dataUrl, width: img.naturalWidth, height: img.naturalHeight };
  }
  const out = document.createElement('canvas');
  out.width = bounds.width;
  out.height = bounds.height;
  out
    .getContext('2d')
    ?.drawImage(
      source,
      bounds.x,
      bounds.y,
      bounds.width,
      bounds.height,
      0,
      0,
      bounds.width,
      bounds.height,
    );
  return { dataUrl: out.toDataURL('image/png'), width: bounds.width, height: bounds.height };
}
