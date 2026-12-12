'use client';

import { useState, type ReactNode } from 'react';
import { IconButton } from '@/components/atoms/button/button';
import type { IconName } from '@/icons/icon-data';
import { Icon } from '@/components/atoms/icon/icon';
import { Disclosure } from '@/components/molecules/disclosure/disclosure';
import { NavLink } from '@/components/atoms/nav-link/nav-link';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';
import type { DisabledState } from '@/lib/disabled';
import { Badge } from '@/components/atoms/badge/badge';

/**
 * `badge` names the item's state ("Planned"). A disabled item stays in the menu so the whole
 * structure is visible, says why in a tooltip and goes nowhere.
 */
export type SidebarItem = DisabledState & {
  href: string;
  label: string;
  current?: boolean;
  icon?: IconName;
  badge?: string;
};
export interface SidebarGroup {
  label: string;
  items: SidebarItem[];
}
export interface SidebarProps {
  label: string;
  /** Ungrouped entry above the groups (Home); mark it `current` while its page is open. */
  home?: SidebarItem;
  groups: SidebarGroup[];
  brand?: ReactNode;
  footer?: ReactNode;
  collapseLabel: string;
  expandLabel: string;
  className?: string;
}
function state(item: SidebarItem): DisabledState {
  return item.disabled
    ? { disabled: true, disabledReason: item.disabledReason }
    : { disabled: false };
}

export function Sidebar({
  label,
  home,
  groups,
  brand,
  footer,
  collapseLabel,
  expandLabel,
  className,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const visible = groups.filter((group) => group.items.length > 0);
  const [openGroup, setOpenGroup] = useState<string | null>(visible[0]?.label ?? null);

  // Expanded, each group folds in place and only one stays open; the rail shows every icon.
  function wrap(group: SidebarGroup, list: ReactNode) {
    if (collapsed) return list;
    return (
      <Disclosure
        className="w-sidebar__disclosure"
        headingLevel={2}
        summary={group.label}
        open={openGroup === group.label}
        onOpenChange={(open) => setOpenGroup(open ? group.label : null)}
      >
        {list}
      </Disclosure>
    );
  }

  function item(entry: SidebarItem) {
    return (
      <li key={entry.href}>
        {collapsed ? (
          <Tooltip
            content={entry.disabled ? `${entry.label}: ${entry.disabledReason}` : entry.label}
            kind={entry.disabled ? 'description' : 'label'}
            placement="right"
            strategy="fixed"
          >
            {/* The rail's one tooltip carries the reason: NavLink's own reason
                bubble would stack a second one and push the icon off center. */}
            <NavLink
              {...(entry.disabled ? { disabled: true, disabledReason: '' } : { disabled: false })}
              href={entry.href}
              variant="pill"
              current={entry.current}
              aria-label={entry.badge ? `${entry.label}, ${entry.badge}` : entry.label}
            >
              {entry.icon ? <Icon name={entry.icon} /> : entry.label}
            </NavLink>
          </Tooltip>
        ) : (
          <NavLink
            {...state(entry)}
            href={entry.href}
            variant="pill"
            current={entry.current}
            badge={entry.badge ? <Badge variant="subtle">{entry.badge}</Badge> : undefined}
          >
            {entry.icon && <Icon name={entry.icon} />}
            {entry.label}
          </NavLink>
        )}
      </li>
    );
  }

  return (
    <aside className={cn('w-sidebar', collapsed && 'w-sidebar--collapsed', className)}>
      <div className="w-sidebar__top">
        <nav aria-label={label}>
          <div className={cn('w-sidebar__brand', collapsed && 'w-sidebar__brand--collapsed')}>
            <span className="w-sidebar__brand-content">{brand}</span>
            <IconButton
              className="w-sidebar__collapse"
              icon={collapsed ? 'arrow-right' : 'arrow-left'}
              label={collapsed ? expandLabel : collapseLabel}
              onClick={() => setCollapsed(!collapsed)}
            />
          </div>
          {home && (
            <section className="w-sidebar__group w-sidebar__home">
              <ul>{item(home)}</ul>
            </section>
          )}
          {visible.map((group) => (
            <section className="w-sidebar__group" key={group.label}>
              {wrap(group, <ul>{group.items.map(item)}</ul>)}
            </section>
          ))}
        </nav>
      </div>
      {footer && <div className="w-sidebar__footer">{footer}</div>}
    </aside>
  );
}
