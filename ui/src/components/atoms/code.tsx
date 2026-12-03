import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface CodeProps {
  children: ReactNode;
  className?: string;
}

/** Inline code inside prose: commands, file names, values. */
export function Code({ children, className }: CodeProps) {
  return <code className={cn('w-code', className)}>{children}</code>;
}

export interface CodeBlockProps {
  children: string;
  /** Language or file name shown above the code; also names the scrollable region. */
  label?: string;
  className?: string;
}

/** Multi-line code. Always dark, in both themes, like a terminal. */
export function CodeBlock({ children, label, className }: CodeBlockProps) {
  return (
    <figure className={cn('w-code-block', className)}>
      {label && <figcaption className="w-code-block__label">{label}</figcaption>}
      {/* Keyboard users can scroll long lines. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <pre aria-label={label ?? 'Code'} className="w-code-block__pre" tabIndex={0}>
        <code>{children}</code>
      </pre>
    </figure>
  );
}
