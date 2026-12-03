import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { Button, IconButton } from './button';
import { Icon, iconNames } from './icon';
import { Spinner } from './spinner';

const meta = {
  title: 'Atoms',
  component: Button,
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/* Labels name the state on display; hover and focus are live on every button. */
function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid gap-3">
      <p className="text-label-sm uppercase text-fg-muted">{title}</p>
      <div className="flex flex-wrap items-center gap-4">{children}</div>
    </div>
  );
}

const iconed = ['primary', 'secondary', 'ghost'] as const;
const sizes = ['lg', 'md', 'compact'] as const;

export const Buttons: Story = {
  args: { children: 'Default', icon: 'arrow-right' },
  render: () => (
    <div className="grid gap-8">
      {iconed.map((variant) => (
        <Row key={variant} title={variant}>
          {sizes.map((size) => (
            <Button icon="arrow-right" key={size} size={size} variant={variant}>
              Default {size}
            </Button>
          ))}
          <Button icon="arrow-right" iconPosition="end" variant={variant}>
            Icon at end
          </Button>
          <Button disabled icon="arrow-right" variant={variant}>
            Disabled
          </Button>
          <Button icon="paper-plane-tilt" loading loadingLabel="Sending" variant={variant}>
            Send
          </Button>
          <Button href="#buttons" icon="arrow-square-out" variant={variant}>
            Link
          </Button>
        </Row>
      ))}
      <Row title="tertiary (text only)">
        <Button variant="tertiary">Default</Button>
        <Button disabled variant="tertiary">
          Disabled
        </Button>
        <Button loading loadingLabel="Loading" variant="tertiary">
          Load more
        </Button>
        <Button href="#buttons" variant="tertiary">
          Link
        </Button>
      </Row>
    </div>
  ),
};

export const IconButtons: Story = {
  args: { children: 'Default', icon: 'arrow-right' },
  render: () => (
    <div className="grid gap-8">
      {(['md', 'lg'] as const).map((size) => (
        <Row key={size} title={`size ${size}`}>
          <IconButton icon="moon" label="Default" size={size} />
          <IconButton
            icon="bookmark-simple-fill"
            label="Save"
            pressed
            pressedLabel="Saved"
            size={size}
          />
          <IconButton icon="heart" label="Like" pressed={false} size={size} />
          <IconButton count={12} icon="heart-fill" label="Liked" pressed size={size} />
          <IconButton disabled icon="moon" label="Disabled" size={size} />
          <IconButton icon="moon" label="Loading" loading size={size} />
          <IconButton
            href="#icon-buttons"
            icon="logo-github"
            label="GitHub"
            size={size}
            target="_blank"
          />
        </Row>
      ))}
    </div>
  ),
};

export const Spinners: Story = {
  args: { children: 'Default', icon: 'arrow-right' },
  render: () => (
    <Row title="sm, md, lg">
      <span className="text-link">
        <Spinner size="sm" />
      </span>
      <span className="text-link">
        <Spinner label="Loading" />
      </span>
      <span className="text-link">
        <Spinner size="lg" />
      </span>
    </Row>
  ),
};

export const Icons: Story = {
  args: { children: 'Default', icon: 'arrow-right' },
  render: () => (
    <ul className="grid grid-cols-4 gap-4 text-link sm:grid-cols-7">
      {iconNames.map((name) => (
        <li className="flex flex-col items-center gap-2 text-caption text-fg-muted" key={name}>
          <Icon className="text-link" name={name} size="lg" />
          {name}
        </li>
      ))}
    </ul>
  ),
};
