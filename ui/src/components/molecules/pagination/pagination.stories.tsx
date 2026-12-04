import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Modes } from '@/components/story-kit';
import { Pagination } from '@/components/molecules/pagination/pagination';

const meta = { title: 'Molecules/Pagination', component: Pagination } satisfies Meta;
export default meta;
type Story = StoryObj;
function Example() {
  const [page, setPage] = useState(1);
  return (
    <Pagination
      label="Pages"
      nextLabel="Next"
      page={page}
      pageLabel={(n) => `Page ${n}`}
      pages={10}
      previousLabel="Previous"
      previousDisabledReason="Already on the first page"
      nextDisabledReason="Already on the last page"
      onPageChange={setPage}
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
