import { Button, Text } from '@lumina-w/w-ui';
import { AuthLayout } from '../components/layout/AuthLayout';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

/** Shown instead of the app while the owner has not approved the account, or after it was closed. */
export function AccountStatusPage({ status }: { status: 'pending' | 'rejected' | 'suspended' }) {
  const { logout } = useAuth();
  const { t } = useLanguage();
  const copy = t.account[status];
  return (
    <AuthLayout title={copy.title} description={copy.description}>
      <Text tone="secondary">{t.account.contact}</Text>
      <Button type="button" variant="secondary" icon="sign-out" onClick={() => void logout()}>
        {t.account.signOut}
      </Button>
    </AuthLayout>
  );
}
