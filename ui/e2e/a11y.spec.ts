import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const stories = [
  'atoms--buttons',
  'atoms--icon-buttons',
  'atoms--spinners',
  'atoms--floating-buttons',
  'atoms--text-links',
  'atoms--labels',
  'atoms--chips',
  'atoms--badges',
  'atoms--dividers',
  'atoms--typography',
  'atoms--text-tones',
  'atoms--icons',
  'foundations-tokens--colors',
  'foundations-tokens--typography',
  'foundations-brands--assets',
];

for (const theme of ['light', 'dark']) {
  for (const id of stories) {
    test(`${id} passes WCAG 2.2 AA (${theme})`, async ({ page }) => {
      await page.goto(`/iframe.html?id=${id}&globals=theme:${theme}`);
      await page.locator('#storybook-root > *').first().waitFor();
      const results = await new AxeBuilder({ page })
        .include('#storybook-root')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations).toEqual([]);
    });
  }
}
