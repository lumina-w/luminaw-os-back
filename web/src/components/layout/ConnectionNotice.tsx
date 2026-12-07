import { Button, Notice } from '@lumina-w/w-ui';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useConnectivity } from '../../lib/offline';
import { dateFormatter } from '../profile/useProfileData';

/**
 * Tells the person when they work without a connection (what they see was saved on the device,
 * and what they do syncs later) and when a new version of the app is ready.
 */
export function ConnectionNotice() {
  const { t, locale } = useLanguage();
  const { auth } = useAuth();
  const { online, savedAt } = useConnectivity();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const copy = t.offline;

  if (!online) {
    const saved =
      savedAt === null
        ? copy.nothingSaved
        : copy.savedAt.replace(
            '{date}',
            dateFormatter(locale, auth.user?.timezone).format(new Date(savedAt)),
          );
    return (
      <Notice tone="warning" title={copy.title}>
        {saved} {copy.changesPaused}
      </Notice>
    );
  }

  if (needRefresh) {
    return (
      <Notice tone="info" title={copy.updateTitle}>
        <div className="flex flex-wrap items-center gap-(--w-space-3)">
          <span>{copy.updateBody}</span>
          <Button
            type="button"
            variant="tertiary"
            size="compact"
            onClick={() => void updateServiceWorker(true)}
          >
            {copy.reload}
          </Button>
        </div>
      </Notice>
    );
  }

  return null;
}
