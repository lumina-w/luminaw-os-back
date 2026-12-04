import type { Meta } from '@storybook/react-vite';
import { Notice } from '@/components/molecules/notice/notice';
import { Modes } from '@/components/story-kit';

const meta = { title: 'Molecules/Notice', component: Notice } satisfies Meta;
export default meta;
export const Default = {
  render: () => (
    <Modes>
      <Notice title="Message sent">We will reply soon.</Notice>
    </Modes>
  ),
};
export const Warning = {
  render: () => (
    <Modes>
      <Notice title="Payment pending" tone="warning">
        Action needed.
      </Notice>
    </Modes>
  ),
};
export const Danger = {
  render: () => (
    <Modes>
      <Notice title="Payment declined" tone="danger">
        Try again.
      </Notice>
    </Modes>
  ),
};
export const Neutral = {
  render: () => (
    <Modes>
      <Notice title="Legal note" tone="neutral">
        Additional information.
      </Notice>
    </Modes>
  ),
};
export const Info = {
  render: () => (
    <Modes>
      <Notice title="Draft" tone="info">
        Additional information.
      </Notice>
    </Modes>
  ),
};
