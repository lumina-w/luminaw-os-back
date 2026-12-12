import type { Metadata } from 'next';

import { LegalPage } from '@/components/LegalPage';
import { getT } from '@/i18n/server';
import { localizedMetadata } from '@/i18n/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return {
    title: t.legal.terms.metaTitle,
    description: t.legal.terms.metaDescription,
    ...localizedMetadata(locale, '/terms'),
  };
}

export default async function TermsPage() {
  const { t } = await getT();
  return <LegalPage doc={t.legal.terms} />;
}
