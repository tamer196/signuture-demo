import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { Download, Page, test as plainTest } from '@playwright/test';
import { expect, test } from './guards';

const HOME = '/signuture-demo/';

const PAD = { name: 'Signature drawing area' };

/** Draws one stroke on the pad; `row` (0–1) is the vertical position, `from` the horizontal start (0–1). */
async function drawStroke(page: Page, from = 0.2, row = 0.5): Promise<void> {
  const box = (await page.getByRole('img', PAD).boundingBox())!;
  await page.mouse.move(box.x + box.width * from, box.y + box.height * row);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * (from + 0.1), box.y + box.height * (row - 0.2), {
    steps: 8,
  });
  await page.mouse.move(box.x + box.width * (from + 0.25), box.y + box.height * (row + 0.1), {
    steps: 8,
  });
  await page.mouse.up();
}

async function pick(page: Page, group: string, option: string): Promise<void> {
  await page.getByRole('group', { name: group }).getByText(option, { exact: true }).click();
}

async function download(page: Page, button: string): Promise<Download> {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: button }).click(),
  ]);
  return file;
}

const text = async (file: Download): Promise<string> => readFileSync((await file.path())!, 'utf8');

/** Decodes an exported image in the page: size, whether the corner is transparent, and whether any ink is drawn. */
async function inspect(page: Page, file: Download, mime: string) {
  const base64 = readFileSync((await file.path())!).toString('base64');
  return page.evaluate(
    async ([data, type]) => {
      const img = new Image();
      img.src = `data:${type};base64,${data}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let ink = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] > 0 && !(pixels[i] > 250 && pixels[i + 1] > 250 && pixels[i + 2] > 250))
          ink++;
      }
      return {
        width: canvas.width,
        height: canvas.height,
        corner: Array.from(pixels.slice(0, 4)),
        ink,
      };
    },
    [base64, mime],
  );
}

/** Number of non-transparent pixels on the pad canvas. */
function padInk(page: Page): Promise<number> {
  return page.getByRole('img', PAD).evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++;
    return n;
  });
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

test('empty pad: downloads are disabled and the hint says what to do', async ({ page }) => {
  await page.goto(HOME);
  await expect(page.getByText('Sign here')).toBeVisible();
  for (const name of ['Download PNG', 'Download JPEG', 'Download SVG', 'Copy as data URL']) {
    await expect(page.getByRole('button', { name })).toBeDisabled();
  }
  await expect(page.getByText('Draw your signature first.')).toBeVisible();
  for (const name of ['Undo', 'Redo', 'Clear']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeDisabled();
  }
  await expect(page.getByRole('button', { name: 'Save signature' })).toHaveCount(0);
});

test('draws a signature and downloads PNG (transparent), JPEG (white) and SVG', async ({
  page,
}) => {
  await page.goto(HOME);
  await drawStroke(page);
  await expect(page.getByText('Sign here')).toHaveCount(0);
  await expect(
    page.getByText('Transparent background for PNG and SVG; white for JPEG.'),
  ).toBeVisible();

  const png = await download(page, 'Download PNG');
  // The toast hides after 4 s: check it before the slower file checks.
  await expect(page.getByText('Downloaded signature.png')).toBeVisible();
  expect(png.suggestedFilename()).toBe('signature.png');
  const pngInfo = await inspect(page, png, 'image/png');
  expect(pngInfo.corner[3]).toBe(0);
  expect(pngInfo.ink).toBeGreaterThan(50);

  const jpeg = await download(page, 'Download JPEG');
  expect(jpeg.suggestedFilename()).toBe('signature.jpg');
  const jpegInfo = await inspect(page, jpeg, 'image/jpeg');
  expect(jpegInfo.corner.slice(0, 3).every((c) => c >= 250)).toBe(true);
  expect(jpegInfo.corner[3]).toBe(255);
  expect(jpegInfo.ink).toBeGreaterThan(50);
  expect(
    readFileSync((await jpeg.path())!)
      .subarray(0, 3)
      .toString('hex'),
  ).toBe('ffd8ff');

  const svg = await download(page, 'Download SVG');
  await expect(page.getByText('Downloaded signature.svg')).toBeVisible();
  expect(svg.suggestedFilename()).toBe('signature.svg');
  const markup = await text(svg);
  expect(markup).toContain('<svg');
  expect(markup).toContain('<path');
  expect(markup).not.toContain('<rect'); // transparent: no background
});

test('pen options: colour and width apply to new strokes only', async ({ page }) => {
  await page.goto(HOME);
  await expect(page.getByRole('radio', { name: 'Medium' })).toBeChecked();
  await drawStroke(page, 0.1, 0.4);
  await pick(page, 'Pen colour', 'Blue');
  await pick(page, 'Pen width', 'Thick');
  await drawStroke(page, 0.45, 0.4);
  await pick(page, 'Pen colour', 'Green');
  await drawStroke(page, 0.7, 0.4);

  const markup = await text(await download(page, 'Download SVG'));
  const strokes = [...markup.matchAll(/stroke="(#[0-9a-fA-F]{6})"/g)].map((m) =>
    m[1].toLowerCase(),
  );
  expect(new Set(strokes)).toEqual(new Set(['#111111', '#1d3fbf', '#0b6b3a']));
  const widths = [...markup.matchAll(/stroke-width="([\d.]+)"/g)].map((m) => Number(m[1]));
  expect(Math.max(...widths)).toBeGreaterThan(2.5); // the thick strokes are wider than medium's maximum
});

test('undo, redo and clear (Clear is undoable), also from the keyboard', async ({ page }) => {
  await page.goto(HOME);
  const colours = ['Black', 'Blue', 'Green'];
  for (const [i, colour] of colours.entries()) {
    await pick(page, 'Pen colour', colour);
    await drawStroke(page, 0.1 + i * 0.3, 0.5);
  }
  const strokeColours = async () =>
    new Set(
      [
        ...(await text(await download(page, 'Download SVG'))).matchAll(
          /stroke="(#[0-9a-fA-F]{6})"/g,
        ),
      ].map((m) => m[1].toLowerCase()),
    );

  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Redo' }).click();
  expect(await strokeColours()).toEqual(new Set(['#111111', '#1d3fbf'])); // two strokes

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByText('Sign here')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
  expect(await padInk(page)).toBe(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await strokeColours()).toEqual(new Set(['#111111', '#1d3fbf']));

  await page.keyboard.press('Control+Z');
  expect(await strokeColours()).toEqual(new Set(['#111111']));
  await page.keyboard.press('Control+Shift+Z');
  expect(await strokeColours()).toEqual(new Set(['#111111', '#1d3fbf']));
  await page.keyboard.press('Control+Z');
  await page.keyboard.press('Control+Y');
  expect(await strokeColours()).toEqual(new Set(['#111111', '#1d3fbf']));
});

test('resizing the window or rotating the phone keeps and scales the drawing', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto(HOME);
  await drawStroke(page);
  const before = await padInk(page);
  expect(before).toBeGreaterThan(50);

  for (const size of [
    { width: 390, height: 800 },
    { width: 800, height: 390 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(size);
    await expect.poll(() => padInk(page)).toBeGreaterThan(50);
  }
  await expect(page.getByText('Sign here')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
});

test('the pad is sharp on high-DPI screens and does not scroll the page while drawing', async ({
  browser,
}) => {
  const context = await browser.newContext({
    deviceScaleFactor: 2,
    viewport: { width: 1000, height: 800 },
  });
  const page = await context.newPage();
  await page.goto(HOME);
  const pad = page.getByRole('img', PAD);
  const size = await pad.evaluate((c: HTMLCanvasElement) => ({
    cssWidth: c.getBoundingClientRect().width,
    width: c.width,
    cssHeight: c.getBoundingClientRect().height,
    height: c.height,
  }));
  expect(size.width).toBe(Math.round(size.cssWidth * 2));
  expect(size.height).toBe(Math.round(size.cssHeight * 2));
  const touchAction = await page.locator('.pad').evaluate((el) => getComputedStyle(el).touchAction);
  expect(touchAction).toBe('none');
  await context.close();
});

test('copy as data URL puts the PNG on the clipboard, and explains a blocked clipboard', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(HOME);
  await drawStroke(page);
  await page.getByRole('button', { name: 'Copy as data URL' }).click();
  await expect(page.getByText('Copied the PNG data URL to the clipboard.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /^data:image\/png;base64,/,
  );

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'));
  });
  await page.getByRole('button', { name: 'Copy as data URL' }).click();
  const alert = page.getByRole('alert').filter({ hasText: "Couldn't copy" });
  await expect(alert).toHaveText(
    /Couldn't copy: the browser blocked clipboard access. Use Download PNG instead./,
  );
});

test('typed signature: keyboard-only path from the mode switch to a download', async ({ page }) => {
  await page.goto(HOME);
  await page.getByRole('radio', { name: 'Draw' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: /Type/ })).toBeChecked();
  await expect(page.getByText('Type your name first.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download PNG' })).toBeDisabled();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeFocused();
  await page.keyboard.type('Ada Lovelace');
  await page.keyboard.press('Tab'); // the checked style card
  await expect(page.getByRole('radio', { name: 'Flowing' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Formal' })).toBeChecked();
  await expect.poll(() => padInk(page)).toBeGreaterThan(200);

  // Tab on to the first export button: every control on the way is reachable and focusable.
  const png = page.getByRole('button', { name: 'Download PNG' });
  for (let i = 0; i < 12 && !(await png.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(png).toBeFocused();
  const [file] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  expect(file.suggestedFilename()).toBe('signature.png');
  const info = await inspect(page, file, 'image/png');
  expect(info.corner[3]).toBe(0);
  expect(info.ink).toBeGreaterThan(200);
});

test('typed signature: all three script styles render, and export as SVG and JPEG', async ({
  page,
}) => {
  await page.goto(HOME);
  await page.getByRole('radio', { name: /Type/ }).check();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Grace Hopper');
  const inks: number[] = [];
  for (const style of ['Flowing', 'Formal', 'Handwritten']) {
    await page.getByRole('radio', { name: style }).check();
    await expect(page.getByRole('radio', { name: style })).toBeChecked();
    await expect.poll(() => padInk(page)).toBeGreaterThan(200);
    inks.push(await padInk(page));
  }
  expect(new Set(inks).size).toBe(3); // different fonts, different drawings
  // Pen width does not apply to typed signatures.
  await expect(page.getByRole('group', { name: 'Pen width' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();

  const svg = await text(await download(page, 'Download SVG'));
  expect(svg).toContain('<image');
  expect(svg).toContain('data:image/png;base64,');
  const jpeg = await download(page, 'Download JPEG');
  expect(jpeg.suggestedFilename()).toBe('signature.jpg');
  expect((await inspect(page, jpeg, 'image/jpeg')).corner[3]).toBe(255);

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByRole('textbox', { name: 'Your name' })).toHaveValue('');
  await expect(page.getByText('Type your name first.')).toBeVisible();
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

test('no accessibility violations in Type mode with a signature (dark)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(HOME);
  await drawStroke(page);
  await page.getByRole('radio', { name: /Type/ }).check();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});

test('does not store the signature or any user input', async ({ page }) => {
  await page.goto(HOME);
  await drawStroke(page);
  await download(page, 'Download PNG');
  await page.getByRole('radio', { name: /Type/ }).check();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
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
