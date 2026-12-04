import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Badge, Button, Card, Divider, Heading, Notice, Text } from '@lumina-w/w-ui';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

export function ProfilePage() {
  const { auth, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const user = auth.user;
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(
    Boolean((location.state as { signOutFailed?: boolean } | null)?.signOutFailed),
  );

  if (!user) return null;

  async function handleSignOut() {
    if (signingOut) return;
    setSignOutFailed(false);
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setSignOutFailed(true);
    } finally {
      setSigningOut(false);
    }
  }

  const name = user.full_name || user.username;
  const role = t.profile.roles[user.role ?? 'user'];

  return (
    <div className="mx-auto grid w-full max-w-(--w-breakpoint-md) gap-(--w-space-6)">
      <Card className="grid gap-(--w-space-6) wrap-anywhere">
        <div className="flex flex-wrap items-center gap-(--w-space-4)">
          <Avatar name={name} size="xl" />
          <div className="grid min-w-0 justify-items-start gap-(--w-space-2)">
            <Heading level={2} variant="heading-sm">
              {name}
            </Heading>
            <Text variant="body-sm" tone="secondary">
              {user.email || user.username}
            </Text>
            <Badge>{role}</Badge>
          </div>
        </div>

        <Divider />

        <dl className="grid gap-(--w-space-4) sm:grid-cols-2">
          <div>
            <dt>
              <Text as="span" variant="caption" tone="secondary">
                {t.profile.username}
              </Text>
            </dt>
            <dd>
              <Text as="span" variant="body-sm">
                {user.username}
              </Text>
            </dd>
          </div>
          <div>
            <dt>
              <Text as="span" variant="caption" tone="secondary">
                {t.profile.role}
              </Text>
            </dt>
            <dd>
              <Text as="span" variant="body-sm">
                {role}
              </Text>
            </dd>
          </div>
        </dl>

        <Divider />

        {signOutFailed && <Notice tone="danger">{t.profile.signOutError}</Notice>}
        <div className="flex flex-wrap items-center justify-end gap-(--w-space-4)">
          <Text variant="body-sm" tone="secondary">
            {t.profile.signOutDesc}
          </Text>
          <Button
            type="button"
            variant="secondary"
            icon="sign-out"
            onClick={handleSignOut}
            loading={signingOut}
            loadingLabel={t.profile.signingOut}
          >
            {t.nav.signOut}
          </Button>
        </div>
      </Card>
    </div>
  );
}
