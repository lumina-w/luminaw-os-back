import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import tokens from '@/tokens/tokens.json';

const root = resolve(__dirname, '..');
const read = (path: string) => readFileSync(resolve(root, path), 'utf8');

type Mode = 'light' | 'dark';

const resolveColor = (value: string): string => {
  const ref = value.match(/^\{palette\.([a-z0-9-]+)\}$/);
  return ref ? (tokens.palette as Record<string, string>)[ref[1]!]! : value;
};

const luminance = (hex: string) => {
  const channels = hex
    .replace('#', '')
    .match(/../g)! // allow-parent-path: regex matching two hex digits, not a path
    .map((part) => parseInt(part, 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
};

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const colorsFor = (mode: Mode) =>
  Object.fromEntries(
    Object.entries(tokens.color[mode] as Record<string, string>).map(([key, value]) => [
      key,
      resolveColor(value),
    ]),
  );

describe('generated files', () => {
  it('are in sync with their sources', () => {
    const files = ['src/styles/tokens.css', 'src/styles/typography.css', 'src/icons/icon-data.ts'];
    const before = files.map(read);
    execFileSync('node', ['scripts/generate-tokens.mjs'], { cwd: root });
    execFileSync('node', ['scripts/generate-icons.mjs'], { cwd: root });
    expect(files.map(read)).toEqual(before);
  });

  it('define every custom property the stylesheets use', () => {
    const defined = new Set(read('src/styles/tokens.css').match(/--w-[a-z0-9-]+(?=:)/g));
    for (const file of [
      'src/styles/theme.css',
      'src/styles/components.css',
      'src/styles/typography.css',
    ]) {
      for (const used of read(file).match(/var\((--w-[a-z0-9-]+)\)/g) ?? []) {
        expect(defined, `${file} uses ${used}`).toContain(used.slice(4, -1));
      }
    }
  });

  it('keep the avatar upload button on the surface colour and fade dialogs out as well as in', () => {
    const css = read('src/styles/components.css');
    const button = css.slice(css.indexOf('.w-avatar-upload__button {'));
    expect(button.slice(0, button.indexOf('}'))).toContain(
      'background-color: var(--w-color-bg-surface);',
    );
    expect(css).toMatch(/\.w-dialog::backdrop \{\s*background-color: transparent;/);
    expect(css).toMatch(
      /\.w-dialog\[open\]::backdrop \{\s*background-color: var\(--w-color-scrim\);/,
    );
  });

  it('keep the media-query breakpoint literal equal to the token', () => {
    expect(read('src/styles/theme.css')).toContain(`--breakpoint-nav: ${tokens.breakpoint.nav};`);
  });
});

describe('WCAG 2.2 AA contrast', () => {
  const textPairs: Array<[string, string]> = [
    ['text-primary', 'bg-canvas'],
    ['text-primary', 'bg-surface'],
    ['text-secondary', 'bg-canvas'],
    ['text-secondary', 'bg-surface'],
    ['text-link', 'bg-canvas'],
    ['text-link', 'bg-surface'],
    ['text-accent', 'bg-canvas'],
    ['text-accent', 'bg-surface'],
    ['status-info', 'bg-canvas'],
    ['status-info', 'bg-surface'],
    ['status-success', 'bg-surface'],
    ['status-warning', 'bg-surface'],
    ['status-danger', 'bg-surface'],
    ['text-inverse', 'bg-inverse'],
    ['text-primary', 'bg-input'],
    ['text-secondary', 'bg-input'],
    ['text-on-action', 'action-primary'],
    ['text-on-action', 'action-primary-hover'],
    ['text-on-action', 'action-danger'],
    ['text-on-action', 'action-danger-hover'],
    ['status-danger', 'bg-canvas'],
    ['status-success', 'bg-canvas'],
    ['status-warning', 'bg-canvas'],
    ['status-success', 'status-success-subtle'],
    ['status-warning', 'status-warning-subtle'],
    ['status-danger', 'status-danger-subtle'],
    ['status-info', 'status-info-subtle'],
    ['text-code', 'bg-code'],
    ['text-primary', 'status-info-subtle'],
    ['text-primary', 'status-success-subtle'],
    ['text-primary', 'status-warning-subtle'],
    ['text-primary', 'status-danger-subtle'],
  ];

  for (const mode of ['light', 'dark'] as const) {
    it(`text pairs reach 4.5:1 (${mode})`, () => {
      const colors = colorsFor(mode);
      for (const [fg, bg] of textPairs) {
        const ratio = contrast(colors[fg]!, colors[bg]!);
        expect(ratio, `${fg} on ${bg}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('chart series reach 3:1 against surfaces', () => {
    for (const mode of ['light', 'dark'] as const) {
      const colors = colorsFor(mode);
      for (const series of ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5']) {
        for (const bg of ['bg-surface', 'bg-canvas']) {
          const ratio = contrast(colors[series]!, colors[bg]!);
          expect(ratio, `${series} on ${bg} (${mode})`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it('focus ring reaches 3:1 against the canvas', () => {
    for (const mode of ['light', 'dark'] as const) {
      const colors = colorsFor(mode);
      expect(contrast(colors['focus-ring']!, colors['bg-canvas']!)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('usage descriptions', () => {
  it('describe every color, palette entry, text style and brand file', async () => {
    const { brandFileUsage, colorUsage, fontUsage, paletteUsage } = await import('@/tokens/usage');
    const { brandFiles } = await import('@/brands');
    expect(Object.keys(colorUsage).sort()).toEqual(Object.keys(tokens.color.light).sort());
    expect(Object.keys(paletteUsage).sort()).toEqual(Object.keys(tokens.palette).sort());
    expect(Object.keys(fontUsage).sort()).toEqual(Object.keys(tokens.font.style).sort());
    expect(Object.keys(brandFileUsage).sort()).toEqual([...brandFiles].sort());
  });
});
