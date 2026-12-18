import { Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

/** Two always-present live regions (polite for success, alert for errors) so announcements are reliable. */
@Component({
  selector: 'app-toast-host',
  template: `
    <div class="toasts" aria-live="polite">
      @for (t of toasts.toasts(); track t.id) {
        @if (t.kind === 'success') {
          <div class="toast">
            <span>{{ t.message }}</span>
            <button
              type="button"
              class="toast-close"
              aria-label="Dismiss"
              (click)="toasts.dismiss(t.id)"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        }
      }
    </div>
    <div class="toasts toasts--errors">
      @for (t of toasts.toasts(); track t.id) {
        @if (t.kind === 'error') {
          <div class="toast toast--error" role="alert">
            <span>{{ t.message }}</span>
            <button
              type="button"
              class="toast-close"
              aria-label="Dismiss"
              (click)="toasts.dismiss(t.id)"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        }
      }
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      inset: auto 0 var(--space-4) 0;
      z-index: 30;
      display: grid;
      justify-items: center;
      gap: var(--space-2);
      padding-inline: var(--space-gutter);
      pointer-events: none;
    }
    .toasts {
      display: grid;
      gap: var(--space-2);
      justify-items: center;
      width: 100%;
    }
    .toast {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: var(--space-3);
      max-width: min(100%, 32rem);
      padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
      background: var(--color-text);
      color: var(--color-bg);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-toast);
    }
    .toast--error {
      background: var(--color-danger-soft);
      color: var(--color-danger);
      border: 2px solid var(--color-danger);
    }
    .toast-close {
      display: inline-grid;
      place-items: center;
      flex: none;
      width: var(--size-target);
      height: var(--size-target);
      border: 0;
      border-radius: var(--radius-pill);
      background: transparent;
      color: inherit;
      cursor: pointer;
    }
  `,
})
export class ToastHost {
  protected readonly toasts = inject(ToastService);
}
