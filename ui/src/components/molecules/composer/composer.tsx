'use client';

import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { IconButton } from '@/components/atoms/button/button';
import { Textarea } from '@/components/atoms/form/form';
import { cn } from '@/lib/cn';

export interface ComposerProps {
  onSend: (text: string) => void;
  /** Names the field ("Message"). */
  label: string;
  sendLabel: string;
  /** Why sending is disabled while the field is empty ("Write a message first"). */
  emptyReason: string;
  placeholder?: string;
  /** Disables the composer, for example while the agent answers. */
  disabled?: boolean;
  disabledReason?: string;
  pending?: boolean;
  className?: string;
}

/** A message field with a send button: Enter sends, Shift+Enter starts a new line. */
export function Composer({
  onSend,
  label,
  sendLabel,
  emptyReason,
  placeholder,
  disabled = false,
  disabledReason,
  pending = false,
  className,
}: ComposerProps) {
  const [text, setText] = useState('');
  const empty = text.trim() === '';

  function send(event?: FormEvent) {
    event?.preventDefault();
    if (empty || disabled || pending) return;
    onSend(text.trim());
    setText('');
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  return (
    <form className={cn('w-composer', className)} onSubmit={send}>
      <Textarea
        aria-label={label}
        rows={1}
        value={text}
        placeholder={placeholder}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        disabled={disabled}
        disabledReason={disabledReason ?? ''}
      />
      <IconButton
        type="submit"
        icon="paper-plane-tilt"
        label={sendLabel}
        loading={pending}
        disabled={empty || disabled}
        disabledReason={disabled ? (disabledReason ?? '') : emptyReason}
      />
    </form>
  );
}
