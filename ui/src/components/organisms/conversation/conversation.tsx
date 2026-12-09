import type { ReactNode } from 'react';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface ConversationMessage {
  id: string;
  author: string;
  avatarSrc?: string;
  /** The signed-in person's own message, aligned to the end. */
  own?: boolean;
  time: ReactNode;
  dateTime?: string;
  body: ReactNode;
  /** Delivery state or a note under the message ("Sent", "Waiting for connection"). */
  status?: ReactNode;
}

export interface ConversationProps {
  /** Names the log ("Conversation with the sales agent"). */
  label: string;
  messages: readonly ConversationMessage[];
  /** A Composer under the messages. */
  composer?: ReactNode;
  /** "The agent is writing", shown after the last message. */
  typing?: ReactNode;
  /** Shown when there are no messages. */
  empty?: ReactNode;
  className?: string;
}

/**
 * A chat: messages in a live log, the person's own on the end side, the composer below. New
 * messages are announced politely.
 */
export function Conversation({
  label,
  messages,
  composer,
  typing,
  empty,
  className,
}: ConversationProps) {
  return (
    <section aria-label={label} className={cn('w-conversation', className)}>
      <div role="log" aria-live="polite" className="w-conversation__log">
        {messages.length === 0 && empty}
        {messages.map((message) => (
          <article
            key={message.id}
            className={cn('w-conversation__message', message.own && 'w-conversation__message--own')}
          >
            {!message.own &&
              (message.avatarSrc ? (
                <Avatar src={message.avatarSrc} alt={message.author} size="sm" />
              ) : (
                <Avatar name={message.author} size="sm" />
              ))}
            <div className="w-conversation__bubble">
              <div className="w-conversation__meta">
                <Text as="span" variant="label-sm">
                  {message.author}
                </Text>
                <time className="w-text--caption w-tone--secondary" dateTime={message.dateTime}>
                  {message.time}
                </time>
              </div>
              <div className="w-conversation__body">{message.body}</div>
              {message.status && (
                <Text variant="caption" tone="secondary">
                  {message.status}
                </Text>
              )}
            </div>
          </article>
        ))}
        {typing && (
          <Text variant="caption" tone="secondary" className="w-conversation__typing">
            {typing}
          </Text>
        )}
      </div>
      {composer && <div className="w-conversation__composer">{composer}</div>}
    </section>
  );
}
