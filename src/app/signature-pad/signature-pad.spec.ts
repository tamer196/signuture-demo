import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SignaturePadComponent } from './signature-pad';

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
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');
}

describe('SignaturePadComponent', () => {
  let fixture: ComponentFixture<SignaturePadComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    stubCanvas();
    await TestBed.configureTestingModule({ imports: [SignaturePadComponent] }).compileComponents();
    fixture = TestBed.createComponent(SignaturePadComponent);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => vi.restoreAllMocks());

  const button = (label: string) =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!;

  it('shows the hint and an accessible canvas when empty', () => {
    expect(el.querySelector('.pad-hint')?.textContent).toContain('Sign here');
    expect(el.querySelector('canvas')?.getAttribute('aria-label')).toBe('Signature drawing area');
  });

  it('asks for a signature when saving an empty pad', async () => {
    button('Save signature').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Add your signature');
    expect(el.querySelector('img')).toBeNull();
  });

  it('shows the saved image after drawing, and clears it again', async () => {
    // draw one stroke through the public pointer path
    const canvas = el.querySelector('canvas')!;
    const pointer = (type: string, x: number, y: number) =>
      canvas.dispatchEvent(
        new MouseEvent(type, { clientX: x, clientY: y, buttons: 1, bubbles: true }),
      );
    pointer('pointerdown', 10, 10);
    pointer('pointermove', 40, 30);
    pointer('pointermove', 80, 20);
    document.dispatchEvent(
      new MouseEvent('pointerup', { clientX: 80, clientY: 20, bubbles: true }),
    );
    await fixture.whenStable();

    button('Save signature').click();
    await fixture.whenStable();
    expect(el.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,AAAA');

    button('Clear').click();
    await fixture.whenStable();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.pad-hint')).not.toBeNull();
  });
});
