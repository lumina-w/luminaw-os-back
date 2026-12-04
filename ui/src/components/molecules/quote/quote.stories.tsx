import type { Meta } from '@storybook/react-vite';
import { Quote } from '@/components/molecules/quote/quote';
import { Modes } from '@/components/story-kit';

const meta = { title: 'Molecules/Quote', component: Quote } satisfies Meta;
export default meta;
export const Default = {
  render: () => (
    <Modes>
      <Quote attribution="Dieter Rams">Less, but better.</Quote>
    </Modes>
  ),
};
export const Pull = {
  render: () => (
    <Modes>
      <Quote attribution="Case study" variant="pull">
        Two days.
      </Quote>
    </Modes>
  ),
};
export const Statement = {
  render: () => (
    <Modes>
      <Quote attribution="Lúmina W" variant="statement">
        Software for people.
      </Quote>
    </Modes>
  ),
};
