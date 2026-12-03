import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const distRoot = path.resolve('dist');
const declarationFiles = [];

function collect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) collect(entryPath);
    else if (entry.name.endsWith('.d.ts')) declarationFiles.push(entryPath);
  }
}

function declarationPath(modulePath) {
  const base = path.resolve(distRoot, modulePath);
  if (modulePath.endsWith('.css')) return base;
  for (const candidate of [`${base}.d.ts`, path.join(base, 'index.d.ts')]) {
    try {
      readFileSync(candidate);
      return candidate;
    } catch {
      // Try the next TypeScript module shape.
    }
  }
  throw new Error(`Cannot resolve declaration alias @/${modulePath} from dist.`);
}

collect(distRoot);
for (const file of declarationFiles) {
  const source = readFileSync(file, 'utf8');
  const rewritten = source.replace(/(['"])@\/([^'"]+)\1/g, (_match, quote, aliasPath) => {
    const modulePath = aliasPath === 'styles/index.css' ? 'styles.css' : aliasPath;
    const target = declarationPath(modulePath);
    let relative = path.relative(path.dirname(file), target).split(path.sep).join('/');
    relative = relative.replace(/\.d\.ts$/, '');
    if (!relative.startsWith('.')) relative = `./${relative}`;
    return `${quote}${relative}${quote}`;
  });
  if (rewritten !== source) writeFileSync(file, rewritten);
}
