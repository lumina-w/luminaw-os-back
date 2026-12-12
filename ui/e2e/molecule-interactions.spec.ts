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
    // The dialog fades and scales in; measure it once the transition ends.
    await dialog.evaluate((node) =>
      Promise.all(node.getAnimations().map((animation) => animation.finished)),
    );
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

test('sidebar icons sit on the text center and collapsed tooltips open to the right', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=organisms-sidebar--default&viewMode=story');
  const sidebar = page.locator('.w-sidebar').first();
  await sidebar.getByRole('button', { name: 'Team' }).click();
  const link = sidebar.getByRole('link', { name: 'Members' });
  await expect(link).toBeVisible();
  const centers = await link.evaluate((node) => {
    const center = (element: Element) => {
      const box = element.getBoundingClientRect();
      return box.top + box.height / 2;
    };
    const label = node.querySelector('.w-nav-link__label')!;
    return { icon: center(label.querySelector('svg')!), label: center(label) };
  });
  expect(Math.abs(centers.icon - centers.label)).toBeLessThanOrEqual(1);

  await sidebar.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect.poll(() => sidebar.evaluate((node) => node.getAnimations().length)).toBe(0);
  const collapsed = sidebar.getByRole('link', { name: 'Members' });
  const icon = await collapsed.locator('svg').boundingBox();
  const box = await collapsed.boundingBox();
  expect(Math.abs(icon!.x + icon!.width / 2 - (box!.x + box!.width / 2))).toBeLessThanOrEqual(1);

  await collapsed.hover();
  const bubble = page.locator('body > .w-tooltip__bubble--right', { hasText: 'Members' });
  await expect(bubble).toBeVisible();
  const bubbleBox = await bubble.boundingBox();
  expect(bubbleBox!.x).toBeGreaterThanOrEqual(box!.x + box!.width);

  const planned = sidebar.getByRole('link', { name: /Forecasts/ });
  const plannedIcon = await planned.locator('svg').boundingBox();
  const plannedBox = await planned.boundingBox();
  expect(
    Math.abs(plannedIcon!.x + plannedIcon!.width / 2 - (plannedBox!.x + plannedBox!.width / 2)),
  ).toBeLessThanOrEqual(1);
  await planned.hover();
  const reason = page.locator('.w-tooltip__bubble', { hasText: 'Coming in a later release' });
  const shown = reason.filter({ visible: true });
  await expect(shown).toHaveCount(1);
  await expect(shown).toHaveClass(/w-tooltip__bubble--right/);
});

test('folded sidebar groups stack without extra space', async ({ page }) => {
  await page.goto('/iframe.html?id=organisms-sidebar--default&viewMode=story');
  const sidebar = page.locator('.w-sidebar').first();
  const business = await sidebar.getByRole('button', { name: 'Team' }).boundingBox();
  const operations = await sidebar.getByRole('button', { name: 'Reports' }).boundingBox();
  expect(operations!.y - (business!.y + business!.height)).toBeLessThanOrEqual(4);
});
