#!/usr/bin/env node
// Prints every root script with its description from "scripts-help" in the
// root package.json. Scripts without a description are listed and reported.

import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

// The repository root, whichever package directory pnpm runs this from.
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const scripts = Object.keys(pkg.scripts ?? {});
const help = pkg['scripts-help'] ?? {};

const width = Math.max(...scripts.map((name) => name.length));
const missing = [];

console.log('Usage: pnpm run <script>\n');
for (const name of scripts) {
  const description = help[name];
  if (!description) missing.push(name);
  console.log(`  ${name.padEnd(width)}  ${description ?? '(no description)'}`);
}

const stale = Object.keys(help).filter((name) => !scripts.includes(name));

if (missing.length > 0) {
  console.warn(`\nWarning: no "scripts-help" entry for: ${missing.join(', ')}`);
}
if (stale.length > 0) {
  console.warn(`\nWarning: "scripts-help" describes scripts that do not exist: ${stale.join(', ')}`);
}
