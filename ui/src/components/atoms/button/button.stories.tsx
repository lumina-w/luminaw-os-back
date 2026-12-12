import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/Button', component: A.Button } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.Button icon="arrow-right">Default</A.Button>
          <A.Button icon="arrow-right" size="md">
            Medium
          </A.Button>
          <A.Button icon="arrow-right" size="compact">
            Compact
          </A.Button>
          <A.Button disabled disabledReason="Complete the form first" icon="arrow-right">
            Disabled
          </A.Button>
          <A.Button icon="paper-plane-tilt" loading loadingLabel="Sending">
            Send
          </A.Button>
        </>
      </div>
    </Modes>
  ),
};
export const Secondary: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.Button icon="arrow-right" variant="secondary">
            Default
          </A.Button>
          <A.Button icon="arrow-right" variant="secondary" size="md">
            Medium
          </A.Button>
          <A.Button
            icon="arrow-right"
            variant="secondary"
            disabled
            disabledReason="Complete the form first"
          >
            Disabled
          </A.Button>
          <A.Button icon="arrow-right" variant="secondary" loading loadingLabel="Sending">
            Send
          </A.Button>
        </>
      </div>
    </Modes>
  ),
};
export const Ghost: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.Button icon="arrow-right" variant="ghost">
            Default
          </A.Button>
          <A.Button icon="arrow-right" variant="ghost" size="md">
            Medium
          </A.Button>
          <A.Button
            icon="arrow-right"
            variant="ghost"
            disabled
            disabledReason="Complete the form first"
          >
            Disabled
          </A.Button>
          <A.Button icon="arrow-right" variant="ghost" loading loadingLabel="Sending">
            Send
          </A.Button>
        </>
      </div>
    </Modes>
  ),
};
export const Tertiary: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.Button variant="tertiary">Default</A.Button>
          <A.Button variant="tertiary" disabled disabledReason="No more posts to load">
            Disabled
          </A.Button>
          <A.Button variant="tertiary" loading loadingLabel="Loading">
            Load more
          </A.Button>
        </>
      </div>
    </Modes>
  ),
};
export const Danger: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap-reverse items-center gap-4">
        <>
          <A.Button icon="trash" tone="danger" variant="ghost" size="compact">
            Delete
          </A.Button>
          <A.Button icon="trash" tone="danger" variant="secondary" size="md">
            Delete
          </A.Button>
          <A.Button icon="trash" tone="danger">
            Delete
          </A.Button>
          <A.Button icon="trash" tone="danger" disabled disabledReason="Other records still use it">
            Delete
          </A.Button>
          <A.Button icon="trash" tone="danger" loading loadingLabel="Deleting">
            Delete
          </A.Button>
        </>
      </div>
    </Modes>
  ),
};
