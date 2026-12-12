import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Modes } from '@/components/story-kit';
import * as A from '@/components/atoms/index';

const meta = { title: 'Atoms/ThemeToggle', component: A.ThemeToggle } satisfies Meta;
export default meta;
type Story = StoryObj;
function ThemeExample() {
  const [theme, setTheme] = useState<A.Theme>('light');
  return <A.ThemeToggle label="Dark theme" theme={theme} onThemeChange={setTheme} />;
}
export const Default: Story = {
  render: () => (
    <Modes>
      <div className="flex flex-wrap items-center gap-4">
        <ThemeExample />
      </div>
    </Modes>
  ),
};
