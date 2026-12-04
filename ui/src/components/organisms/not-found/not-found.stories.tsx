import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@/components/atoms/text/text';
import { NotFound, type NotFoundProps } from '@/components/organisms/not-found/not-found';

const meta = { title: 'Organisms/NotFound', component: NotFound } satisfies Meta<typeof NotFound>;
export default meta;
type Story = StoryObj<typeof NotFound>;

const example: NotFoundProps = {
  variant: 'lumina',
  brand: <Text variant="display-md">Lúmina W</Text>,
  title: 'No encontramos esta página',
  description: 'Revisa el enlace o vuelve al inicio para seguir explorando.',
  homeLabel: 'Ir al inicio',
};

export const Default: Story = {
  render: () => (
    <div className="grid gap-4">
      {(['light', 'dark'] as const).map((surface) => (
        <section key={surface} data-surface={surface} aria-label={`${surface} surface`}>
          <NotFound {...example} />
        </section>
      ))}
    </div>
  ),
};
