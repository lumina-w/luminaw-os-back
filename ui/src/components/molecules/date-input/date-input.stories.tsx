import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { DateInput } from '@/components/molecules/date-input/date-input';

const labels = { open: 'Choose date', previousMonth: 'Previous month', nextMonth: 'Next month' };

const meta = { title: 'Molecules/DateInput', component: DateInput } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <DateInput
          aria-label="Due date"
          labels={labels}
          locale="en-US"
          placeholder="Choose a date"
        />
      </div>
    </Modes>
  ),
};
export const Selected: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <DateInput
          aria-label="Due date"
          defaultValue="2026-12-15"
          labels={labels}
          locale="es-CO"
          min="2026-12-01"
          max="2026-12-31"
        />
      </div>
    </Modes>
  ),
};
export const Disabled: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <DateInput
          aria-label="Due date"
          defaultValue="2026-12-15"
          disabled
          disabledReason="The due date is set by the owner"
          labels={labels}
          locale="en-US"
        />
      </div>
    </Modes>
  ),
};
