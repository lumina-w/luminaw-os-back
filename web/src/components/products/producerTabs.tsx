import type { ReactNode } from 'react';
import {
  Badge,
  Card,
  Code,
  EmptyState,
  Heading,
  Row,
  Stat,
  StatusBadge,
  Text,
  TextLink,
  type TabItem,
} from '@lumina-w/w-ui';
import type { Locale, Translations } from '../../i18n/translations';
import type {
  CatalogPlan,
  LocalizedText,
  ProductCatalog,
  ProductProfile,
  ProductSnapshot,
} from '../../types/api';

/**
 * Tabs of a product fed by an integration source. Every value comes from the
 * producer's API replica (`snapshot`): the commercial profile, activity and
 * accounts of `/internal/commercial/v1` and the catalog of `/internal/catalog/v1`.
 * Nothing here reads the product's own Lúmina OS record.
 */
interface ProducerTabsInput {
  snapshot: ProductSnapshot;
  t: Translations;
  locale: Locale;
}

type StatusTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

const AVAILABILITY_TONES: Record<string, StatusTone> = {
  open: 'success',
  beta: 'info',
  waitlist: 'warning',
  maintenance: 'danger',
};
const FEATURE_TONES: Record<string, StatusTone> = {
  available: 'success',
  beta: 'info',
  coming_soon: 'warning',
  deprecated: 'neutral',
};
const PLAN_TONES: Record<string, StatusTone> = {
  active: 'success',
  draft: 'warning',
  archived: 'neutral',
};

function Field({ label, children }: { label: string; children: ReactNode }) {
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-(--w-space-2)">
      <Heading level={2} variant="label-md">
        {title}
      </Heading>
      {children}
    </section>
  );
}

export function producerTabs({ snapshot, t, locale }: ProducerTabsInput): TabItem[] {
  const p = t.products.profile;
  const c = t.products.producer;
  const empty = t.common.empty;
  const profile: ProductProfile | null = snapshot.profile ?? null;
  const catalog: ProductCatalog | null = snapshot.catalog ?? null;
  const product = catalog?.product ?? null;
  const numbers = new Intl.NumberFormat(locale);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const days = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const text = (value: LocalizedText | null | undefined) => (value ? value[locale] : null);
  const day = (iso: string) => days.format(new Date(`${iso}T00:00:00Z`));
  const healthLabels: Partial<Record<string, string>> = t.integrations.healthStates;
  const syncedAt = [profile?.synced_at, catalog?.synced_at].filter(Boolean).sort().pop();

  const sourceNote = (
    <Text variant="caption" tone="secondary">
      {c.source}
      {syncedAt ? ` ${c.syncedAt}: ${dates.format(new Date(syncedAt))}.` : ''}
    </Text>
  );
  const noCatalog = <EmptyState title={c.noCatalog} />;

  const price = (plan: CatalogPlan) =>
    plan.prices.length === 0 ? (
      <Text variant="body-sm">{c.pricingModes[plan.pricing_mode]}</Text>
    ) : (
      <ul className="grid gap-(--w-space-1)">
        {plan.prices.map((entry) => {
          const money = new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: entry.currency,
          });
          return (
            <li key={`${entry.currency}-${entry.interval}`}>
              <Text variant="body-sm">
                {money.format(Number(entry.amount))} {c.intervals[entry.interval]}
                {entry.launch_amount !== null &&
                  ` · ${c.launchPrice}: ${money.format(Number(entry.launch_amount))}`}
              </Text>
            </li>
          );
        })}
      </ul>
    );

  const limitValue = (limit: CatalogPlan['limits'][number]) => {
    if (limit.value === null) return c.unlimited;
    if (typeof limit.value === 'boolean') return limit.value ? c.yes : c.no;
    return typeof limit.value === 'number' ? numbers.format(limit.value) : limit.value;
  };

  const featureNames = new Map(
    (catalog?.features ?? []).map((feature) => [feature.code, feature.name[locale]]),
  );
  const activity = snapshot.activity;
  const trend = snapshot.activity_trend ?? [];

  return [
    {
      value: 'overview',
      label: t.products.tabs.overview,
      icon: 'squares-four',
      content: (
        <Card className="grid gap-(--w-space-5) wrap-anywhere">
          {sourceNote}
          {product && (
            <div className="grid gap-(--w-space-1)">
              <Heading level={2} variant="label-md">
                {product.name}
              </Heading>
              <Text>{text(product.tagline)}</Text>
              <Text variant="body-sm" tone="secondary">
                {text(product.summary)}
              </Text>
            </div>
          )}
          <dl className="grid gap-(--w-space-4) sm:grid-cols-3">
            <Field label={c.availability}>
              {product ? (
                <StatusBadge tone={AVAILABILITY_TONES[product.availability]}>
                  {c.availabilities[product.availability]}
                </StatusBadge>
              ) : (
                empty
              )}
            </Field>
            <Field label={p.status}>
              {profile?.commercial_status ? p.statuses[profile.commercial_status] : empty}
            </Field>
            <Field label={p.inProduction}>
              {profile?.in_production == null ? empty : profile.in_production ? p.yes : p.no}
            </Field>
            <Field label={p.launchedOn}>
              {profile?.launched_on ? day(profile.launched_on) : empty}
            </Field>
            <Field label={c.app}>
              {product ? (
                <TextLink href={product.app_url} external>
                  {product.app_url}
                </TextLink>
              ) : (
                empty
              )}
            </Field>
            <Field label={c.docs}>
              {product ? (
                <TextLink href={product.docs_url} external>
                  {product.docs_url}
                </TextLink>
              ) : (
                empty
              )}
            </Field>
            <Field label={c.supportEmail}>
              {product ? (
                <TextLink href={`mailto:${product.support_email}`}>
                  {product.support_email}
                </TextLink>
              ) : (
                empty
              )}
            </Field>
            <Field label={c.whatsapp}>{product?.contact_whatsapp ?? empty}</Field>
            <Field label={c.languages}>
              {product?.supported_locales.length
                ? product.supported_locales.map((code) => code.toUpperCase()).join(', ')
                : empty}
            </Field>
          </dl>
          <Section title={p.summary}>
            <Text variant="body-sm">{profile?.summary ?? empty}</Text>
          </Section>
          <Section title={p.valueProposition}>
            <Text variant="body-sm">{profile?.value_proposition ?? empty}</Text>
          </Section>
          {product?.announcement && (
            <Section title={c.announcement}>
              <Row
                label={text(product.announcement.text) ?? empty}
                className="flex-wrap wrap-anywhere"
                actions={
                  <StatusBadge tone={product.announcement.is_active ? 'success' : 'neutral'}>
                    {product.announcement.is_active ? c.announcementActive : c.announcementInactive}
                  </StatusBadge>
                }
              >
                {product.announcement.cta_url && (
                  <TextLink href={product.announcement.cta_url} external>
                    {text(product.announcement.cta_label) ?? product.announcement.cta_url}
                  </TextLink>
                )}
              </Row>
            </Section>
          )}
        </Card>
      ),
    },
    {
      value: 'metrics',
      label: t.products.tabs.metrics,
      icon: 'chart-line-up',
      content: (
        <Card className="grid gap-(--w-space-5)">
          <div className="flex flex-wrap items-center justify-between gap-(--w-space-2) wrap-anywhere">
            <Code>{snapshot.source}</Code>
            <StatusBadge tone={snapshot.health.state === 'healthy' ? 'success' : 'warning'}>
              {healthLabels[snapshot.health.state] ?? snapshot.health.state}
            </StatusBadge>
          </div>
          {snapshot.accounts && (
            <div className="grid gap-(--w-space-4) sm:grid-cols-3">
              <Stat
                label={t.products.accountsTotal}
                value={numbers.format(snapshot.accounts.total)}
              />
              <Stat
                label={t.products.accountsActive}
                value={numbers.format(snapshot.accounts.active)}
              />
              <Stat label={c.accountsDeleted} value={numbers.format(snapshot.accounts.deleted)} />
            </div>
          )}
          <Section title={c.activity}>
            {activity ? (
              <>
                <Text variant="caption" tone="secondary">
                  {c.activityAsOf} {day(activity.date)}
                </Text>
                <div className="grid gap-(--w-space-4) sm:grid-cols-3">
                  <Stat
                    label={c.registeredUsers}
                    value={numbers.format(activity.registered_users)}
                  />
                  <Stat label={c.newUsers} value={numbers.format(activity.new_users)} />
                  <Stat label={c.activeDay} value={numbers.format(activity.active_users_1d)} />
                  <Stat label={c.activeWeek} value={numbers.format(activity.active_users_7d)} />
                  <Stat label={c.activeMonth} value={numbers.format(activity.active_users_30d)} />
                  <Stat
                    label={c.activeAccounts}
                    value={
                      activity.active_accounts_30d === null
                        ? empty
                        : numbers.format(activity.active_accounts_30d)
                    }
                  />
                </div>
              </>
            ) : (
              <Text variant="body-sm">{c.noActivity}</Text>
            )}
          </Section>
          {trend.length > 1 && (
            <Section title={c.trend}>
              <ul aria-label={c.trend}>
                {[...trend].reverse().map((row) => (
                  <li key={row.date}>
                    <Row label={day(row.date)} className="flex-wrap wrap-anywhere">
                      <Text variant="body-sm" tone="secondary">
                        {`${c.activeDay}: ${numbers.format(row.active_users_1d)} · ${c.newUsers}: ${numbers.format(row.new_users)} · ${c.registeredUsers}: ${numbers.format(row.registered_users)}`}
                      </Text>
                    </Row>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </Card>
      ),
    },
    {
      value: 'plans',
      label: t.products.tabs.plans,
      icon: 'coin',
      content: (
        <Card className="grid gap-(--w-space-4) wrap-anywhere">
          {!catalog ? (
            noCatalog
          ) : catalog.plans.length === 0 ? (
            <EmptyState title={empty} />
          ) : (
            <ul className="grid gap-(--w-space-4) lg:grid-cols-2">
              {catalog.plans.map((plan) => (
                <li key={plan.code} className="grid content-start gap-(--w-space-2)">
                  <div className="flex flex-wrap items-center gap-(--w-space-2)">
                    <Heading level={2} variant="label-md">
                      {plan.name[locale]}
                    </Heading>
                    <StatusBadge tone={PLAN_TONES[plan.status]}>
                      {c.planStatuses[plan.status]}
                    </StatusBadge>
                    {plan.is_featured && <Badge>{c.featured}</Badge>}
                    {plan.badge && <Badge>{plan.badge[locale]}</Badge>}
                  </div>
                  <Text variant="body-sm" tone="secondary">
                    {plan.description[locale]}
                  </Text>
                  <Badge>{c.pricingModes[plan.pricing_mode]}</Badge>
                  {price(plan)}
                  {plan.limits.length > 0 && (
                    <dl className="grid gap-(--w-space-2) sm:grid-cols-2" aria-label={c.limits}>
                      {plan.limits.map((limit) => (
                        <Field key={limit.key} label={limit.label[locale]}>
                          {limitValue(limit)}
                        </Field>
                      ))}
                    </dl>
                  )}
                  {plan.feature_codes.length > 0 && (
                    <Text variant="caption" tone="secondary">
                      {c.includedFeatures}:{' '}
                      {plan.feature_codes.map((code) => featureNames.get(code) ?? code).join(', ')}
                    </Text>
                  )}
                  <Text variant="caption" tone="secondary">
                    {c.cta}: {plan.cta_label[locale]}
                  </Text>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      value: 'features',
      label: t.products.tabs.features,
      icon: 'stack',
      content: (
        <Card className="wrap-anywhere">
          {!catalog ? (
            noCatalog
          ) : catalog.features.length === 0 ? (
            <EmptyState title={empty} />
          ) : (
            <ul>
              {catalog.features.map((feature) => (
                <li key={feature.code}>
                  <Row
                    label={feature.name[locale]}
                    className="flex-wrap wrap-anywhere"
                    actions={
                      <div className="flex flex-wrap gap-(--w-space-2)">
                        {feature.is_highlighted && <Badge>{c.highlighted}</Badge>}
                        <StatusBadge tone={FEATURE_TONES[feature.status]}>
                          {c.featureStatuses[feature.status]}
                        </StatusBadge>
                      </div>
                    }
                  >
                    <Text variant="body-sm">{feature.summary[locale]}</Text>
                    <Text variant="caption" tone="secondary">
                      <Code>{feature.category}</Code>
                      {feature.docs_path && ` · ${c.docsPath}: ${feature.docs_path}`}
                    </Text>
                  </Row>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      value: 'faqs',
      label: t.products.tabs.faqs,
      icon: 'chat-circle',
      content: (
        <Card className="wrap-anywhere">
          {!catalog ? (
            noCatalog
          ) : catalog.faqs.length === 0 ? (
            <EmptyState title={empty} />
          ) : (
            <ul className="grid gap-(--w-space-4)">
              {catalog.faqs.map((faq) => (
                <li key={faq.code} className="grid gap-(--w-space-1)">
                  <div className="flex flex-wrap items-center gap-(--w-space-2)">
                    <Heading level={2} variant="label-md">
                      {faq.question[locale]}
                    </Heading>
                    <StatusBadge tone={faq.is_published ? 'success' : 'neutral'}>
                      {faq.is_published ? c.published : c.unpublished}
                    </StatusBadge>
                  </div>
                  <Text variant="body-sm">{faq.answer[locale]}</Text>
                  <Text variant="caption" tone="secondary">
                    {c.faqCategories[faq.category]} · {c.surfaces}:{' '}
                    {faq.surfaces.map((surface) => c.faqSurfaces[surface]).join(', ')}
                  </Text>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      value: 'clients',
      label: t.products.tabs.clients,
      icon: 'users',
      content: (
        <Card>
          {!profile?.clients.length ? (
            <EmptyState title={profile ? empty : p.none} />
          ) : (
            <ul aria-label={c.clients}>
              {profile.clients.map((client) => (
                <li key={client.name}>
                  <Row
                    label={client.name}
                    className="flex-wrap wrap-anywhere"
                    actions={
                      client.url ? (
                        <TextLink
                          href={client.url}
                          external
                          aria-label={`${t.common.openExternal} ${client.name}`}
                        >
                          {t.common.openExternal}
                        </TextLink>
                      ) : undefined
                    }
                  >
                    {client.segment && <Badge>{client.segment}</Badge>}
                  </Row>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      value: 'links',
      label: t.products.tabs.links,
      icon: 'link',
      content: (
        <Card className="grid gap-(--w-space-5) wrap-anywhere">
          <Section title={c.environments}>
            {!profile?.environments.length ? (
              <Text variant="body-sm">{empty}</Text>
            ) : (
              <ul className="grid gap-(--w-space-3) lg:grid-cols-3">
                {profile.environments.map((environment) => (
                  <li key={environment.name}>
                    <Row
                      label={p.environmentNames[environment.name]}
                      className="flex-wrap wrap-anywhere"
                    >
                      <span className="flex flex-wrap gap-(--w-space-3)">
                        {(
                          [
                            [p.app, environment.app_url],
                            [p.docs, environment.docs_url],
                            [p.api, environment.api_url],
                          ] as const
                        ).map(([label, url]) =>
                          url ? (
                            <TextLink
                              key={label}
                              href={url}
                              external
                              aria-label={`${label} ${p.environmentNames[environment.name]}`}
                            >
                              {label}
                            </TextLink>
                          ) : null,
                        )}
                      </span>
                    </Row>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title={c.links}>
            {!profile?.links.length ? (
              <Text variant="body-sm">{empty}</Text>
            ) : (
              <ul>
                {profile.links.map((link) => (
                  <li key={`${link.kind}-${link.url}`}>
                    <Row
                      label={link.label}
                      className="flex-wrap wrap-anywhere"
                      actions={
                        <TextLink
                          href={link.url}
                          external
                          aria-label={`${t.common.openExternal} ${link.label}`}
                        >
                          {t.common.openExternal}
                        </TextLink>
                      }
                    >
                      <Badge>{p.linkKinds[link.kind]}</Badge>
                    </Row>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </Card>
      ),
    },
    {
      value: 'public',
      label: t.products.tabs.public,
      icon: 'globe',
      content: (
        <Card className="grid gap-(--w-space-5) wrap-anywhere">
          {!product ? (
            noCatalog
          ) : (
            <>
              <div className="grid gap-(--w-space-4) sm:grid-cols-2">
                {(['es', 'en'] as const).map((language) => (
                  <section
                    key={language}
                    lang={language}
                    className="grid content-start gap-(--w-space-2)"
                  >
                    <Heading level={2} variant="label-md">
                      {language === 'es' ? t.products.spanish : t.products.english}
                    </Heading>
                    <Field label={c.tagline}>{product.tagline[language]}</Field>
                    <Field label={c.headline}>{product.value_proposition.headline[language]}</Field>
                    <Field label={c.subheadline}>
                      {product.value_proposition.subheadline[language]}
                    </Field>
                    <Text variant="body-sm" tone="secondary">
                      {product.summary[language]}
                    </Text>
                  </section>
                ))}
              </div>
              {(
                [
                  [c.differentiators, product.value_proposition.differentiators],
                  [c.audiences, product.value_proposition.audiences],
                ] as const
              ).map(([title, entries]) => (
                <Section key={title} title={title}>
                  {entries.length === 0 ? (
                    <Text variant="body-sm">{empty}</Text>
                  ) : (
                    <ul>
                      {entries.map((entry) => (
                        <li key={entry.code}>
                          <Row label={entry.title[locale]} className="flex-wrap wrap-anywhere">
                            <Text variant="body-sm">{entry.description[locale]}</Text>
                          </Row>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
              ))}
              {product.waitlist_url && (
                <Field label={c.waitlist}>
                  <TextLink href={product.waitlist_url} external>
                    {product.waitlist_url}
                  </TextLink>
                </Field>
              )}
            </>
          )}
        </Card>
      ),
    },
  ];
}
