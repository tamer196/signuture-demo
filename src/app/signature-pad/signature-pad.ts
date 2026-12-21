import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import SignaturePad, { PointGroup } from 'signature_pad';
import { SignatureSource, wrapPngInSvg } from '../core/export.service';
import { PadMode, SignatureStore } from '../core/signature.store';
import { StrokeHistory } from '../core/stroke-history';
import {
  REFERENCE_HEIGHT,
  REFERENCE_WIDTH,
  fromReference,
  toReference,
  viewFor,
} from '../core/stroke-transform';
import {
  PEN_COLORS,
  PEN_WIDTHS,
  PenColorId,
  PenWidthId,
  SCRIPT_STYLES,
  ScriptStyleId,
  TYPED_NAME_MAX_LENGTH,
  penColor,
  penWidth,
  scriptStyle,
} from './pen-options';
import { drawTypedSignature, loadScriptFont } from './typed-signature';

/**
 * The signature pad: Draw or Type, pen colour and width, undo/redo/clear (UX Spec §3).
 *
 * Strokes are kept in reference space (see stroke-transform) in a {@link StrokeHistory} and mirrored
 * to the in-memory SignatureStore, so a signature made on the pad page is carried to the
 * sign-a-document flow (UX Spec §2). Nothing is written to browser storage.
 *
 * Exports go through {@link SignatureSource}; the pad page owns the export buttons.
 */
@Component({
  selector: 'app-signature-pad',
  templateUrl: './signature-pad.html',
  styleUrl: './signature-pad.scss',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class SignaturePadComponent implements AfterViewInit, OnDestroy, SignatureSource {
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly padBox = viewChild.required<ElementRef<HTMLElement>>('padBox');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly store = inject(SignatureStore);
  private readonly history = new StrokeHistory<PointGroup[]>([]);
  private readonly ready = signal(false);
  private pad?: SignaturePad;
  private resizeObserver?: ResizeObserver;
  private renderToken = 0;
  private rendering: Promise<void> = Promise.resolve();

  /** Embedded in the sign flow: shows the "loaded from the pad" notice. */
  readonly embedded = input(false);
  /** Draws the pad with the error border (the flow sets it while the signature is missing). */
  readonly invalid = input(false);

  protected readonly colors = PEN_COLORS;
  protected readonly widths = PEN_WIDTHS;
  protected readonly styles = SCRIPT_STYLES;
  protected readonly nameMax = TYPED_NAME_MAX_LENGTH;

  protected readonly mode = this.store.mode;
  protected readonly typedName = this.store.typedName;
  protected readonly typedStyle = this.store.typedStyle;
  protected readonly color = this.store.penColor;
  protected readonly width = this.store.penWidth;
  protected readonly hasSignature = this.store.hasSignature;
  /** The name shown in the style cards (or the placeholder sample). */
  protected readonly sampleText = computed(() => this.typedName().trim() || 'Your name');

  protected readonly canUndo = computed(() => this.mode() === 'draw' && this.history.canUndo());
  protected readonly canRedo = computed(() => this.mode() === 'draw' && this.history.canRedo());
  protected readonly canClear = computed(() => this.hasSignature());

  /** True when a signature made on the pad page was loaded into the pad (UX Spec §4.2). */
  protected readonly loadedFromPad = signal(false);

  constructor() {
    // Mode, typed name, style or colour changed: draw the pad again (and switch drawing on or off).
    effect(() => {
      if (!this.ready()) {
        return;
      }
      this.mode();
      this.typedName();
      this.typedStyle();
      this.color();
      untracked(() => this.redraw());
    });
    // New strokes use the chosen colour and width.
    effect(() => {
      const pad = this.pad;
      if (!this.ready() || !pad) {
        return;
      }
      const { min, max } = penWidth(this.width());
      pad.penColor = penColor(this.color()).value;
      pad.minWidth = min;
      pad.maxWidth = max;
    });
  }

  ngAfterViewInit(): void {
    const canvas = this.canvasRef().nativeElement;
    this.pad = new SignaturePad(canvas);
    this.pad.addEventListener('endStroke', () => this.onEndStroke());
    const carried = this.store.strokes();
    this.history.reset(carried);
    this.loadedFromPad.set(carried.length > 0 && this.embedded());
    this.resizeCanvas();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
      this.resizeObserver.observe(canvas);
    }
    this.ready.set(true);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.pad?.off();
    this.renderToken++;
  }

  /** The signature as a transparent PNG data URL, or null when there is none. */
  async toPng(): Promise<string | null> {
    await this.rendering;
    return this.hasSignature() ? this.canvasRef().nativeElement.toDataURL('image/png') : null;
  }

  /** The signature as SVG markup, or null when there is none. */
  async toSvg(): Promise<string | null> {
    await this.rendering;
    const pad = this.pad;
    if (!pad || !this.hasSignature()) {
      return null;
    }
    if (this.mode() === 'draw') {
      return pad.toSVG();
    }
    const png = this.canvasRef().nativeElement.toDataURL('image/png');
    const { width, height } = this.size();
    return wrapPngInSvg(png, width, height);
  }

  /** Same as {@link toPng}; the name the sign flow uses. */
  toDataUrl(): Promise<string | null> {
    return this.toPng();
  }

  /** Moves keyboard focus to the pad's mode switch (target of the "add your signature" error link). */
  focusPad(): void {
    const checked = this.host.nativeElement.querySelector<HTMLElement>(
      'input[name="pad-mode"]:checked',
    );
    (checked ?? this.padBox().nativeElement).focus();
  }

  /** Forgets everything (drawing, typed name, history); used by "Start over". */
  clearPad(): void {
    this.history.reset([]);
    this.store.clear();
    this.loadedFromPad.set(false);
    if (this.pad) {
      this.redraw();
    }
  }

  protected setMode(mode: PadMode): void {
    this.store.mode.set(mode);
  }

  protected setColor(id: PenColorId): void {
    this.store.penColor.set(id);
  }

  protected setWidth(id: PenWidthId): void {
    this.store.penWidth.set(id);
  }

  protected setStyle(id: ScriptStyleId): void {
    this.store.typedStyle.set(id);
  }

  protected onName(event: Event): void {
    this.store.typedName.set((event.target as HTMLInputElement).value);
    this.loadedFromPad.set(false);
  }

  protected undo(): void {
    if (this.history.undo()) {
      this.commit();
    }
  }

  protected redo(): void {
    if (this.history.redo()) {
      this.commit();
    }
  }

  /** Clear is an undoable step in Draw mode; in Type mode it empties the name. */
  protected clear(): void {
    if (this.mode() === 'type') {
      this.store.typedName.set('');
      return;
    }
    if (this.history.present.length > 0) {
      this.history.push([]);
      this.commit();
    }
  }

  /** Ctrl/⌘+Z undo, Ctrl/⌘+Shift+Z or Ctrl+Y redo; ignored while typing and when the pad is hidden. */
  protected onKeydown(event: KeyboardEvent): void {
    if (
      event.defaultPrevented ||
      this.mode() !== 'draw' ||
      !(event.ctrlKey || event.metaKey) ||
      this.isTextTarget(event.target) ||
      this.host.nativeElement.closest('[hidden]')
    ) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'z' && !event.shiftKey) {
      event.preventDefault();
      this.undo();
    } else if ((key === 'z' && event.shiftKey) || key === 'y') {
      event.preventDefault();
      this.redo();
    }
  }

  private isTextTarget(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    return (
      !!el &&
      (el.isContentEditable ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement ||
        (el instanceof HTMLInputElement && !['radio', 'checkbox', 'button'].includes(el.type)))
    );
  }

  private onEndStroke(): void {
    const pad = this.pad;
    if (!pad) {
      return;
    }
    const added = pad.toData().slice(this.history.present.length);
    if (added.length === 0) {
      return;
    }
    this.history.push([...this.history.present, ...toReference(added, this.view())]);
    this.loadedFromPad.set(false);
    this.store.set(this.history.present);
  }

  /** The history changed: show it on the pad and mirror it to the store. */
  private commit(): void {
    this.store.set(this.history.present);
    this.loadedFromPad.set(false);
    this.redraw();
  }

  /** CSS size of the canvas; a default in tests, where nothing has a layout. */
  private size(): { width: number; height: number } {
    const canvas = this.canvasRef().nativeElement;
    return {
      width: canvas.offsetWidth || REFERENCE_WIDTH,
      height: canvas.offsetHeight || REFERENCE_HEIGHT,
    };
  }

  private view() {
    const { width, height } = this.size();
    return viewFor(width, height);
  }

  /** Draws the current mode on the canvas: the strokes (and drawing on), or the typed name (drawing off). */
  private redraw(): void {
    const pad = this.pad;
    if (!pad) {
      return;
    }
    const token = ++this.renderToken;
    if (this.mode() === 'draw') {
      pad.on();
      pad.fromData(fromReference(this.history.present, this.view()));
      this.rendering = Promise.resolve();
      return;
    }
    pad.off();
    this.rendering = this.drawTyped(token);
  }

  private async drawTyped(token: number): Promise<void> {
    const name = this.typedName();
    const style = scriptStyle(this.typedStyle());
    await loadScriptFont(style.family, name);
    // A newer render (another key press, or a switch back to Draw) took over while the font loaded.
    if (token !== this.renderToken) {
      return;
    }
    const ctx = this.canvasRef().nativeElement.getContext('2d');
    if (!ctx) {
      return;
    }
    const { width, height } = this.size();
    drawTypedSignature(ctx, {
      name,
      family: style.family,
      color: penColor(this.color()).value,
      width,
      height,
    });
  }

  /** Keeps the canvas sharp on high-DPI screens and keeps (and rescales) the drawing when the size changes. */
  private resizeCanvas(): void {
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
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.getContext('2d')?.scale(ratio, ratio);
    this.redraw();
  }
}
