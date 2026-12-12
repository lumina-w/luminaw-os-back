import { NextRequest, NextResponse } from 'next/server';

import { getT } from '@/i18n/server';
import { rateLimitedResponse, rejectCrossOrigin } from '@/lib/api';
import { subscribeToNewsletter } from '@/lib/brevo';
import { clientIp, LIMITS, rulesFor } from '@/lib/rate-limit';
import { isValidEmail, normalizeEmail } from '@/lib/utils';

export async function POST(request: NextRequest) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const limited = await rateLimitedResponse(rulesFor('newsletter', LIMITS.newsletter, { ip: clientIp(request.headers) }));
  if (limited) return limited;

  const { t, locale } = await getT();
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = normalizeEmail(typeof body?.email === 'string' ? body.email : '');
  if (!isValidEmail(email)) return NextResponse.json({ error: t.emails.api.invalidEmail }, { status: 400 });

  const result = await subscribeToNewsletter(email, locale);
  if (result === 'not_configured') {
    return NextResponse.json({ error: t.emails.api.newsletterUnavailable }, { status: 503 });
  }
  if (result === 'error') {
    return NextResponse.json({ error: t.emails.api.subscribeFailed }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
