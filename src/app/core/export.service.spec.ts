import { TestBed } from '@angular/core/testing';
import { ExportService, SignatureSource, svgToDataUrl, wrapPngInSvg } from './export.service';

const PNG = 'data:image/png;base64,AAAA';

const source = (png: string | null, svg: string | null): SignatureSource => ({
  toPng: () => Promise.resolve(png),
  toSvg: () => Promise.resolve(svg),
});

describe('ExportService', () => {
  let service: ExportService;
  let clicked: { href: string; download: string }[];

  beforeEach(() => {
    service = TestBed.inject(ExportService);
    clicked = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push({ href: this.href, download: this.download });
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it('downloads signature.png with the transparent PNG', async () => {
    expect(await service.download(source(PNG, null), 'png')).toBe('signature.png');
    expect(clicked).toEqual([{ href: PNG, download: 'signature.png' }]);
  });

  it('downloads signature.svg as an SVG data URL', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>';
    expect(await service.download(source(PNG, svg), 'svg')).toBe('signature.svg');
    expect(clicked[0].download).toBe('signature.svg');
    expect(decodeURIComponent(clicked[0].href.split(',')[1])).toBe(svg);
    expect(clicked[0].href.startsWith('data:image/svg+xml')).toBe(true);
  });

  it('does nothing for an empty pad', async () => {
    expect(await service.download(source(null, null), 'png')).toBeNull();
    expect(await service.download(source(null, null), 'svg')).toBeNull();
    expect(clicked).toEqual([]);
  });

  it('copies the PNG data URL, or reports that there is nothing to copy', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await service.copyDataUrl(source(PNG, null))).toBe(true);
    expect(writeText).toHaveBeenCalledWith(PNG);
    expect(await service.copyDataUrl(source(null, null))).toBe(false);
    vi.unstubAllGlobals();
  });

  it('lets a clipboard failure reach the caller (it shows the error toast)', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    await expect(service.copyDataUrl(source(PNG, null))).rejects.toThrow('denied');
    vi.unstubAllGlobals();
  });
});

describe('SVG helpers', () => {
  it('wraps a typed PNG in an SVG of the same size', () => {
    const svg = wrapPngInSvg(PNG, 480.4, 180.2);
    expect(svg).toContain('viewBox="0 0 480 180"');
    expect(svg).toContain(`href="${PNG}"`);
  });

  it('encodes SVG markup for a data URL', () => {
    expect(svgToDataUrl('<svg a="1"/>')).toBe(
      'data:image/svg+xml;charset=utf-8,%3Csvg%20a%3D%221%22%2F%3E',
    );
  });
});
