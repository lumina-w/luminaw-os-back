import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..');
const componentsDir = resolve(root, 'src/components');
const { ensureClientDirectives, hasClientDirective } = (await import(
  pathToFileURL(resolve(root, 'scripts/client-directives.mjs')).href
)) as {
  ensureClientDirectives: (srcDir: string, distDir: string) => string[];
  hasClientDirective: (source: string) => boolean;
};

function componentModules(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return componentModules(path);
    return /\.tsx$/.test(entry.name) && !/\.(stories|test)\.tsx$/.test(entry.name) ? [path] : [];
  });
}

const REACT_IMPORT = /import\s*\{([^}]*)\}\s*from\s*'react'/g;
const INLINE_HANDLER = /\bon[A-Z]\w*=\{\s*(?:\([^)]*\)|[a-z]\w*)\s*=>/;

/** A module must be a Client Component when it calls a React hook or creates an event handler. */
function needsClient(source: string) {
  const usesHook = [...source.matchAll(REACT_IMPORT)].some(([, names]) =>
    /\buse[A-Z]\w*/.test(names.replace(/\btype\s+\w+/g, '')),
  );
  return usesHook || INLINE_HANDLER.test(source);
}

describe('React Server Components boundaries', () => {
  it.each(componentModules(componentsDir).map((path) => [relative(componentsDir, path), path]))(
    '%s starts with the client directive only when it needs one',
    (_name, path) => {
      const source = readFileSync(path, 'utf8');
      expect(hasClientDirective(source)).toBe(needsClient(source));
    },
  );
});

describe('hasClientDirective', () => {
  it('finds the directive after comments and only as the first statement', () => {
    expect(hasClientDirective("// a\n/* b */\n'use client';\n")).toBe(true);
    expect(hasClientDirective('"use client";')).toBe(true);
    expect(hasClientDirective("import x from 'y';\n'use client';\n")).toBe(false);
    expect(hasClientDirective('/* never closed')).toBe(false);
  });

  it('scans a long run of comments in linear time', () => {
    const started = performance.now();
    expect(hasClientDirective(`/*${'*//*'.repeat(50_000)}`)).toBe(false);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe('ensureClientDirectives', () => {
  let tmp = '';
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  function setup(files: Record<string, string>) {
    tmp = mkdtempSync(join(tmpdir(), 'w-ui-directives-'));
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(join(tmp, path, '..'), { recursive: true });
      writeFileSync(join(tmp, path), content);
    }
  }

  it('restores the directive the bundler dropped and leaves server modules alone', () => {
    setup({
      'src/a/client.tsx': "'use client';\n\nexport const A = 1;\n",
      'src/a/server.tsx': 'export const B = 1;\n',
      'src/a/client.stories.tsx': "'use client';\n",
      'dist/a/client.js': 'export const A = 1;\n',
      'dist/a/server.js': 'export const B = 1;\n',
    });
    const checked = ensureClientDirectives(join(tmp, 'src'), join(tmp, 'dist'));
    expect(checked).toEqual([join(tmp, 'dist/a/client.js')]);
    expect(readFileSync(join(tmp, 'dist/a/client.js'), 'utf8')).toBe("'use client';\nexport const A = 1;\n");
    expect(readFileSync(join(tmp, 'dist/a/server.js'), 'utf8')).toBe('export const B = 1;\n');
  });

  it('does not add a second directive when the build kept it', () => {
    setup({
      'src/c.tsx': "/* note */\n'use client';\nexport const C = 1;\n",
      'dist/c.js': '"use client";\nexport const C = 1;\n',
    });
    ensureClientDirectives(join(tmp, 'src'), join(tmp, 'dist'));
    expect(readFileSync(join(tmp, 'dist/c.js'), 'utf8')).toBe('"use client";\nexport const C = 1;\n');
  });

  it('fails when a client module was not built', () => {
    setup({ 'src/d.tsx': "'use client';\nexport const D = 1;\n" });
    expect(() => ensureClientDirectives(join(tmp, 'src'), join(tmp, 'dist'))).toThrow(/was not built/);
  });
});
