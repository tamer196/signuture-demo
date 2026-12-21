import AxeBuilder from '@axe-core/playwright';
import { Page, test as plainTest } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { expect, test } from './guards';

const HOME = '/signuture-demo/';
const SIGN = `${HOME}sign`;
const NAME = 'Zoë Müller';

async function drawStroke(page: Page): Promise<void> {
  const pad = page.getByRole('img', { name: 'Signature drawing area' });
  await pad.scrollIntoViewIfNeeded();
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.3, { steps: 8 });
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.6, { steps: 8 });
  await page.mouse.up();
}

async function openSignFlow(page: Page): Promise<void> {
  await page.goto(HOME);
  await page.getByRole('link', { name: 'Sign a document' }).click();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Step 1 of 3: Your details' }),
  ).toBeVisible();
}

async function fillDetails(page: Page): Promise<void> {
  await page.getByLabel('Full name').fill(NAME);
  await page.getByRole('button', { name: /Continue/ }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Step 2 of 3: Sign' })).toBeFocused();
}

async function signAndFinish(page: Page): Promise<void> {
  await drawStroke(page);
  await page.getByLabel('I have read the sample agreement and agree to sign it.').check();
  await page.getByRole('button', { name: 'Finish and sign' }).click();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Step 3 of 3: Download' }),
  ).toBeFocused();
}

test('signs a sample document and downloads the PDF', async ({ page }) => {
  await openSignFlow(page);
  await expect(page.getByRole('link', { name: 'Sign a document' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  // Only the current step is on screen.
  await expect(page.getByRole('heading', { name: 'Step 2 of 3: Sign' })).toBeHidden();
  await expect(page.getByRole('img', { name: 'Signature drawing area' })).toBeHidden();
  const today = await page.getByLabel('Date').inputValue();
  expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  await fillDetails(page);
  await expect(page).toHaveTitle('Sign · Sign a sample document · Signature Demo');
  await signAndFinish(page);

  await expect(page.getByRole('heading', { name: 'Step 2 of 3: Sign' })).toBeHidden();
  await expect(page.getByRole('img', { name: 'Signature drawing area' })).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: 'Document signed.' })).toContainText(
    'Check the preview, then download your PDF.',
  );
  const preview = page.getByRole('img', { name: /Preview of the signed Sample Service Agreement/ });
  await expect(preview).toBeVisible();
  await expect(preview).toContainText(NAME);
  await expect(preview).toContainText('Reference SD-' + today.replaceAll('-', ''));
  await expect(preview.locator('.sig-img img')).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const file = await download;
  // The toast hides after 4 s: check it before the slower file checks.
  await expect(page.getByText('Downloaded signed-sample-document.pdf')).toBeVisible();
  expect(file.suggestedFilename()).toBe('signed-sample-document.pdf');
  const bytes = await readFile((await file.path())!);
  expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  expect(bytes.length).toBeGreaterThan(20_000);
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled();
});

test('step 1 shows an error summary and inline errors for a missing name', async ({ page }) => {
  await openSignFlow(page);
  await page.getByRole('button', { name: /Continue/ }).click();

  const summary = page.getByRole('alert').filter({ hasText: 'There is a problem' });
  await expect(summary).toBeFocused();
  await expect(summary.getByRole('link', { name: 'Enter your full name.' })).toBeVisible();
  const name = page.getByLabel('Full name');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription(/Enter your full name\./);

  await summary.getByRole('link', { name: 'Enter your full name.' }).click();
  await expect(name).toBeFocused();
  await name.fill('Ada');
  await expect(name).not.toHaveAttribute('aria-invalid', 'true');
});

test('step 2 highlights a missing signature and an unticked agreement', async ({ page }) => {
  await openSignFlow(page);
  await fillDetails(page);
  await page.getByRole('button', { name: 'Finish and sign' }).click();

  const summary = page.getByRole('alert').filter({ hasText: 'There are 2 problems' });
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('Add your signature: draw it, or choose Type.');
  await expect(summary).toContainText('Tick the box to agree to the sample agreement.');
  await expect(page.locator('.pad')).toHaveClass(/pad--invalid/);
  const agree = page.getByLabel('I have read the sample agreement and agree to sign it.');
  await expect(agree).toHaveAttribute('aria-invalid', 'true');

  // Fix the agreement only: the signature error stays.
  await agree.check();
  await expect(agree).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Finish and sign' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'There is a problem' })).toContainText(
    'Add your signature',
  );
  await page
    .getByRole('alert')
    .filter({ hasText: 'There is a problem' })
    .getByRole('link', { name: /Add your signature/ })
    .click();
  await expect(page.getByRole('radio', { name: 'Draw' })).toBeFocused();
  await drawStroke(page);
  await expect(page.locator('.pad')).not.toHaveClass(/pad--invalid/);
});

test('signs with a typed signature, prefilled from the full name, and downloads the PDF', async ({
  page,
}) => {
  await openSignFlow(page);
  await fillDetails(page);
  await page.getByRole('radio', { name: /Type/ }).check();
  await expect(page.getByRole('textbox', { name: 'Your name' })).toHaveValue(NAME);
  await page.getByRole('radio', { name: 'Formal' }).check();
  await page.getByLabel('I have read the sample agreement and agree to sign it.').check();
  await page.getByRole('button', { name: 'Finish and sign' }).click();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Step 3 of 3: Download' }),
  ).toBeFocused();
  await expect(
    page
      .getByRole('img', { name: /Preview of the signed Sample Service Agreement/ })
      .locator('.sig-img img'),
  ).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const file = await download;
  const bytes = await readFile((await file.path())!);
  expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
});

test('a signature drawn on the pad page is carried into the flow', async ({ page }) => {
  await page.goto(HOME);
  await drawStroke(page);
  await page.getByRole('link', { name: 'Sign a sample document →' }).click();
  await page.getByLabel('Full name').fill('Ada Lovelace');
  await page.getByRole('button', { name: /Continue/ }).click();
  await expect(
    page.getByText('Your signature from the pad is loaded. Clear it to sign again.'),
  ).toBeVisible();
  await page.getByLabel('I have read the sample agreement and agree to sign it.').check();
  await page.getByRole('button', { name: 'Finish and sign' }).click();
  await expect(page.getByRole('heading', { name: 'Step 3 of 3: Download' })).toBeVisible();
});

test('Back, Change signature and Start over keep and clear the right things', async ({ page }) => {
  await openSignFlow(page);
  await fillDetails(page);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Full name')).toHaveValue(NAME);
  await page.getByRole('button', { name: /Continue/ }).click();
  await signAndFinish(page);

  await page.getByRole('button', { name: 'Change signature' }).click();
  await expect(page.getByRole('heading', { name: 'Step 2 of 3: Sign' })).toBeFocused();
  await expect(page.getByText('Sign here')).toBeHidden();

  await page.getByRole('button', { name: 'Finish and sign' }).click();
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByRole('heading', { name: 'Step 1 of 3: Your details' })).toBeFocused();
  await expect(page.getByLabel('Full name')).toHaveValue('');
  await page.getByLabel('Full name').fill('Ada');
  await page.getByRole('button', { name: /Continue/ }).click();
  await expect(page.getByText('Sign here')).toBeVisible();
  await expect(
    page.getByLabel('I have read the sample agreement and agree to sign it.'),
  ).not.toBeChecked();
});

test('nothing leaves the browser: no request carries the form data or the signature', async ({
  page,
}) => {
  const requests: { method: string; url: string; body: string | null }[] = [];
  page.on('request', (r) =>
    requests.push({ method: r.method(), url: r.url(), body: r.postData() }),
  );
  await openSignFlow(page);
  await fillDetails(page);
  await signAndFinish(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  await download;

  for (const r of requests) {
    expect(new URL(r.url).hostname, r.url).toBe('127.0.0.1');
    if (!r.url.startsWith('blob:') && !r.url.startsWith('data:')) {
      expect(r.method, r.url).toBe('GET');
      expect(r.body, r.url).toBeNull();
      expect(decodeURIComponent(r.url)).not.toContain(NAME);
      expect(r.url).not.toContain('data:image');
    }
  }
  // After the form is finished the only requests are static files (chunks, fonts).
  expect(
    requests.filter((r) => /\/assets\/fonts\/IBMPlexSans-(Regular|SemiBold)\.ttf$/.test(r.url)),
  ).toHaveLength(2);
  const stored = await page.evaluate(() => [
    ...Object.entries(localStorage),
    ...Object.entries(sessionStorage),
  ]);
  expect(stored.every(([k]) => k.startsWith('signuture-demo:'))).toBe(true);
  expect(JSON.stringify(stored)).not.toContain(NAME);
  expect(JSON.stringify(stored)).not.toContain('data:image');
});

// Plain test (no guards fixture): Chromium logs the 404 of the document itself as a console error,
// which is exactly what GitHub Pages does for a deep link. Anything else is still a failure.
plainTest(
  'deep link: /sign opens the flow, and a refresh starts at step 1 again',
  async ({ page }) => {
    const url = SIGN;
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error' && !(m.text().includes('404') && m.location().url.endsWith(url))) {
        problems.push(`console error: ${m.text()}`);
      }
    });
    const response = await page.goto(url);
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign a sample document' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Step 1 of 3: Your details' })).toBeVisible();

    // A refresh starts again at step 1 with empty fields: nothing was stored (SEC-10).
    await page.getByLabel('Full name').fill(NAME);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Step 1 of 3: Your details' })).toBeVisible();
    await expect(page.getByLabel('Full name')).toHaveValue('');
    expect(problems).toEqual([]);
  },
);

test('is usable at 360 px without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openSignFlow(page);
  const noOverflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
  expect(await noOverflow()).toBe(true);
  await fillDetails(page);
  expect(await noOverflow()).toBe(true);
  await signAndFinish(page);
  expect(await noOverflow()).toBe(true);
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeVisible();
});

for (const scheme of ['light', 'dark'] as const) {
  test(`no accessibility violations in every step (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const axe = async () =>
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations;

    await openSignFlow(page);
    expect(await axe()).toEqual([]);

    await page.getByRole('button', { name: /Continue/ }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'There is a problem' })).toBeVisible();
    expect(await axe()).toEqual([]);

    await fillDetails(page);
    expect(await axe()).toEqual([]);

    await page.getByRole('button', { name: 'Finish and sign' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'There are 2 problems' })).toBeVisible();
    expect(await axe()).toEqual([]);

    await signAndFinish(page);
    expect(await axe()).toEqual([]);
  });
}
