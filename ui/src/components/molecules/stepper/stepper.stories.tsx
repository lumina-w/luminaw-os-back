import type { Meta } from '@storybook/react-vite';
import { Stepper } from '@/components/molecules/stepper/stepper';
import { Modes } from '@/components/story-kit';

const meta = { title: 'Molecules/Stepper', component: Stepper } satisfies Meta;
export default meta;

const reset = [{ label: 'Verify it is you' }, { label: 'New password' }];

export const Default = {
  render: () => (
    <Modes>
      <Stepper current={1} progressLabel="Step 1 of 2" steps={reset} />
    </Modes>
  ),
};

export const LastStep = {
  render: () => (
    <Modes>
      <Stepper current={2} progressLabel="Step 2 of 2" steps={reset} />
    </Modes>
  ),
};

export const ThreeSteps = {
  render: () => (
    <Modes>
      <Stepper
        current={2}
        progressLabel="Step 2 of 3"
        steps={[{ label: 'Company' }, { label: 'Team' }, { label: 'Billing' }]}
      />
    </Modes>
  ),
};
