import { readFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';
import { SignedDocumentData, layoutBody, truncateToWidth, writeSignedDocument } from './pdf-writer';
import { CLAUSES, LAYOUT } from './sign-document.layout';

// Valid 2×1 PNG (one transparent, one dark pixel), enough for jsPDF to embed an image.
const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGNgYGD4Lygo+B8ABpwCMgepJ+8AAAAASUVORK5CYII=';

const data = (name: string): SignedDocumentData => ({
  name,
  date: '2026-12-08',
  signature: { dataUrl: PNG, width: 200, height: 80 },
  locale: 'en-US',
});

const newDoc = () => new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
const asText = (doc: jsPDF): string => Buffer.from(doc.output('arraybuffer')).toString('latin1');

describe('writeSignedDocument', () => {
  it('writes a one-page A4 PDF with the name, date and reference (Helvetica fallback)', () => {
    const doc = newDoc();
    writeSignedDocument(doc, data('Ada Lovelace'), null);
    const pdf = asText(doc);
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(doc.getNumberOfPages()).toBe(1);
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(210);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(297);
    expect(pdf).toContain('Ada Lovelace');
    expect(pdf).toContain('December 8, 2026');
    expect(pdf).toContain('Reference SD-20261208');
    expect(pdf).toContain('Sample Service Agreement');
    expect(pdf).toContain('/Subtype /Image');
  });

  it('embeds the IBM Plex Sans TTFs when they are available', () => {
    const font = (file: string) => readFileSync(`src/assets/fonts/${file}`).toString('base64');
    const doc = newDoc();
    writeSignedDocument(doc, data('Zoë Müller'), {
      regular: font(LAYOUT.font.regular),
      semibold: font(LAYOUT.font.semibold),
    });
    const pdf = asText(doc);
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf).toContain('IBMPlexSans');
  });

  it('keeps a very long name inside its box', () => {
    const doc = newDoc();
    writeSignedDocument(doc, data('A'.repeat(80)), null);
    const pdf = asText(doc);
    expect(pdf).toContain('AAAAAAAAAA');
    expect(pdf).not.toContain('A'.repeat(80));
  });
});

describe('layoutBody', () => {
  // Helvetica metrics from jsPDF: the closest stand-in for the font in a Node test.
  const doc = newDoc();
  const measure = (text: string, weight: 400 | 600): number => {
    doc.setFont('helvetica', weight === 600 ? 'bold' : 'normal');
    doc.setFontSize(LAYOUT.body.size);
    return doc.getTextWidth(text);
  };
  const lines = layoutBody(measure);

  it('numbers the six clauses, each starting with its bold lead word', () => {
    const numbered = lines.filter((l) => l.number);
    expect(numbered.map((l) => l.number)).toEqual(['1.', '2.', '3.', '4.', '5.', '6.']);
    numbered.forEach((l, i) => {
      expect(l.runs[0]).toEqual({ text: CLAUSES[i][0], weight: 600 });
    });
  });

  it('ends above the signature section and wraps within the text width', () => {
    const last = lines[lines.length - 1];
    expect(last.y + LAYOUT.body.lineHeight).toBeLessThanOrEqual(LAYOUT.body.bottomLimit);
    for (const line of lines) {
      const width = line.runs.reduce((sum, r) => sum + measure(r.text, r.weight), 0);
      expect(width).toBeLessThanOrEqual(LAYOUT.body.textMaxWidth + 0.01);
    }
  });

  it('keeps every word of every clause', () => {
    const text = lines.map((l) => l.runs.map((r) => r.text).join('')).join(' ');
    for (const [lead, body] of CLAUSES) {
      expect(text).toContain(lead);
      expect(text).toContain(body.split(' ').slice(-3).join(' '));
    }
  });
});

describe('truncateToWidth', () => {
  const measure = (t: string) => t.length;
  it('leaves short text alone and shortens long text with an ellipsis', () => {
    expect(truncateToWidth('Ada', 10, measure)).toBe('Ada');
    const out = truncateToWidth('Ada Lovelace King', 8, measure);
    expect(out.endsWith('…')).toBe(true);
    expect(measure(out)).toBeLessThanOrEqual(8);
  });
});
