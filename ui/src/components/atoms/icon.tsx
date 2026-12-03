import { iconData, type IconName } from '../../icons/icon-data';
import { cn } from '../../lib/cn';

export type IconSize = 'sm' | 'md' | 'lg';

export interface IconProps {
  name: IconName;
  size?: IconSize;
  /** Accessible name. Omit for decorative icons next to visible text. */
  label?: string;
  className?: string;
}

export const iconNames = Object.keys(iconData) as IconName[];

export function Icon({ name, size = 'md', label, className }: IconProps) {
  const { viewBox, body } = iconData[name];
  return (
    <svg
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={cn('w-icon', `w-icon--${size}`, className)}
      dangerouslySetInnerHTML={{ __html: body }}
      focusable="false"
      role={label ? 'img' : undefined}
      viewBox={viewBox}
      xmlns="http://www.w3.org/2000/svg"
    />
  );
}
