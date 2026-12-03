import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, IconButton } from './button';
import { Icon, iconNames } from './icon';

const meta = {
  title: 'Atoms',
  component: Button,
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Buttons: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-4">
      <Button trailingIcon={<Icon name="send-email" />}>Send email</Button>
      <Button variant="secondary">Read more</Button>
      <Button variant="tertiary">View all</Button>
      <Button size="md">Compact</Button>
      <Button disabled>Disabled</Button>
      <IconButton label="Toggle theme">
        <Icon name="moon" />
      </IconButton>
    </div>
  ),
};

export const Icons: Story = {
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
