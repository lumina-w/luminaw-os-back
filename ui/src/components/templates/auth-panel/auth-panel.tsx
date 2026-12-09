import type { ReactNode } from 'react';
import { Heading, Text } from '@/components/atoms/text/text';
import { Card } from '@/components/molecules/card/card';
import { cn } from '@/lib/cn';

export interface AuthPanelProps {
  /** The screen's only level-one heading ("Sign in", "Create your account"). */
  title: ReactNode;
  /** One sentence under the title: what this step asks for. */
  description?: ReactNode;
  /** Top row: the product's Logo on the left, language and theme toggles on the right. */
  header?: ReactNode;
  /** Under the content: legal links, a note, a way back. */
  footer?: ReactNode;
  /**
   * `regular` hugs its form, at least `--w-layout-panel-narrow` wide (sign in, codes);
   * `compact` is a fixed 1.375 times that width for the longer flows (sign up, recovery).
   */
  width?: 'regular' | 'compact';
  children: ReactNode;
  className?: string;
}

/** The card every authentication screen sits in. The page centres it. */
export function AuthPanel({
  title,
  description,
  header,
  footer,
  width = 'regular',
  children,
  className,
}: AuthPanelProps) {
  return (
    <Card
      as="section"
      padding="spacious"
      className={cn('w-auth-panel', `w-auth-panel--${width}`, className)}
    >
      {header && <div className="w-auth-panel__header">{header}</div>}
      <div className="w-auth-panel__intro">
        <Heading level={1} variant="heading-md">
          {title}
        </Heading>
        {description && <Text tone="secondary">{description}</Text>}
      </div>
      {children}
      {footer && <div className="w-auth-panel__footer">{footer}</div>}
    </Card>
  );
}
