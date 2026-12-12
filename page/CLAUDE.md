# CLAUDE.md: luminaw-page

@AGENTS.md

@.agents/agent-standard.md

### Critical

- **`main` is production**: Vercel deploys every push to it, so only the owner merges `stg -> main` ([Deployment and CI](/AGENTS.md#deployment-and-ci)).
- **Every UI string lives in both `src/i18n/es.ts` and `src/i18n/en.ts`**, and every page under `src/pages/` has its twin under `src/pages/en/` ([Bilingual](/AGENTS.md#bilingual-every-ui-change-in-es-and-en)).
- **`.animate-on-scroll` starts at `opacity: 0`**: an element the IntersectionObserver never reaches ships invisible ([UI checklists](/AGENTS.md#ui-changes-seo-performance-and-a11y)).
- **The contact form is a contract with Lúmina W OS**: field names, the `need`/`stage` codes and the payload keys are what it reads; a change there loses leads ([Browser scripts](/AGENTS.md#browser-scripts)).
- **No secrets in the repo**: the form's `PUBLIC_*` vars are built into the HTML by design, so a secret never goes into a `PUBLIC_*` var ([Deployment and CI](/AGENTS.md#deployment-and-ci)).
- **GA4 loads only after the user accepts cookies**, as the Cookies policy states; change `src/scripts/cookies.ts` and the policy together ([Browser scripts](/AGENTS.md#browser-scripts)).
- **Brand and legal data** (`Lúmina W S.A.S`, `contact@luminaw.co`, WhatsApp) stay identical in the Footer, JSON-LD, `llms.txt` and the three legal pages ([Brand voice and identity](/AGENTS.md#brand-voice-and-identity)).
- **Existing copy strings and route slugs are preserved** unless the task says otherwise ([Constraints](/AGENTS.md#constraints)).

### Shared git flow

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->
