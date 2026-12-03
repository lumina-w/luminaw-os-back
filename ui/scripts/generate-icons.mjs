import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const iconDir = resolve(packageRoot, 'src/assets/icons');
const entries = readdirSync(iconDir)
  .filter((file) => file.endsWith('.svg'))
  .sort()
  .map((file) => {
    const svg = readFileSync(resolve(iconDir, file), 'utf8');
    const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1];
    const body = svg.match(/<svg[^>]*>([\s\S]*)<\/svg>/)?.[1]?.trim();
    if (!viewBox || !body) throw new Error(`Cannot parse ${file}`);
    return [basename(file, '.svg'), { viewBox, body: body.replace(/\n/g, '') }];
  });

const source = [
  '// Generated from src/assets/icons by scripts/generate-icons.mjs. Do not edit by hand.',
  `export const iconData = ${JSON.stringify(Object.fromEntries(entries), null, 2)} as const;`,
  '',
  'export type IconName = keyof typeof iconData;',
  '',
].join('\n');
writeFileSync(resolve(packageRoot, 'src/icons/icon-data.ts'), source);
