import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(resolve(__dirname, '..', file), 'utf8');

const pkg = JSON.parse(read('package.json')) as {
  license: string;
  files: string[];
  publishConfig: { registry: string; access: string };
};

describe('package publish config', () => {
  // @semantic-release/npm only attempts npm trusted publishing (OIDC) when the
  // registry equals "https://registry.npmjs.org/" exactly; without the trailing
  // slash it falls back to an NPM_TOKEN this repo does not have.
  it('targets the public npm registry in the exact form OIDC publishing needs', () => {
    expect(pkg.publishConfig.registry).toBe('https://registry.npmjs.org/');
  });

  it('publishes as a public package', () => {
    expect(pkg.publishConfig.access).toBe('public');
  });

  it('licenses the code under Apache-2.0 and ships the NOTICE that reserves the brand assets', () => {
    expect(pkg.license).toBe('Apache-2.0');
    expect(read('LICENSE')).toContain('Apache License\n                           Version 2.0');
    expect(pkg.files).toContain('NOTICE');
    expect(read('NOTICE')).toMatch(/Brand assets, all rights reserved/);
    expect(read('NOTICE')).toContain('dist/brands/');
  });
});
