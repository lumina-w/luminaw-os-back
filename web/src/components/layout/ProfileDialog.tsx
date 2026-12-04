import { Avatar, Badge, Button, Dialog, Text } from '@lumina-w/w-ui';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';

interface ProfileDialogProps {
  open: boolean;
  onClose: () => void;
}

/** Account summary opened from the navbar; only its Profile button leaves for the profile page. */
export function ProfileDialog({ open, onClose }: ProfileDialogProps) {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const user = auth.user;
  if (!user) return null;

  const name = user.full_name || user.username;

  return (
    <Dialog open={open} title={t.profile.title} onClose={onClose}>
      {open && (
        <div className="grid gap-(--w-space-5) wrap-anywhere">
          <div className="flex flex-wrap items-center gap-(--w-space-4)">
            <Avatar name={name} size="lg" />
            <div className="grid min-w-0 justify-items-start gap-(--w-space-2)">
              <Text as="span" variant="heading-xs">
                {name}
              </Text>
              <Text as="span" variant="body-sm" tone="secondary">
                {user.email || user.username}
              </Text>
              <Badge>{t.profile.roles[user.role ?? 'user']}</Badge>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-(--w-space-2)">
            <Button variant="secondary" icon="x" onClick={onClose}>
              {t.common.close}
            </Button>
            <Button
              icon="user"
              onClick={() => {
                onClose();
                navigate('/profile');
              }}
            >
              {t.nav.profile}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
