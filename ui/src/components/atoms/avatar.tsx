import { cn } from '../../lib/cn';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  /** Person's name: the accessible name and the source of the initials. */
  name: string;
  src?: string;
  size?: AvatarSize;
  className?: string;
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends
    .map((word) => String(word).charAt(0))
    .join('')
    .toUpperCase();
}

/** Round avatar: photo, or initials on the brand tint. */
export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  const classes = cn('w-avatar', `w-avatar--${size}`, className);
  if (src) return <img alt={name} className={classes} src={src} />;
  return (
    <span aria-label={name} className={classes} role="img">
      <span aria-hidden="true">{initials(name)}</span>
    </span>
  );
}
