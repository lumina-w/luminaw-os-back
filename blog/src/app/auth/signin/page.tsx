import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthShell } from '@/components/auth/AuthShell';
import { OAuthButtons } from '@/components/auth/OAuthButtons';
import { SignInForm } from '@/components/auth/SignInForm';
import Link from '@/i18n/client';
import { localizeHref } from '@/i18n/paths';
import { localizedMetadata } from '@/i18n/seo';
import { getT } from '@/i18n/server';
import { enabledOAuthProviders } from '@/lib/auth';
import { getCurrentUser } from '@/lib/session';
import { safeCallbackUrl } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: t.auth.meta.signin.title, description: t.auth.meta.signin.description, robots: { index: false }, ...localizedMetadata(locale, '/auth/signin') };
}

type SearchParams = Promise<{ callbackUrl?: string; error?: string; email?: string; reset?: string; changed?: string }>;

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const { t, locale } = await getT();
  const a = t.auth;
  const params = await searchParams;
  const callbackUrl = safeCallbackUrl(params.callbackUrl);
  if (await getCurrentUser()) redirect(localizeHref(callbackUrl, locale));

  return (
    <AuthShell
      kicker={a.kicker}
      title={
        <>
          {a.signin.titleBefore} <em>{a.signin.titleEm}</em>
          {a.signin.titleAfter}
        </>
      }
      sub={a.signin.sub}
      foot={
        <>
          {a.signin.noAccount}{' '}
          <Link href={`/auth/register?callbackUrl=${encodeURIComponent(callbackUrl)}`}>{a.signin.createAccount}</Link>
        </>
      }
    >
      <SignInForm
        callbackUrl={callbackUrl}
        initialEmail={params.email ?? ''}
        initialError={params.error}
        initialMessage={
          params.changed
            ? a.signin.passwordUpdatedSignedOut
            : params.reset
              ? a.signin.passwordUpdated
              : undefined
        }
      />
      {enabledOAuthProviders.length > 0 && (
        <div className="auth__card" style={{ marginTop: '12px', gap: '12px' }}>
          <OAuthButtons providers={enabledOAuthProviders} callbackUrl={callbackUrl} />
        </div>
      )}
    </AuthShell>
  );
}
