import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const stories = [
  'atoms-overview--buttons',
  'atoms-overview--icon-buttons',
  'atoms-overview--spinners',
  'atoms-overview--floating-buttons',
  'atoms-overview--text-links',
  'atoms-overview--labels',
  'atoms-overview--chips',
  'atoms-overview--badges',
  'atoms-overview--dividers',
  'atoms-overview--typography',
  'atoms-overview--text-tones',
  'atoms-overview--form-controls',
  'atoms-overview--avatars',
  'atoms-overview--utilities',
  'atoms-overview--icons',
  'atoms-overview--links-and-toggles',
  'atoms-overview--tags',
  'atoms-overview--markers-and-code',
  'atoms-overview--prices-and-numerals',
  'atoms-overview--switches',
  'atoms-overview--sliders',
  'atoms-overview--tooltips',
  'atoms-overview--skeletons',
  'molecules-overview--logos',
  'molecules-overview--meta-lines',
  'molecules-overview--quotes',
  'molecules-overview--figures',
  'molecules-overview--code-blocks',
  'molecules-overview--notices',
  'molecules-overview--stats',
  'molecules-overview--breadcrumb-trails',
  'molecules-overview--tab-sets',
  'molecules-overview--page-loaders',
  'molecules-overview--fields',
  'molecules-overview--dropdown-menus',
  'molecules-overview--segmented-filters',
  'molecules-overview--toasts',
  'molecules-overview--search-fields',
  'molecules-overview--disclosures',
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
