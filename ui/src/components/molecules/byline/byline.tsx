import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Avatar, type AvatarSize } from '@/components/atoms/avatar/avatar';

export interface BylineProps {
  name: string;
  src?: string;
  href?: string;
  meta?: ReactNode;
  size?: AvatarSize;
  className?: string;
}
/** Author identity with optional linked name and metadata. */
export function Byline({ name, src, href, meta, size = 'sm', className }: BylineProps) {
  return (
    <div className={cn('w-byline', className)}>
      <span aria-hidden="true">
        {src ? (
          <Avatar alt={name} name={name} size={size} src={src} />
        ) : (
          <Avatar name={name} size={size} />
        )}
      </span>
      <div>
        <div className="w-byline__name">{href ? <a href={href}>{name}</a> : name}</div>
        {meta && <div className="w-byline__meta">{meta}</div>}
      </div>
    </div>
  );
}
