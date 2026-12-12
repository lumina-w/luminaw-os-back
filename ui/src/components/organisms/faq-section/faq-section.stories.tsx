import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { Modes } from '@/components/story-kit';
import { FaqSection } from '@/components/organisms/faq-section/faq-section';

const meta = { title: 'Organisms/FaqSection', component: FaqSection } satisfies Meta<
  typeof FaqSection
>;
export default meta;
type Story = StoryObj;

/** Frequent questions, with a contact aside. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <FaqSection
        eyebrow="Preguntas"
        title="Preguntas frecuentes"
        items={[
          {
            id: '1',
            question: '¿Cuánto tarda un MVP?',
            answer: 'Entre cuatro y ocho semanas.',
            answerText: 'Entre cuatro y ocho semanas.',
          },
          {
            id: '2',
            question: '¿Firmas acuerdo de confidencialidad?',
            answer: 'Sí, antes de ver el código.',
          },
          { id: '3', question: '¿Facturas en pesos?', answer: 'Sí, en COP o USD.' },
        ]}
        aside={
          <div style={{ display: 'grid', gap: 'var(--w-space-3)', justifyItems: 'start' }}>
            <Text variant="heading-sm">¿Otra pregunta?</Text>
            <Button variant="secondary" icon="envelope" href="#contact">
              Escribirnos
            </Button>
          </div>
        }
      />
    </Modes>
  ),
};
