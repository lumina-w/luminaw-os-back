import { useEffect, useState, type FormEvent } from 'react';
import { Button, Dialog, Field, Input, Notice, Text, Textarea } from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import { ApiError, apiRequest } from '../../lib/api';
import { isPendingApproval } from '../../lib/approvals';
import type { ExternalLink } from '../../types/api';

type EditLinkDialogProps = {
  /** Link being edited. `null` keeps the dialog closed. */
  link: ExternalLink | null;
  onClose: () => void;
  onSaved: (link: ExternalLink) => void;
  /** The edit became an approval request instead of applying. */
  onRequested: () => void;
};

export function EditLinkDialog({ link, onClose, onSaved, onRequested }: EditLinkDialogProps) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<'invalidLink' | 'linkSaveError' | null>(null);

  useEffect(() => {
    setName(link?.name ?? '');
    setUrl(link?.url ?? '');
    setDescription(link?.description ?? '');
    setError(null);
  }, [link]);

  const canSubmit = Boolean(
    name.trim() && /^https?:\/\/[^\s.]+(?:\.[^\s.]+)+(?:[/:?#][^\s]*)?$/i.test(url.trim()),
  );

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!link || submitting || !canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      const saved = await apiRequest<unknown>(`/api/v1/links/${link.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ name, url, description }),
      });
      if (isPendingApproval(saved)) onRequested();
      else onSaved(saved as ExternalLink);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? 'invalidLink' : 'linkSaveError');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      className="m-auto"
      open={link !== null}
      title={
        <Text as="span" variant="heading-sm">
          {t.products.editLink}
        </Text>
      }
      onClose={onClose}
    >
      <form className="w-form-layout mt-(--w-space-4)" onSubmit={handleSubmit}>
        <div className="w-form-layout__fields">
          {error && <Notice tone="danger">{t.products[error]}</Notice>}
          <Field label={t.products.name} required>
            {(control) => (
              <Input
                {...control}
                name="name"
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            )}
          </Field>
          <Field label={t.products.linkUrl} required>
            {(control) => (
              <Input
                {...control}
                name="url"
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
              />
            )}
          </Field>
          <Field label={t.products.description}>
            {(control) => (
              <Textarea
                {...control}
                name="description"
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            )}
          </Field>
        </div>
        <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
          <Button type="button" variant="secondary" icon="x" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button
            type="submit"
            icon="check"
            disabled={!canSubmit}
            disabledReason={t.common.completeFields}
            loading={submitting}
            loadingLabel={t.products.saving}
          >
            {t.common.save}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
