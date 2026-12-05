# Mikairo privacy notice: proposed amendment for legal review (IPI-GOV-02)

Date: 02-12-2026. Status: draft, not published. Requires legal review under
Law 1581 of 2012 and Decree 1377 of 2013 before Mikairo's
`INTERNAL_COMMERCIAL_API_ENABLED` is turned on in production.

The text lives in mikairo-page `src/content/es.ts` and `en.ts` (`privacy` and
`dataProtection`). It is not edited yet: legal review comes first, and that
clone holds another session's uncommitted brand rename (the policy still says
`kairo.co`, which that rename must fix).

## Facts for the reviewer

- Controller of Mikairo and of Lúmina OS: the same company, Lúmina W S.A.S.
  The data does not go to a third party; it is a new internal purpose.
- Purpose (data-governance section 1): commercial analytics and account
  management of Lúmina W's own products. Any other use needs a new ADR and a
  privacy review.
- Data that leaves Mikairo: an opaque account id (not the email), account
  type and status, creation, update and deletion dates, country (null today),
  plan code, and daily activity aggregates (counts of active users, never
  per-user habits). No name, email, habits, sessions, calendar or reports.
- Erasure: when a user deletes the account, Lúmina OS keeps only a tombstone
  without descriptive data, applied on the next pull (target 72 hours).
- Retention in Lúmina OS: sync runs 180 days, audit 365 days, events kept for
  the accounting period (values to confirm by legal review, IPI-LOS-08).
- Security: private network, signed per-request assertions, roles and MFA in
  Lúmina OS, audit of every read of account-level data.

## Questions for the reviewer

1. Is informing users of the new purpose enough, or is fresh authorization
   needed (Decree 1377, article 5)? If fresh authorization is needed, the
   integration must exclude accounts that have not given it, which needs a
   contract change.
2. Mikairo's own policy promises notice "en esta página y por correo antes de
   que entren en vigor" for important changes. How many days of notice?
3. Should `PRIVACY_POLICY_VERSION` (mikairo-back, today `1`) move to `2` so
   existing users accept the new version at their next sign-in?

## Proposed text (Spanish, user-facing)

`privacy`, section `datos`, new item:

> Análisis interno: datos de tu cuenta sin información de contacto (un
> identificador interno, el estado y las fechas de la cuenta, el plan) y
> conteos diarios de uso agregados, para que Lúmina W analice la evolución
> comercial de sus productos.

`privacy`, section `terceros`, new paragraph:

> Lúmina W S.A.S., responsable de Mikairo, usa además una herramienta interna
> de análisis comercial de sus productos. Esa herramienta recibe solo los
> datos descritos en "Análisis interno", por una red privada dentro del mismo servidor, y
> nunca tu nombre, tu correo, tus hábitos ni tu calendario. No es una
> transferencia a terceros.

`dataProtection`, section `tratamiento`, new purpose:

> Analizar internamente la evolución comercial de los productos de Lúmina W
> (cantidad de cuentas, estados, planes y uso agregado), con un identificador
> interno y sin datos de contacto. Si eliminas tu cuenta, en ese análisis solo
> queda un registro sin datos que te identifiquen.

English (`en.ts`), same three changes:

> Internal analytics: account data without contact details (an internal id,
> the account's status and dates, the plan) and aggregated daily usage counts,
> so Lúmina W can analyze the commercial evolution of its products.

> Lúmina W S.A.S., the controller of Mikairo, also uses an internal tool for
> the commercial analysis of its products. That tool receives only the data
> described in "Internal analytics", over a private network inside the same server, and
> never your name, email, habits or calendar. It is not a transfer to third
> parties.

> To analyze internally the commercial evolution of Lúmina W's products
> (number of accounts, statuses, plans and aggregated usage), with an internal
> id and no contact details. If you delete your account, only a record that
> does not identify you remains in that analysis.

## After approval

1. PR in mikairo-page with the approved text and the effective date.
2. E-mail notice to users with the agreed lead time.
3. If decided, `PRIVACY_POLICY_VERSION=2` in mikairo-back production.
4. Only after the effective date: Mikairo's flag on (doc 20, production step 5).

## Owner decision (03-12-2026)

The owner, as controller, decided without external counsel:

1. A new authorization is required (Decree 1377 art. 5). `PRIVACY_POLICY_VERSION`
   moves to `2`; only accounts that accepted version 2 or later are served at
   account level (mikairo-back #43, `INTERNAL_COMMERCIAL_CONSENT_POLICY_VERSION`).
   Daily activity counts stay aggregates of every user.
2. Mikairo has no production users (0 on 03-12-2026), so no e-mail notice or
   lead time applies: every account signs up on version 2.
3. The proposed text is published as written (mikairo-page #17), with the
   legal pages moved from `kairo.co` to `mikairo.co`.
