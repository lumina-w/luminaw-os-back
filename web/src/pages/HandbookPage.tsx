import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Heading,
  Input,
  NavLink,
  Notice,
  Select,
  Text,
  Textarea,
  internalNavigation,
} from '@lumina-w/w-ui';
import { useNavigate, useParams } from 'react-router-dom';
import { LoadingPage } from '../components/layout/LoadingPage';
import { DeleteRecordDialog } from '../components/records/DeleteRecordDialog';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import { modules } from '../navigation';
import type { HandbookArticle, HandbookSection } from '../types/api';

type Localized = { title_en: string; title_es: string };
type FormError = 'invalid' | 'saveError';

const EMPTY_SECTION = { slug: '', title_en: '', title_es: '', position: '0' };
const EMPTY_ARTICLE = {
  section: '',
  slug: '',
  title_en: '',
  title_es: '',
  summary_en: '',
  summary_es: '',
  body_en: '',
  body_es: '',
  module: '',
  position: '0',
};

/** Internal handbook: every member reads it, the owner writes it. All content comes from the API. */
export function HandbookPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { t, locale } = useLanguage();
  const { auth } = useAuth();
  const h = t.handbook;
  const isOwner = auth.user?.role === 'owner';

  const [sections, setSections] = useState<HandbookSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [article, setArticle] = useState<HandbookArticle | null>(null);
  const [articleState, setArticleState] = useState<'loading' | 'missing' | 'failed' | 'ready'>(
    'loading',
  );

  const [sectionForm, setSectionForm] = useState<typeof EMPTY_SECTION | null>(null);
  const [editingSection, setEditingSection] = useState<HandbookSection | null>(null);
  const [articleForm, setArticleForm] = useState<typeof EMPTY_ARTICLE | null>(null);
  const [editingArticle, setEditingArticle] = useState<HandbookArticle | null>(null);
  const [deleting, setDeleting] = useState<{ path: string; name: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<FormError | null>(null);

  const pick = (record: Localized) =>
    locale === 'es' ? record.title_es || record.title_en : record.title_en || record.title_es;
  const firstSlug = sections.flatMap((section) => section.articles)[0]?.slug;

  useEffect(() => {
    const request = new AbortController();
    apiRequest<HandbookSection[]>('/api/v1/handbook/sections/', { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setSections(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [revision]);

  useEffect(() => {
    if (!slug && firstSlug) navigate(`/handbook/${firstSlug}`, { replace: true });
  }, [slug, firstSlug, navigate]);

  useEffect(() => {
    if (!slug) return;
    const request = new AbortController();
    setArticleState('loading');
    apiRequest<HandbookArticle>(`/api/v1/handbook/articles/${slug}/`, { signal: request.signal })
      .then((data) => {
        if (request.signal.aborted) return;
        setArticle(data);
        setArticleState('ready');
      })
      .catch((err: unknown) => {
        if (request.signal.aborted) return;
        setArticleState(err instanceof ApiError && err.status === 404 ? 'missing' : 'failed');
      });
    return () => request.abort();
  }, [slug, revision]);

  function reload() {
    setRevision((previous) => previous + 1);
  }

  function handleNavClick(event: MouseEvent) {
    const destination = internalNavigation(event);
    if (destination) {
      event.preventDefault();
      navigate(destination.pathname);
    }
  }

  function openSection(section: HandbookSection | null) {
    setEditingSection(section);
    setSectionForm(
      section
        ? {
            slug: section.slug,
            title_en: section.title_en,
            title_es: section.title_es,
            position: String(section.position),
          }
        : EMPTY_SECTION,
    );
    setFormError(null);
  }

  function openArticle(record: HandbookArticle | null) {
    setEditingArticle(record);
    setArticleForm(
      record
        ? {
            section: String(record.section),
            slug: record.slug,
            title_en: record.title_en,
            title_es: record.title_es,
            summary_en: record.summary_en,
            summary_es: record.summary_es,
            body_en: record.body_en,
            body_es: record.body_es,
            module: record.module,
            position: String(record.position),
          }
        : { ...EMPTY_ARTICLE, section: sections[0] ? String(sections[0].id) : '' },
    );
    setFormError(null);
  }

  async function save(path: string, method: 'POST' | 'PATCH', body: object) {
    setSubmitting(true);
    setFormError(null);
    try {
      return await apiRequest<{ slug: string }>(path, { method, body: JSON.stringify(body) });
    } catch (err) {
      setFormError(err instanceof ApiError && err.status === 400 ? 'invalid' : 'saveError');
      return null;
    } finally {
      setSubmitting(false);
    }
  }

  async function submitSection(event: FormEvent) {
    event.preventDefault();
    if (!sectionForm || submitting) return;
    const saved = await save(
      editingSection
        ? `/api/v1/handbook/sections/${editingSection.id}/`
        : '/api/v1/handbook/sections/',
      editingSection ? 'PATCH' : 'POST',
      { ...sectionForm, position: Number(sectionForm.position) || 0 },
    );
    if (!saved) return;
    setSectionForm(null);
    reload();
  }

  async function submitArticle(event: FormEvent) {
    event.preventDefault();
    if (!articleForm || submitting) return;
    const saved = await save(
      editingArticle
        ? `/api/v1/handbook/articles/${editingArticle.slug}/`
        : '/api/v1/handbook/articles/',
      editingArticle ? 'PATCH' : 'POST',
      {
        ...articleForm,
        section: Number(articleForm.section),
        position: Number(articleForm.position) || 0,
      },
    );
    if (!saved) return;
    setArticleForm(null);
    if (saved.slug !== slug) navigate(`/handbook/${saved.slug}`);
    reload();
  }

  if (loading) return <LoadingPage />;
  if (loadFailed) return <Notice tone="danger">{h.loadError}</Notice>;

  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const body = article ? (locale === 'es' ? article.body_es : article.body_en) : '';
  const sectionReady = Boolean(
    sectionForm?.slug.trim() && sectionForm.title_en.trim() && sectionForm.title_es.trim(),
  );
  const articleReady = Boolean(
    articleForm &&
    articleForm.section &&
    articleForm.slug.trim() &&
    articleForm.title_en.trim() &&
    articleForm.title_es.trim() &&
    articleForm.body_en.trim() &&
    articleForm.body_es.trim(),
  );

  const ownerActions = isOwner && (
    <div className="flex flex-wrap justify-end gap-(--w-space-3)">
      <Button type="button" variant="secondary" icon="plus" onClick={() => openSection(null)}>
        {h.addSection}
      </Button>
      <Button
        type="button"
        icon="plus"
        disabled={sections.length === 0}
        disabledReason={h.emptyOwner}
        onClick={() => openArticle(null)}
      >
        {h.addArticle}
      </Button>
    </div>
  );

  return (
    <div className="grid gap-(--w-space-6)">
      {ownerActions}
      {sections.length === 0 ? (
        <EmptyState
          title={h.emptyTitle}
          description={isOwner ? h.emptyOwner : h.emptyDescription}
          level={2}
        />
      ) : (
        <div className="grid items-start gap-(--w-space-6) lg:grid-cols-[minmax(12rem,16rem)_1fr]">
          <nav aria-label={h.contents} className="grid gap-(--w-space-5)" onClick={handleNavClick}>
            {sections.map((section) => (
              <section key={section.id} className="grid gap-(--w-space-2)">
                <div className="flex items-center justify-between gap-(--w-space-2)">
                  <Heading level={2} variant="heading-xs">
                    {pick(section)}
                  </Heading>
                  {isOwner && (
                    <div className="flex" role="group" aria-label={t.common.actions}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="compact"
                        icon="pencil-simple"
                        aria-label={`${h.editSection} ${pick(section)}`}
                        onClick={() => openSection(section)}
                      >
                        {t.common.edit}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="compact"
                        icon="trash"
                        tone="danger"
                        aria-label={`${t.common.delete} ${pick(section)}`}
                        onClick={() =>
                          setDeleting({
                            path: `/api/v1/handbook/sections/${section.id}/`,
                            name: pick(section),
                          })
                        }
                      >
                        {t.common.delete}
                      </Button>
                    </div>
                  )}
                </div>
                <ul className="grid gap-(--w-space-1)">
                  {section.articles.map((entry) => (
                    <li key={entry.id}>
                      <NavLink
                        href={`/handbook/${entry.slug}`}
                        variant="pill"
                        current={entry.slug === slug}
                      >
                        {pick(entry)}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>

          {!slug ? (
            <EmptyState
              title={h.emptyTitle}
              description={isOwner ? h.emptyOwner : h.emptyDescription}
              level={2}
            />
          ) : articleState === 'loading' ? (
            <LoadingPage />
          ) : articleState === 'missing' ? (
            <Notice tone="warning">{h.notFound}</Notice>
          ) : articleState === 'failed' || !article ? (
            <Notice tone="danger">{h.loadError}</Notice>
          ) : (
            <Card as="article" className="grid min-w-0 gap-(--w-space-4) wrap-anywhere">
              <div className="grid gap-(--w-space-1)">
                <Heading level={2} variant="heading-md">
                  {pick(article)}
                </Heading>
                <Text variant="body-sm" tone="secondary">
                  {h.updated.replace('{date}', dates.format(new Date(article.updated_at)))}
                </Text>
              </div>
              {body
                .split(/\n\s*\n/)
                .map((paragraph) => paragraph.trim())
                .filter(Boolean)
                .map((paragraph, index) => (
                  <Text key={index} className="whitespace-pre-line">
                    {paragraph}
                  </Text>
                ))}
              {isOwner && (
                <div className="flex gap-(--w-space-2)" role="group" aria-label={t.common.actions}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    icon="pencil-simple"
                    aria-label={`${h.editArticle} ${pick(article)}`}
                    onClick={() => openArticle(article)}
                  >
                    {t.common.edit}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    icon="trash"
                    tone="danger"
                    aria-label={`${t.common.delete} ${pick(article)}`}
                    onClick={() =>
                      setDeleting({
                        path: `/api/v1/handbook/articles/${article.slug}/`,
                        name: pick(article),
                      })
                    }
                  >
                    {t.common.delete}
                  </Button>
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {isOwner && (
        <Dialog
          className="m-auto"
          open={sectionForm !== null}
          title={
            <Text as="span" variant="heading-sm">
              {editingSection ? h.editSection : h.addSection}
            </Text>
          }
          onClose={() => setSectionForm(null)}
        >
          {sectionForm && (
            <form className="w-form-layout mt-(--w-space-4)" onSubmit={submitSection}>
              <div className="w-form-layout__fields">
                {formError && <Notice tone="danger">{h[formError]}</Notice>}
                <Field label={h.titleEn} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="title_en"
                      maxLength={160}
                      value={sectionForm.title_en}
                      onChange={(e) => setSectionForm({ ...sectionForm, title_en: e.target.value })}
                    />
                  )}
                </Field>
                <Field label={h.titleEs} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="title_es"
                      maxLength={160}
                      value={sectionForm.title_es}
                      onChange={(e) => setSectionForm({ ...sectionForm, title_es: e.target.value })}
                    />
                  )}
                </Field>
                <Field label={h.slug} helper={h.slugHelp} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="slug"
                      maxLength={80}
                      value={sectionForm.slug}
                      onChange={(e) => setSectionForm({ ...sectionForm, slug: e.target.value })}
                    />
                  )}
                </Field>
                <Field label={h.position}>
                  {(control) => (
                    <Input
                      {...control}
                      name="position"
                      type="number"
                      min={0}
                      value={sectionForm.position}
                      onChange={(e) => setSectionForm({ ...sectionForm, position: e.target.value })}
                    />
                  )}
                </Field>
              </div>
              <FormButtons
                ready={sectionReady}
                submitting={submitting}
                onCancel={() => setSectionForm(null)}
              />
            </form>
          )}
        </Dialog>
      )}

      {isOwner && (
        <Dialog
          className="m-auto"
          open={articleForm !== null}
          title={
            <Text as="span" variant="heading-sm">
              {editingArticle ? h.editArticle : h.addArticle}
            </Text>
          }
          onClose={() => setArticleForm(null)}
        >
          {articleForm && (
            <form className="w-form-layout mt-(--w-space-4)" onSubmit={submitArticle}>
              <div className="w-form-layout__fields">
                {formError && <Notice tone="danger">{h[formError]}</Notice>}
                <Field label={h.section} required>
                  {(control) => (
                    <Select
                      {...control}
                      name="section"
                      options={sections.map((section) => ({
                        value: String(section.id),
                        label: pick(section),
                      }))}
                      emptyText={t.common.noOptions}
                      value={articleForm.section}
                      onValueChange={(value) => setArticleForm({ ...articleForm, section: value })}
                    />
                  )}
                </Field>
                {(
                  [
                    ['title_en', h.titleEn],
                    ['title_es', h.titleEs],
                  ] as const
                ).map(([key, label]) => (
                  <Field key={key} label={label} required>
                    {(control) => (
                      <Input
                        {...control}
                        name={key}
                        maxLength={160}
                        value={articleForm[key]}
                        onChange={(e) => setArticleForm({ ...articleForm, [key]: e.target.value })}
                      />
                    )}
                  </Field>
                ))}
                <Field label={h.slug} helper={h.slugHelp} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="slug"
                      maxLength={80}
                      value={articleForm.slug}
                      onChange={(e) => setArticleForm({ ...articleForm, slug: e.target.value })}
                    />
                  )}
                </Field>
                {(
                  [
                    ['summary_en', h.summaryEn],
                    ['summary_es', h.summaryEs],
                  ] as const
                ).map(([key, label]) => (
                  <Field key={key} label={label}>
                    {(control) => (
                      <Input
                        {...control}
                        name={key}
                        maxLength={300}
                        value={articleForm[key]}
                        onChange={(e) => setArticleForm({ ...articleForm, [key]: e.target.value })}
                      />
                    )}
                  </Field>
                ))}
                {(
                  [
                    ['body_en', h.bodyEn],
                    ['body_es', h.bodyEs],
                  ] as const
                ).map(([key, label]) => (
                  <Field key={key} label={label} helper={h.bodyHelp} required>
                    {(control) => (
                      <Textarea
                        {...control}
                        name={key}
                        rows={8}
                        value={articleForm[key]}
                        onChange={(e) => setArticleForm({ ...articleForm, [key]: e.target.value })}
                      />
                    )}
                  </Field>
                ))}
                <Field label={h.module} helper={h.moduleHelp}>
                  {(control) => (
                    <Select
                      {...control}
                      name="module"
                      options={[
                        { value: '', label: h.noModule },
                        ...modules.map((module) => ({
                          value: module.key,
                          label: t.shell.modules[module.key].label,
                        })),
                      ]}
                      emptyText={t.common.noOptions}
                      value={articleForm.module}
                      onValueChange={(value) => setArticleForm({ ...articleForm, module: value })}
                    />
                  )}
                </Field>
                <Field label={h.position}>
                  {(control) => (
                    <Input
                      {...control}
                      name="position"
                      type="number"
                      min={0}
                      value={articleForm.position}
                      onChange={(e) => setArticleForm({ ...articleForm, position: e.target.value })}
                    />
                  )}
                </Field>
              </div>
              <FormButtons
                ready={articleReady}
                submitting={submitting}
                onCancel={() => setArticleForm(null)}
              />
            </form>
          )}
        </Dialog>
      )}

      <DeleteRecordDialog
        path={deleting?.path ?? null}
        name={deleting?.name ?? ''}
        onClose={() => setDeleting(null)}
        onDeleted={() => {
          if (deleting?.path.includes('/articles/')) navigate('/handbook', { replace: true });
          reload();
        }}
      />
    </div>
  );
}

function FormButtons({
  ready,
  submitting,
  onCancel,
}: {
  ready: boolean;
  submitting: boolean;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
      <Button type="button" variant="secondary" icon="x" onClick={onCancel}>
        {t.common.cancel}
      </Button>
      <Button
        type="submit"
        icon="check"
        disabled={!ready}
        disabledReason={t.common.completeFields}
        loading={submitting}
        loadingLabel={t.handbook.saving}
      >
        {t.common.save}
      </Button>
    </div>
  );
}
