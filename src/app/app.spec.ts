import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App shell', () => {
  let el: HTMLElement;
  let fixture: ComponentFixture<App>;

  beforeEach(async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    );
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();
    fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    el = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => vi.unstubAllGlobals());

  it('renders the brand, the nav and the spec footer links', () => {
    expect(el.querySelector('.brand')?.textContent).toContain('Signature Demo');
    expect(el.querySelector('nav[aria-label="Main"]')).not.toBeNull();
    const links = Array.from(el.querySelectorAll('footer a')).map((a) => [
      a.textContent?.trim(),
      a.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['Back to the portfolio', 'https://tamer196.github.io/'],
      ['Source code on GitHub', 'https://github.com/tamer196/signuture-demo'],
    ]);
  });

  it('toggles the theme through the button and exposes aria-pressed', async () => {
    const button = el.querySelector<HTMLButtonElement>('.theme-toggle')!;
    expect(button.getAttribute('aria-label')).toBe('Dark theme');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});
