import { useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Heading,
  Icon,
  List,
  Notice,
  Pagination,
  Tabs,
  Text,
} from '@lumina-w/w-ui';
import { ProfileEditDialog } from '../components/profile/ProfileEditDialog';
import {
  ageOn,
  dateFormatter,
  formatBirthDate,
  useProfileData,
} from '../components/profile/useProfileData';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import type {
  ProfileActivityItem,
  ProfileActivityPage,
  ProfileDetails,
  Section,
} from '../types/api';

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

/** At most `limit` items; the rest are counted in a line of text under the list. */
function Items({ items, limit, more }: { items: string[]; limit?: number; more?: string }) {
  if (!items.length) return <>-</>;
  const shown = limit ? items.slice(0, limit) : items;
  const hidden = items.length - shown.length;
  return (
    <>
      <List marker="check">
        {shown.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </List>
      {hidden > 0 && more && (
        <Text as="span" variant="caption" tone="secondary">
          {more.replace('{count}', String(hidden))}
        </Text>
      )}
    </>
  );
}

const PRODUCT_LIMIT = 4;

/** Read-only account summary in three tabs; every change happens in the edit dialog. */
export function ProfilePage() {
  const { auth, logout } = useAuth();
  const { locale, t } = useLanguage();
  const { notify } = useToast();
  const p = t.profile;
  const navigate = useNavigate();
  const location = useLocation();
  const user = auth.user;

  const [tab, setTab] = useState('profile');
  const [editing, setEditing] = useState(false);
  const [revision, setRevision] = useState(0);
  const [activityPage, setActivityPage] = useState(1);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed] = useState(
    Boolean((location.state as { signOutFailed?: boolean } | null)?.signOutFailed),
  );
  const details = useProfileData<ProfileDetails>('/api/v1/profile/details/', revision);
  const activity = useProfileData<ProfileActivityPage>(
    `/api/v1/profile/activity/?page=${activityPage}`,
    revision,
  );

  if (!user) return null;

  const dates = dateFormatter(locale, user.timezone);
  const when = (value: string | null | undefined, empty = '-') =>
    value ? dates.format(new Date(value)) : empty;
  const name = user.full_name || user.username;
  const role = p.roles[user.role ?? 'user'];
  const info = details.data;
  const events = Array.isArray(activity.data?.results) ? activity.data.results : null;
  const activityPages = activity.data
    ? Math.max(1, Math.ceil(activity.data.count / activity.data.page_size))
    : 1;
  const sectionNames = (sections: Section[]) =>
    sections.map((section) => t.people.sectionNames[section]);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      notify('danger', p.signOutError);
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

  const profileTab = (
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
          <Badge>{role}</Badge>
        </div>
        <Button type="button" variant="tertiary" onClick={() => setEditing(true)}>
          {p.editProfile}
        </Button>
      </div>

      <Divider />

      <Group title={p.personalGroup}>
        <Detail label={p.fullName}>{name}</Detail>
        <Detail label={p.idDocument}>
          {info?.id_document
            ? [info.id_document_type && p.documentTypes[info.id_document_type], info.id_document]
                .filter(Boolean)
                .join(' ')
            : '-'}
        </Detail>
        <Detail label={p.birthDate}>
          {info?.birth_date ? formatBirthDate(info.birth_date, locale) : '-'}
        </Detail>
        <Detail label={p.age}>
          {info?.birth_date ? p.ageYears.replace('{years}', String(ageOn(info.birth_date))) : '-'}
        </Detail>
      </Group>

      <Divider />

      <Group title={p.organizationGroup}>
        <Detail label={p.role}>
          {role}
          <Text as="em" variant="caption-sm" tone="secondary" className="block">
            {p.roleHint}
          </Text>
        </Detail>
        <Detail label={p.username}>{user.username}</Detail>
        <Detail label={p.jobTitle}>{info?.job_title || '-'}</Detail>
        <Detail label={p.departments}>
          <Items
            items={(info?.departments ?? []).map(
              (item) => t.work.departments[item.key] ?? item.label,
            )}
          />
        </Detail>
        <Detail label={p.email}>{user.email || '-'}</Detail>
        <Detail label={p.phone}>{info?.phone || '-'}</Detail>
        <Detail label={p.sections}>
          <Items items={sectionNames(user.sections ?? [])} />
        </Detail>
        {(user.requestable_sections ?? []).length > 0 && (
          <Detail label={p.requestableSections}>
            <Items items={sectionNames(user.requestable_sections)} />
          </Detail>
        )}
        <Detail label={p.products}>
          <Items
            items={(info?.products ?? []).map((product) => product.name)}
            limit={PRODUCT_LIMIT}
            more={p.moreProducts}
          />
        </Detail>
      </Group>
    </Card>
  );

  const accountTab = (
    <Card className="grid gap-(--w-space-6) wrap-anywhere">
      <Group title={p.accountInfoGroup}>
        <Detail label={p.accountStatus}>
          {/* The owner's account is always active; "owner" is a role, not a status. */}
          {user.account_status
            ? p.statuses[user.account_status === 'owner' ? 'active' : user.account_status]
            : '-'}
        </Detail>
        <Detail label={p.memberSince}>{when(user.date_joined)}</Detail>
        <Detail label={p.lastLogin}>{when(user.last_login, p.never)}</Detail>
        <Detail label={p.timezone}>{user.timezone || '-'}</Detail>
        {info?.invited_by && <Detail label={p.invitedBy}>{info.invited_by}</Detail>}
        {info?.approved_at && <Detail label={p.approvedAt}>{when(info.approved_at)}</Detail>}
      </Group>

      <Divider />

      <Group title={p.securityGroup}>
        <Detail label={p.twoFactor}>{auth.mfa_enrolled ? p.twoFactorOn : '-'}</Detail>
        <Detail label={p.mfaSince}>{when(info?.mfa_since)}</Detail>
        <Detail label={p.passwordChangedAt}>{when(info?.password_changed_at)}</Detail>
      </Group>
    </Card>
  );

  const activityTab = (
    <Card className="grid gap-(--w-space-4) wrap-anywhere">
      <Heading level={3} variant="heading-xs">
        {p.activity}
      </Heading>
      {activity.failed ? (
        <Text variant="body-sm" tone="secondary">
          {p.activityLoadError}
        </Text>
      ) : events && events.length === 0 ? (
        <Text variant="body-sm" tone="secondary">
          {p.activityEmpty}
        </Text>
      ) : (
        <ul className="grid gap-(--w-space-3)">
          {(events ?? []).map((item) => (
            <li
              key={`${item.kind}-${item.at}-${item.action}-${item.object_label}`}
              className="flex items-start gap-(--w-space-3)"
            >
              <Icon
                name={item.kind === 'sign_in' ? 'user-check' : 'pencil-simple'}
                size="sm"
                label={item.kind === 'sign_in' ? p.activityKinds.sign_in : p.activityKinds.change}
              />
              <Text as="span" variant="body-sm" className="min-w-0 flex-1">
                {describe(item)}
              </Text>
              <Text as="span" variant="caption" tone="secondary" className="shrink-0 text-end">
                {when(item.at)}
              </Text>
            </li>
          ))}
        </ul>
      )}
      {activityPages > 1 && (
        <Pagination
          className="justify-self-center"
          page={activityPage}
          pages={activityPages}
          onPageChange={setActivityPage}
          label={p.activityPages}
          previousLabel={p.previousPage}
          nextLabel={p.nextPage}
          previousDisabledReason={p.firstPageReason}
          nextDisabledReason={p.lastPageReason}
          pageLabel={(page) => p.pageNumber.replace('{page}', String(page))}
        />
      )}
    </Card>
  );

  return (
    <div className="mx-auto grid w-full max-w-(--w-breakpoint-md) gap-(--w-space-6)">
      {(details.failed || signOutFailed) && (
        <Notice tone="warning">{signOutFailed ? p.signOutError : p.detailsLoadError}</Notice>
      )}
      <Tabs
        label={p.title}
        value={tab}
        onValueChange={setTab}
        items={[
          { value: 'profile', label: p.profileTab, icon: 'user-check', content: profileTab },
          { value: 'account', label: p.accountTab, icon: 'shield-check', content: accountTab },
          { value: 'activity', label: p.activityTab, icon: 'clock', content: activityTab },
        ]}
      />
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
