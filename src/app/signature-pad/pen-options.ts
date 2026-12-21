/** Pen colours, pen widths and script styles of the pad (UX Spec §1 and §3). */

export interface PenColor {
  id: 'black' | 'blue' | 'green';
  label: string;
  /** Ink colour; all three are at least 6:1 on the white paper. */
  value: string;
}

export const PEN_COLORS: readonly PenColor[] = [
  { id: 'black', label: 'Black', value: '#111111' },
  { id: 'blue', label: 'Blue', value: '#1D3FBF' },
  { id: 'green', label: 'Green', value: '#0B6B3A' },
];

export interface PenWidth {
  id: 'thin' | 'medium' | 'thick';
  label: string;
  /** signature_pad minWidth / maxWidth, in CSS px. */
  min: number;
  max: number;
  /** Height of the line sample in the picker, in px. */
  sample: number;
}

export const PEN_WIDTHS: readonly PenWidth[] = [
  { id: 'thin', label: 'Thin', min: 0.5, max: 1.5, sample: 2 },
  { id: 'medium', label: 'Medium', min: 1, max: 2.5, sample: 3 },
  { id: 'thick', label: 'Thick', min: 2, max: 4.5, sample: 5 },
];

export interface ScriptStyle {
  id: 'flowing' | 'formal' | 'handwritten';
  label: string;
  /** Family name exactly as the self-hosted @fontsource CSS declares it (also used on the canvas). */
  family: string;
}

export const SCRIPT_STYLES: readonly ScriptStyle[] = [
  { id: 'flowing', label: 'Flowing', family: 'Dancing Script Variable' },
  { id: 'formal', label: 'Formal', family: 'Great Vibes' },
  { id: 'handwritten', label: 'Handwritten', family: 'Caveat Variable' },
];

export type PenColorId = PenColor['id'];
export type PenWidthId = PenWidth['id'];
export type ScriptStyleId = ScriptStyle['id'];

export const DEFAULT_PEN_COLOR: PenColorId = 'black';
export const DEFAULT_PEN_WIDTH: PenWidthId = 'medium';
export const DEFAULT_SCRIPT_STYLE: ScriptStyleId = 'flowing';
export const TYPED_NAME_MAX_LENGTH = 60;

export const penColor = (id: PenColorId): PenColor => PEN_COLORS.find((c) => c.id === id)!;
export const penWidth = (id: PenWidthId): PenWidth => PEN_WIDTHS.find((w) => w.id === id)!;
export const scriptStyle = (id: ScriptStyleId): ScriptStyle =>
  SCRIPT_STYLES.find((s) => s.id === id)!;
