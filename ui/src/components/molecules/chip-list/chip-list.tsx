'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Chip, FilterChip } from '@/components/atoms/chip/chip';

export interface ChipListItem {
  value: string;
  label: ReactNode;
  count?: number;
}
export interface ChipListProps {
  items: readonly ChipListItem[];
  label?: string;
  className?: string;
}
export function ChipList({ items, label, className }: ChipListProps) {
  return (
    <ul aria-label={label} className={cn('w-chip-list', className)}>
      {items.map((item) => (
        <li key={item.value}>
          <Chip count={item.count}>{item.label}</Chip>
        </li>
      ))}
    </ul>
  );
}

export interface FilterBarProps extends ChipListProps {
  selected: readonly string[];
  onChange: (selected: string[]) => void;
}
/** Independent filters controlled by the caller. */
export function FilterBar({ items, label, selected, onChange, className }: FilterBarProps) {
  return (
    <ul aria-label={label} className={cn('w-chip-list', className)}>
      {items.map((item) => (
        <li key={item.value}>
          <FilterChip
            count={item.count}
            selected={selected.includes(item.value)}
            onClick={() =>
              onChange(
                selected.includes(item.value)
                  ? selected.filter((value) => value !== item.value)
                  : [...selected, item.value],
              )
            }
          >
            {item.label}
          </FilterChip>
        </li>
      ))}
    </ul>
  );
}
