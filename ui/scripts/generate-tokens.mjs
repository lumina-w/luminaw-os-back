import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(readFileSync(resolve(packageRoot, 'src/tokens/tokens.json'), 'utf8'));

const PREFIX = 'w';
const DEFAULT_BRAND = 'wavival';
const DARK_SCOPE = ':is(.dark, [data-theme="dark"])';

const cssVar = (...parts) => `--${PREFIX}-${parts.join('-')}`;

// "{palette.blue-500}" becomes var(--w-palette-blue-500), so every semantic token keeps a
// readable link to its primitive in the generated CSS.
const resolveValue = (value) =>
  String(value).replace(/\{([a-z0-9-]+)\.([a-z0-9-]+)\}/g, (match, group, key) => {
    if (!(group in tokens) || !(key in tokens[group])) {
      throw new Error(`Unknown token reference ${match}`);
    }
    return `var(${cssVar(group, key)})`;
  });

const declarations = (entries, indent = '  ') =>
  entries.map(([name, value]) => `${indent}${name}: ${resolveValue(value)};`);

const colorEntries = (colors) =>
  Object.entries(colors).map(([key, value]) => [cssVar('color', key), value]);

const brandColors = (brand, mode) => tokens.brand[brand]?.[mode] ?? {};

const staticEntries = [];
for (const [key, value] of Object.entries(tokens.palette))
  staticEntries.push([cssVar('palette', key), value]);
for (const [key, value] of Object.entries(tokens.font.family))
  staticEntries.push([cssVar('font-family', key), value]);
for (const [key, value] of Object.entries(tokens.font.weight))
  staticEntries.push([cssVar('font-weight', key), value]);
for (const [key, style] of Object.entries(tokens.font.style)) {
  staticEntries.push(
    [cssVar('font', key, 'family'), `var(${cssVar('font-family', style.family)})`],
    [cssVar('font', key, 'weight'), `var(${cssVar('font-weight', style.weight)})`],
    [cssVar('font', key, 'size'), style.size],
    [cssVar('font', key, 'line-height'), style.lineHeight],
    [cssVar('font', key, 'letter-spacing'), style.letterSpacing],
  );
}
for (const group of [
  'space',
  'layout',
  'size',
  'radius',
  'border',
  'shadow',
  'blur',
  'opacity',
  'focus',
  'breakpoint',
  'z-index',
]) {
  for (const [key, value] of Object.entries(tokens[group]))
    staticEntries.push([cssVar(group, key), value]);
}
for (const [key, value] of Object.entries(tokens.motion.duration))
  staticEntries.push([cssVar('duration', key), value]);
for (const [key, value] of Object.entries(tokens.motion.easing))
  staticEntries.push([cssVar('easing', key), value]);

const lightColors = { ...tokens.color.light, ...brandColors(DEFAULT_BRAND, 'light') };
const darkColors = { ...tokens.color.dark, ...brandColors(DEFAULT_BRAND, 'dark') };

const lines = [
  '/* Generated from src/tokens/tokens.json by scripts/generate-tokens.mjs. Do not edit by hand. */',
  '',
  ':root,',
  '[data-theme="light"] {',
  '  color-scheme: light;',
  ...declarations(staticEntries),
  ...declarations(colorEntries(lightColors)),
  '}',
  '',
  '.dark,',
  '[data-theme="dark"] {',
  '  color-scheme: dark;',
  ...declarations(colorEntries(darkColors)),
  '}',
  '',
  '@media (prefers-color-scheme: dark) {',
  '  [data-theme="system"] {',
  '    color-scheme: dark;',
  ...declarations(colorEntries(darkColors), '    '),
  '  }',
  '}',
];

for (const brand of Object.keys(tokens.brand)) {
  const selector = `[data-brand="${brand}"]`;
  lines.push(
    '',
    `${selector} {`,
    ...declarations(colorEntries(brandColors(brand, 'light'))),
    '}',
    '',
    `${DARK_SCOPE}${selector},`,
    `${DARK_SCOPE} ${selector} {`,
    ...declarations(colorEntries(brandColors(brand, 'dark'))),
    '}',
    '',
    '@media (prefers-color-scheme: dark) {',
    `  [data-theme="system"]${selector},`,
    `  [data-theme="system"] ${selector} {`,
    ...declarations(colorEntries(brandColors(brand, 'dark')), '    '),
    '  }',
    '}',
  );
}

lines.push(
  '',
  '@media (prefers-reduced-motion: reduce) {',
  '  :root {',
  ...Object.keys(tokens.motion.duration).map((key) => `    ${cssVar('duration', key)}: 0.01ms;`),
  '  }',
  '}',
);

writeFileSync(resolve(packageRoot, 'src/styles/tokens.css'), `${lines.join('\n')}\n`);
