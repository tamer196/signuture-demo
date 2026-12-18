import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  message: string;
  kind: 'success' | 'error';
}

/** Success toasts are announced politely and hide after 4 s; error toasts stay until dismissed. */
export const TOAST_TIMEOUT_MS = 4000;

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();

  success(message: string): void {
    const toast = this.add(message, 'success');
    setTimeout(() => this.dismiss(toast.id), TOAST_TIMEOUT_MS);
  }

  error(message: string): void {
    this.add(message, 'error');
  }

  dismiss(id: number): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private add(message: string, kind: Toast['kind']): Toast {
    const toast: Toast = { id: this.nextId++, message, kind };
    this._toasts.update((list) => [...list, toast]);
    return toast;
  }
}
