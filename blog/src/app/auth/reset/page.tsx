import type { Metadata } from 'next';

import { AuthShell } from '@/components/auth/AuthShell';
import { ResetForm } from '@/components/auth/ResetForm';
import Link from '@/i18n/client';
import { fmt } from '@/i18n/format';
import { localizedMetadata } from '@/i18n/seo';
import { getT } from '@/i18n/server';
import { peekToken } from '@/lib/tokens';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: t.auth.meta.reset.title, description: t.auth.meta.reset.description, robots: { index: false }, ...localizedMetadata(locale, '/auth/reset') };
}

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { t } = await getT();
  const a = t.auth;
  const token = (await searchParams).token ?? '';
  const email = await peekToken('reset', token);

  if (!email) {
    return (
      <AuthShell
        kicker={a.kicker}
        title={a.reset.expiredTitle}
        sub={a.reset.expiredSub}
        foot={<Link href="/auth/forgot">{a.reset.requestNew}</Link>}
      >
        {null}
      </AuthShell>
    );
  }

  return (
    <AuthShell
      kicker={a.kicker}
      title={
        <>
          {a.reset.titleBefore} <em>{a.reset.titleEm}</em>
          {a.reset.titleAfter}
        </>
      }
      sub={fmt(a.reset.sub, { email })}
    >
      <ResetForm token={token} />
    </AuthShell>
  );
}
