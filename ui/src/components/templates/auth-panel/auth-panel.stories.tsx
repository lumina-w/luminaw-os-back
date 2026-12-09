import type { Meta, StoryObj } from '@storybook/react-vite';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Logo } from '@/components/molecules/logo/logo';
import { authCopy } from '@/components/organisms/auth/auth-example';
import { SignInForm } from '@/components/organisms/auth/sign-in-form';
import { AuthPanel } from '@/components/templates/auth-panel/auth-panel';

const meta = {
  title: 'Templates/AuthPanel',
  component: AuthPanel,
  parameters: { layout: 'fullscreen' },
  args: {
    title: authCopy.es.titles.signIn,
    description: authCopy.es.descriptions.signIn,
    width: 'regular',
    children: null,
  },
  argTypes: { width: { control: 'inline-radio', options: ['regular', 'compact'] } },
} satisfies Meta<typeof AuthPanel>;
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;

/** The card every authentication screen sits in, on a light and a dark surface. */
export const Default: Story = {
  render: (args) => (
    <div className="grid">
      {(['light', 'dark'] as const).map((surface) => (
        <section
          key={surface}
          aria-label={`${surface} surface`}
          data-surface={surface}
          className="grid min-h-[40rem] place-items-center bg-canvas p-6"
        >
          <AuthPanel header={<Logo brand="lumina-w" src={luminaWIcon} />} {...args}>
            <SignInForm
              labels={authCopy.es.signIn}
              onSubmit={noop}
              onForgotPassword={noop}
              onCreateAccount={noop}
            />
          </AuthPanel>
        </section>
      ))}
    </div>
  ),
};
