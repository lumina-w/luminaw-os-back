import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { TextLink } from '@/components/atoms/text-link/text-link';

export interface ProjectBriefItem {
  id: string;
  label: ReactNode;
  content: ReactNode;
}
export interface ProjectBriefProps {
  items: readonly ProjectBriefItem[];
  compact?: boolean;
  className?: string;
}
export function ProjectBrief({ items, compact = false, className }: ProjectBriefProps) {
  return (
    <dl className={cn('w-project-brief', compact && 'w-project-brief--compact', className)}>
      {items.map((item) => (
        <div key={item.id}>
          <dt>{item.label}</dt>
          <dd>{item.content}</dd>
        </div>
      ))}
    </dl>
  );
}
export interface ProjectAction {
  href: string;
  label: string;
  external?: boolean;
}
export interface ProjectActionsProps {
  actions: readonly ProjectAction[];
  stacked?: boolean;
  className?: string;
}
export function ProjectActions({ actions, stacked = false, className }: ProjectActionsProps) {
  return (
    <div className={cn('w-project-actions', stacked && 'w-project-actions--stacked', className)}>
      {actions.map((action) => (
        <TextLink href={action.href} external={action.external} key={action.href}>
          {action.label}
        </TextLink>
      ))}
    </div>
  );
}
