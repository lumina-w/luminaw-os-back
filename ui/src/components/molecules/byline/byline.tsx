import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Avatar, type AvatarSize } from '@/components/atoms/avatar/avatar';
import { Text } from '@/components/atoms/text/text';
import { TextLink } from '@/components/atoms/text-link/text-link';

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
        <Text as="div" className="w-byline__name">
          {href ? <TextLink href={href}>{name}</TextLink> : name}
        </Text>
        {meta && (
          <Text as="div" variant="caption" tone="secondary" className="w-byline__meta">
            {meta}
          </Text>
        )}
      </div>
    </div>
  );
}
