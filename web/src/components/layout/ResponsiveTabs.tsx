import { Select, Tabs, type TabItem } from '@lumina-w/w-ui';
import { useState } from 'react';
import { useBreakpoint } from '../../hooks/useBreakpoint';

interface ResponsiveTabsProps {
  items: TabItem[];
  label: string;
  emptyText: string;
  className?: string;
}

/**
 * Tabs from the `md` breakpoint up; below it a select picks the section, so the tab list never
 * scrolls sideways on a phone.
 */
export function ResponsiveTabs({ items, label, emptyText, className }: ResponsiveTabsProps) {
  const wide = useBreakpoint('md');
  const enabled = items.filter((item) => !item.disabled);
  const [value, setValue] = useState(enabled[0]?.value);
  const current = enabled.find((item) => item.value === value) ?? enabled[0];

  if (wide) {
    return (
      <Tabs
        label={label}
        items={items}
        value={current?.value}
        onValueChange={setValue}
        className={className}
      />
    );
  }

  return (
    <div className={className}>
      <Select
        aria-label={label}
        options={items.map(({ value, label, disabled, disabledReason }) =>
          disabled ? { value, label, disabled, disabledReason } : { value, label },
        )}
        value={current?.value}
        onValueChange={setValue}
        emptyText={emptyText}
        className="w-full"
      />
      <section aria-label={current?.label} className="py-(--w-space-5)">
        {current?.content}
      </section>
    </div>
  );
}
