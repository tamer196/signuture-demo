import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ExportService } from '../core/export.service';
import { SignatureStore } from '../core/signature.store';
import { ToastService } from '../core/toast.service';
import { PadPage } from './pad-page';

function stubCanvas(): void {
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
    measureText: vi.fn(() => ({ width: 100 })),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');
}

describe('PadPage', () => {
  let fixture: ComponentFixture<PadPage>;
  let el: HTMLElement;
  let store: SignatureStore;
  let toasts: ToastService;
  let exporter: ExportService;

  const exportButtons = () =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button[aria-describedby="export-hint"]'));
  const exportButton = (label: string) =>
    exportButtons().find((b) => b.textContent?.trim() === label)!;
  const hint = () => el.querySelector('#export-hint')!.textContent?.trim();

  beforeEach(async () => {
    stubCanvas();
    await TestBed.configureTestingModule({
      imports: [PadPage],
      providers: [provideRouter([])],
    }).compileComponents();
    store = TestBed.inject(SignatureStore);
    store.clear();
    store.mode.set('draw');
    toasts = TestBed.inject(ToastService);
    exporter = TestBed.inject(ExportService);
    fixture = TestBed.createComponent(PadPage);
    el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    await fixture.whenStable();
  });

  afterEach(() => {
    el.remove();
    vi.restoreAllMocks();
  });

  it('uses the spec copy for the page intro and has no interim "Save signature" button', () => {
    expect(el.querySelector('h1')?.textContent).toBe('Create your signature');
    expect(el.querySelector('.page-head p')?.textContent).toContain(
      'Draw it or type it, then download it or use it on a sample document. Nothing leaves your browser.',
    );
    expect(el.textContent).not.toContain('Save signature');
  });

  it('disables the four export buttons on an empty pad and says what to do', () => {
    expect(exportButtons().map((b) => b.textContent?.trim())).toEqual([
      'Download PNG',
      'Download JPEG',
      'Download SVG',
      'Copy as data URL',
    ]);
    expect(exportButtons().every((b) => b.disabled)).toBe(true);
    expect(hint()).toBe('Draw your signature first.');
  });

  it('asks for a name in Type mode, then enables the exports once a name is typed', async () => {
    store.mode.set('type');
    await fixture.whenStable();
    expect(hint()).toBe('Type your name first.');
    store.typedName.set('Ada');
    await fixture.whenStable();
    expect(exportButtons().every((b) => !b.disabled)).toBe(true);
    expect(hint()).toBe('Transparent background for PNG and SVG; white for JPEG.');
  });

  it('downloads the chosen format and confirms with a toast', async () => {
    store.mode.set('type');
    store.typedName.set('Ada');
    await fixture.whenStable();
    const download = vi.spyOn(exporter, 'download');
    download.mockResolvedValue('signature.jpg');
    const success = vi.spyOn(toasts, 'success');
    exportButton('Download JPEG').click();
    await fixture.whenStable();
    expect(download).toHaveBeenCalledWith(expect.anything(), 'jpeg');
    expect(success).toHaveBeenCalledWith('Downloaded signature.jpg');
  });

  it('confirms a copy, and explains a blocked clipboard in an error toast', async () => {
    store.mode.set('type');
    store.typedName.set('Ada');
    await fixture.whenStable();
    const copy = vi.spyOn(exporter, 'copyDataUrl').mockResolvedValue(true);
    const success = vi.spyOn(toasts, 'success');
    const error = vi.spyOn(toasts, 'error');
    exportButton('Copy as data URL').click();
    await fixture.whenStable();
    expect(success).toHaveBeenCalledWith('Copied the PNG data URL to the clipboard.');

    copy.mockRejectedValue(new Error('denied'));
    exportButton('Copy as data URL').click();
    await fixture.whenStable();
    expect(error).toHaveBeenCalledWith(
      "Couldn't copy: the browser blocked clipboard access. Use Download PNG instead.",
    );
  });

  it('links to the sign flow', () => {
    const link = el.querySelector<HTMLAnchorElement>('a.btn-primary')!;
    expect(link.textContent).toContain('Sign a sample document');
    expect(link.getAttribute('href')).toBe('/sign');
  });
});
