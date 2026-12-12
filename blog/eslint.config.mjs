import { FlatCompat } from '@eslint/eslintrc';
import { createRequire } from 'module';
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// In the pnpm workspace the root hoists every eslint-plugin-*, so a plugin
// resolved from this folder could be another package's major (web's
// react-hooks 7). Resolve them where eslint-config-next declares them.
const require = createRequire(import.meta.url);
const compat = new FlatCompat({
  baseDirectory: __dirname,
  resolvePluginsRelativeTo: dirname(require.resolve('eslint-config-next/package.json')),
});

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts'] },
];

export default eslintConfig;
