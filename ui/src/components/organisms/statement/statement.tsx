import type { ReactNode } from 'react';
import { Eyebrow } from '@/components/atoms/eyebrow/eyebrow';
import { Heading, Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface StatementProps {
  /** The one sentence that carries the section (manifesto, agitation of the problem). */
  title: ReactNode;
  eyebrow?: ReactNode;
  /** Paragraphs that develop it. */
  children?: ReactNode;
  /** Signature, figure or action under the text. */
  footer?: ReactNode;
  /** `inverse` sets it on the inverse background, to break the rhythm of the page. */
  tone?: 'default' | 'inverse';
  align?: 'start' | 'center';
  className?: string;
}

/** A large statement with its development: manifesto, agitation, a belief. */
export function Statement({
  title,
  eyebrow,
  children,
  footer,
  tone = 'default',
  align = 'start',
  className,
}: StatementProps) {
  return (
    <section
      className={cn('w-statement', `w-statement--${tone}`, `w-statement--${align}`, className)}
      data-surface={tone === 'inverse' ? 'dark' : undefined}
    >
      {eyebrow != null ? <Eyebrow>{eyebrow}</Eyebrow> : undefined}
      <Heading level={2} variant="display-md">
        {title}
      </Heading>
      {children != null ? (
        <Text as="div" variant="body-lg" tone="secondary" className="w-statement__body">
          {children}
        </Text>
      ) : undefined}
      {footer != null ? <div className="w-statement__footer">{footer}</div> : undefined}
    </section>
  );
}
