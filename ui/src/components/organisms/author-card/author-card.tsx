import type { ReactNode } from 'react';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { Heading, Text } from '@/components/atoms/text/text';
import { TextLink } from '@/components/atoms/text-link/text-link';
import { SocialLinks, type SocialLink } from '@/components/molecules/social-links/social-links';
import { cn } from '@/lib/cn';

export interface AuthorCardProps {
  name: string;
  src?: string;
  /** Role or job title ("Backend developer"). */
  headline?: ReactNode;
  bio?: ReactNode;
  /** Profile page; links the name. */
  href?: string;
  links?: readonly SocialLink[];
  /** Names the social links ("Ana on the web"). */
  linksLabel?: string;
  /** Eyebrow above the name ("Written by"). */
  label?: ReactNode;
  /** Follow or contact action. */
  action?: ReactNode;
  className?: string;
}

/** Who wrote the article: portrait, name, role, short bio and profile links. */
export function AuthorCard({
  name,
  src,
  headline,
  bio,
  href,
  links,
  linksLabel,
  label,
  action,
  className,
}: AuthorCardProps) {
  return (
    <section className={cn('w-author-card', className)} aria-label={name}>
      <span aria-hidden="true">
        {src != null ? (
          <Avatar alt={name} name={name} size="lg" src={src} />
        ) : (
          <Avatar name={name} size="lg" />
        )}
      </span>
      <div className="w-author-card__body">
        {label != null ? (
          <Text as="div" variant="caption" tone="secondary">
            {label}
          </Text>
        ) : undefined}
        <Heading level={2} variant="heading-sm">
          {href != null ? <TextLink href={href}>{name}</TextLink> : name}
        </Heading>
        {headline != null ? (
          <Text as="div" variant="body-sm" tone="secondary">
            {headline}
          </Text>
        ) : undefined}
        {bio != null ? <Text as="div">{bio}</Text> : undefined}
        {(links != null && links.length > 0) || action != null ? (
          <div className="w-author-card__footer">
            {links != null && links.length > 0 ? (
              <SocialLinks links={links} label={linksLabel ?? name} />
            ) : undefined}
            {action}
          </div>
        ) : undefined}
      </div>
    </section>
  );
}
