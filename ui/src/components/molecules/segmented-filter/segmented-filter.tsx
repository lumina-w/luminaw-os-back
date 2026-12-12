'use client';

import { useId, useState } from 'react';
import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';
import { Icon } from '@/components/atoms/icon/icon';

export interface SegmentOption {
  value: string;
  label: string;
  icon?: IconName;
  /** Shows only the icon; the label stays for screen readers. */
  iconOnly?: boolean;
}

export interface SegmentedFilterProps {
  options: SegmentOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Names the group ("View", "Status"). */
  label: string;
  /** Submits the choice with a form. */
  name?: string;
  className?: string;
}

/**
 * Two to five joined options where exactly one is on: list or grid view, all, open or closed.
 * The chosen segment fills brand blue. Built on native radios, so arrows move the choice.
 */
export function SegmentedFilter({
  options,
  value,
  defaultValue,
  onValueChange,
  label,
  name,
  className,
}: SegmentedFilterProps) {
  const group = useId();
  const [internal, setInternal] = useState(defaultValue ?? options[0]?.value);
  const current = value ?? internal;

  return (
    <div aria-label={label} className={cn('w-segmented', className)} role="radiogroup">
      {options.map((option) => (
        <label className="w-segmented__option" key={option.value}>
          <input
            checked={option.value === current}
            className="w-segmented__input"
            name={name ?? group}
            onChange={() => {
              setInternal(option.value);
              onValueChange?.(option.value);
            }}
            type="radio"
            value={option.value}
          />
          <span className="w-segmented__face">
            {option.icon && <Icon name={option.icon} />}
            <span className={cn(option.iconOnly && 'w-sr-only')}>{option.label}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
