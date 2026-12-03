import { expect, test } from '@playwright/test';

test('confirmation dialog traps focus and restores it when cancelled', async ({ page }) => {
  await page.goto('/iframe.html?id=molecules-confirmdialog--default&viewMode=story');
  const open = page.getByRole('button', { name: 'Open confirmation' }).first();
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Remove item?' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(open).toBeFocused();
});

test('pagination changes its current page', async ({ page }) => {
  await page.goto('/iframe.html?id=molecules-pagination--default&viewMode=story');
  const surface = page.getByRole('region', { name: 'light surface' });
  await surface.getByRole('button', { name: 'Next' }).click();
  await expect(surface.getByRole('button', { name: 'Page 2' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});
