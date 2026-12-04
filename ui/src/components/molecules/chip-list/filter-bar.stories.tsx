import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Modes } from '@/components/story-kit';
import { FilterBar } from '@/components/molecules/chip-list/chip-list';

const meta = { title: 'Molecules/FilterBar', component: FilterBar } satisfies Meta;
export default meta;
type Story = StoryObj;
function Example() {
  const [selected, setSelected] = useState<string[]>(['all']);
  return (
    <FilterBar
      label="Topics"
      items={[
        { value: 'all', label: 'All' },
        { value: 'design', label: 'Design' },
        { value: 'code', label: 'Code' },
      ]}
      selected={selected}
      onChange={(next) => {
        if (next.length === 0 || (!selected.includes('all') && next.includes('all'))) {
          setSelected(['all']);
        } else {
          setSelected(next.filter((value) => value !== 'all'));
        }
      }}
    />
  );
}
export const Default: Story = {
  render: () => (
    <Modes>
      <Example />
    </Modes>
  ),
};
