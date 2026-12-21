import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExportFormat, ExportService } from '../core/export.service';
import { SignatureStore } from '../core/signature.store';
import { ToastService } from '../core/toast.service';
import { SignaturePadComponent } from '../signature-pad/signature-pad';

@Component({
  selector: 'app-pad-page',
  imports: [SignaturePadComponent, RouterLink],
  template: `
    <div class="container page">
      <div class="page-head">
        <h1>Create your signature</h1>
        <p>
          Draw it or type it, then download it or use it on a sample document. Nothing leaves your
          browser.
        </p>
      </div>
      <section class="panel pad-panel" aria-label="Signature pad">
        <app-signature-pad />
      </section>
      <section class="panel" aria-labelledby="export-title">
        <div class="export-head">
          <h2 id="export-title">Download or copy</h2>
          <p class="hint" id="export-hint">{{ exportHint() }}</p>
        </div>
        <div class="btn-row">
          @for (f of formats; track f.format) {
            <button
              type="button"
              class="btn"
              aria-describedby="export-hint"
              [disabled]="!hasSignature() || busy()"
              (click)="download(f.format)"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
              </svg>
              {{ f.label }}
            </button>
          }
          <button
            type="button"
            class="btn"
            aria-describedby="export-hint"
            [disabled]="!hasSignature() || busy()"
            (click)="copy()"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <rect x="8" y="8" width="12" height="12" rx="2" />
              <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
            </svg>
            Copy as data URL
          </button>
        </div>
      </section>
      <section class="panel cta" aria-labelledby="cta-title">
        <div>
          <h2 id="cta-title">Use it on a document</h2>
          <p class="hint">
            Fill in a short form, place your signature on a sample agreement and download it as a
            PDF.
          </p>
        </div>
        <a class="btn btn-primary" routerLink="/sign">Sign a sample document →</a>
      </section>
    </div>
  `,
  styles: `
    .page {
      display: grid;
      gap: var(--space-5);
    }
    .page-head {
      display: grid;
      gap: var(--space-2);
    }
    .page-head p {
      color: var(--color-text-muted);
      max-width: 52ch;
    }
    .pad-panel {
      display: grid;
      gap: var(--space-4);
    }
    .export-head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-2) var(--space-4);
      margin-bottom: var(--space-3);
    }
    .export-head h2,
    .cta h2 {
      font-size: var(--font-size-h2);
      font-weight: var(--font-weight-semibold);
    }
    .cta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-4);
    }
  `,
})
export class PadPage {
  private readonly store = inject(SignatureStore);
  private readonly exporter = inject(ExportService);
  private readonly toasts = inject(ToastService);
  private readonly pad = viewChild.required(SignaturePadComponent);

  protected readonly formats: { format: ExportFormat; label: string }[] = [
    { format: 'png', label: 'Download PNG' },
    { format: 'jpeg', label: 'Download JPEG' },
    { format: 'svg', label: 'Download SVG' },
  ];
  protected readonly hasSignature = this.store.hasSignature;
  /** True while a file is being prepared, so a double click can't start two downloads. */
  protected readonly busy = signal(false);

  protected readonly exportHint = computed(() => {
    if (this.hasSignature()) {
      return 'Transparent background for PNG and SVG; white for JPEG.';
    }
    return this.store.mode() === 'draw' ? 'Draw your signature first.' : 'Type your name first.';
  });

  protected async download(format: ExportFormat): Promise<void> {
    this.busy.set(true);
    try {
      const file = await this.exporter.download(this.pad(), format);
      if (file) {
        this.toasts.success(`Downloaded ${file}`);
      }
    } catch {
      this.toasts.error("Couldn't create the file. Try again.");
    } finally {
      this.busy.set(false);
    }
  }

  protected async copy(): Promise<void> {
    this.busy.set(true);
    try {
      if (await this.exporter.copyDataUrl(this.pad())) {
        this.toasts.success('Copied the PNG data URL to the clipboard.');
      }
    } catch {
      this.toasts.error(
        "Couldn't copy: the browser blocked clipboard access. Use Download PNG instead.",
      );
    } finally {
      this.busy.set(false);
    }
  }
}
