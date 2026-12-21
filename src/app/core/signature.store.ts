import { Injectable, computed, signal } from '@angular/core';
import type { PointGroup } from 'signature_pad';
import {
  DEFAULT_PEN_COLOR,
  DEFAULT_PEN_WIDTH,
  DEFAULT_SCRIPT_STYLE,
  PenColorId,
  PenWidthId,
  ScriptStyleId,
} from '../signature-pad/pen-options';

export type PadMode = 'draw' | 'type';

/**
 * The state of the signature pad, kept in memory so the pad page can hand it to the sign flow
 * (UX Spec §2): the strokes (in reference space, see stroke-transform), the typed name, the mode
 * and the pen. Never written to any browser storage (SEC-10): a reload clears it.
 */
@Injectable({ providedIn: 'root' })
export class SignatureStore {
  private readonly _strokes = signal<PointGroup[]>([]);

  readonly strokes = this._strokes.asReadonly();
  readonly mode = signal<PadMode>('draw');
  readonly typedName = signal('');
  readonly typedStyle = signal<ScriptStyleId>(DEFAULT_SCRIPT_STYLE);
  readonly penColor = signal<PenColorId>(DEFAULT_PEN_COLOR);
  readonly penWidth = signal<PenWidthId>(DEFAULT_PEN_WIDTH);

  /** True when the pad, in its current mode, holds a signature. */
  readonly hasSignature = computed(() =>
    this.mode() === 'draw' ? this._strokes().length > 0 : this.typedName().trim().length > 0,
  );

  set(strokes: PointGroup[]): void {
    this._strokes.set(strokes);
  }

  /** Forgets the drawing and the typed name (the pen and the mode stay as the user left them). */
  clear(): void {
    this._strokes.set([]);
    this.typedName.set('');
  }
}
