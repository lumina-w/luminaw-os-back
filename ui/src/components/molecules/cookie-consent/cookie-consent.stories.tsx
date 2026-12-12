import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { CookieConsent } from '@/components/molecules/cookie-consent/cookie-consent';

const meta = { title: 'Molecules/CookieConsent', component: CookieConsent } satisfies Meta<
  typeof CookieConsent
>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <CookieConsent
        label="Cookies"
        acceptLabel="Accept"
        rejectLabel="Reject"
        preferencesLabel="Cookie preferences"
        onPreferences={() => {}}
        onAccept={() => {}}
        onReject={() => {}}
      >
        Choose which cookies to allow.
      </CookieConsent>
    </Modes>
  ),
};
