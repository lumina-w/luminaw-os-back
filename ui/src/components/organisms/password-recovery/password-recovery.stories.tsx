import type { Meta, StoryObj } from '@storybook/react-vite';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Logo } from '@/components/molecules/logo/logo';
import { authCopy } from '@/components/auth-example';
import { CenteredModes } from '@/components/story-kit';
import { AuthPanel } from '@/components/templates/auth-panel/auth-panel';
import { PasswordRecovery } from '@/components/organisms/password-recovery/password-recovery';

type Language = 'en' | 'es';
interface Args {
  language: Language;
}

const meta = {
  title: 'Organisms/PasswordRecovery',
  args: { language: 'es' },
  argTypes: { language: { control: 'inline-radio', options: ['en', 'es'] } },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;

const noop = () => undefined;

/** Step one of the recovery, before a method is chosen. */
export const Verify: Story = {
  name: 'Password recovery: verify',
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <CenteredModes>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.recovery}
            description={copy.descriptions.recovery}
          >
            <PasswordRecovery
              labels={copy.recovery}
              step="verify"
              onSendCode={noop}
              onVerify={noop}
              onReset={noop}
              onCancel={noop}
              onLostAccess={noop}
            />
          </AuthPanel>
        )}
      </CenteredModes>
    );
  },
};

/** Step two, once the code was verified. */
export const Reset: Story = {
  name: 'Password recovery: new password',
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <CenteredModes>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.recovery}
            description={copy.descriptions.recovery}
          >
            <PasswordRecovery
              labels={copy.recovery}
              step="reset"
              onSendCode={noop}
              onVerify={noop}
              onReset={noop}
              onCancel={noop}
            />
          </AuthPanel>
        )}
      </CenteredModes>
    );
  },
};
