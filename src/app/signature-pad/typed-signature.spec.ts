import { drawTypedSignature, fittingFontSize, fontFor } from './typed-signature';

describe('typed signature', () => {
  it('uses the largest size for a short name and shrinks a long one to fit the pad', () => {
    const perPx = 0.5; // a name that is 0.5 × the font size wide
    const measure = (px: number) => 10 * perPx * px; // 10 characters
    const short = fittingFontSize(measure, 600, 200);
    expect(short).toBeCloseTo(64);
    const long = fittingFontSize((px) => 60 * perPx * px, 300, 180);
    expect(long * 60 * perPx).toBeCloseTo(300 * 0.86);
  });

  it('draws the name on the baseline, in the chosen font and colour', () => {
    const ctx = {
      clearRect: vi.fn(),
      measureText: vi.fn(() => ({ width: 100 })),
      fillText: vi.fn(),
      font: '',
      fillStyle: '',
      textBaseline: '',
      textAlign: '',
    };
    drawTypedSignature(ctx as unknown as CanvasRenderingContext2D, {
      name: '  Ada Lovelace ',
      family: 'Great Vibes',
      color: '#1D3FBF',
      width: 500,
      height: 200,
    });
    expect(ctx.fillText).toHaveBeenCalledWith('Ada Lovelace', 500 * 0.08, 200 * 0.72);
    expect(ctx.fillStyle).toBe('#1D3FBF');
    expect(ctx.font).toContain('"Great Vibes"');
  });

  it('draws nothing for an empty name', () => {
    const ctx = { clearRect: vi.fn(), fillText: vi.fn() };
    drawTypedSignature(ctx as unknown as CanvasRenderingContext2D, {
      name: '   ',
      family: 'Great Vibes',
      color: '#111111',
      width: 500,
      height: 200,
    });
    expect(ctx.clearRect).toHaveBeenCalled();
    expect(ctx.fillText).not.toHaveBeenCalled();
  });

  it('builds a font shorthand with a cursive fallback', () => {
    expect(fontFor('Caveat Variable', 40)).toBe('40px "Caveat Variable", cursive');
  });
});
