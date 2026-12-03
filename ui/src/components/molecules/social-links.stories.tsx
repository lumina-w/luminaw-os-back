import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import { SocialLinks } from './social-links';

const meta = { title: 'Molecules/SocialLinks', component: SocialLinks } satisfies Meta<
  typeof SocialLinks
>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <SocialLinks
        label="Social profiles"
        links={[{ href: 'https://github.com', label: 'GitHub', icon: 'logo-github' }]}
      />
    </Modes>
  ),
};
