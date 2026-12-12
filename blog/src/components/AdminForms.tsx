'use client';

import { startTransition, useActionState, useRef, useState, useTransition } from 'react';

import {
  createInvitationAction,
  retranslatePostAction,
  sendNewsletterAction,
} from '@/app/admin/actions';
import type { FormState } from '@/app/auth/actions';
import { FormNotice } from '@/components/auth/FormNotice';
import { Select } from '@/components/Select';
import { useFormAction } from '@/components/useFormAction';
import { useLocale, useT } from '@/i18n/client';
import type { Locale } from '@/i18n/config';
import { fmt } from '@/i18n/format';
import { fmtDate } from '@/lib/format';

export function RejectForm({ action }: { action: (formData: FormData) => Promise<void> }) {
  const t = useT().admin;
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(true)}>
        {t.reject.open}
      </button>
    );
  }
  return (
    <form action={action} className="form-grid" style={{ width: '100%', gap: '8px' }}>
      <textarea
        name="note"
        className="input"
        rows={3}
        placeholder={t.reject.placeholder}
        maxLength={1000}
      />
      <div className="form-actions">
        <button type="submit" className="btn-secondary btn-sm">
          {t.reject.submit}
        </button>
        <button type="button" className="comment__action" onClick={() => setOpen(false)}>
          {t.reject.cancel}
        </button>
      </div>
    </form>
  );
}

export function InvitationForm() {
  const t = useT().admin.invitations;
  const [state, onSubmit, pending] = useFormAction(createInvitationAction);
  const [copied, setCopied] = useState(false);

  return (
    <form className="form-grid" onSubmit={onSubmit} style={{ gap: '12px' }}>
      <FormNotice error={state.error} />
      {state.ok && state.message && (
        <div className="notice" role="status">
          {fmt(t.createdFor, { email: state.email ?? '' })}
          <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
            <input
              className="input input--mono"
              readOnly
              value={state.message}
              style={{ flex: 1, minWidth: '220px' }}
            />
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={async () => {
                await navigator.clipboard.writeText(state.message ?? '').catch(() => null);
                setCopied(true);
              }}
            >
              {copied ? t.copied : t.copy}
            </button>
          </div>
        </div>
      )}
      <div className="field">
        <label className="field__label" htmlFor="invite-email">
          {t.emailLabel}
        </label>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input
            id="invite-email"
            name="email"
            type="email"
            className="input"
            required
            style={{ flex: 1, minWidth: '220px' }}
          />
          <button
            type="submit"
            className="btn-primary btn-sm"
            disabled={pending}
            onClick={() => setCopied(false)}
          >
            {t.generate}
          </button>
        </div>
        <span className="field__hint">{t.hint}</span>
      </div>
    </form>
  );
}

export function SuspendForm({ action }: { action: (formData: FormData) => Promise<void> }) {
  const t = useT().admin.users;
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(true)}>
        {t.suspend}
      </button>
    );
  }
  return (
    <form action={action} className="form-grid" style={{ width: '100%', gap: '8px' }}>
      <input
        name="reason"
        className="input"
        maxLength={300}
        placeholder={t.suspendReasonPlaceholder}
        aria-label={t.suspendReasonLabel}
      />
      <div className="form-actions">
        <button type="submit" className="btn-secondary btn-sm">
          {t.suspendConfirm}
        </button>
        <button type="button" className="comment__action" onClick={() => setOpen(false)}>
          {t.cancel}
        </button>
      </div>
    </form>
  );
}

export function DeleteUserForm({
  action,
  username,
}: {
  action: (formData: FormData) => Promise<void>;
  username: string;
}) {
  const t = useT().admin.users;
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  if (!open) {
    return (
      <button type="button" className="comment__action" onClick={() => setOpen(true)}>
        {t.delete}
      </button>
    );
  }
  return (
    <form action={action} className="form-grid" style={{ width: '100%', gap: '8px' }}>
      <p className="item__note" style={{ marginTop: 0 }}>
        {t.deleteWarning.split('{username}').map((part, i, parts) => (
          <span key={i}>
            {part}
            {i < parts.length - 1 && <strong>{username}</strong>}
          </span>
        ))}
      </p>
      <input
        name="confirm"
        className="input input--mono"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        autoComplete="off"
        aria-label={t.deleteLabel}
      />
      <div className="form-actions">
        <button
          type="submit"
          className="btn-secondary btn-sm"
          disabled={confirm.trim().replace(/^@/, '') !== username}
        >
          {t.deleteConfirm}
        </button>
        <button type="button" className="comment__action" onClick={() => setOpen(false)}>
          {t.cancel}
        </button>
      </div>
    </form>
  );
}

type NewsletterPostOption = { id: string; title: string; lang: Locale; sentAt: string | null };

export function NewsletterForm({ posts }: { posts: NewsletterPostOption[] }) {
  const t = useT().admin.newsletter;
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, dispatch, pending] = useActionState<FormState, FormData>(sendNewsletterAction, {});
  const [postId, setPostId] = useState(posts[0]?.id ?? '');
  const [confirming, setConfirming] = useState(false);
  const selected = posts.find((p) => p.id === postId);

  function submit(intent: 'test' | 'send') {
    if (!formRef.current) return;
    const data = new FormData(formRef.current);
    data.set('intent', intent);
    setConfirming(false);
    startTransition(() => dispatch(data));
  }

  return (
    <form
      ref={formRef}
      className="form-grid"
      onSubmit={(e) => e.preventDefault()}
      style={{ gap: '12px' }}
    >
      <FormNotice error={state.error} message={state.message} />
      <div className="field">
        <label className="field__label" htmlFor="newsletter-post">
          {t.post}
        </label>
        <Select
          id="newsletter-post"
          name="postId"
          value={postId}
          onChange={(v) => {
            setPostId(v);
            setConfirming(false);
          }}
          options={posts.map((p) => ({
            value: p.id,
            label: `[${p.lang.toUpperCase()}] ${p.title}${p.sentAt ? t.alreadySentTag : ''}`,
          }))}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="newsletter-note">
          {t.note}
        </label>
        <textarea id="newsletter-note" name="note" className="input" rows={3} maxLength={600} />
        <span className="field__hint">{t.noteHint}</span>
      </div>
      {selected?.sentAt && (
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '13.5px' }}>
          <input type="checkbox" name="resend" />{' '}
          {fmt(t.resend, { date: fmtDate(selected.sentAt, locale) })}
        </label>
      )}
      <div className="form-actions">
        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={pending || !postId}
          onClick={() => submit('test')}
        >
          {t.test}
        </button>
        {confirming ? (
          <>
            <button
              type="button"
              className="btn-primary btn-sm"
              disabled={pending}
              onClick={() => submit('send')}
            >
              {t.confirmSend}
            </button>
            <button type="button" className="comment__action" onClick={() => setConfirming(false)}>
              {t.cancel}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={pending || !postId}
            onClick={() => setConfirming(true)}
          >
            {t.send}
          </button>
        )}
      </div>
    </form>
  );
}

/** Traduce (o vuelve a traducir) un post original publicado y muestra el resultado junto al botón. */
export function RetranslateButton({
  postId,
  hasTranslation,
}: {
  postId: string;
  hasTranslation: boolean;
}) {
  const t = useT().admin.translation;
  const [pending, startRetranslate] = useTransition();
  const [result, setResult] = useState<FormState | null>(null);

  return (
    <>
      <button
        type="button"
        className="btn-secondary btn-sm"
        disabled={pending}
        onClick={() =>
          startRetranslate(async () => {
            setResult(await retranslatePostAction(postId));
          })
        }
      >
        {pending ? t.working : hasTranslation ? t.retranslate : t.translate}
      </button>
      {result && !pending && (
        <span className="field__hint" role={result.error ? 'alert' : 'status'}>
          {result.error ?? result.message}
        </span>
      )}
    </>
  );
}
