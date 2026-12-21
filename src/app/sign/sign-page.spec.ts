import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SignatureStore } from '../core/signature.store';
import { SignPage } from './sign-page';
import { todayIso } from './sign-document.logic';

// jsdom has no canvas: give the pad a 2D context stub so signature_pad can initialise.
function stubCanvas(): void {
  const ctx = {
    scale: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    bezierCurveTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillStyle: '',
    globalCompositeOperation: '',
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
}

describe('SignPage', () => {
  let fixture: ComponentFixture<SignPage>;
  let el: HTMLElement;

  const q = <T extends HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const type = async (selector: string, value: string) => {
    const input = q<HTMLInputElement>(selector);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const submit = async (form: string) => {
    q(form).dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  };
  const step2 = () => q<HTMLElement>('section[aria-labelledby="s2-title"]');

  beforeEach(async () => {
    stubCanvas();
    await TestBed.configureTestingModule({ imports: [SignPage] }).compileComponents();
    TestBed.inject(SignatureStore).clear();
    TestBed.inject(SignatureStore).mode.set('draw');
    fixture = TestBed.createComponent(SignPage);
    el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    await fixture.whenStable();
  });

  afterEach(() => {
    el.remove();
    vi.restoreAllMocks();
  });

  it('starts at step 1 with today prefilled and an empty name', () => {
    expect(q('h1').textContent).toBe('Sign a sample document');
    expect(q('#s1-title').textContent).toBe('Step 1 of 3: Your details');
    expect(q<HTMLInputElement>('#sign-date').value).toBe(todayIso());
    expect(q<HTMLInputElement>('#full-name').value).toBe('');
    expect(q('.stepper li[aria-current="step"]').textContent).toContain('Your details');
    expect(step2().hidden).toBe(true);
  });

  it('explains a missing name in a focused alert summary and inline, then clears it once fixed', async () => {
    await submit('form');
    const summary = q('#s1-errors');
    expect(summary.getAttribute('role')).toBe('alert');
    expect(summary.querySelector('h2')?.textContent).toBe('There is a problem');
    expect(summary.textContent).toContain('Enter your full name.');
    expect(document.activeElement).toBe(summary);
    const input = q<HTMLInputElement>('#full-name');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toContain('full-name-error');
    expect(q('#full-name-error').textContent).toContain('Enter your full name.');

    await type('#full-name', 'Ada Lovelace');
    expect(el.querySelector('#full-name-error')).toBeNull();
    expect(el.querySelector('#s1-errors')).toBeNull();
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('rejects an empty date', async () => {
    await type('#full-name', 'Ada');
    await type('#sign-date', '');
    await submit('form');
    expect(q('#s1-errors').textContent).toContain('Enter a valid date.');
    expect(el.querySelector('#s2-title')?.closest('section')?.hidden).toBe(true);
  });

  it('moves to step 2, focuses its heading and updates the page title', async () => {
    await type('#full-name', 'Ada Lovelace');
    await submit('form');
    expect(step2().hidden).toBe(false);
    expect(q('.stepper li[aria-current="step"]').textContent).toContain('Sign');
    expect(document.activeElement).toBe(q('#s2-title'));
    expect(document.title).toBe('Sign · Sign a sample document · Signature Demo');
    expect(el.querySelector('#s1-title')).toBeNull();
  });

  it('highlights the missing signature and the unticked agreement on step 2', async () => {
    await type('#full-name', 'Ada Lovelace');
    await submit('form');
    await submit('section[aria-labelledby="s2-title"] form');

    const summary = q('#s2-errors');
    expect(summary.querySelector('h2')?.textContent).toBe('There are 2 problems');
    expect(summary.textContent).toContain('Add your signature: draw it, or choose Type.');
    expect(summary.textContent).toContain('Tick the box to agree to the sample agreement.');
    expect(document.activeElement).toBe(summary);
    expect(q('.pad').classList).toContain('pad--invalid');
    expect(q('#agree').getAttribute('aria-invalid')).toBe('true');
    expect(q('#agree-error').textContent).toContain('Tick the box');

    q<HTMLInputElement>('#agree').click();
    await fixture.whenStable();
    expect(el.querySelector('#agree-error')).toBeNull();
    // The summary now lists only what is still missing.
    expect(q('#s2-errors h2').textContent).toBe('There is a problem');
  });

  it('keeps the entered name when going back from step 2', async () => {
    await type('#full-name', 'Ada Lovelace');
    await submit('form');
    Array.from(step2().querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Back')!
      .click();
    await fixture.whenStable();
    expect(q<HTMLInputElement>('#full-name').value).toBe('Ada Lovelace');
    expect(step2().hidden).toBe(true);
  });

  it('prefills the typed signature name from the full name', async () => {
    await type('#full-name', 'Ada Lovelace');
    await submit('form');
    expect(TestBed.inject(SignatureStore).typedName()).toBe('Ada Lovelace');
  });

  it('keeps a name already typed on the pad when continuing', async () => {
    const store = TestBed.inject(SignatureStore);
    store.typedName.set('Ada L.');
    await type('#full-name', 'Ada Lovelace');
    await submit('form');
    expect(store.typedName()).toBe('Ada L.');
  });
});
