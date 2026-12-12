'use client';

import { useState, type DragEvent, type ReactNode } from 'react';
import { Badge } from '@/components/atoms/badge/badge';
import { Heading, Text } from '@/components/atoms/text/text';
import { DropdownMenu } from '@/components/molecules/dropdown-menu/dropdown-menu';
import { cn } from '@/lib/cn';

export interface StageBoardCard {
  id: string;
  /** Name used by the move menu ("Move Creator A"). */
  name: string;
  content: ReactNode;
}

export interface StageBoardColumn {
  id: string;
  title: string;
  /** A total under the title ("$4.2M"). */
  summary?: ReactNode;
  cards: readonly StageBoardCard[];
  /** Shown in an empty column ("Nothing here"). */
  empty?: ReactNode;
}

export interface StageBoardProps {
  /** Names the board ("Sales pipeline"). */
  label: string;
  columns: readonly StageBoardColumn[];
  /** Moves a card; without it the board is read-only. */
  onMove?: (cardId: string, toColumn: string) => void;
  /** Accessible name of a card's move menu ("Move Creator A"). */
  moveLabel?: (card: StageBoardCard) => string;
  /** Item text of the move menu ("Move to Won"). */
  moveToLabel?: (column: StageBoardColumn) => string;
  className?: string;
}

/**
 * Cards in stage columns (a kanban): pipeline, sprint board, launches. Cards move by drag and
 * drop or, from the keyboard, with each card's move menu. Columns scroll sideways on small
 * screens with snap points.
 */
export function StageBoard({
  label,
  columns,
  onMove,
  moveLabel,
  moveToLabel,
  className,
}: StageBoardProps) {
  const [over, setOver] = useState<string>();
  const movable = Boolean(onMove);

  function drop(event: DragEvent, column: string) {
    event.preventDefault();
    setOver(undefined);
    const card = event.dataTransfer.getData('text/plain');
    if (card) onMove?.(card, column);
  }

  return (
    <div role="region" aria-label={label} className={cn('w-stage-board', className)}>
      {columns.map((column) => (
        // Drag and drop is an enhancement; the move menu on each card is the keyboard path.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <section
          key={column.id}
          aria-label={column.title}
          className={cn(
            'w-stage-board__column',
            over === column.id && 'w-stage-board__column--over',
          )}
          onDragOver={(event) => {
            if (!movable) return;
            event.preventDefault();
            setOver(column.id);
          }}
          onDragLeave={() => setOver(undefined)}
          onDrop={(event) => drop(event, column.id)}
        >
          <header className="w-stage-board__head">
            <Heading level={3} variant="heading-xs">
              {column.title}
            </Heading>
            <Badge variant="subtle">{column.cards.length}</Badge>
            {column.summary && (
              <Text variant="caption" tone="secondary" className="w-stage-board__summary">
                {column.summary}
              </Text>
            )}
          </header>
          <ul className="w-stage-board__cards">
            {column.cards.length === 0 && column.empty && (
              <li className="w-stage-board__empty">{column.empty}</li>
            )}
            {column.cards.map((card) => (
              // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
              <li
                key={card.id}
                className="w-stage-board__card"
                draggable={movable}
                onDragStart={(event) => {
                  event.dataTransfer.setData('text/plain', card.id);
                  event.dataTransfer.effectAllowed = 'move';
                }}
              >
                <div className="w-stage-board__content">{card.content}</div>
                {movable && moveLabel && moveToLabel && (
                  <DropdownMenu
                    label={moveLabel(card)}
                    icon="dots-three-vertical"
                    iconOnly
                    align="end"
                    className="w-stage-board__move"
                    items={columns
                      .filter((target) => target.id !== column.id)
                      .map((target) => ({
                        label: moveToLabel(target),
                        icon: 'arrow-right' as const,
                        onSelect: () => onMove?.(card.id, target.id),
                      }))}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
