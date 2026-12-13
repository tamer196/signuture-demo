import { TestBed } from '@angular/core/testing';
import { THEME_KEY, ThemeService } from './theme.service';

function stubMatchMedia(dark: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi
      .fn()
      .mockReturnValue({ matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
}

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
  });

  afterEach(() => vi.unstubAllGlobals());

  it('follows the OS when nothing is stored', () => {
    stubMatchMedia(true);
    const service = TestBed.inject(ThemeService);
    expect(service.theme()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('uses a stored choice over the OS', () => {
    stubMatchMedia(true);
    localStorage.setItem(THEME_KEY, 'light');
    expect(TestBed.inject(ThemeService).theme()).toBe('light');
  });

  it('ignores a stored value outside the allow-list', () => {
    stubMatchMedia(false);
    localStorage.setItem(THEME_KEY, '<script>');
    expect(TestBed.inject(ThemeService).theme()).toBe('light');
  });

  it('toggles, applies and stores the prefixed key', () => {
    stubMatchMedia(false);
    const service = TestBed.inject(ThemeService);
    service.toggle();
    expect(service.theme()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    service.toggle();
    expect(localStorage.getItem(THEME_KEY)).toBe('light');
  });

  it('keeps working when storage throws', () => {
    stubMatchMedia(false);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const service = TestBed.inject(ThemeService);
    expect(() => service.toggle()).not.toThrow();
    expect(service.theme()).toBe('dark');
    vi.restoreAllMocks();
  });
});
