import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Icon', component: A.Icon } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <ul className="grid grid-cols-4 gap-4">
        {A.iconNames.map((name) => (
          <li className="flex flex-col items-center gap-2 text-caption" key={name}>
            <A.Icon name={name} size="lg" />
            {name}
          </li>
        ))}
      </ul>
    </Modes>
  ),
};

