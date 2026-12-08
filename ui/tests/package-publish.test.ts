import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync(resolve(__dirname, '..', 'package.json'), 'utf8')) as {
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
});
