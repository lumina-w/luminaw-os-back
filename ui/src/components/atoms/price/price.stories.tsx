import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Price', component: A.Price } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Price amount={1500000} currency="COP" period="/ month" />
      </div>
    </Modes>
  ),
};
export const Usd: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Price amount={390} currency="USD" period="/ month" />
      </div>
    </Modes>
  ),
};
