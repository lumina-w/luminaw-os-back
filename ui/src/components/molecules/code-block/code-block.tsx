import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { IconButton } from '@/components/atoms/button/button';

export interface CodeBlockProps {
  children: string;
  /** Language or file name shown above the code; also names the scrollable region. */
  label?: string;
  /** Shows the copy button (on by default). */
  copyable?: boolean;
  /** Name of the copy button. */
  copyLabel?: string;
  /** Name of the button once the code is on the clipboard: it names the state. */
  copiedLabel?: string;
  className?: string;
}

/** Multi-line code. Always dark, in both themes, like a terminal, with a copy button. */
export function CodeBlock({
  children,
  label,
  copyable = true,
  copyLabel = 'Copy code',
  copiedLabel = 'Copied',
  className,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(children);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <figure className={cn('w-code-block', className)} data-surface="dark">
      {(label || copyable) && (
        <figcaption className="w-code-block__header">
          <span className="w-code-block__label">{label}</span>
          {copyable && (
            <IconButton
              className="w-code-block__copy"
              icon={copied ? 'check' : 'copy'}
              label={copyLabel}
              onClick={copy}
              pressed={copied}
              pressedLabel={copiedLabel}
            />
          )}
        </figcaption>
      )}
      {/* Keyboard users can scroll long lines. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <pre aria-label={label ?? 'Code'} className="w-code-block__pre" tabIndex={0}>
        <code>{children}</code>
      </pre>
    </figure>
  );
}
