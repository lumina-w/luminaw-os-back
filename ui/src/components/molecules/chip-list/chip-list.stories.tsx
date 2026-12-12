import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { ChipList } from '@/components/molecules/chip-list/chip-list';

const meta = { title: 'Molecules/ChipList', component: ChipList } satisfies Meta<typeof ChipList>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <ChipList
        label="Topics"
        items={[
          { value: 'design', label: 'Design' },
          { value: 'code', label: 'Code' },
        ]}
      />
    </Modes>
  ),
};
