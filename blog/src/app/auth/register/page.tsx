import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthShell } from '@/components/auth/AuthShell';
import { OAuthButtons } from '@/components/auth/OAuthButtons';
import { RegisterForm } from '@/components/auth/RegisterForm';
import Link from '@/i18n/client';
import { localizeHref } from '@/i18n/paths';
import { localizedMetadata } from '@/i18n/seo';
import { getT } from '@/i18n/server';
import { enabledOAuthProviders } from '@/lib/auth';
import { getCurrentUser } from '@/lib/session';
import { safeCallbackUrl } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: t.auth.meta.register.title, description: t.auth.meta.register.description, robots: { index: false }, ...localizedMetadata(locale, '/auth/register') };
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { t, locale } = await getT();
  const a = t.auth;
  const callbackUrl = safeCallbackUrl((await searchParams).callbackUrl);
  if (await getCurrentUser()) redirect(localizeHref(callbackUrl, locale));

  return (
    <AuthShell
      kicker={a.kicker}
      title={
        <>
          {a.register.titleBefore} <em>{a.register.titleEm}</em>
          {a.register.titleAfter}
        </>
      }
      sub={a.register.sub}
      foot={
        <>
          {a.register.haveAccount}{' '}
          <Link href={`/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`}>{a.register.signin}</Link>
        </>
      }
    >
      <RegisterForm callbackUrl={callbackUrl} />
      {enabledOAuthProviders.length > 0 && (
        <div className="auth__card" style={{ marginTop: '12px', gap: '12px' }}>
          <OAuthButtons providers={enabledOAuthProviders} callbackUrl={callbackUrl} />
        </div>
      )}
    </AuthShell>
  );
}
