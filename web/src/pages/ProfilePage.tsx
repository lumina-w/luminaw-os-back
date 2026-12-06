import { useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Badge, Button, Card, Divider, Heading, List, Notice, Text } from '@lumina-w/w-ui';
import { ProfileEditDialog } from '../components/profile/ProfileEditDialog';
import { dateFormatter, useProfileData } from '../components/profile/useProfileData';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { ProfileActivityItem, ProfileDetails, Section } from '../types/api';

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>
        <Text as="span" variant="caption" tone="secondary">
          {label}
        </Text>
      </dt>
      <dd>
        <Text as="div" variant="body-sm">
          {children}
        </Text>
      </dd>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-(--w-space-4)">
      <Heading level={3} variant="heading-xs">
        {title}
      </Heading>
      <dl className="grid gap-(--w-space-4) sm:grid-cols-2">{children}</dl>
    </section>
  );
}

function Items({ items }: { items: string[] }) {
  if (!items.length) return <>-</>;
  return (
    <List marker="check">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </List>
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

  const [editing, setEditing] = useState(false);
  const [revision, setRevision] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(
    Boolean((location.state as { signOutFailed?: boolean } | null)?.signOutFailed),
  );
  const details = useProfileData<ProfileDetails>('/api/v1/profile/details/', revision);
  const activity = useProfileData<ProfileActivityItem[]>('/api/v1/profile/activity/', revision);

  if (!user) return null;

  const dates = dateFormatter(locale, user.timezone);
  const when = (value: string | null | undefined, empty = '-') =>
    value ? dates.format(new Date(value)) : empty;
  const name = user.full_name || user.username;
  const role = p.roles[user.role ?? 'user'];
  const info = details.data;
  const events = Array.isArray(activity.data) ? activity.data : null;
  const sectionNames = (sections: Section[]) =>
    sections.map((section) => t.people.sectionNames[section]);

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

  function describe(item: ProfileActivityItem) {
    if (item.kind === 'sign_in') return p.signInEvent;
    const action = t.audit.actions[item.action as keyof typeof t.audit.actions] ?? item.action;
    const object = item.note || t.audit.objects[item.object_type] || item.object_type;
    return t.audit.title.replace('{action}', action).replace('{object}', object);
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
            {info?.job_title && <Text variant="body-sm">{info.job_title}</Text>}
            <Text variant="body-sm" tone="secondary">
              {user.email || user.username}
            </Text>
            <Badge>{role}</Badge>
          </div>
          <Button type="button" variant="tertiary" onClick={() => setEditing(true)}>
            {p.editProfile}
          </Button>
        </div>

        {details.failed && <Notice tone="warning">{p.detailsLoadError}</Notice>}

        <Divider />

        <Group title={p.nameGroup}>
          <Detail label={p.firstName}>{user.first_name || '-'}</Detail>
          <Detail label={p.lastName}>{user.last_name || '-'}</Detail>
          <Detail label={p.username}>{user.username}</Detail>
          <Detail label={p.email}>{user.email || '-'}</Detail>
          <Detail label={p.jobTitle}>{info?.job_title || '-'}</Detail>
        </Group>

        <Divider />

        <Group title={p.organizationGroup}>
          <Detail label={p.role}>
            {role}
            <Text as="em" variant="caption-sm" tone="secondary" className="block">
              {p.roleHint}
            </Text>
          </Detail>
          <Detail label={p.department}>
            {info?.department
              ? (t.work.departments[info.department] ?? info.department_label)
              : '-'}
          </Detail>
          <Detail label={p.products}>
            {info?.all_products ? (
              p.allProducts
            ) : (
              <Items items={(info?.products ?? []).map((product) => product.name)} />
            )}
          </Detail>
          <Detail label={p.sections}>
            <Items items={sectionNames(user.sections ?? [])} />
          </Detail>
          {(user.requestable_sections ?? []).length > 0 && (
            <Detail label={p.requestableSections}>
              <Items items={sectionNames(user.requestable_sections)} />
            </Detail>
          )}
        </Group>

        <Divider />

        <Group title={p.accountInfoGroup}>
          <Detail label={p.accountStatus}>
            {user.account_status ? p.statuses[user.account_status] : '-'}
          </Detail>
          <Detail label={p.memberSince}>{when(user.date_joined)}</Detail>
          <Detail label={p.lastLogin}>{when(user.last_login, p.never)}</Detail>
          {info?.invited_by && <Detail label={p.invitedBy}>{info.invited_by}</Detail>}
          {info?.approved_at && <Detail label={p.approvedAt}>{when(info.approved_at)}</Detail>}
        </Group>

        <Divider />

        <Group title={p.securityGroup}>
          <Detail label={p.twoFactor}>{auth.mfa_enrolled ? p.twoFactorOn : '-'}</Detail>
          <Detail label={p.mfaSince}>{when(info?.mfa_since)}</Detail>
          <Detail label={p.passwordChangedAt}>{when(info?.password_changed_at)}</Detail>
          <Detail label={p.timezone}>{user.timezone || '-'}</Detail>
        </Group>

        <Divider />

        <section className="grid gap-(--w-space-4)">
          <Heading level={3} variant="heading-xs">
            {p.activity}
          </Heading>
          {activity.failed ? (
            <Notice tone="warning">{p.activityLoadError}</Notice>
          ) : events && events.length === 0 ? (
            <Text variant="body-sm" tone="secondary">
              {p.activityEmpty}
            </Text>
          ) : (
            <List marker="check">
              {(events ?? []).map((item) => (
                <li key={`${item.kind}-${item.at}-${item.action}-${item.object_label}`}>
                  <Text as="span" variant="body-sm">
                    {describe(item)}
                  </Text>{' '}
                  <Text as="span" variant="caption" tone="secondary">
                    {when(item.at)}
                  </Text>
                </li>
              ))}
            </List>
          )}
        </section>

        {signOutFailed && <Notice tone="danger">{p.signOutError}</Notice>}
        <Button
          type="button"
          variant="secondary"
          icon="sign-out"
          className="justify-self-end"
          onClick={handleSignOut}
          loading={signingOut}
          loadingLabel={p.signingOut}
        >
          {t.nav.signOut}
        </Button>
      </Card>

      <ProfileEditDialog
        open={editing}
        details={info}
        onClose={() => {
          setEditing(false);
          setRevision((value) => value + 1);
        }}
      />
    </div>
  );
}
