import type { Metadata } from 'next';

import { AuthShell } from '@/components/auth/AuthShell';
import { OAuthButtons } from '@/components/auth/OAuthButtons';
import { RegisterForm } from '@/components/auth/RegisterForm';
import Link from '@/i18n/client';
import { fmt } from '@/i18n/format';
import { getT, redirectTo } from '@/i18n/server';
import { enabledOAuthProviders } from '@/lib/auth';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/session';
import { hashToken } from '@/lib/tokens';

// Sin `localizedMetadata`: la ruta lleva el token de la invitación y no debe
// aparecer en canonical ni en hreflang.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.auth.meta.invite.title, description: t.auth.meta.invite.description, robots: { index: false } };
}

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { t } = await getT();
  const a = t.auth;
  const { token } = await params;
  if (await getCurrentUser()) await redirectTo('/');

  const invitation = await db.invitation.findUnique({ where: { token: hashToken(token) } });
  const valid = invitation && !invitation.used && invitation.expiresAt > new Date();

  if (!valid) {
    return (
      <AuthShell
        kicker={a.inviteKicker}
        title={a.invite.invalidTitle}
        sub={a.invite.invalidSub}
        foot={<Link href="/auth/register">{a.invite.createAccount}</Link>}
      >
        {null}
      </AuthShell>
    );
  }

  const existing = await db.user.findUnique({
    where: { email: invitation.email },
    select: { emailVerified: true },
  });
  if (existing?.emailVerified) {
    await redirectTo(`/auth/signin?email=${encodeURIComponent(invitation.email)}`);
  }

  return (
    <AuthShell
      kicker={a.inviteKicker}
      title={
        <>
          {a.invite.titleBefore} <em>{a.invite.titleEm}</em>
          {a.invite.titleAfter}
        </>
      }
      sub={fmt(a.invite.sub, { email: invitation.email })}
    >
      <RegisterForm callbackUrl="/" invite={{ token, email: invitation.email }} />
      {enabledOAuthProviders.length > 0 && (
        <div className="auth__card" style={{ marginTop: '12px', gap: '12px' }}>
          <OAuthButtons providers={enabledOAuthProviders} callbackUrl="/" />
        </div>
      )}
    </AuthShell>
  );
}
