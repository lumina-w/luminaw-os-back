import { expect, test } from '@playwright/test';

for (const id of [
  'atoms-button--default',
  'atoms-button--secondary',
  'atoms-button--ghost',
  'atoms-button--tertiary',
  'atoms-floatingbutton--default',
  'atoms-floatingbutton--secondary',
]) {
  test(`${id} shows both surfaces`, async ({ page }) => {
    await page.goto(`/iframe.html?id=${id}&viewMode=story`);
    await expect(page.getByRole('region', { name: 'light surface' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'dark surface' })).toBeVisible();
  });
}

test('tertiary loading uses its underline and no icon', async ({ page }) => {
  await page.goto('/iframe.html?id=atoms-button--tertiary&viewMode=story');
  const loading = page.getByRole('button', { name: 'Loading' }).first();
  await expect(loading).toHaveAttribute('aria-busy', 'true');
  await expect(loading.locator('svg, .w-spinner')).toHaveCount(0);
  const line = loading.locator('.w-button__label');
  await expect
    .poll(() => line.evaluate((node) => getComputedStyle(node, '::after').animationName))
    .toBe('w-tertiary-loading');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() => line.evaluate((node) => getComputedStyle(node, '::after').animationName))
    .toBe('none');
});

test('spinner respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/iframe.html?id=atoms-spinner--default&viewMode=story');
  const spinner = page.locator('.w-spinner').first();
  await expect(spinner).toBeVisible();
  await expect
    .poll(() => spinner.evaluate((node) => getComputedStyle(node).animationName))
    .toBe('none');
});

test('native disabled fields show their reason on focus', async ({ page }) => {
  await page.goto('/iframe.html?id=atoms-input--disabled&viewMode=story');
  const field = page.getByRole('textbox', { name: 'Name' }).first();
  await expect(field).toBeDisabled();
  const descriptionId = await field.getAttribute('aria-describedby');
  expect(descriptionId).toBeTruthy();
  await field.locator('..').focus();
  await expect(page.getByRole('tooltip', { name: 'Set by your account' }).first()).toBeVisible();
});

test('secondary floating button links back to the top', async ({ page }) => {
  await page.goto('/iframe.html?id=atoms-floatingbutton--secondary&viewMode=story');
  const link = page.getByRole('link', { name: 'Back to top' }).first();
  await expect(link).toHaveAttribute('href', '#top');
  await expect(link).toHaveClass(/w-floating-button--secondary/);
});

test('multiple choice chips allow independent selections', async ({ page }) => {
  await page.goto('/iframe.html?id=atoms-choicechip--multiple&viewMode=story');
  const light = page.getByRole('region', { name: 'light surface' });
  const dark = page.getByRole('region', { name: 'dark surface' });
  await light.getByRole('checkbox', { name: 'Design' }).check();
  await expect(light.getByRole('checkbox', { name: 'Development' })).toBeChecked();
  await expect(light.getByRole('checkbox', { name: 'Design' })).toBeChecked();
  await expect(dark.getByRole('checkbox', { name: 'Design' })).not.toBeChecked();
});
