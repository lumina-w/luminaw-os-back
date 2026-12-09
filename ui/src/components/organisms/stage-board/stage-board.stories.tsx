import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Text } from '@/components/atoms/text/text';
import { Money } from '@/components/molecules/money/money';
import { StageBoard, type StageBoardColumn } from '@/components/organisms/stage-board/stage-board';
import { Modes } from '@/components/story-kit';

const card = (id: string, name: string, value: number) => ({
  id,
  name,
  content: (
    <>
      <Text variant="label-md">{name}</Text>
      <Money amount={value} currency="COP" locale="es-CO" />
    </>
  ),
});

const initial: StageBoardColumn[] = [
  {
    id: 'new',
    title: 'Nuevo',
    cards: [card('a', 'Creador A', 800000), card('b', 'Creador B', 1200000)],
  },
  { id: 'talking', title: 'En conversación', cards: [card('c', 'Creador C', 2500000)] },
  { id: 'won', title: 'Cerrado', cards: [], empty: 'Nada por ahora' },
];

function Example() {
  const [columns, setColumns] = useState(initial);
  function move(cardId: string, to: string) {
    const moving = columns.flatMap((column) => column.cards).find((c) => c.id === cardId);
    if (!moving) return;
    setColumns(
      columns.map((column) => ({
        ...column,
        cards:
          column.id === to
            ? [...column.cards.filter((c) => c.id !== cardId), moving]
            : column.cards.filter((c) => c.id !== cardId),
      })),
    );
  }
  return (
    <StageBoard
      label="Embudo de ventas"
      columns={columns}
      onMove={move}
      moveLabel={(c) => `Mover ${c.name}`}
      moveToLabel={(column) => `Mover a ${column.title}`}
    />
  );
}

const meta = {
  title: 'Organisms/StageBoard',
  component: StageBoard,
  args: { label: 'Embudo', columns: initial },
} satisfies Meta<typeof StageBoard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Drag a card, or use its menu to move it from the keyboard. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <Example />
    </Modes>
  ),
};
