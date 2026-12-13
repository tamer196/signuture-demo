import AxeBuilder from '@axe-core/playwright';
import { Page, test as plainTest } from '@playwright/test';
import { expect, test } from './guards';

const HOME = '/signuture-demo/';

async function drawStroke(page: Page): Promise<void> {
  const box = (await page.getByRole('img', { name: 'Signature drawing area' }).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.3, { steps: 8 });
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.6, { steps: 8 });
  await page.mouse.up();
}

test('loads the pad page with the app chrome', async ({ page }) => {
  await page.goto(HOME);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Create your signature' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Signature pad' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('link', { name: 'Back to the portfolio' })).toHaveAttribute(
    'href',
    'https://tamer196.github.io/',
  );
  await expect(page).toHaveTitle('Signature pad · Signature Demo');
});

test('draws, saves and clears a signature', async ({ page }) => {
  await page.goto(HOME);
  await page.getByRole('button', { name: 'Save signature' }).click();
  await expect(page.getByRole('alert')).toContainText('Add your signature');

  await drawStroke(page);
  await page.getByRole('button', { name: 'Save signature' }).click();
  const img = page.getByRole('img', { name: 'Your saved signature' });
  await expect(img).toBeVisible();
  await expect(img).toHaveAttribute('src', /^data:image\/png;base64,/);

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(img).toHaveCount(0);
  await expect(page.getByText('Sign here')).toBeVisible();
});

test('theme toggle switches and survives a reload, with a prefixed key', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(HOME);
  const toggle = page.getByRole('button', { name: 'Dark theme' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => localStorage.getItem('signuture-demo:theme'))).toBe('dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

// Plain test (no guards fixture): Chromium logs the 404 of the document itself as a console error,
// which is exactly what GitHub Pages does for a deep link. Anything else is still a failure.
plainTest('deep link: an unknown route shows the app, not a GitHub 404', async ({ page }) => {
  const url = `${HOME}some/deep/link`;
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !(m.text().includes('404') && m.location().url.endsWith(url))) {
      problems.push(`console error: ${m.text()}`);
    }
  });
  const response = await page.goto(url);
  // GitHub Pages answers 404 with 404.html (a copy of index.html); the router then renders the app.
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Create your signature' }),
  ).toBeVisible();
  expect(problems).toEqual([]);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`no accessibility violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(HOME);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

test('does not store the signature or any user input', async ({ page }) => {
  await page.goto(HOME);
  await drawStroke(page);
  await page.getByRole('button', { name: 'Save signature' }).click();
  const keys = await page.evaluate(() => [
    ...Object.keys(localStorage),
    ...Object.keys(sessionStorage),
  ]);
  expect(keys.every((k) => k.startsWith('signuture-demo:'))).toBe(true);
  const values = await page.evaluate(() => [
    ...Object.values(localStorage),
    ...Object.values(sessionStorage),
  ]);
  expect(values.some((v) => v.startsWith('data:image'))).toBe(false);
});
