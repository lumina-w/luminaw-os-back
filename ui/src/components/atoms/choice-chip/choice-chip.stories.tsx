import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId } from 'react';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/ChoiceChip', component: A.ChoiceChip } satisfies Meta;
export default meta;
type Story = StoryObj;
function SingleChoice() {
  const name = useId();
  return (
    <fieldset className="flex flex-wrap gap-4 border-0 p-0">
      <legend className="sr-only">Budget</legend>
      <A.ChoiceChip name={name} value="s">
        Under 2M
      </A.ChoiceChip>
      <A.ChoiceChip name={name} value="m" defaultChecked>
        2M to 5M
      </A.ChoiceChip>
      <A.ChoiceChip name={name} value="x" disabled disabledReason="Not offered in your region">
        Unavailable
      </A.ChoiceChip>
    </fieldset>
  );
}
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <SingleChoice />
      </div>
    </Modes>
  ),
};
export const Multiple: Story = {
  render: () => (
    <Modes>
      <fieldset className="flex flex-wrap gap-4 border-0 p-0">
        <legend className="sr-only">Services</legend>
        <A.ChoiceChip name="services" type="checkbox" value="design">
          Design
        </A.ChoiceChip>
        <A.ChoiceChip name="services" type="checkbox" value="development" defaultChecked>
          Development
        </A.ChoiceChip>
        <A.ChoiceChip name="services" type="checkbox" value="security">
          Security
        </A.ChoiceChip>
        <A.ChoiceChip
          name="services"
          type="checkbox"
          value="research"
          disabled
          disabledReason="Not available yet"
        >
          Research
        </A.ChoiceChip>
      </fieldset>
    </Modes>
  ),
};
