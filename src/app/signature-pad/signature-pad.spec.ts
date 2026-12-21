import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SignatureStore } from '../core/signature.store';
import { SignaturePadComponent } from './signature-pad';

// jsdom has no canvas: give the pad a 2D context stub so signature_pad can initialise.
function stubCanvas() {
  const ctx = {
    scale: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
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
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 120 })),
    font: '',
    fillStyle: '',
    globalCompositeOperation: '',
    textBaseline: '',
    textAlign: '',
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');
  return ctx;
}

describe('SignaturePadComponent', () => {
  let fixture: ComponentFixture<SignaturePadComponent>;
  let el: HTMLElement;
  let store: SignatureStore;
  let ctx: ReturnType<typeof stubCanvas>;

  beforeEach(async () => {
    ctx = stubCanvas();
    await TestBed.configureTestingModule({ imports: [SignaturePadComponent] }).compileComponents();
    store = TestBed.inject(SignatureStore);
    store.clear();
    store.mode.set('draw');
    fixture = TestBed.createComponent(SignaturePadComponent);
    el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    await fixture.whenStable();
  });

  afterEach(() => {
    el.remove();
    vi.restoreAllMocks();
  });

  const button = (label: string) =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!;
  const radio = (name: string, value: string) =>
    el.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`)!;

  async function drawStroke(fromX = 10): Promise<void> {
    const canvas = el.querySelector('canvas')!;
    // pointerId matters: signature_pad ignores a pointerup whose id does not match the stroke's.
    const pointer = (target: EventTarget, type: string, x: number, buttons: number, y = 20) =>
      target.dispatchEvent(
        new PointerEvent(type, { clientX: x, clientY: y, buttons, pointerId: 1, bubbles: true }),
      );
    pointer(canvas, 'pointerdown', fromX, 1, 10);
    pointer(canvas, 'pointermove', fromX + 30, 1, 30);
    pointer(canvas, 'pointermove', fromX + 70, 1, 20);
    pointer(document, 'pointerup', fromX + 70, 0);
    await fixture.whenStable();
  }

  it('shows the hint and an accessible canvas when empty, with every control labelled', () => {
    expect(el.querySelector('.pad-hint')?.textContent).toContain('Sign here');
    expect(el.querySelector('canvas')?.getAttribute('aria-label')).toBe('Signature drawing area');
    expect(el.querySelector('canvas')?.getAttribute('aria-describedby')).toBe('pad-help');
    expect(el.querySelector('#pad-help')?.textContent).toContain('Choose Type instead');
    const legends = Array.from(el.querySelectorAll('legend')).map((l) => l.textContent?.trim());
    expect(legends).toEqual(['Signature method', 'Pen colour', 'Pen width']);
    expect(el.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Edit');
    expect(el.querySelector('button')?.getAttribute('aria-keyshortcuts')).toContain('Control+Z');
  });

  it('offers black, blue and green pens and thin, medium and thick widths (medium is the default)', () => {
    expect(Array.from(el.querySelectorAll('input[name="pad-color"]')).length).toBe(3);
    expect(radio('pad-color', 'black').checked).toBe(true);
    expect(radio('pad-width', 'medium').checked).toBe(true);
    const labels = Array.from(el.querySelectorAll('.choice')).map((l) => l.textContent?.trim());
    expect(labels).toEqual(['Black', 'Blue', 'Green', 'Thin', 'Medium', 'Thick']);
  });

  it('draws new strokes with the picked colour and width', async () => {
    radio('pad-color', 'blue').click();
    radio('pad-width', 'thick').click();
    await fixture.whenStable();
    await drawStroke();
    const [stroke] = store.strokes();
    expect(stroke.penColor).toBe('#1D3FBF');
    // widths are kept in reference space, where a 600 × 200 pad has scale 1 (jsdom has no layout)
    expect(stroke.minWidth).toBe(2);
    expect(stroke.maxWidth).toBe(4.5);
  });

  it('keeps earlier strokes in their own colour when the pen changes', async () => {
    await drawStroke();
    radio('pad-color', 'green').click();
    await fixture.whenStable();
    await drawStroke(100);
    expect(store.strokes().map((s) => s.penColor)).toEqual(['#111111', '#0B6B3A']);
  });

  it('starts with Undo, Redo and Clear disabled, and enables Undo and Clear after a stroke', async () => {
    expect(button('Undo').disabled).toBe(true);
    expect(button('Redo').disabled).toBe(true);
    expect(button('Clear').disabled).toBe(true);
    await drawStroke();
    expect(button('Undo').disabled).toBe(false);
    expect(button('Clear').disabled).toBe(false);
    expect(button('Redo').disabled).toBe(true);
    expect(el.querySelector('.pad-hint')).toBeNull();
  });

  it('shows two strokes after three strokes, Undo twice and Redo once', async () => {
    await drawStroke(10);
    await drawStroke(110);
    await drawStroke(210);
    expect(store.strokes()).toHaveLength(3);
    button('Undo').click();
    button('Undo').click();
    await fixture.whenStable();
    expect(store.strokes()).toHaveLength(1);
    button('Redo').click();
    await fixture.whenStable();
    expect(store.strokes()).toHaveLength(2);
  });

  it('clears the pad, and Undo after Clear restores the drawing', async () => {
    await drawStroke(10);
    await drawStroke(110);
    button('Clear').click();
    await fixture.whenStable();
    expect(store.strokes()).toHaveLength(0);
    expect(el.querySelector('.pad-hint')).not.toBeNull();
    expect(button('Clear').disabled).toBe(true);
    button('Undo').click();
    await fixture.whenStable();
    expect(store.strokes()).toHaveLength(2);
  });

  it('undoes and redoes with Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y, but not while typing in a field', async () => {
    await drawStroke(10);
    await drawStroke(110);
    const press = (init: KeyboardEventInit, target: EventTarget = document.body) =>
      target.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
      );

    press({ key: 'z', ctrlKey: true });
    await fixture.whenStable();
    expect(store.strokes()).toHaveLength(1);
    press({ key: 'Z', ctrlKey: true, shiftKey: true });
    await fixture.whenStable();
    expect(store.strokes()).toHaveLength(2);
    press({ key: 'z', metaKey: true });
    press({ key: 'y', ctrlKey: true });
    await fixture.whenStable();
    expect(store.strokes()).toHaveLength(2);

    const field = document.createElement('input');
    field.type = 'text';
    document.body.appendChild(field);
    press({ key: 'z', ctrlKey: true }, field);
    await fixture.whenStable();
    expect(store.strokes()).toHaveLength(2);
    field.remove();
  });

  it('ignores the shortcuts while the pad is hidden (another step of the sign flow)', async () => {
    await drawStroke();
    const wrapper = document.createElement('section');
    wrapper.hidden = true;
    document.body.appendChild(wrapper);
    wrapper.appendChild(el);
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
    expect(store.strokes()).toHaveLength(1);
    wrapper.remove();
  });

  it('keeps the signature when a stroke carried over from the pad page is loaded', async () => {
    await drawStroke();
    const second = TestBed.createComponent(SignaturePadComponent);
    second.componentRef.setInput('embedded', true);
    await second.whenStable();
    const second_el = second.nativeElement as HTMLElement;
    expect(second_el.querySelector('.notice')?.textContent).toContain(
      'Your signature from the pad is loaded. Clear it to sign again.',
    );
    expect(store.strokes()).toHaveLength(1);
  });

  describe('Type mode', () => {
    beforeEach(async () => {
      radio('pad-mode', 'type').click();
      await fixture.whenStable();
    });

    it('shows the name field and the three script styles, and hides the pen width', () => {
      const input = el.querySelector<HTMLInputElement>('#typed-name')!;
      expect(input.getAttribute('autocomplete')).toBe('name');
      expect(input.getAttribute('maxlength')).toBe('60');
      expect(el.querySelector('label[for="typed-name"]')?.textContent).toBe('Your name');
      const styles = Array.from(el.querySelectorAll('.font-card .name')).map((n) => n.textContent);
      expect(styles).toEqual(['Flowing', 'Formal', 'Handwritten']);
      expect(el.querySelector('input[name="pad-width"]')).toBeNull();
      expect(el.querySelector('.font-card .sample')?.textContent).toBe('Your name');
    });

    it('draws the typed name on the pad in the chosen font and colour', async () => {
      radio('pad-script', 'formal').click();
      radio('pad-color', 'blue').click();
      const input = el.querySelector<HTMLInputElement>('#typed-name')!;
      input.value = 'Ada Lovelace';
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      expect(ctx.fillText).toHaveBeenLastCalledWith(
        'Ada Lovelace',
        expect.any(Number),
        expect.any(Number),
      );
      expect(ctx.font).toContain('"Great Vibes"');
      expect(ctx.fillStyle).toBe('#1D3FBF');
      expect(el.querySelector('.font-card .sample')?.textContent).toBe('Ada Lovelace');
      expect(el.querySelector('.pad-hint')).toBeNull();
    });

    it('treats the typed name as the signature: exports are available, Undo and Redo are not', async () => {
      expect(await fixture.componentInstance.toPng()).toBeNull();
      const input = el.querySelector<HTMLInputElement>('#typed-name')!;
      input.value = 'Ada';
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      expect(await fixture.componentInstance.toPng()).toBe('data:image/png;base64,AAAA');
      expect(await fixture.componentInstance.toSvg()).toContain('<image');
      expect(button('Undo').disabled).toBe(true);
      expect(button('Redo').disabled).toBe(true);
      expect(button('Clear').disabled).toBe(false);
    });

    it('empties the name when Clear is pressed', async () => {
      const input = el.querySelector<HTMLInputElement>('#typed-name')!;
      input.value = 'Ada';
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      button('Clear').click();
      await fixture.whenStable();
      expect(store.typedName()).toBe('');
      expect(el.querySelector<HTMLInputElement>('#typed-name')!.value).toBe('');
    });

    it('keeps the drawing when switching to Type and back', async () => {
      radio('pad-mode', 'draw').click();
      await fixture.whenStable();
      await drawStroke();
      radio('pad-mode', 'type').click();
      await fixture.whenStable();
      radio('pad-mode', 'draw').click();
      await fixture.whenStable();
      expect(store.strokes()).toHaveLength(1);
      expect(store.hasSignature()).toBe(true);
    });
  });
});
