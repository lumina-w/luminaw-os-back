import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Modes } from '@/components/story-kit';
import { FilterBar } from '@/components/molecules/chip-list/chip-list';

const meta = { title: 'Molecules/FilterBar', component: FilterBar } satisfies Meta;
export default meta;
type Story = StoryObj;
function Example() {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <FilterBar
      label="Topics"
      items={[
        { value: 'design', label: 'Design' },
        { value: 'code', label: 'Code' },
      ]}
      selected={selected}
      onChange={setSelected}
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
