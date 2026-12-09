import type { Meta, StoryObj } from '@storybook/react-vite';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Logo } from '@/components/molecules/logo/logo';
import { authCopy } from '@/components/auth-example';
import { CenteredModes } from '@/components/story-kit';
import { AuthPanel } from '@/components/templates/auth-panel/auth-panel';
import { SignUpForm } from '@/components/organisms/sign-up-form/sign-up-form';

type Language = 'en' | 'es';
interface Args {
  language: Language;
}

const meta = {
  title: 'Organisms/SignUpForm',
  args: { language: 'es' },
  argTypes: { language: { control: 'inline-radio', options: ['en', 'es'] } },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;

const noop = () => undefined;
const allProviders = ['google', 'github', 'linkedin'] as const;

/** Name, email, password typed twice and the consent checkbox. */
export const Default: Story = {
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <CenteredModes>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.signUp}
            description={copy.descriptions.signUp}
          >
            <SignUpForm labels={copy.signUp} terms={copy.terms} onSubmit={noop} onSignIn={noop} />
          </AuthPanel>
        )}
      </CenteredModes>
    );
  },
};

/** Sign up with the optional identity providers above the form. */
export const WithProviders: Story = {
  name: 'Sign up with providers',
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <CenteredModes>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.signUp}
            description={copy.descriptions.signUp}
          >
            <SignUpForm
              labels={copy.signUp}
              terms={copy.terms}
              providers={allProviders}
              socialLabels={copy.social}
              onProvider={noop}
              onSubmit={noop}
              onSignIn={noop}
            />
          </AuthPanel>
        )}
      </CenteredModes>
    );
  },
};
