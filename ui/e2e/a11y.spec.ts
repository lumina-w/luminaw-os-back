import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const stories = [
  'atoms--buttons',
  'atoms--icons',
  'foundations-tokens--colors',
  'foundations-tokens--typography',
];

for (const brand of ['wavival', 'lumina-w']) {
  for (const theme of ['light', 'dark']) {
    for (const id of stories) {
      test(`${id} passes WCAG 2.2 AA (${brand}, ${theme})`, async ({ page }) => {
        await page.goto(`/iframe.html?id=${id}&globals=theme:${theme};brand:${brand}`);
        await page.locator('#storybook-root > *').first().waitFor();
        const results = await new AxeBuilder({ page })
          .include('#storybook-root')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(results.violations).toEqual([]);
      });
    }
  }
}
