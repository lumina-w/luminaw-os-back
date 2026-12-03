import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const distDir = resolve('dist');
mkdirSync(distDir, { recursive: true });

for (const file of ['tokens.css', 'theme.css']) {
  copyFileSync(resolve('src/styles', file), resolve(distDir, file));
}
copyFileSync(resolve('src/tokens/tokens.json'), resolve(distDir, 'tokens.json'));
const fontsCss = readFileSync(resolve('src/styles/fonts.css'), 'utf8').replaceAll(
  '../assets/fonts/',
  './fonts/',
);
writeFileSync(resolve(distDir, 'fonts.css'), fontsCss);

// Raw files for consumers without a JS bundler (Astro public/, Django static/).
for (const directory of ['fonts', 'icons', 'brands']) {
  cpSync(resolve('src/assets', directory), resolve(distDir, directory), { recursive: true });
}
