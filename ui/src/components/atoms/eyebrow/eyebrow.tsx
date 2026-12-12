import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type EyebrowTone = 'link' | 'muted';

export interface EyebrowProps extends HTMLAttributes<HTMLElement> {
  as?: 'span' | 'p' | 'div';
  /** `link` is a blue label for site headers; `muted` a grey one for pages and blog posts. */
  tone?: EyebrowTone;
  /** Short rule before the text. */
  rule?: boolean;
}

export function Eyebrow({
  as: Tag = 'span',
  tone = 'link',
  rule = false,
  className,
  ...props
}: EyebrowProps) {
  return (
    <Tag
      className={cn('w-eyebrow', `w-eyebrow--${tone}`, rule && 'w-eyebrow--rule', className)}
      {...props}
    />
  );
}
