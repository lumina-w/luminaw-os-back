import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = { title: 'Organisms/Overview' } satisfies Meta;
export default meta;

export const Pending: StoryObj<typeof meta> = {
  render: () => <p>Organisms are not available yet.</p>,
};
