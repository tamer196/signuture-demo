import type { jsPDF } from 'jspdf';
import { ColorName, LAYOUT, CLAUSES, PT_IN_MM } from './sign-document.layout';
import { formatLongDate, referenceNumber } from './sign-document.logic';

/** A signature image whose transparent edges are already trimmed (see signature-image.ts). */
export interface SignatureImage {
  dataUrl: string;
  /** Pixel size of the trimmed image; only the aspect ratio matters. */
  width: number;
  height: number;
}

export interface SignedDocumentData {
  name: string;
  /** yyyy-MM-dd */
  date: string;
  signature: SignatureImage;
  /** Locale for the long date; defaults to the browser's. */
  locale?: string | string[];
}

/** Base64 of the two TTF files, or null to fall back to the built-in Helvetica. */
export interface PdfFonts {
  regular: string;
  semibold: string;
}

type Weight = 400 | 600;

const FAMILY = LAYOUT.font.family;

/** The measure/draw primitive pair shared by the writer and its tests. */
interface Fonts {
  family: string;
  style: (weight: Weight) => string;
}

function registerFonts(doc: jsPDF, fonts: PdfFonts | null): Fonts {
  if (!fonts) {
    return { family: LAYOUT.font.fallback, style: (w) => (w === 600 ? 'bold' : 'normal') };
  }
  doc.addFileToVFS(LAYOUT.font.regular, fonts.regular);
  doc.addFont(LAYOUT.font.regular, FAMILY, 'normal');
  doc.addFileToVFS(LAYOUT.font.semibold, fonts.semibold);
  doc.addFont(LAYOUT.font.semibold, FAMILY, 'bold');
  return { family: FAMILY, style: (w) => (w === 600 ? 'bold' : 'normal') };
}

function setColor(doc: jsPDF, kind: 'text' | 'draw' | 'fill', color: ColorName): void {
  const hex = LAYOUT.colors[color];
  if (kind === 'text') {
    doc.setTextColor(hex);
  } else if (kind === 'draw') {
    doc.setDrawColor(hex);
  } else {
    doc.setFillColor(hex);
  }
}

/** One drawn run of text on a body line. */
interface Run {
  text: string;
  weight: Weight;
}
export interface BodyLine {
  number?: string;
  runs: Run[];
  /** Top of the line, mm. */
  y: number;
}

/**
 * Wraps the numbered clauses into lines (greedy, by measured width). The bold lead word starts the
 * first line of each clause. `measure` returns the width in mm of a run at the body size.
 */
export function layoutBody(measure: (text: string, weight: Weight) => number): BodyLine[] {
  const { body } = LAYOUT;
  const lines: BodyLine[] = [];
  let y: number = body.y;
  CLAUSES.forEach(([lead, text], index) => {
    const words = text.split(' ');
    let current: Run[] = [{ text: lead, weight: 600 }];
    let used = measure(lead, 600);
    let first = true;
    let line = '';
    const flush = (): void => {
      if (line !== '') {
        current.push({ text: first ? ` ${line}` : line, weight: 400 });
      }
      lines.push({ number: first ? `${index + 1}.` : undefined, runs: current, y });
      y += body.lineHeight;
      current = [];
      used = 0;
      line = '';
      first = false;
    };
    for (const word of words) {
      const candidate = line === '' ? word : `${line} ${word}`;
      const lead400 = first ? ` ${candidate}` : candidate;
      if (used + measure(lead400, 400) > body.textMaxWidth && line !== '') {
        flush();
        line = word;
      } else {
        line = candidate;
      }
    }
    flush();
    y += body.paragraphGap;
  });
  return lines;
}

/** Shortens `text` with an ellipsis until `measure` says it fits `maxWidth`. */
export function truncateToWidth(
  text: string,
  maxWidth: number,
  measure: (t: string) => number,
): string {
  if (measure(text) <= maxWidth) {
    return text;
  }
  let out = text;
  while (out.length > 1 && measure(`${out}…`) > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trimEnd()}…`;
}

/** Draws the signed document on `doc` (A4 portrait, mm). Pure drawing: no I/O, so it runs in Node. */
export function writeSignedDocument(
  doc: jsPDF,
  data: SignedDocumentData,
  fonts: PdfFonts | null,
): void {
  const f = registerFonts(doc, fonts);
  const L = LAYOUT;

  const font = (size: number, weight: Weight, color: ColorName): void => {
    doc.setFont(f.family, f.style(weight));
    doc.setFontSize(size);
    setColor(doc, 'text', color);
  };
  const text = (
    value: string,
    x: number,
    y: number,
    opts: { align?: 'left' | 'center' | 'right'; charSpace?: number } = {},
  ): void => {
    doc.text(value, x, y, { baseline: 'top', ...opts });
  };
  const hline = (x1: number, x2: number, y: number, width: number, color: ColorName): void => {
    setColor(doc, 'draw', color);
    doc.setLineWidth(width);
    doc.line(x1, y, x2, y);
  };

  // Header
  font(L.headerLabel.size, 600, L.headerLabel.color);
  text(L.headerLabel.text, L.headerLabel.x, L.headerLabel.y, {
    charSpace: L.headerLabel.letterSpacing * L.headerLabel.size * PT_IN_MM,
  });
  font(L.headerRef.size, 400, L.headerRef.color);
  text(`${L.headerRef.prefix}${referenceNumber(data.date)}`, L.headerRef.x, L.headerRef.y, {
    align: 'right',
  });
  setColor(doc, 'fill', L.accentRule.color);
  doc.rect(L.accentRule.x, L.accentRule.y, L.accentRule.width, L.accentRule.height, 'F');

  // Title and subtitle
  font(L.title.size, 600, L.title.color);
  text(L.title.text, L.title.x, L.title.y);
  font(L.subtitle.size, 400, L.subtitle.color);
  const subtitle = doc.splitTextToSize(L.subtitle.text, L.subtitle.maxWidth) as string[];
  subtitle.forEach((line, i) => text(line, L.subtitle.x, L.subtitle.y + i * L.subtitle.lineHeight));

  // Body: six numbered clauses
  const measure = (value: string, weight: Weight): number => {
    doc.setFont(f.family, f.style(weight));
    doc.setFontSize(L.body.size);
    return doc.getTextWidth(value);
  };
  for (const line of layoutBody(measure)) {
    if (line.number) {
      font(L.body.size, 600, L.body.color);
      text(line.number, L.body.numberX, line.y);
    }
    let x: number = L.body.textX;
    for (const run of line.runs) {
      font(L.body.size, run.weight, L.body.color);
      text(run.text, x, line.y);
      x += doc.getTextWidth(run.text);
    }
  }

  // Signature block
  font(L.signatureSectionLabel.size, 600, L.signatureSectionLabel.color);
  text(L.signatureSectionLabel.text, L.signatureSectionLabel.x, L.signatureSectionLabel.y, {
    charSpace: L.signatureSectionLabel.letterSpacing * L.signatureSectionLabel.size * PT_IN_MM,
  });
  const box = L.signatureBox;
  const scale = Math.min(box.width / data.signature.width, box.height / data.signature.height);
  const w = data.signature.width * scale;
  const h = data.signature.height * scale;
  // contain, anchored bottom-left: the image's bottom sits on the signature line
  doc.addImage(data.signature.dataUrl, 'PNG', box.x, box.y + box.height - h, w, h);
  hline(
    L.signatureLine.x1,
    L.signatureLine.x2,
    L.signatureLine.y,
    L.signatureLine.width,
    'signatureLine',
  );
  font(L.signatureCaption.size, 400, L.signatureCaption.color);
  text(L.signatureCaption.text, L.signatureCaption.x, L.signatureCaption.y);

  // Name and date
  font(L.nameLabel.size, 400, L.nameLabel.color);
  text(L.nameLabel.text, L.nameLabel.x, L.nameLabel.y);
  const nv = L.nameValue;
  let nameSize: number = nv.size;
  const fits = (size: number, value: string): number => {
    doc.setFont(f.family, f.style(nv.weight));
    doc.setFontSize(size);
    return doc.getTextWidth(value);
  };
  while (nameSize > nv.minSize && fits(nameSize, data.name) > nv.maxWidth) {
    nameSize = Math.max(nv.minSize, nameSize - 0.5);
  }
  const name = truncateToWidth(data.name, nv.maxWidth, (t) => fits(nameSize, t));
  font(nameSize, nv.weight, nv.color);
  text(name, nv.x, nv.y);
  hline(L.nameRule.x1, L.nameRule.x2, L.nameRule.y, L.nameRule.width, L.nameRule.color);
  font(L.dateLabel.size, 400, L.dateLabel.color);
  text(L.dateLabel.text, L.dateLabel.x, L.dateLabel.y);
  font(L.dateValue.size, 600, L.dateValue.color);
  text(formatLongDate(data.date, data.locale), L.dateValue.x, L.dateValue.y);
  hline(L.dateRule.x1, L.dateRule.x2, L.dateRule.y, L.dateRule.width, L.dateRule.color);

  // Footer
  hline(L.footerRule.x1, L.footerRule.x2, L.footerRule.y, L.footerRule.width, L.footerRule.color);
  font(L.footerText.size, 400, L.footerText.color);
  text(L.footerText.text, L.footerText.x, L.footerText.y, { align: 'center' });
}
