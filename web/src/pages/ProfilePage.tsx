import { useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Badge, Button, Card, Divider, Heading, Notice, Text } from '@lumina-w/w-ui';
import { ProfileEditDialog } from '../components/profile/ProfileEditDialog';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>
        <Text as="span" variant="caption" tone="secondary">
          {label}
        </Text>
      </dt>
      <dd>
        <Text as="span" variant="body-sm">
          {children}
        </Text>
      </dd>
    </div>
  );
}

/** Read-only account summary; every change happens in the edit dialog. */
export function ProfilePage() {
  const { auth, logout } = useAuth();
  const { locale, t } = useLanguage();
  const p = t.profile;
  const navigate = useNavigate();
  const location = useLocation();
  const user = auth.user;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

  const [editing, setEditing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(
    Boolean((location.state as { signOutFailed?: boolean } | null)?.signOutFailed),
  );

  if (!user) return null;

  const name = user.full_name || user.username;
  const role = p.roles[user.role ?? 'user'];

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

  return (
    <div className="mx-auto grid w-full max-w-(--w-breakpoint-md) gap-(--w-space-6)">
      <Card className="grid gap-(--w-space-6) wrap-anywhere">
        <div className="flex flex-wrap items-center gap-(--w-space-4)">
          {user.photo_url ? (
            <Avatar src={user.photo_url} alt={name} name={name} size="xl" />
          ) : (
            <Avatar name={name} size="xl" />
          )}
          <div className="grid min-w-0 flex-1 justify-items-start gap-(--w-space-2)">
            <Heading level={2} variant="heading-sm">
              {name}
            </Heading>
            <Text variant="body-sm" tone="secondary">
              {user.email || user.username}
            </Text>
            <Badge>{role}</Badge>
          </div>
          <Button type="button" variant="tertiary" onClick={() => setEditing(true)}>
            {p.editProfile}
          </Button>
        </div>

        <Divider />

        <dl className="grid gap-(--w-space-4) sm:grid-cols-2">
          <Detail label={p.firstName}>{user.first_name || '-'}</Detail>
          <Detail label={p.lastName}>{user.last_name || '-'}</Detail>
          <Detail label={p.username}>{user.username}</Detail>
          <Detail label={p.email}>{user.email || '-'}</Detail>
          <Detail label={p.role}>
            {role}
            <Text as="span" variant="caption" tone="secondary" className="block">
              {p.roleHint}
            </Text>
          </Detail>
          <Detail label={p.sections}>
            {user.sections.map((section) => t.people.sectionNames[section]).join(', ') || '-'}
          </Detail>
          <Detail label={p.twoFactor}>{auth.mfa_enrolled ? p.twoFactorOn : '-'}</Detail>
          {user.date_joined && (
            <Detail label={p.memberSince}>{dates.format(new Date(user.date_joined))}</Detail>
          )}
          {user.last_login !== undefined && (
            <Detail label={p.lastLogin}>
              {user.last_login ? dates.format(new Date(user.last_login)) : p.never}
            </Detail>
          )}
        </dl>
      </Card>

      <Card className="grid gap-(--w-space-4)">
        {signOutFailed && <Notice tone="danger">{p.signOutError}</Notice>}
        <div className="flex flex-wrap items-center justify-end gap-(--w-space-4)">
          <Text variant="body-sm" tone="secondary">
            {p.signOutDesc}
          </Text>
          <Button
            type="button"
            variant="secondary"
            icon="sign-out"
            onClick={handleSignOut}
            loading={signingOut}
            loadingLabel={p.signingOut}
          >
            {t.nav.signOut}
          </Button>
        </div>
      </Card>

      <ProfileEditDialog open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}
