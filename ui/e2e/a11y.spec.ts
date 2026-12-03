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
  'atoms--form-controls',
  'atoms--avatars',
  'atoms--utilities',
  'atoms--icons',
  'atoms--links-and-toggles',
  'atoms--tags',
  'atoms--markers-and-code',
  'atoms--prices-and-numerals',
  'atoms--switches',
  'atoms--sliders',
  'atoms--tooltips',
  'atoms--skeletons',
  'molecules--logos',
  'molecules--meta-lines',
  'molecules--quotes',
  'molecules--figures',
  'molecules--code-blocks',
  'molecules--notices',
  'molecules--stats',
  'molecules--breadcrumb-trails',
  'molecules--tab-sets',
  'molecules--page-loaders',
  'molecules--fields',
  'molecules--dropdown-menus',
  'molecules--segmented-filters',
  'molecules--toasts',
  'foundations-tokens--colors',
  'foundations-tokens--palette',
  'foundations-tokens--typography',
  'foundations-brands--assets',
];

for (const theme of ['light', 'dark']) {
  for (const id of stories) {
    test(`${id} passes WCAG 2.2 AA (${theme})`, async ({ page }) => {
      await page.goto(`/iframe.html?id=${id}&globals=theme:${theme}`);
      await page.locator('#storybook-root > *').first().waitFor();
      // Contrast is measured on settled colors, not halfway through a theme transition.
      await page.addStyleTag({
        content:
          '*, *::before, *::after { transition: none !important; animation: none !important; }',
      });
      const analyze = () =>
        new AxeBuilder({ page })
          .include('#storybook-root')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
      // Storybook's a11y addon runs axe in the same frame on load; wait for it to finish.
      let results;
      for (let attempt = 1; ; attempt++) {
        try {
          results = await analyze();
          break;
        } catch (error) {
          if (attempt === 5 || !String(error).includes('Axe is already running')) throw error;
          await page.waitForTimeout(500);
        }
      }
      expect(results.violations).toEqual([]);
    });
  }
}
