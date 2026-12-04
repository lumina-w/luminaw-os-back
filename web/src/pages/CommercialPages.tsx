import { useEffect, useState } from 'react';
import { Badge, Card, Field, Heading, Notice, Select, Text } from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RecordCards } from '../components/platform/RecordCards';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { writeAccess } from '../lib/approvals';
import type { Client, Opportunity } from '../types/api';

interface ContactRecord {
  id: number;
  client: number;
  client_name: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  notes: string;
}

/** CRM contacts: people at each client company. Collaborators' additions wait for approval. */
export function ContactsPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const s = t.sales;
  const [clients, setClients] = useState<Client[]>([]);
  const access = writeAccess(auth.user, 'commercial');

  useEffect(() => {
    apiRequest<Client[]>('/api/v1/clients/')
      .then(setClients)
      .catch(() => setClients([]));
  }, []);

  return (
    <RecordCards<ContactRecord>
      url="/api/v1/contacts/"
      createUrl="/api/v1/contacts/"
      createLabel={s.addContact}
      canCreate={access.canEdit}
      fields={[
        {
          name: 'client',
          label: s.company,
          kind: 'select',
          required: true,
          numeric: true,
          options: clients.map((client) => ({ value: String(client.id), label: client.name })),
        },
        { name: 'name', label: s.personName, required: true, max: 160 },
        { name: 'role', label: s.contactRole, max: 120 },
        { name: 'email', label: s.personEmail, max: 254 },
        { name: 'phone', label: s.contactPhone, max: 40 },
        { name: 'notes', label: s.contactNotes, kind: 'textarea' },
      ]}
      emptyText={s.contactsEmpty}
      render={(contact) => ({
        title: contact.name,
        badge: <Badge>{contact.client_name}</Badge>,
        body: (
          <>
            {contact.role && <Text variant="body-sm">{contact.role}</Text>}
            <Text variant="caption" tone="secondary">
              {[contact.email, contact.phone].filter(Boolean).join(' · ')}
            </Text>
            {contact.notes && <Text variant="caption">{contact.notes}</Text>}
          </>
        ),
      })}
    />
  );
}

const STAGES: Opportunity['stage'][] = ['new', 'conversation', 'proposal', 'won', 'lost'];

/** The pipeline as a board by stage, with the amount per currency of each column. */
export function PipelinePage() {
  const { locale, t } = useLanguage();
  const s = t.sales;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const [mine, setMine] = useState('1');
  const [items, setItems] = useState<Opportunity[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    setItems(null);
    apiRequest<Opportunity[]>(`/api/v1/opportunities/${mine ? '?mine=1' : ''}`, {
      signal: request.signal,
    })
      .then((data) => {
        if (!request.signal.aborted) setItems(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    return () => request.abort();
  }, [mine]);

  if (failed) return <Notice tone="danger">{t.work.loadError}</Notice>;

  const totals = (list: Opportunity[]) => {
    const sums: Record<string, number> = {};
    for (const item of list) {
      if (item.amount && item.currency)
        sums[item.currency] = (sums[item.currency] ?? 0) + Number(item.amount);
    }
    return Object.entries(sums)
      .map(([currency, value]) => `${new Intl.NumberFormat(locale).format(value)} ${currency}`)
      .join(' + ');
  };

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap justify-end">
        <Field label={s.owner}>
          {(control) => (
            <Select
              {...control}
              name="mine"
              options={[
                { value: '1', label: s.onlyMine },
                { value: '', label: s.everyone },
              ]}
              emptyText={t.common.noOptions}
              value={mine}
              onValueChange={setMine}
            />
          )}
        </Field>
      </div>
      {items === null ? (
        <LoadingPage />
      ) : (
        <div className="grid gap-(--w-space-4) md:grid-cols-2 xl:grid-cols-5">
          {STAGES.map((stage) => {
            const column = items.filter((item) => item.stage === stage);
            return (
              <section key={stage} className="grid content-start gap-(--w-space-3)">
                <div className="grid gap-(--w-space-1)">
                  <Heading level={2} variant="heading-xs">
                    {s.stages[stage]}
                  </Heading>
                  <Text variant="caption" tone="secondary">
                    {s.stageTotal
                      .replace('{count}', String(column.length))
                      .replace('{totals}', totals(column) || '-')}
                  </Text>
                </div>
                {column.length === 0 ? (
                  <Text variant="caption" tone="secondary">
                    {s.pipelineEmpty}
                  </Text>
                ) : (
                  column.map((item) => (
                    <Card key={item.id} className="grid min-w-0 gap-(--w-space-2) wrap-anywhere">
                      <Text variant="label-md">{item.party_name}</Text>
                      <div className="flex flex-wrap gap-(--w-space-2)">
                        <Badge>{item.interest_name}</Badge>
                        {item.amount && <Badge>{`${item.amount} ${item.currency}`}</Badge>}
                      </div>
                      <Text variant="caption" tone="secondary">
                        {[
                          item.owner_name,
                          item.expected_close_date &&
                            `${s.expectedClose}: ${dates.format(new Date(`${item.expected_close_date}T00:00:00`))}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </Card>
                  ))
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Users and roles, Roles tab: the permission matrix the API enforces. */
export function RolesMatrixPage() {
  const { t } = useLanguage();
  const [data, setData] = useState<{
    sections: string[];
    roles: { role: string; sections: string[]; requestable: string[]; writes_directly: boolean }[];
  } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    apiRequest<typeof data>('/api/v1/roles/')
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (!data) return <LoadingPage />;
  const names = t.people.sectionNames as Record<string, string>;
  const roles = t.profile.roles as Record<string, string>;

  return (
    <div className="grid gap-(--w-space-4) md:grid-cols-2 xl:grid-cols-4">
      {data.roles.map((row) => (
        <Card key={row.role} as="section" className="grid content-start gap-(--w-space-3)">
          <Heading level={2} variant="heading-xs">
            {roles[row.role] ?? row.role}
          </Heading>
          <ul className="grid gap-(--w-space-2)">
            {data.sections.map((section) => (
              <li
                key={section}
                className="flex flex-wrap items-center justify-between gap-(--w-space-2)"
              >
                <Text variant="body-sm">{names[section] ?? section}</Text>
                <Badge>
                  {!row.sections.includes(section)
                    ? t.rolesMatrix.none
                    : row.writes_directly
                      ? t.rolesMatrix.write
                      : row.requestable.includes(section)
                        ? t.rolesMatrix.request
                        : t.rolesMatrix.read}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
