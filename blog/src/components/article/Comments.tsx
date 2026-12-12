'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { Avatar } from '@/components/Avatar';
import { IconArrowRight } from '@/components/icons';
import { CommentMarkdown } from '@/components/CommentMarkdown';
import { useConfirm } from '@/components/ConfirmDialog';
import { useViewer } from '@/components/ViewerProvider';
import Link, { useLocale, useT } from '@/i18n/client';
import { pluralize } from '@/i18n/format';
import { MAX_COMMENT_LENGTH } from '@/lib/constants';
import { fmtRelative } from '@/lib/format';

export type CommentNode = {
  id: string;
  body: string;
  createdAt: string;
  parentId: string | null;
  /** Retenido por la moderación: solo lo ven su autora y la admin. */
  pending?: boolean;
  author: { id: string; username: string; name: string; avatar: string | null; initials: string };
  replies: CommentNode[];
};

type Props = { postId: string; initial: CommentNode[] };

/** Cuenta solo los publicados: los retenidos no son respuestas todavía. */
function countAll(nodes: CommentNode[]): number {
  return nodes.reduce((sum, n) => sum + (n.pending ? 0 : 1) + countAll(n.replies), 0);
}

function insert(nodes: CommentNode[], comment: CommentNode): CommentNode[] {
  if (!comment.parentId) return [...nodes, comment];
  return nodes.map((n) =>
    n.id === comment.parentId ? { ...n, replies: [...n.replies, comment] } : { ...n, replies: insert(n.replies, comment) },
  );
}

function remove(nodes: CommentNode[], id: string): CommentNode[] {
  return nodes.filter((n) => n.id !== id).map((n) => ({ ...n, replies: remove(n.replies, id) }));
}

function CommentForm({
  postId,
  parentId,
  onCreated,
  onCancel,
  compact = false,
}: {
  postId: string;
  parentId?: string;
  onCreated: (c: CommentNode) => void;
  onCancel?: () => void;
  compact?: boolean;
}) {
  const t = useT().post.comments;
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [held, setHeld] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setPending(true);
    setError('');
    setHeld(false);
    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId, parentId, body: draft }),
    }).catch(() => null);
    setPending(false);
    if (!res?.ok) {
      const data = (await res?.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? t.publishFailed);
      return;
    }
    const created = (await res.json()) as CommentNode;
    setHeld(Boolean(created.pending));
    onCreated(created);
    setDraft('');
  }

  return (
    <form className={`comments__form ${compact ? 'comment__reply-form' : ''}`} onSubmit={submit}>
      <textarea
        placeholder={compact ? t.replyPlaceholder : t.placeholder}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={MAX_COMMENT_LENGTH}
        aria-label={t.ariaLabel}
      />
      {error && (
        <div className="notice notice--error" role="alert">
          {error}
        </div>
      )}
      {held && (
        <div className="notice" role="status">
          {t.held}
        </div>
      )}
      <div className="comments__form-row">
        {compact ? (
          <button type="button" className="comment__action" onClick={onCancel}>
            {t.cancel}
          </button>
        ) : (
          <small>{t.rules}</small>
        )}
        <button
          type="submit"
          className="btn-primary"
          style={{ fontSize: '13.5px', padding: '8px 14px' }}
          disabled={pending || !draft.trim()}
        >
          {t.publish} <IconArrowRight size={14} stroke={2} />
        </button>
      </div>
    </form>
  );
}

export function Comments({ postId, initial }: Props) {
  const pathname = usePathname();
  const locale = useLocale();
  const t = useT().post.comments;
  const viewer = useViewer();
  const [comments, setComments] = useState(initial);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const { ask, dialog } = useConfirm();
  const total = countAll(comments);

  async function del(id: string) {
    if (!(await ask(t.confirmDelete, t.delete))) return;
    const res = await fetch(`/api/comments/${id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) setComments((c) => remove(c, id));
  }

  const renderComment = (c: CommentNode, depth: number) => (
    <div key={c.id}>
      <div className="comment">
        <Avatar name={c.author.name} initials={c.author.initials} avatar={c.author.avatar} size="lg" />
        <div className="comment__body">
          <div className="comment__head">
            <Link href={`/profile/${c.author.username}`} className="comment__name plain">
              {c.author.name}
            </Link>
            <span className="comment__time">{fmtRelative(c.createdAt, locale)}</span>
            {c.pending && <span className="status status--pending">{t.heldBadge}</span>}
          </div>
          <div className="comment__text">
            <CommentMarkdown source={c.body} />
          </div>
          {viewer.loggedIn && (
            <div className="comment__actions">
              {depth < 3 && !c.pending && (
                <button type="button" className="comment__action" onClick={() => setReplyTo(c.id)}>
                  {t.reply}
                </button>
              )}
              {(viewer.userId === c.author.id || viewer.isAdmin) && (
                <button type="button" className="comment__action" onClick={() => del(c.id)}>
                  {t.delete}
                </button>
              )}
            </div>
          )}
          {replyTo === c.id && (
            <CommentForm
              compact
              postId={postId}
              parentId={c.id}
              onCancel={() => setReplyTo(null)}
              onCreated={(created) => {
                setComments((cs) => insert(cs, created));
                setReplyTo(null);
              }}
            />
          )}
        </div>
      </div>
      {c.replies.length > 0 && (
        <div className="comment__replies">{c.replies.map((r) => renderComment(r, depth + 1))}</div>
      )}
    </div>
  );

  return (
    <section className="comments" id="comentarios">
      {dialog}
      <div className="container container--narrow">
        <div className="comments__head">
          <h2>{t.title}</h2>
          <span className="comments__count">
            {pluralize(t.count, total)}
          </span>
        </div>
        {viewer.loggedIn ? (
          <CommentForm postId={postId} onCreated={(c) => setComments((cs) => insert(cs, c))} />
        ) : (
          <div className="comments__login">
            <p>{t.loginPrompt}</p>
            <div className="comments__login-actions">
              <Link className="btn-secondary btn-sm" href={`/auth/signin?callbackUrl=${encodeURIComponent(pathname)}`}>
                {t.signIn}
              </Link>
              <Link className="btn-primary btn-sm" href={`/auth/register?callbackUrl=${encodeURIComponent(pathname)}`}>
                {t.register}
              </Link>
            </div>
          </div>
        )}
        <div>
          {comments.length === 0 ? (
            <p className="comments__empty">{t.empty}</p>
          ) : (
            comments.map((c) => renderComment(c, 0))
          )}
        </div>
      </div>
    </section>
  );
}
