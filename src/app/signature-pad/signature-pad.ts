import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import SignaturePad from 'signature_pad';
import { SignatureStore } from '../core/signature.store';

/**
 * The drawing pad. Draw, clear and save (toDataURL) only; pen options, undo/redo,
 * typed signatures and file exports arrive with PORT-21.
 *
 * The strokes are mirrored to the in-memory SignatureStore, so a signature made on the pad page is
 * carried to the sign-a-document flow (UX Spec §2). Nothing is written to browser storage.
 */
@Component({
  selector: 'app-signature-pad',
  templateUrl: './signature-pad.html',
  styleUrl: './signature-pad.scss',
})
export class SignaturePadComponent implements AfterViewInit, OnDestroy {
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly padBox = viewChild.required<ElementRef<HTMLElement>>('padBox');
  private readonly store = inject(SignatureStore);
  private pad?: SignaturePad;
  private resizeObserver?: ResizeObserver;

  /** Embedded in the sign flow: no save button and no result image (the flow uses the signature). */
  readonly embedded = input(false);
  /** Draws the pad with the error border (the flow sets it while the signature is missing). */
  readonly invalid = input(false);

  /** True when a signature made on the pad page was loaded into the pad (UX Spec §4.2). */
  protected readonly loadedFromPad = signal(false);
  /** True once the user has drawn something. */
  protected readonly hasDrawing = signal(false);
  /** Set after a save attempt: true when saving found an empty pad. */
  protected readonly signatureNeeded = signal<boolean | undefined>(undefined);
  protected readonly signatureImg = signal('');

  ngAfterViewInit(): void {
    const canvas = this.canvasRef().nativeElement;
    this.pad = new SignaturePad(canvas, { minWidth: 1, maxWidth: 2.5 });
    this.pad.addEventListener('endStroke', () => {
      const pad = this.pad;
      if (!pad) {
        return;
      }
      this.hasDrawing.set(!pad.isEmpty());
      this.loadedFromPad.set(false);
      this.store.set(pad.toData());
    });
    this.resizeCanvas();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
      this.resizeObserver.observe(canvas);
    }
    const carried = this.store.strokes();
    if (carried.length > 0) {
      this.pad.fromData(carried);
      this.hasDrawing.set(true);
      this.loadedFromPad.set(this.embedded());
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.pad?.off();
  }

  /** The signature as a transparent PNG data URL, or null when the pad is empty. */
  toDataUrl(): string | null {
    return !this.pad || this.pad.isEmpty() ? null : this.pad.toDataURL('image/png');
  }

  /** Moves keyboard focus to the pad (target of the "add your signature" error link). */
  focusPad(): void {
    this.padBox().nativeElement.focus();
  }

  clearPad(): void {
    this.pad?.clear();
    this.store.clear();
    this.hasDrawing.set(false);
    this.loadedFromPad.set(false);
    this.signatureNeeded.set(undefined);
    this.signatureImg.set('');
  }

  protected savePad(): void {
    if (!this.pad || this.pad.isEmpty()) {
      this.signatureNeeded.set(true);
      this.signatureImg.set('');
      return;
    }
    this.signatureNeeded.set(false);
    this.signatureImg.set(this.pad.toDataURL());
  }

  /** Keeps the canvas sharp on high-DPI screens and keeps the drawing when the size changes. */
  private resizeCanvas(): void {
    const pad = this.pad;
    if (!pad) {
      return;
    }
    const canvas = this.canvasRef().nativeElement;
    const width = canvas.offsetWidth;
    const height = canvas.offsetHeight;
    if (width === 0 || height === 0) {
      return;
    }
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    if (
      canvas.width === Math.round(width * ratio) &&
      canvas.height === Math.round(height * ratio)
    ) {
      return;
    }
    const data = pad.toData();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.getContext('2d')?.scale(ratio, ratio);
    pad.clear();
    pad.fromData(data);
  }
}
