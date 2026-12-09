// Keeps the `'use client'` directive of each source module in its built file.
// Next.js and any React Server Components bundler only treat a module as a
// Client Component when its first statement is that directive; the library
// build (preserveModules) must not lose it, or importing a stateful component
// from a Server Component breaks at render. Runs after `vite build`.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Whether the first statement is `'use client'`, after any whitespace and
 * comments. A linear scan instead of a regular expression, so a long run of
 * comments cannot make it backtrack.
 */
export function hasClientDirective(source) {
  let index = 0;
  while (index < source.length) {
    if (/\s/.test(source[index])) {
      index += 1;
    } else if (source.startsWith('//', index)) {
      const end = source.indexOf('\n', index);
      if (end === -1) return false;
      index = end + 1;
    } else if (source.startsWith('/*', index)) {
      const end = source.indexOf('*/', index + 2);
      if (end === -1) return false;
      index = end + 2;
    } else {
      break;
    }
  }
  return source.startsWith("'use client'", index) || source.startsWith('"use client"', index);
}

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.(stories|test)\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Adds the directive to every built file whose source has it; returns the files it checked. */
export function ensureClientDirectives(srcDir, distDir) {
  const checked = [];
  for (const source of sourceFiles(srcDir)) {
    if (!hasClientDirective(readFileSync(source, 'utf8'))) continue;
    const built = join(distDir, relative(srcDir, source).replace(/\.tsx?$/, '.js'));
    if (!existsSync(built)) {
      const name = relative(process.cwd(), source);
      throw new Error(`${name} is a client module but ${built} was not built`);
    }
    const code = readFileSync(built, 'utf8');
    if (!hasClientDirective(code)) writeFileSync(built, `'use client';\n${code}`);
    checked.push(built);
  }
  return checked;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const checked = ensureClientDirectives(resolve('src'), resolve('dist'));
  console.log(`'use client' kept in ${checked.length} built modules`);
}
