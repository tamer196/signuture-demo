import { AfterViewInit, Component, ElementRef, OnDestroy, signal, viewChild } from '@angular/core';
import SignaturePad from 'signature_pad';

/**
 * The drawing pad. Draw, clear and save (toDataURL) only; pen options, undo/redo,
 * typed signatures and file exports arrive with PORT-21.
 */
@Component({
  selector: 'app-signature-pad',
  templateUrl: './signature-pad.html',
  styleUrl: './signature-pad.scss',
})
export class SignaturePadComponent implements AfterViewInit, OnDestroy {
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private pad?: SignaturePad;
  private resizeObserver?: ResizeObserver;

  /** True once the user has drawn something. */
  protected readonly hasDrawing = signal(false);
  /** Set after a save attempt: true when saving found an empty pad. */
  protected readonly signatureNeeded = signal<boolean | undefined>(undefined);
  protected readonly signatureImg = signal('');

  ngAfterViewInit(): void {
    const canvas = this.canvasRef().nativeElement;
    this.pad = new SignaturePad(canvas, { minWidth: 1, maxWidth: 2.5 });
    this.pad.addEventListener('endStroke', () => this.hasDrawing.set(!this.pad?.isEmpty()));
    this.resizeCanvas();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
      this.resizeObserver.observe(canvas);
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.pad?.off();
  }

  protected clearPad(): void {
    this.pad?.clear();
    this.hasDrawing.set(false);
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
