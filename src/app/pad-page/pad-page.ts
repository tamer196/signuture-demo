import { Component } from '@angular/core';
import { SignaturePadComponent } from '../signature-pad/signature-pad';

@Component({
  selector: 'app-pad-page',
  imports: [SignaturePadComponent],
  template: `
    <div class="container page">
      <div class="page-head">
        <h1>Create your signature</h1>
        <p>Draw it, then save it. Nothing leaves your browser.</p>
      </div>
      <section class="panel" aria-label="Signature pad">
        <app-signature-pad />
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
  `,
})
export class PadPage {}
