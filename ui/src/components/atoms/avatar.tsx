import { cn } from '../../lib/cn';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  /** Person's name: the accessible name and the source of the initials. */
  name: string;
  src?: string;
  /** Alternative text for the photo. Defaults to `name`; pass an empty string when decorative. */
  alt?: string;
  size?: AvatarSize;
  /** Photos load lazily by default; set to `eager` when an above-the-fold avatar needs it. */
  loading?: 'eager' | 'lazy';
  className?: string;
}

const avatarDimensions: Record<AvatarSize, number> = {
  sm: 28,
  md: 40,
  lg: 56,
  xl: 104,
};

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends
    .map((word) => String(word).charAt(0))
    .join('')
    .toUpperCase();
}

/** Round avatar: photo, or initials on the brand tint. */
export function Avatar({
  name,
  src,
  alt = name,
  size = 'md',
  loading = 'lazy',
  className,
}: AvatarProps) {
  const classes = cn('w-avatar', `w-avatar--${size}`, className);
  if (src) {
    const dimension = avatarDimensions[size];
    return (
      <img
        alt={alt}
        className={classes}
        decoding="async"
        height={dimension}
        loading={loading}
        src={src}
        width={dimension}
      />
    );
  }
  return (
    <span aria-label={name} className={classes} role="img">
      <span aria-hidden="true">{initials(name)}</span>
    </span>
  );
}
