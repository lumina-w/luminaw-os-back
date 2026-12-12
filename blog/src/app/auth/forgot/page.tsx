import type { Metadata } from 'next';

import { AuthShell } from '@/components/auth/AuthShell';
import { ForgotForm } from '@/components/auth/ForgotForm';
import Link from '@/i18n/client';
import { localizedMetadata } from '@/i18n/seo';
import { getT } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: t.auth.meta.forgot.title, description: t.auth.meta.forgot.description, robots: { index: false }, ...localizedMetadata(locale, '/auth/forgot') };
}

export default async function ForgotPage() {
  const { t } = await getT();
  const a = t.auth;
  return (
    <AuthShell
      kicker={a.kicker}
      title={
        <>
          {a.forgot.titleBefore} <em>{a.forgot.titleEm}</em>
          {a.forgot.titleAfter}
        </>
      }
      sub={a.forgot.sub}
      foot={<Link href="/auth/signin">{a.forgot.back}</Link>}
    >
      <ForgotForm />
    </AuthShell>
  );
}
