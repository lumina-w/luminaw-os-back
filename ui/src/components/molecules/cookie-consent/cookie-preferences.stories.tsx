import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { CookiePreferences } from '@/components/molecules/cookie-consent/cookie-consent';

const meta = { title: 'Molecules/CookiePreferences', component: CookiePreferences } satisfies Meta<
  typeof CookiePreferences
>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <CookiePreferences label="Cookie preferences" onOpen={() => {}} />
    </Modes>
  ),
};
