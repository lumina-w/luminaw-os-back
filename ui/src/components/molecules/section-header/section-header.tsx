import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Eyebrow } from '@/components/atoms/eyebrow/eyebrow';
import { Index } from '@/components/atoms/index-number/index-number';
import { Heading, type HeadingLevel, type TextStyle } from '@/components/atoms/text/text';

export interface SectionHeaderProps {
  title: ReactNode;
  label?: ReactNode;
  index?: number;
  intro?: ReactNode;
  level?: HeadingLevel;
  variant?: TextStyle;
  children?: ReactNode;
  className?: string;
}

/** Introductory heading and optional index for a section. */
export function SectionHeader({
  title,
  label,
  index,
  intro,
  level = 2,
  variant,
  children,
  className,
}: SectionHeaderProps) {
  return (
    <div className={cn('w-section-header', className)}>
      {(label || index !== undefined) && (
        <div className="w-section-header__label">
          {index !== undefined && <Index value={index} />}
          {label && <Eyebrow>{label}</Eyebrow>}
        </div>
      )}
      <Heading level={level} variant={variant}>
        {title}
      </Heading>
      {intro && <div className="w-section-header__intro">{intro}</div>}
      {children}
    </div>
  );
}

export interface PageIntroProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  children?: ReactNode;
  variant?: TextStyle;
  className?: string;
}

/** Page title with its introductory content. */
export function PageIntro({ title, eyebrow, children, variant, className }: PageIntroProps) {
  return (
    <header className={cn('w-page-intro', className)}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <Heading level={1} variant={variant}>
        {title}
      </Heading>
      {children && <div className="w-page-intro__body">{children}</div>}
    </header>
  );
}
