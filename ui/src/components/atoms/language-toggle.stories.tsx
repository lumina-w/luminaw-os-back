import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import * as A from './index';

const meta = { title: 'Atoms/LanguageToggle', component: A.LanguageToggle } satisfies Meta;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <A.LanguageToggle code="EN" href="#en" lang="en" language="English" />
      </div>
    </Modes>
  ),
};
