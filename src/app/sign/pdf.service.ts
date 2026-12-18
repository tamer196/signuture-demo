import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { PdfFonts, SignedDocumentData, writeSignedDocument } from './pdf-writer';
import { LAYOUT } from './sign-document.layout';
import { PDF_FILE_NAME } from './sign-document.logic';

/** Creates and downloads the signed PDF. jsPDF is loaded only when the user asks for it (ADR-010). */
@Injectable({ providedIn: 'root' })
export class PdfService {
  private readonly document = inject(DOCUMENT);

  /** Builds the PDF and saves it as signed-sample-document.pdf. Rejects when it cannot be created. */
  async download(data: SignedDocumentData): Promise<void> {
    const [{ jsPDF }, fonts] = await Promise.all([import('jspdf'), this.loadFonts()]);
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    writeSignedDocument(doc, data, fonts);
    doc.save(PDF_FILE_NAME);
  }

  /** Same-origin TTFs; a failure silently falls back to Helvetica (System Design §8). */
  private async loadFonts(): Promise<PdfFonts | null> {
    try {
      const [regular, semibold] = await Promise.all([
        this.fetchBase64(LAYOUT.font.regular),
        this.fetchBase64(LAYOUT.font.semibold),
      ]);
      return { regular, semibold };
    } catch {
      return null;
    }
  }

  private async fetchBase64(file: string): Promise<string> {
    const response = await fetch(new URL(`assets/fonts/${file}`, this.document.baseURI));
    if (!response.ok) {
      throw new Error(`Font ${file} failed to load (${response.status})`);
    }
    return bytesToBase64(new Uint8Array(await response.arrayBuffer()));
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
