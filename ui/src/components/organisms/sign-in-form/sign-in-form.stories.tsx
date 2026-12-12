import type { Meta, StoryObj } from '@storybook/react-vite';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Logo } from '@/components/molecules/logo/logo';
import { authCopy } from '@/components/auth-example';
import { CenteredModes } from '@/components/story-kit';
import { AuthPanel } from '@/components/templates/auth-panel/auth-panel';
import { SignInForm } from '@/components/organisms/sign-in-form/sign-in-form';

type Language = 'en' | 'es';
interface Args {
  language: Language;
}

const meta = {
  title: 'Organisms/SignInForm',
  args: { language: 'es' },
  argTypes: { language: { control: 'inline-radio', options: ['en', 'es'] } },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;

const noop = () => undefined;
const allProviders = ['google', 'github', 'linkedin'] as const;

/** Email and password, with the ways to recover the password and to create an account. */
export const Default: Story = {
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <CenteredModes>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            title={copy.titles.signIn}
            description={copy.descriptions.signIn}
          >
            <SignInForm
              labels={copy.signIn}
              onSubmit={noop}
              onForgotPassword={noop}
              onCreateAccount={noop}
            />
          </AuthPanel>
        )}
      </CenteredModes>
    );
  },
};

/** Sign in with the optional identity providers: one, two or all three, in equal columns. */
export const WithProviders: Story = {
  name: 'Sign in with providers',
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <CenteredModes>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            title={copy.titles.signIn}
            description={copy.descriptions.signIn}
          >
            <SignInForm
              labels={copy.signIn}
              providers={allProviders}
              socialLabels={copy.social}
              onProvider={noop}
              onSubmit={noop}
              onForgotPassword={noop}
              onCreateAccount={noop}
            />
          </AuthPanel>
        )}
      </CenteredModes>
    );
  },
};
