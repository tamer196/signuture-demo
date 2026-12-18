/**
 * A4 layout of the signed sample document: the one source for the HTML preview and the PDF writer
 * (ADR-010). Ported 1:1 from design/sign-document.layout.json (PORT-49).
 *
 * All lengths are mm from the page's top-left corner; font sizes are pt. Every `y` is the TOP of the
 * text box: jsPDF `text(…, { baseline: 'top' })` and CSS `top: calc(y * var(--mm))`.
 */
export const PT_IN_MM = 25.4 / 72;

export type ColorName = 'text' | 'muted' | 'rule' | 'accent' | 'signatureLine';

export const LAYOUT = {
  page: { width: 210, height: 297 },
  margin: { top: 20, right: 22, bottom: 18, left: 22 },
  contentWidth: 166,
  colors: {
    text: '#1C1B18',
    muted: '#5A5650',
    rule: '#DDD8CE',
    accent: '#2847C4',
    signatureLine: '#1C1B18',
  } satisfies Record<ColorName, string>,
  font: {
    family: 'IBM Plex Sans',
    fallback: 'helvetica',
    regular: 'IBMPlexSans-Regular.ttf',
    semibold: 'IBMPlexSans-SemiBold.ttf',
  },
  headerLabel: {
    x: 22,
    y: 20,
    size: 7.5,
    weight: 600,
    color: 'muted',
    letterSpacing: 0.12,
    text: 'SAMPLE DOCUMENT',
  },
  headerRef: { x: 188, y: 20, size: 7.5, weight: 400, color: 'muted', prefix: 'Reference SD-' },
  accentRule: { x: 22, y: 25.5, width: 166, height: 0.6, color: 'accent' },
  title: {
    x: 22,
    y: 32,
    size: 20,
    weight: 600,
    color: 'text',
    text: 'Sample Service Agreement',
  },
  subtitle: {
    x: 22,
    y: 42,
    maxWidth: 166,
    size: 9.5,
    weight: 400,
    color: 'muted',
    lineHeight: 4.6,
    text: 'Between Example Services (the Provider) and the person named below (the Client).',
  },
  body: {
    numberX: 22,
    textX: 29,
    y: 54,
    textMaxWidth: 159,
    size: 10,
    lineHeight: 5,
    paragraphGap: 2.5,
    bottomLimit: 165,
    color: 'text',
  },
  signatureSectionLabel: {
    x: 22,
    y: 172,
    size: 7.5,
    weight: 600,
    color: 'muted',
    letterSpacing: 0.12,
    text: 'SIGNED BY THE CLIENT',
  },
  signatureBox: { x: 22, y: 178, width: 92, height: 32 },
  signatureLine: { x1: 22, x2: 114, y: 210, width: 0.3, color: 'signatureLine' },
  signatureCaption: {
    x: 22,
    y: 212.5,
    size: 7.5,
    weight: 400,
    color: 'muted',
    text: 'Signature of the Client',
  },
  nameLabel: { x: 124, y: 186, size: 7.5, weight: 400, color: 'muted', text: 'Full name' },
  nameValue: {
    x: 124,
    y: 190.5,
    maxWidth: 64,
    size: 11,
    minSize: 9,
    weight: 600,
    color: 'text',
  },
  nameRule: { x1: 124, x2: 188, y: 196.5, width: 0.2, color: 'rule' },
  dateLabel: { x: 124, y: 200.5, size: 7.5, weight: 400, color: 'muted', text: 'Date' },
  dateValue: { x: 124, y: 205, size: 11, weight: 600, color: 'text' },
  dateRule: { x1: 124, x2: 188, y: 210, width: 0.2, color: 'rule' },
  footerRule: { x1: 22, x2: 188, y: 277, width: 0.2, color: 'rule' },
  footerText: {
    x: 105,
    y: 280,
    maxWidth: 166,
    size: 7.5,
    weight: 400,
    color: 'muted',
    text: 'Sample document, generated in your browser by Signature Demo. No data left your device.',
  },
} as const;

/** The six invented clauses: [bold lead word, text]. No real company or legal text. */
export const CLAUSES: readonly (readonly [string, string])[] = [
  [
    'Services.',
    'The Provider agrees to deliver the sample services described in this document to the Client. This agreement exists only to demonstrate an electronic signature flow.',
  ],
  [
    'Term.',
    'This sample agreement starts on the date shown below and ends thirty (30) days later, unless both parties agree in writing to end it sooner.',
  ],
  [
    'Fees.',
    'No fees are payable under this sample agreement. Any amounts shown in a demo are invented.',
  ],
  [
    'Confidentiality.',
    "Each party keeps the other party's non-public information confidential during the term and for one year after it ends.",
  ],
  [
    'No legal effect.',
    'This is a sample document. It creates no rights or obligations and must not be used as a real contract.',
  ],
  ['Signature.', 'By signing below, the Client confirms that the name and date shown are correct.'],
];
