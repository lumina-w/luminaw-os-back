import type { Meta, StoryObj } from '@storybook/react-vite';
import { authCopy } from '@/components/auth-example';
import { Modes } from '@/components/story-kit';
import { SocialSignIn } from '@/components/organisms/social-sign-in/social-sign-in';

const meta = { title: 'Organisms/SocialSignIn', component: SocialSignIn } satisfies Meta<
  typeof SocialSignIn
>;
export default meta;
type Story = StoryObj;

const noop = () => undefined;

/** One, two or three identity providers in equal columns, then the divider; busy disables them. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <SocialSignIn providers={['google']} labels={authCopy.es.social} onProvider={noop} />
      <SocialSignIn
        providers={['google', 'github', 'linkedin']}
        labels={authCopy.es.social}
        onProvider={noop}
      />
      <SocialSignIn
        providers={['google', 'github']}
        labels={authCopy.es.social}
        onProvider={noop}
        busy="Entrando"
      />
    </Modes>
  ),
};
