import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { openApiDocument, type PathItem } from '@/lib/openapi/document';

const API_DIR = path.resolve(__dirname, '../../app/api');
const HTTP_METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const;

type Handler = { file: string; path: string; catchAll: boolean; methods: string[] };

function routeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(full);
    return /^route\.(ts|tsx|js)$/.test(entry.name) ? [full] : [];
  });
}

/** Exported HTTP methods: `export async function GET`, `export const GET =`, `export { x as GET }`. */
function exportedMethods(source: string): string[] {
  const found = new Set<string>();
  for (const m of source.matchAll(/export\s+(?:async\s+)?function\s+([A-Z]+)\b/g)) found.add(m[1]);
  for (const m of source.matchAll(/export\s+(?:const|let|var)\s+([A-Z]+)\s*=/g)) found.add(m[1]);
  for (const block of source.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of block[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (name) found.add(name);
    }
  }
  return [...found].filter((name) => (HTTP_METHODS as readonly string[]).includes(name)).sort();
}

function handlers(): Handler[] {
  return routeFiles(API_DIR).map((file) => {
    const segments = path.relative(API_DIR, path.dirname(file)).split(path.sep).filter(Boolean);
    const catchAll = segments.some((s) => s.startsWith('[...') || s.startsWith('[[...'));
    const kept = catchAll ? segments.slice(0, segments.findIndex((s) => s.includes('...'))) : segments;
    const apiPath = ['/api', ...kept.map((s) => s.replace(/^\[(.+)\]$/, '{$1}'))].join('/');
    return { file: path.relative(API_DIR, file), path: apiPath, catchAll, methods: exportedMethods(readFileSync(file, 'utf8')) };
  });
}

const documented = Object.entries(openApiDocument.paths).flatMap(([p, item]) =>
  Object.keys(item as PathItem).map((method) => ({ path: p, method: method.toUpperCase() })),
);

function servedBy(docPath: string, method: string): Handler | undefined {
  return handlers().find(
    (h) =>
      h.methods.includes(method) &&
      (h.catchAll ? docPath.startsWith(`${h.path}/`) : docPath === h.path),
  );
}

describe('OpenAPI document drift', () => {
  it('finds the route handlers (sanity check of the scanner)', () => {
    const all = handlers();
    expect(all.length).toBeGreaterThanOrEqual(12);
    expect(all.find((h) => h.path === '/api/auth')?.methods).toEqual(['GET', 'POST']);
    expect(all.find((h) => h.path === '/api/posts/{id}')?.methods).toEqual(['DELETE', 'PATCH']);
  });

  it('documents every exported method of every route handler', () => {
    const missing = handlers().flatMap((h) =>
      h.methods
        .filter((method) =>
          h.catchAll
            ? !documented.some((d) => d.method === method && d.path.startsWith(`${h.path}/`))
            : !documented.some((d) => d.method === method && d.path === h.path),
        )
        .map((method) => `${method} ${h.path}${h.catchAll ? '/*' : ''} (src/app/api/${h.file})`),
    );
    expect(missing, 'Add these to src/lib/openapi/document.ts').toEqual([]);
  });

  it('documents nothing that no route handler serves', () => {
    const stale = documented.filter((d) => !servedBy(d.path, d.method)).map((d) => `${d.method} ${d.path}`);
    expect(stale, 'Remove these from src/lib/openapi/document.ts or add the handler').toEqual([]);
  });

  it('declares every path parameter and an explicit auth requirement on every operation', () => {
    for (const [p, item] of Object.entries(openApiDocument.paths)) {
      const params = [...p.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
      for (const [method, op] of Object.entries(item as PathItem)) {
        expect(Array.isArray(op?.security), `${method} ${p} needs security`).toBe(true);
        const declared = (op?.parameters ?? []).filter((x) => x.in === 'path').map((x) => x.name);
        expect(declared.sort(), `${method} ${p} path parameters`).toEqual([...params].sort());
      }
    }
  });

  it('uses unique operation ids', () => {
    const ids = Object.values(openApiDocument.paths).flatMap((item) => Object.values(item as PathItem).map((op) => op?.operationId));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('exportedMethods', () => {
  it('reads the three export styles and ignores non-methods', () => {
    const src = `export const dynamic = 'force-dynamic';
export async function GET() {}
export function POST() {}
export const PATCH = handler;
export { handler as DELETE, helper };`;
    expect(exportedMethods(src)).toEqual(['DELETE', 'GET', 'PATCH', 'POST']);
  });
});
