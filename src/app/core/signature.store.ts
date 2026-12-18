import { Injectable, computed, signal } from '@angular/core';
import type { PointGroup } from 'signature_pad';

/**
 * The drawn signature, kept in memory so the pad page can hand it to the sign flow (UX Spec §2).
 * Never written to any browser storage (SEC-10): a reload clears it.
 */
@Injectable({ providedIn: 'root' })
export class SignatureStore {
  private readonly _strokes = signal<PointGroup[]>([]);

  readonly strokes = this._strokes.asReadonly();
  readonly hasSignature = computed(() => this._strokes().length > 0);

  set(strokes: PointGroup[]): void {
    this._strokes.set(strokes);
  }

  clear(): void {
    this._strokes.set([]);
  }
}
