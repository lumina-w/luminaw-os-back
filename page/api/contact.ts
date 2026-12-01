// Lúmina W — contact form backend (Vercel Function, served at /api/contact)
// Flow: validate + normalize -> store in the shared Supabase table public.leads
// (product 'luminaw') -> notify via Brevo.
// Zero npm dependencies: everything goes through fetch() against the
// Supabase REST and Brevo HTTP APIs.
//
// Only POST is exported, so Vercel answers 405 to any other method.
//
// public.leads is one table shared by the TerraCore, OKroot and Lúmina W
// landings, in the production Supabase project only (DDL: supabase/leads.sql,
// byte-identical in the three repos). This function sets `product` and
// `consent_at` itself and never reads them from the request. No IP is stored.
//
// Storage runs only when VERCEL_ENV is 'production'. Preview (stg) and local
// runs have no database: they validate the payload and answer 503
// storage_disabled, even if the Supabase variables are present by mistake.
//
// Required env vars, Vercel Production only (Settings > Environment Variables):
//   SUPABASE_URL                 https://<project>.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY    service_role key (server-only, never expose)
// Optional, for the email notification (a missing one skips the email only):
//   BREVO_API_KEY                xkeysib-...
//   CONTACT_TO                   inbox that receives the lead (e.g. contact@luminaw.co)
//   CONTACT_FROM                 sender on a Brevo-verified domain: no-reply@luminaw.co
//                                ("Name <addr>" also accepted)

const PRODUCT = 'luminaw';

// CONTACT_FROM is a bare address ("no-reply@luminaw.co") or "Name <addr>".
function parseSender(from: string): { email: string; name?: string } {
  const m = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (m) return m[1] ? { name: m[1], email: m[2] } : { email: m[2] };
  return { email: from.trim() };
}

// Stable codes persisted in leads.need / leads.stage. Contact.astro renders
// the radios from these lists; the visible labels live in src/i18n/es.ts and
// en.ts under contact.needOptions / contact.stageOptions, keyed by code, so
// the same choice is stored the same way in both languages.
export const NEED_VALUES = [
  'automate_process',
  'internal_system',
  'web_platform',
  'digital_presence',
  'needs_guidance',
] as const;
export const STAGE_VALUES = [
  'exploring',
  'evaluating_vendors',
  'ready_to_start',
] as const;
export type Need = (typeof NEED_VALUES)[number];
export type Stage = (typeof STAGE_VALUES)[number];

// html[lang] values the site renders (src/layouts/Layout.astro).
const LOCALES = ['es-CO', 'en'] as const;

const TEXT_FIELDS = ['name', 'company', 'email', 'phone', 'message'] as const;
type TextField = (typeof TEXT_FIELDS)[number];
const MAX_LEN: Record<TextField, number> = {
  name: 200,
  company: 200,
  email: 254,
  phone: 50,
  message: 5000,
};
const MAX_SOURCE_LEN = 200;
const MAX_UA_LEN = 500;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// A site path such as "/" or "/en"; anything else is dropped.
const SOURCE_RE = /^\/[A-Za-z0-9\-._~/]*$/;
// PostgreSQL unique_violation, reported by PostgREST with HTTP 409.
const UNIQUE_VIOLATION = '23505';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const cleanPath = (value: unknown): string | null =>
  typeof value === 'string' &&
  value.length <= MAX_SOURCE_LEN &&
  SOURCE_RE.test(value)
    ? value
    : null;

// `source` is the page path the form was sent from. The browser's same-origin
// Referer wins over the path the page script reports.
const deriveSource = (req: Request, reported: unknown): string | null => {
  const referer = req.headers.get('referer');
  if (referer) {
    try {
      const ref = new URL(referer);
      if (ref.host === new URL(req.url).host) {
        const path = cleanPath(ref.pathname);
        if (path) return path;
      }
    } catch {
      // Malformed Referer or request URL: fall back to the reported path.
    }
  }
  return cleanPath(reported);
};

const isOneOf = <T extends string>(
  list: readonly T[],
  value: string
): value is T => (list as readonly string[]).includes(value);

export async function POST(req: Request): Promise<Response> {
  let raw: Record<string, unknown>;
  try {
    raw = await req.json();
  } catch {
    return json(400, { error: 'invalid_json' });
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return json(400, { error: 'invalid_json' });
  }

  // Honeypot: real users never fill this hidden field. Pretend success so
  // bots get no signal, but store/notify nothing.
  if (typeof raw.website === 'string' && raw.website.trim() !== '') {
    return json(200, { ok: true });
  }

  // Normalize + validate every form field as required.
  const data = {} as Record<TextField | 'need' | 'stage', string>;
  for (const key of [...TEXT_FIELDS, 'need', 'stage'] as const) {
    const val = typeof raw[key] === 'string' ? (raw[key] as string).trim() : '';
    if (!val) return json(422, { error: 'missing_field', field: key });
    if (key !== 'need' && key !== 'stage' && val.length > MAX_LEN[key])
      return json(422, { error: 'too_long', field: key });
    data[key] = val;
  }

  const email = normalizeEmail(data.email);
  if (!EMAIL_RE.test(email)) {
    return json(422, { error: 'invalid_email', field: 'email' });
  }
  if (!isOneOf(NEED_VALUES, data.need)) {
    return json(422, { error: 'invalid_option', field: 'need' });
  }
  if (!isOneOf(STAGE_VALUES, data.stage)) {
    return json(422, { error: 'invalid_option', field: 'stage' });
  }
  // Only an explicit JSON `true` counts: the checkbox is required in the form.
  if (raw.consent !== true) {
    return json(422, { error: 'consent_required', field: 'consent' });
  }

  const locale =
    typeof raw.locale === 'string' && isOneOf(LOCALES, raw.locale)
      ? raw.locale
      : null;

  // No IP is stored. `product` and `consent_at` come from here, never from
  // the request.
  const row = {
    product: PRODUCT,
    email,
    name: data.name,
    company: data.company,
    phone: data.phone,
    message: data.message,
    need: data.need,
    stage: data.stage,
    consent_at: new Date().toISOString(),
    locale,
    source: deriveSource(req, raw.source),
    user_agent: req.headers.get('user-agent')?.slice(0, MAX_UA_LEN) || null,
  };

  // STG (Vercel Preview) and local runs have no database for now.
  if (process.env.VERCEL_ENV !== 'production') {
    console.warn(
      'contact: storage disabled outside production, nothing stored'
    );
    return json(503, { error: 'storage_disabled' });
  }

  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !SERVICE_KEY) {
    console.error('contact: missing Supabase env vars');
    return json(500, { error: 'server_misconfigured' });
  }

  // 1) Persist — this is the source of truth. If it fails, we fail the request.
  // A repeat of the same (product, email) keeps the first row and answers ok
  // with duplicate: true; any other storage error fails the request.
  let duplicate = false;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/leads`, {
      method: 'POST',
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(row),
    });
    if (!res.ok) {
      const code = await res
        .json()
        .then((b: { code?: unknown } | null) =>
          typeof b?.code === 'string' ? b.code : null
        )
        .catch(() => null);
      if (res.status === 409 && code === UNIQUE_VIOLATION) {
        duplicate = true;
        console.warn(
          'contact: duplicate (product, email), kept the existing row'
        );
      } else {
        // Status and Postgres code only: the error body can echo the row.
        console.error('contact: supabase insert failed', res.status, code);
        return json(502, { error: 'storage_failed' });
      }
    }
  } catch (err) {
    console.error('contact: supabase request error', err);
    return json(502, { error: 'storage_failed' });
  }

  // 2) Notify — best-effort. A failed email must not lose a stored lead. A
  // duplicate is notified too, flagged, so its new message is not missed.
  const BREVO_API_KEY = process.env.BREVO_API_KEY;
  const CONTACT_TO = process.env.CONTACT_TO;
  const CONTACT_FROM = process.env.CONTACT_FROM;
  if (BREVO_API_KEY && CONTACT_TO && CONTACT_FROM) {
    const sender = parseSender(CONTACT_FROM);
    const rows = [
      ['Nombre', row.name],
      ['Empresa', row.company],
      ['Email', row.email],
      ['Teléfono', row.phone],
      ['Necesidad', row.need],
      ['Etapa', row.stage],
      ['Idioma', row.locale ?? ''],
      ['Mensaje', row.message],
    ]
      .map(
        ([k, v]) =>
          `<tr><td style="padding:6px 12px;font-weight:600;vertical-align:top">${esc(k)}</td><td style="padding:6px 12px;white-space:pre-wrap">${esc(v)}</td></tr>`
      )
      .join('');
    const title = duplicate ? 'Lead repetido' : 'Nuevo lead';
    const note = duplicate
      ? '<p style="font-family:sans-serif">Este email ya estaba registrado para Lúmina W: se conserva el registro original y este mensaje no se guardó.</p>'
      : '';
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': BREVO_API_KEY,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender,
          to: [{ email: CONTACT_TO }],
          replyTo: { email: row.email },
          subject: `${title}: ${row.name} (${row.company})`,
          htmlContent: `<h2 style="font-family:sans-serif">${title} del formulario</h2>${note}<table style="font-family:sans-serif;font-size:14px;border-collapse:collapse">${rows}</table>`,
        }),
      });
      if (!res.ok) {
        console.error(
          'contact: brevo notify failed (lead already stored)',
          res.status
        );
      }
    } catch (err) {
      console.error('contact: brevo notify failed (lead already stored)', err);
    }
  }

  return json(200, duplicate ? { ok: true, duplicate: true } : { ok: true });
}
