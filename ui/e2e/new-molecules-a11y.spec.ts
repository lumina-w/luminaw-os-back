import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const components = [
  'sectionheader',
  'pageintro',
  'sociallinks',
  'chiplist',
  'filterbar',
  'card',
  'row',
  'byline',
  'emptystate',
  'pagination',
  'dialog',
  'confirmdialog',
  'bento',
  'projectbrief',
  'projectactions',
  'fileupload',
  'cookieconsent',
  'cookiepreferences',
  'marquee',
  'floatingactions',
];
for (const component of components) {
  test(`${component} passes accessibility checks`, async ({ page }) => {
    await page.goto(`/iframe.html?id=molecules-${component}--default`);
    await page.locator('#storybook-root > *').first().waitFor();
    await page.addStyleTag({
      content:
        '*, *::before, *::after { transition: none !important; animation: none !important; }',
    });
    let results;
    for (let attempt = 1; ; attempt++) {
      try {
        results = await new AxeBuilder({ page })
          .include('#storybook-root')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        break;
      } catch (error) {
        if (attempt === 5 || !String(error).includes('Axe is already running')) throw error;
        await page.waitForTimeout(500);
      }
    }
    expect(results.violations).toEqual([]);
  });
}
