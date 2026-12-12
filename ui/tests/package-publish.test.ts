import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(resolve(__dirname, '..', file), 'utf8');

const pkg = JSON.parse(read('package.json')) as {
  name: string;
  private: boolean;
  license: string;
  files: string[];
  publishConfig?: unknown;
};

describe('package config', () => {
  // The monorepo standard: the library is consumed inside the repository as
  // workspace:^X.Y.Z and never published to a registry; outside consumers
  // install the tarball attached to each ui-vX.Y.Z release.
  it('is the private workspace package @luminaw/ui', () => {
    expect(pkg.name).toBe('@luminaw/ui');
    expect(pkg.private).toBe(true);
    expect(pkg.publishConfig).toBeUndefined();
  });

  it('licenses the code under Apache-2.0 and ships the NOTICE that reserves the brand assets', () => {
    expect(pkg.license).toBe('Apache-2.0');
    expect(read('LICENSE')).toContain('Apache License\n                           Version 2.0');
    expect(pkg.files).toContain('NOTICE');
    expect(read('NOTICE')).toMatch(/Brand assets, all rights reserved/);
    expect(read('NOTICE')).toContain('dist/brands/');
  });
});
