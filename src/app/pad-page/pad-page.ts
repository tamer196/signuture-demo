import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SignaturePadComponent } from '../signature-pad/signature-pad';

@Component({
  selector: 'app-pad-page',
  imports: [SignaturePadComponent, RouterLink],
  template: `
    <div class="container page">
      <div class="page-head">
        <h1>Create your signature</h1>
        <p>Draw it, then save it. Nothing leaves your browser.</p>
      </div>
      <section class="panel" aria-label="Signature pad">
        <app-signature-pad />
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
    .cta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-4);
    }
    .cta h2 {
      font-size: var(--font-size-h2);
      font-weight: var(--font-weight-semibold);
    }
  `,
})
export class PadPage {}
