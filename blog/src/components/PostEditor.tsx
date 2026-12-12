'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

import { isLocale, LOCALES, LOCALE_LABEL, type Locale } from '@/i18n/config';
import { useLocale, useLocalizedRouter, useT } from '@/i18n/client';
import { fmt } from '@/i18n/format';
import { toPublicPath } from '@/i18n/paths';

import { FormNotice } from '@/components/auth/FormNotice';
import { ImageUpload } from '@/components/ImageUpload';
import { MarkdownBody } from '@/components/MarkdownBody';
import { Select } from '@/components/Select';
import { CATEGORIES } from '@/lib/categories';

export type EditorPost = {
  id: string;
  title: string;
  description: string;
  body: string;
  category: string;
  tags: string[];
  cover: string | null;
  coverTranslated?: string | null;
  coverHasText?: boolean;
  status: string;
  reviewNote: string | null;
  lang: Locale;
  /** Ya se publicó alguna vez: el slug (y con él el idioma) quedó congelado. */
  langLocked: boolean;
};

type Props = { post?: EditorPost; isAdmin: boolean };

export function PostEditor({ post, isAdmin }: Props) {
  const t = useT();
  const ed = t.editor;
  const locale = useLocale();
  const router = useLocalizedRouter();
  // Para ir a un post en el idioma en que está escrito (la ruta ya viene localizada).
  const rawRouter = useRouter();
  const [id, setId] = useState(post?.id);
  const [lang, setLang] = useState<Locale>(post?.lang ?? locale);
  const [title, setTitle] = useState(post?.title ?? '');
  const [description, setDescription] = useState(post?.description ?? '');
  const [category, setCategory] = useState(post?.category ?? CATEGORIES[0].id);
  const [tags, setTags] = useState((post?.tags ?? []).join(', '));
  const [cover, setCover] = useState(post?.cover ?? '');
  const [coverTranslated, setCoverTranslated] = useState(post?.coverTranslated ?? '');
  const [coverHasText, setCoverHasText] = useState(post?.coverHasText ?? false);
  const [body, setBody] = useState(post?.body ?? '');
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // Inserta la imagen subida como Markdown donde estaba el cursor.
  function insertImage(url: string) {
    const markdown = `![${ed.fields.imageAlt}](${url})`;
    const el = bodyRef.current;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    const prefix = start > 0 && body[start - 1] !== '\n' ? '\n\n' : '';
    const next = `${body.slice(0, start)}${prefix}${markdown}\n\n${body.slice(end)}`;
    setBody(next);
    setTab('write');
    setError('');
  }

  const statusNote = !post
    ? null
    : isAdmin && post.status === 'published'
      ? ed.status.publishedAdmin
      : (ed.status as Record<string, string>)[post.status];

  async function save(action: 'draft' | 'submit' | 'publish') {
    setPending(true);
    setError('');
    setMessage('');
    const res = await fetch(id ? `/api/posts/${id}` : '/api/posts', {
      method: id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        lang,
        title,
        description,
        body,
        category,
        cover,
        coverTranslated: coverHasText ? coverTranslated : '',
        coverHasText,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      }),
    }).catch(() => null);
    setPending(false);

    const data = (await res?.json().catch(() => null)) as { id?: string; slug?: string; lang?: Locale; error?: string } | null;
    if (!res?.ok || !data?.id) {
      setError(data?.error ?? ed.actions.saveFailed);
      return;
    }
    if (action === 'publish') {
      // El slug es del idioma del post, que puede no ser el de la interfaz.
      const postLang = isLocale(data.lang) ? data.lang : lang;
      return rawRouter.push(toPublicPath(`/posts/${data.slug}`, postLang));
    }
    if (action === 'submit') return router.push('/me?submitted=1');
    setMessage(ed.actions.draftSaved);
    if (!id) {
      setId(data.id);
      router.replace(`/write/${data.id}`);
    }
  }

  return (
    <form className="panel form-grid" onSubmit={(e) => e.preventDefault()}>
      {statusNote && (
        <div className="notice">
          {statusNote}
          {post?.status === 'rejected' && post.reviewNote && (
            <>
              {' '}
              <strong>{ed.status.note}</strong> {post.reviewNote}
            </>
          )}
        </div>
      )}
      <FormNotice error={error} message={message} />

      <div className="field">
        <label className="field__label" htmlFor="lang">
          {ed.fields.language}
        </label>
        {post?.langLocked ? (
          <input id="lang" className="input" value={LOCALE_LABEL[lang]} readOnly disabled />
        ) : (
          <Select
            id="lang"
            value={lang}
            onChange={(v) => setLang(v as Locale)}
            options={LOCALES.map((l) => ({ value: l, label: LOCALE_LABEL[l] }))}
          />
        )}
        <span className="field__hint">
          {ed.fields.languageHint}
          {post?.langLocked ? ` ${ed.fields.languageLocked}` : ''}
        </span>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="title">
          {ed.fields.title}
        </label>
        <input
          id="title"
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={160}
          required
          style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.25rem' }}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="description">
          {ed.fields.description}
        </label>
        <textarea
          id="description"
          className="input"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={300}
          required
        />
        <span className="field__hint">{fmt(ed.fields.descriptionHint, { n: description.length })}</span>
      </div>
      <div className="form-grid form-grid--2">
        <div className="field">
          <label className="field__label" htmlFor="category">
            {ed.fields.category}
          </label>
          <Select
            id="category"
            value={category}
            onChange={setCategory}
            options={CATEGORIES.map((c) => ({ value: c.id, label: t.categories[c.id].name }))}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="tags">
            {ed.fields.tags}
          </label>
          <input
            id="tags"
            className="input"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder={ed.fields.tagsPlaceholder}
          />
          <span className="field__hint">{ed.fields.tagsHint}</span>
        </div>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="cover">
          {ed.fields.cover}
        </label>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input
            id="cover"
            className="input"
            value={cover}
            onChange={(e) => setCover(e.target.value)}
            placeholder={ed.fields.coverPlaceholder}
            style={{ flex: 1, minWidth: '220px' }}
          />
          <ImageUpload
            kind="cover"
            label={ed.fields.coverUpload}
            onUploaded={(url) => {
              setCover(url);
              setError('');
            }}
            onError={setError}
          />
          {cover && (
            <button type="button" className="comment__action" onClick={() => setCover('')}>
              {ed.fields.coverRemove}
            </button>
          )}
        </div>
        <span className="field__hint">{ed.fields.coverHint}</span>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '10px' }}>
          <input type="checkbox" checked={coverHasText} onChange={(e) => setCoverHasText(e.target.checked)} />
          {ed.fields.coverHasText}
        </label>
        <span className="field__hint">{ed.fields.coverHasTextHint}</span>
      </div>
      {coverHasText && (
        <div className="field">
          <label className="field__label" htmlFor="coverTranslated">
            {fmt(ed.fields.coverTranslated, { language: ed.fields.languageNames[lang === 'es' ? 'en' : 'es'] })}
          </label>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <input
              id="coverTranslated"
              className="input"
              value={coverTranslated}
              onChange={(e) => setCoverTranslated(e.target.value)}
              placeholder={ed.fields.coverPlaceholder}
              style={{ flex: 1, minWidth: '220px' }}
            />
            <ImageUpload
              kind="cover"
              label={ed.fields.coverUpload}
              onUploaded={(url) => {
                setCoverTranslated(url);
                setError('');
              }}
              onError={setError}
            />
            {coverTranslated && (
              <button type="button" className="comment__action" onClick={() => setCoverTranslated('')}>
                {ed.fields.coverRemove}
              </button>
            )}
          </div>
          <span className="field__hint">{ed.fields.coverTranslatedHint}</span>
        </div>
      )}

      <div className="field">
        <div className="auth__row">
          <span className="field__label">{ed.fields.content}</span>
          <div className="editor-tabs">
            <ImageUpload
              kind="inline"
              label={ed.fields.insertImage}
              onUploaded={insertImage}
              onError={setError}
              className="chip"
            />
            <button type="button" className={`chip ${tab === 'write' ? 'active' : ''}`} onClick={() => setTab('write')}>
              {ed.fields.write}
            </button>
            <button
              type="button"
              className={`chip ${tab === 'preview' ? 'active' : ''}`}
              onClick={() => setTab('preview')}
            >
              {ed.fields.preview}
            </button>
          </div>
        </div>
        {tab === 'write' ? (
          <textarea
            id="body"
            ref={bodyRef}
            aria-label={ed.fields.contentAria}
            className="input input--mono"
            rows={24}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={ed.fields.contentPlaceholder}
          />
        ) : (
          <div className="editor-preview">
            <div className="prose">
              <MarkdownBody source={body || ed.fields.previewEmpty} />
            </div>
          </div>
        )}
        <span className="field__hint">{ed.fields.contentHint}</span>
      </div>

      <div className="form-actions">
        <button type="button" className="btn-secondary" disabled={pending} onClick={() => save('draft')}>
          {ed.actions.saveDraft}
        </button>
        {isAdmin ? (
          <button type="button" className="btn-primary" disabled={pending} onClick={() => save('publish')}>
            {ed.actions.publish}
          </button>
        ) : (
          <button type="button" className="btn-primary" disabled={pending} onClick={() => save('submit')}>
            {ed.actions.submit}
          </button>
        )}
      </div>
    </form>
  );
}
