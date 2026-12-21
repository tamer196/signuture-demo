/** Draws a typed name as a signature (UX Spec §3 "Type mode"): the name sits on the pad's baseline. */

export interface TypedSignature {
  name: string;
  family: string;
  color: string;
  /** Canvas size in CSS px (the context is already scaled for the device pixel ratio). */
  width: number;
  height: number;
}

/** Same geometry as the pad guide in signature-pad.scss: baseline at 72%, text starting at 8%. */
const BASELINE = 0.72;
const LEFT = 0.08;
const RIGHT = 0.06;
const MAX_SIZE_PX = 64;
const MAX_SIZE_RATIO = 0.34;

/** The CSS font shorthand used to measure and draw (and to ask the browser to load the font). */
export function fontFor(family: string, sizePx: number): string {
  return `${sizePx}px "${family}", cursive`;
}

/** Waits for the self-hosted font file of the characters in `name`; resolves quietly when it can't. */
export async function loadScriptFont(family: string, name: string): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) {
    return;
  }
  try {
    await document.fonts.load(fontFor(family, 48), name || 'A');
  } catch {
    // Falls back to the generic cursive font; the signature is still drawn.
  }
}

/** The font size that makes `name` fit the pad: large when short, smaller when long. */
export function fittingFontSize(
  measure: (sizePx: number) => number,
  width: number,
  height: number,
): number {
  const available = width * (1 - LEFT - RIGHT);
  const largest = Math.min(MAX_SIZE_PX, height * MAX_SIZE_RATIO);
  const at = measure(largest);
  return at <= available || at === 0 ? largest : (largest * available) / at;
}

/** Clears the canvas and draws the typed name on it. Call `loadScriptFont` first. */
export function drawTypedSignature(ctx: CanvasRenderingContext2D, typed: TypedSignature): void {
  ctx.clearRect(0, 0, typed.width, typed.height);
  const name = typed.name.trim();
  if (!name) {
    return;
  }
  const size = fittingFontSize(
    (px) => {
      ctx.font = fontFor(typed.family, px);
      return ctx.measureText(name).width;
    },
    typed.width,
    typed.height,
  );
  ctx.font = fontFor(typed.family, size);
  ctx.fillStyle = typed.color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText(name, typed.width * LEFT, typed.height * BASELINE);
}
