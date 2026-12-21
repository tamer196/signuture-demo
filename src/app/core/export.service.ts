import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { loadImage } from '../sign/signature-image';

export type ExportFormat = 'png' | 'jpeg' | 'svg';

export const EXPORT_FILE_NAMES: Record<ExportFormat, string> = {
  png: 'signature.png',
  jpeg: 'signature.jpg',
  svg: 'signature.svg',
};

/** What the pad offers for export. Both return null when there is no signature. */
export interface SignatureSource {
  /** The signature as a transparent PNG data URL. */
  toPng(): Promise<string | null>;
  /** The signature as SVG markup (transparent). */
  toSvg(): Promise<string | null>;
}

/** The PNG redrawn on opaque white: JPEG has no transparency. */
export async function pngToJpegDataUrl(png: string, quality = 0.92): Promise<string> {
  const img = await loadImage(png);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is not available.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL('image/jpeg', quality);
}

/** A typed signature is an image, so its SVG is the transparent PNG wrapped in an SVG. */
export function wrapPngInSvg(png: string, width: number, height: number): string {
  const w = Math.round(width);
  const h = Math.round(height);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
    `width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<image x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" href="${png}"/></svg>`
  );
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Downloads and copies the signature (FR-42). Everything is built in the browser from data URLs:
 * no request is made and nothing is stored (CSP `connect-src 'self'` would block a fetch of a data URL anyway).
 */
@Injectable({ providedIn: 'root' })
export class ExportService {
  private readonly document = inject(DOCUMENT);

  /** Starts the download and returns the file name; null when the pad is empty. */
  async download(source: SignatureSource, format: ExportFormat): Promise<string | null> {
    const href = await this.href(source, format);
    if (!href) {
      return null;
    }
    const link = this.document.createElement('a');
    link.href = href;
    link.download = EXPORT_FILE_NAMES[format];
    link.rel = 'noopener';
    link.hidden = true;
    this.document.body.appendChild(link);
    link.click();
    link.remove();
    return EXPORT_FILE_NAMES[format];
  }

  /** Copies the PNG data URL to the clipboard. Returns false when there is no signature; throws when the browser blocks it. */
  async copyDataUrl(source: SignatureSource): Promise<boolean> {
    const png = await source.toPng();
    if (!png) {
      return false;
    }
    await navigator.clipboard.writeText(png);
    return true;
  }

  private async href(source: SignatureSource, format: ExportFormat): Promise<string | null> {
    if (format === 'svg') {
      const svg = await source.toSvg();
      return svg ? svgToDataUrl(svg) : null;
    }
    const png = await source.toPng();
    if (!png) {
      return null;
    }
    return format === 'jpeg' ? pngToJpegDataUrl(png) : png;
  }
}
