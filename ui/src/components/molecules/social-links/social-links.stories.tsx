import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { SocialLinks } from '@/components/molecules/social-links/social-links';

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
        links={[
          { href: 'https://github.com', label: 'GitHub', icon: 'logo-github' },
          { href: 'https://linkedin.com', label: 'LinkedIn', icon: 'logo-linkedin' },
          { href: 'https://instagram.com', label: 'Instagram', icon: 'logo-instagram' },
        ]}
      />
    </Modes>
  ),
};
