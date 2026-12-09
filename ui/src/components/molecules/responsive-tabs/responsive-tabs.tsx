'use client';

import { useState } from 'react';
import { Select } from '@/components/atoms/select/select';
import { Tabs, type TabsProps } from '@/components/molecules/tabs/tabs';
import { cn } from '@/lib/cn';

export interface ResponsiveTabsProps extends TabsProps {
  /** Names the select that replaces the tab list on small screens ("Section"). */
  pickerLabel: string;
}

/**
 * Tabs from `md` (768px); below it the tab list becomes a select, so many tabs never overflow a
 * phone. Both drive the same value, and the panels render once.
 */
export function ResponsiveTabs({
  items,
  value,
  defaultValue,
  onValueChange,
  label,
  pickerLabel,
  className,
}: ResponsiveTabsProps) {
  const firstEnabled = items.find((item) => !item.disabled)?.value;
  const [internal, setInternal] = useState(defaultValue ?? firstEnabled);
  const current = value ?? internal;

  function change(next: string) {
    setInternal(next);
    onValueChange?.(next);
  }

  return (
    <div className={cn('w-responsive-tabs', className)}>
      <div className="w-responsive-tabs__picker">
        <Select
          aria-label={pickerLabel}
          emptyText=""
          options={items.map((item) =>
            item.disabled
              ? {
                  value: item.value,
                  label: item.label,
                  disabled: true,
                  disabledReason: item.disabledReason,
                }
              : { value: item.value, label: item.label },
          )}
          value={current}
          onValueChange={change}
        />
      </div>
      <Tabs items={items} label={label} value={current} onValueChange={change} />
    </div>
  );
}
