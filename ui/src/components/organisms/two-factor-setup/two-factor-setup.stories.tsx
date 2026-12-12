import type { Meta, StoryObj } from '@storybook/react-vite';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Logo } from '@/components/molecules/logo/logo';
import { authCopy, exampleQrCode, exampleSecret } from '@/components/auth-example';
import { CenteredModes } from '@/components/story-kit';
import { AuthPanel } from '@/components/templates/auth-panel/auth-panel';
import { TwoFactorSetup } from '@/components/organisms/two-factor-setup/two-factor-setup';

type Language = 'en' | 'es';
interface Args {
  language: Language;
}

const meta = {
  title: 'Organisms/TwoFactorSetup',
  args: { language: 'es' },
  argTypes: { language: { control: 'inline-radio', options: ['en', 'es'] } },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;

const noop = () => undefined;

/** Linking an authenticator app: QR code, key to type and the first code. */
export const Default: Story = {
  name: 'Two-factor setup',
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <CenteredModes>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.twoFactorSetup}
            description={copy.descriptions.twoFactorSetup}
          >
            <TwoFactorSetup
              labels={copy.twoFactorSetup}
              qrCode={exampleQrCode}
              secret={exampleSecret}
              onSubmit={noop}
            />
          </AuthPanel>
        )}
      </CenteredModes>
    );
  },
};
