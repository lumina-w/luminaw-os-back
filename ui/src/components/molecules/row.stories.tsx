import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '../story-kit';
import { Row } from './row';

const meta = { title: 'Molecules/Row', component: Row } satisfies Meta<typeof Row>;
export default meta;
type Story = StoryObj;
export const Default: Story = {
  render: () => (
    <Modes>
      <Row label="Status">Published</Row>
    </Modes>
  ),
};
