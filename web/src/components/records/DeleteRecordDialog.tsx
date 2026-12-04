import { useRef, useState } from 'react';
import { ConfirmDialog, Notice, Text } from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import { ApiError, apiRequest } from '../../lib/api';

type DeleteRecordDialogProps = {
  /** API path of the record, for example `/api/v1/tools/3/`. `null` keeps the dialog closed. */
  path: string | null;
  name: string;
  onClose: () => void;
  onDeleted: () => void;
};

export function DeleteRecordDialog({ path, name, onClose, onDeleted }: DeleteRecordDialogProps) {
  const { t } = useLanguage();
  const pending = useRef(false);
  const [error, setError] = useState<'deleteProtected' | 'deleteError' | null>(null);

  function close() {
    setError(null);
    onClose();
  }

  async function confirm() {
    if (!path || pending.current) return;
    pending.current = true;
    setError(null);
    try {
      await apiRequest<void>(path, { method: 'DELETE' });
      onDeleted();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? 'deleteProtected' : 'deleteError');
    } finally {
      pending.current = false;
    }
  }

  return (
    <ConfirmDialog
      className="m-auto"
      open={path !== null}
      title={
        <Text as="span" variant="heading-sm">
          {t.common.deleteTitle}
        </Text>
      }
      confirmLabel={t.common.delete}
      cancelLabel={t.common.cancel}
      onClose={close}
      onConfirm={() => void confirm()}
    >
      <div className="grid gap-(--w-space-3)">
        {error && <Notice tone="danger">{t.common[error]}</Notice>}
        <Text tone="secondary">{t.common.deleteConfirm.replace('{name}', name)}</Text>
      </div>
    </ConfirmDialog>
  );
}
