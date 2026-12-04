import { expect, test } from '@playwright/test';

test('sign out and its icon share the danger color', async ({ page }) => {
  await page.goto('/iframe.html?id=molecules-dropdownmenu--default&viewMode=story');
  await page.getByRole('button', { name: 'Account' }).first().click();
  const item = page.getByRole('menuitem', { name: 'Sign out' }).first();
  await expect(item).toBeVisible();
  const colors = await item.evaluate((node) => ({
    text: getComputedStyle(node).color,
    icon: getComputedStyle(node.querySelector('svg')!).color,
  }));
  expect(colors.icon).toBe(colors.text);
  await expect(item).toHaveClass(/w-menu__item--danger/);
});

test('code block wraps long content within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/iframe.html?id=molecules-codeblock--default&viewMode=story');
  const block = page.locator('.w-code-block').first();
  const code = block.locator('code');
  await code.evaluate((node) => {
    node.textContent = 'a'.repeat(200);
  });
  await expect(block).toBeVisible();
  expect(await block.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  expect(await code.evaluate((node) => node.getBoundingClientRect().height)).toBeGreaterThan(30);
});

for (const story of ['dialog', 'confirmdialog']) {
  test(`${story} has a responsive panel and a wrapping trigger`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(`/iframe.html?id=molecules-${story}--default&viewMode=story`);
    const trigger = page.locator('.w-dialog-trigger').first();
    await expect(trigger).toBeVisible();
    await trigger.locator('.w-button__label').evaluate((node) => {
      node.textContent = 'A long label for opening a dialog with additional details';
    });
    const triggerBox = await trigger.boundingBox();
    expect(triggerBox?.width).toBeGreaterThanOrEqual(192);
    expect(await trigger.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox?.width).toBeCloseTo(288, 0);
  });
}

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

test('tab list never scrolls vertically', async ({ page }) => {
  await page.goto('/iframe.html?id=molecules-tabs--default&viewMode=story');
  const list = page.locator('.w-tabs__list').first();
  await expect(list).toBeVisible();
  expect(await list.evaluate((node) => node.scrollHeight <= node.clientHeight)).toBe(true);
  expect(await list.evaluate((node) => getComputedStyle(node).overflowY)).toBe('hidden');
});
