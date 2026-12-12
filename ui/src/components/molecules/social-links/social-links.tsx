import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';
import { IconButton, type IconButtonSize } from '@/components/atoms/button/button';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';

export interface SocialLink {
  href: string;
  label: string;
  icon: IconName;
}
export interface SocialLinksProps {
  links: readonly SocialLink[];
  label: string;
  size?: IconButtonSize;
  className?: string;
}

/** A labelled group of links to social profiles. */
export function SocialLinks({ links, label, size = 'md', className }: SocialLinksProps) {
  return (
    <nav aria-label={label} className={cn('w-social-links', className)}>
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <Tooltip content={link.label} kind="label">
              <IconButton href={link.href} icon={link.icon} label={link.label} size={size} />
            </Tooltip>
          </li>
        ))}
      </ul>
    </nav>
  );
}
