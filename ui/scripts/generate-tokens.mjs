import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(readFileSync(resolve(packageRoot, 'src/tokens/tokens.json'), 'utf8'));

const PREFIX = 'w';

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
    [cssVar('font', key, 'text-transform'), style.textTransform],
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

const lightColors = tokens.color.light;
const darkColors = tokens.color.dark;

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
  '/* Surfaces that keep one mode inside a page of the other (dark nav, footer, CTA band). */',
  '[data-surface="dark"] {',
  '  color-scheme: dark;',
  ...declarations(colorEntries(darkColors)),
  '}',
  '',
  '[data-surface="light"] {',
  '  color-scheme: light;',
  ...declarations(colorEntries(lightColors)),
  '}',
  '',
  '@media (prefers-color-scheme: dark) {',
  '  [data-theme="system"] {',
  '    color-scheme: dark;',
  ...declarations(colorEntries(darkColors), '    '),
  '  }',
  '}',
];

lines.push(
  '',
  '@media (prefers-reduced-motion: reduce) {',
  '  :root {',
  ...Object.keys(tokens.motion.duration).map((key) => `    ${cssVar('duration', key)}: 0.01ms;`),
  '  }',
  '}',
);

writeFileSync(resolve(packageRoot, 'src/styles/tokens.css'), `${lines.join('\n')}\n`);

// One class per text style, so components and plain HTML (Django, Astro) share the scale.
const textClasses = [
  '/* Generated from src/tokens/tokens.json by scripts/generate-tokens.mjs. Do not edit by hand. */',
  '@layer components {',
];
for (const key of Object.keys(tokens.font.style)) {
  textClasses.push(
    `  .w-text--${key} {`,
    `    font-family: var(${cssVar('font', key, 'family')});`,
    `    font-weight: var(${cssVar('font', key, 'weight')});`,
    `    font-size: var(${cssVar('font', key, 'size')});`,
    `    line-height: var(${cssVar('font', key, 'line-height')});`,
    `    letter-spacing: var(${cssVar('font', key, 'letter-spacing')});`,
    `    text-transform: var(${cssVar('font', key, 'text-transform')});`,
    '  }',
  );
}
textClasses.push('}');
writeFileSync(resolve(packageRoot, 'src/styles/typography.css'), `${textClasses.join('\n')}\n`);
