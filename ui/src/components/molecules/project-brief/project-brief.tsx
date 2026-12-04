import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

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
