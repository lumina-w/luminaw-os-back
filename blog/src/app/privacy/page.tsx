import type { Metadata } from 'next';

import { LegalPage } from '@/components/LegalPage';
import { getT } from '@/i18n/server';
import { localizedMetadata } from '@/i18n/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return {
    title: t.legal.privacy.metaTitle,
    description: t.legal.privacy.metaDescription,
    ...localizedMetadata(locale, '/privacy'),
  };
}

export default async function PrivacyPage() {
  const { t } = await getT();
  return <LegalPage doc={t.legal.privacy} />;
}
