import type { Meta, StoryObj } from '@storybook/react-vite';
import tokens from './tokens.json';

const meta = { title: 'Foundations/Tokens' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Colors: Story = {
  render: () => (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Object.keys(tokens.color.light).map((name) => (
        <li className="border border-border bg-surface p-3 text-caption" key={name}>
          <span
            aria-hidden="true"
            className="mb-2 block h-10 border border-border"
            style={{ background: `var(--w-color-${name})` }}
          />
          --w-color-{name}
        </li>
      ))}
    </ul>
  ),
};

export const Typography: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      {Object.keys(tokens.font.style).map((name) => (
        <p
          key={name}
          style={{
            fontFamily: `var(--w-font-${name}-family)`,
            fontWeight: `var(--w-font-${name}-weight)`,
            fontSize: `var(--w-font-${name}-size)`,
            lineHeight: `var(--w-font-${name}-line-height)`,
            letterSpacing: `var(--w-font-${name}-letter-spacing)`,
          }}
        >
          {name}
        </p>
      ))}
    </div>
  ),
};
