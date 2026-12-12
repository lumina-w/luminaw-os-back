'use client';

import { useState, type ReactNode } from 'react';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { Button } from '@/components/atoms/button/button';
import { Heading, Text } from '@/components/atoms/text/text';
import { TextLink } from '@/components/atoms/text-link/text-link';
import { Composer } from '@/components/molecules/composer/composer';
import { cn } from '@/lib/cn';

export interface CommentItem {
  id: string;
  author: { name: string; src?: string; href?: string };
  /** Shown time ("2 hours ago"). */
  time: ReactNode;
  dateTime?: string;
  body: ReactNode;
  /** Next to the name ("Author", "Moderator"). */
  badge?: ReactNode;
  /** Like, report or delete controls for this comment. */
  actions?: ReactNode;
  replies?: readonly CommentItem[];
}

export interface CommentsLabels {
  /** Reply button ("Reply"). */
  reply: string;
  /** Names the reply field ("Your reply"). */
  replyField: string;
  /** Names the new comment field ("Your comment"). */
  field: string;
  send: string;
  /** Why sending waits ("Write something first"). */
  emptyReason: string;
  /** Closes the reply field ("Cancel"). */
  cancel: string;
}

export interface CommentsProps {
  title: ReactNode;
  items: readonly CommentItem[];
  labels: CommentsLabels;
  /** Posts a new comment; without it the field is replaced by `signedOut`. */
  onSubmit?: (text: string) => void;
  /** Posts a reply; without it there is no reply button. */
  onReply?: (parentId: string, text: string) => void;
  /** Shown instead of the field when nobody can post ("Sign in to comment"). */
  signedOut?: ReactNode;
  /** Shown when there are no comments yet. */
  empty?: ReactNode;
  placeholder?: string;
  pending?: boolean;
  /** Replies indent up to this depth; deeper ones line up with their parent (default 3). */
  maxDepth?: number;
  className?: string;
}

/** A discussion: a field for a new comment and nested threads with replies. */
export function Comments({
  title,
  items,
  labels,
  onSubmit,
  onReply,
  signedOut,
  empty,
  placeholder,
  pending = false,
  maxDepth = 3,
  className,
}: CommentsProps) {
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  function renderList(list: readonly CommentItem[], depth: number): ReactNode {
    return list.map((item) => (
      <li key={item.id} className="w-comments__item">
        <article className="w-comment" aria-label={item.author.name}>
          <span aria-hidden="true">
            {item.author.src != null ? (
              <Avatar alt={item.author.name} name={item.author.name} src={item.author.src} />
            ) : (
              <Avatar name={item.author.name} />
            )}
          </span>
          <div className="w-comment__main">
            <div className="w-comment__head">
              <Text as="span" variant="label-md">
                {item.author.href != null ? (
                  <TextLink href={item.author.href}>{item.author.name}</TextLink>
                ) : (
                  item.author.name
                )}
              </Text>
              {item.badge}
              <time className="w-text--caption w-tone--secondary" dateTime={item.dateTime}>
                {item.time}
              </time>
            </div>
            <div className="w-comment__body">{item.body}</div>
            {onReply != null || item.actions != null ? (
              <div className="w-comment__actions">
                {onReply != null ? (
                  <Button
                    variant="tertiary"
                    size="compact"
                    aria-expanded={replyingTo === item.id}
                    onClick={() => setReplyingTo(replyingTo === item.id ? null : item.id)}
                  >
                    {replyingTo === item.id ? labels.cancel : labels.reply}
                  </Button>
                ) : undefined}
                {item.actions}
              </div>
            ) : undefined}
            {onReply != null && replyingTo === item.id ? (
              <Composer
                label={labels.replyField}
                sendLabel={labels.send}
                emptyReason={labels.emptyReason}
                placeholder={placeholder}
                pending={pending}
                onSend={(text) => {
                  onReply(item.id, text);
                  setReplyingTo(null);
                }}
              />
            ) : undefined}
          </div>
        </article>
        {item.replies != null && item.replies.length > 0 ? (
          <ol
            className={cn(
              'w-comments__replies',
              depth + 1 >= maxDepth && 'w-comments__replies--flat',
            )}
          >
            {renderList(item.replies, depth + 1)}
          </ol>
        ) : undefined}
      </li>
    ));
  }

  return (
    <section className={cn('w-comments', className)}>
      <Heading level={2} variant="heading-md">
        {title}
      </Heading>
      {onSubmit != null ? (
        <Composer
          label={labels.field}
          sendLabel={labels.send}
          emptyReason={labels.emptyReason}
          placeholder={placeholder}
          pending={pending}
          onSend={onSubmit}
        />
      ) : (
        signedOut
      )}
      {items.length === 0 ? empty : <ol className="w-comments__list">{renderList(items, 0)}</ol>}
    </section>
  );
}
