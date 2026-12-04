import type { Meta } from '@storybook/react-vite';
import { Button } from '@/components/atoms/button/button';
import { Toast, ToastRegion, useToasts } from '@/components/molecules/toast/toast';
import { Modes } from '@/components/story-kit';

const meta = { title: 'Molecules/Toast', component: Toast } satisfies Meta;
export default meta;

export const Default = {
  render: () => (
    <Modes>
      <Toast duration={0} onClose={() => {}} title="Post published">
        It is live on your profile.
      </Toast>
    </Modes>
  ),
};
export const Info = {
  render: () => (
    <Modes>
      <Toast duration={0} onClose={() => {}} title="Draft saved" tone="info">
        You can continue editing it later.
      </Toast>
    </Modes>
  ),
};
export const Warning = {
  render: () => (
    <Modes>
      <Toast duration={0} onClose={() => {}} title="Payment pending" tone="warning">
        Complete your payment to continue.
      </Toast>
    </Modes>
  ),
};
export const Danger = {
  render: () => (
    <Modes>
      <Toast onClose={() => {}} title="Not sent" tone="danger">
        Check your connection and try again.
      </Toast>
    </Modes>
  ),
};

function ToastDemo() {
  const { toasts, show, dismiss } = useToasts();
  return (
    <>
      <Button
        icon="link"
        onClick={() => show({ title: 'Link copied', children: 'The link is ready to share.' })}
        size="md"
        variant="secondary"
      >
        Copy link
      </Button>
      <ToastRegion onDismiss={dismiss} toasts={toasts} />
    </>
  );
}

export const Live = {
  render: () => (
    <Modes>
      <ToastDemo />
    </Modes>
  ),
};
