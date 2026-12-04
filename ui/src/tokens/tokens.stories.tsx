import type { Meta, StoryObj } from '@storybook/react-vite';
import tokens from '@/tokens/tokens.json';
import { colorUsage, fontUsage, paletteUsage } from '@/tokens/usage';

const meta = { title: 'Foundations/Tokens' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

type Mode = 'light' | 'dark';
const modes: Mode[] = ['light', 'dark'];

const resolve = (value: string): string =>
  value.replace(
    /\{palette\.([a-z0-9-]+)\}/,
    (_, key: string) => tokens.palette[key as keyof typeof tokens.palette],
  );

function Swatch({ name, mode }: { name: string; mode: Mode }) {
  const value = resolve(tokens.color[mode][name as keyof (typeof tokens.color)['light']]);
  return (
    <div className="grid gap-1">
      <span
        aria-hidden="true"
        className="block h-12 border border-border bg-canvas"
        data-surface={mode}
        style={{
          backgroundImage: `linear-gradient(var(--w-color-${name}), var(--w-color-${name}))`,
        }}
      />
      <span className="font-mono text-caption-sm text-fg-muted">
        {mode}: {value}
      </span>
    </div>
  );
}

/** Each role with its light and dark value, painted on that theme's canvas. */
export const Colors: Story = {
  render: () => (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Object.keys(tokens.color.light).map((name) => (
        <li className="grid gap-3 border border-border bg-surface p-4" key={name}>
          <div className="grid grid-cols-2 gap-3">
            {modes.map((mode) => (
              <Swatch key={mode} mode={mode} name={name} />
            ))}
          </div>
          <div>
            <p className="font-mono text-caption text-fg">--w-color-{name}</p>
            <p className="text-caption text-fg-muted">{colorUsage[name]}</p>
          </div>
        </li>
      ))}
    </ul>
  ),
};

/** Raw palette. Components never use it directly; it feeds the color roles. */
export const Palette: Story = {
  render: () => (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-6">
      {Object.entries(tokens.palette).map(([name, value]) => (
        <li className="grid gap-2 text-caption" key={name}>
          <span
            aria-hidden="true"
            className="block h-14 border border-border"
            style={{ background: value }}
          />
          <span className="font-mono text-fg">
            {name} {value}
          </span>
          <span className="text-fg-muted">{paletteUsage[name]}</span>
        </li>
      ))}
    </ul>
  ),
};

/** Every text style with its specification and where it goes. */
export const Typography: Story = {
  render: () => (
    <div className="grid gap-8">
      {Object.entries(tokens.font.style).map(([name, style]) => (
        <section className="grid gap-2 border-b border-border pb-6" key={name}>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="font-mono text-caption text-fg">{name}</span>
            <span className="font-mono text-caption-sm text-fg-muted">
              {style.family} {style.weight} · {style.size} · line {style.lineHeight} · tracking{' '}
              {style.letterSpacing}
              {style.textTransform !== 'none' && ` · ${style.textTransform}`}
            </span>
          </div>
          <p className="text-caption text-fg-muted">{fontUsage[name]}</p>
          <p className={`w-text--${name} text-fg`}>The quick brown fox jumps over the lazy dog</p>
        </section>
      ))}
    </div>
  ),
};
