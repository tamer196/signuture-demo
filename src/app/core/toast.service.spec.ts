import { TestBed } from '@angular/core/testing';
import { TOAST_TIMEOUT_MS, ToastService } from './toast.service';

describe('ToastService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('hides a success toast after 4 seconds', () => {
    const toasts = TestBed.inject(ToastService);
    toasts.success('Downloaded signed-sample-document.pdf');
    expect(toasts.toasts()).toHaveLength(1);
    vi.advanceTimersByTime(TOAST_TIMEOUT_MS);
    expect(toasts.toasts()).toHaveLength(0);
  });

  it('keeps an error toast until it is dismissed', () => {
    const toasts = TestBed.inject(ToastService);
    toasts.error('Couldn’t create the PDF. Try again.');
    vi.advanceTimersByTime(60_000);
    const [toast] = toasts.toasts();
    expect(toast.kind).toBe('error');
    toasts.dismiss(toast.id);
    expect(toasts.toasts()).toHaveLength(0);
  });
});
