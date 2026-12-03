import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import * as A from './index';

const meta = { title: 'Atoms/Eyebrow', component: A.Eyebrow } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Eyebrow>Label</A.Eyebrow>
      </div>
    </Modes>
  ),
};
export const Muted: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Eyebrow tone="muted">Label</A.Eyebrow>
      </div>
    </Modes>
  ),
};
export const WithRule: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.Eyebrow tone="muted" rule>
          Label
        </A.Eyebrow>
      </div>
    </Modes>
  ),
};
