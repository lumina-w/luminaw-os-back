import type { Metadata } from 'next';

import { AuthShell } from '@/components/auth/AuthShell';
import { VerifyForm } from '@/components/auth/VerifyForm';
import Link from '@/i18n/client';
import { localizedMetadata } from '@/i18n/seo';
import { getT } from '@/i18n/server';
import { peekToken } from '@/lib/tokens';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: t.auth.meta.verify.title, description: t.auth.meta.verify.description, robots: { index: false }, ...localizedMetadata(locale, '/auth/verify') };
}

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { t } = await getT();
  const a = t.auth;
  const token = (await searchParams).token ?? '';
  const email = await peekToken('verify', token);

  if (!email) {
    return (
      <AuthShell
        kicker={a.verifyKicker}
        title={a.verify.expiredTitle}
        sub={a.verify.expiredSub}
        foot={<Link href="/auth/signin">{a.verify.goSignin}</Link>}
      >
        {null}
      </AuthShell>
    );
  }

  return (
    <AuthShell
      kicker={a.verifyKicker}
      title={
        <>
          {a.verify.titleBefore} <em>{a.verify.titleEm}</em>
          {a.verify.titleAfter}
        </>
      }
      sub={a.verify.sub}
    >
      <VerifyForm token={token} email={email} />
    </AuthShell>
  );
}
