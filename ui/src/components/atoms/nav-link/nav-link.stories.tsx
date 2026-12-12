import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/NavLink', component: A.NavLink } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.NavLink href="#services">Services</A.NavLink>
          <A.NavLink href="#work" current>
            Work
          </A.NavLink>
        </>
      </div>
    </Modes>
  ),
};
export const Pill: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <>
          <A.NavLink href="#home" variant="pill">
            Home
          </A.NavLink>
          <A.NavLink href="#clients" variant="pill" current>
            Clients
          </A.NavLink>
        </>
      </div>
    </Modes>
  ),
};
