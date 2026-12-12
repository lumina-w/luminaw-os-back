import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/FilterChip', component: A.FilterChip } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.FilterChip selected={false}>Not selected</A.FilterChip>
          <A.FilterChip selected>Selected</A.FilterChip>
          <A.FilterChip selected={false} disabled disabledReason="No posts yet">
            Disabled
          </A.FilterChip>
        </>
      </div>
    </Modes>
  ),
};
export const WithCount: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.FilterChip count={8} selected={false}>
          Not selected
        </A.FilterChip>
        <A.FilterChip selected count={8}>
          Selected
        </A.FilterChip>
        <A.FilterChip count={8} selected={false} disabled disabledReason="No posts yet">
          Disabled
        </A.FilterChip>
      </div>
    </Modes>
  ),
};
