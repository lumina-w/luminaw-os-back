import type { ReactNode } from 'react';
import { Heading, Text } from '@/components/atoms/text/text';
import { TextLink } from '@/components/atoms/text-link/text-link';
import { cn } from '@/lib/cn';

export interface FooterLink {
  href: string;
  label: string;
  current?: boolean;
  external?: boolean;
}

export interface FooterGroup {
  title: string;
  links: FooterLink[];
}

export interface FooterProps {
  brand: ReactNode;
  groups?: FooterGroup[];
  description?: ReactNode;
  social?: ReactNode;
  feature?: ReactNode;
  newsletter?: ReactNode;
  wordmark?: string;
  variant?: 'wavival' | 'lumina';
  bottom?: ReactNode;
  className?: string;
}

/** Site footer with optional navigation groups and product-owned legal content. */
export function Footer({
  brand,
  groups = [],
  description,
  social,
  feature,
  newsletter,
  wordmark,
  variant = 'lumina',
  bottom,
  className,
}: FooterProps) {
  return (
    <footer className={cn('w-footer', `w-footer--${variant}`, className)}>
      <div className="w-footer__inner">
        <div className="w-footer__main">
          <div className="w-footer__brand">
            {brand}
            {description && (
              <Text as="div" className="w-footer__description" variant="caption">
                {description}
              </Text>
            )}
            {social && <div className="w-footer__social">{social}</div>}
            {newsletter && <div className="w-footer__newsletter">{newsletter}</div>}
          </div>
          {groups.length > 0 && (
            <div className="w-footer__groups">
              {groups.map((group) => (
                <nav aria-label={group.title} className="w-footer__group" key={group.title}>
                  <Heading level={2} variant="label-sm" className="w-footer__heading">
                    {group.title}
                  </Heading>
                  <ul className="w-footer__links">
                    {group.links.map(({ href, label, ...link }) => (
                      <li key={href}>
                        <TextLink href={href} variant="list" {...link}>
                          {label}
                        </TextLink>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          )}
        </div>
        {feature && <div className="w-footer__feature">{feature}</div>}
        {wordmark && (
          <svg
            aria-hidden="true"
            className="w-footer__wordmark"
            viewBox="0 0 1000 150"
            preserveAspectRatio="none"
          >
            <text x="2" y="132" textLength="996" lengthAdjust="spacingAndGlyphs">
              {wordmark}
            </text>
          </svg>
        )}
        {bottom && (
          <Text as="div" className="w-footer__bottom" variant="caption-sm" tone="secondary">
            {bottom}
          </Text>
        )}
      </div>
    </footer>
  );
}
