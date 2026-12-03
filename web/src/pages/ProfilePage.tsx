import { useNavigate } from 'react-router-dom';
import { Button } from '@lumina-w/w-ui';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

export function ProfilePage() {
  const { auth, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const user = auth.user;

  if (!user) return null;

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-2xl font-bold text-fg">{t.profile.title}</h1>

      <Card className="space-y-6">
        <div className="flex items-center gap-4">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-action font-display text-xl font-bold text-on-action">
            {user.initials}
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-fg">{user.full_name}</h2>
            <p className="text-sm text-fg-muted">{user.email || user.username}</p>
            <div className="mt-1.5">
              <Badge variant="accent">{user.role || 'user'}</Badge>
            </div>
          </div>
        </div>

        <dl className="grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-fg-muted">{t.profile.username}</dt>
            <dd className="mt-0.5 font-medium text-fg">{user.username}</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">{t.profile.role}</dt>
            <dd className="mt-0.5 font-medium capitalize text-fg">{user.role}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <p className="text-xs text-fg-muted">{t.profile.signOutDesc}</p>
          <Button type="button" variant="secondary" icon="sign-out" onClick={handleSignOut}>
            {t.nav.signOut}
          </Button>
        </div>
      </Card>
    </div>
  );
}
