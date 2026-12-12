import { PageLoader } from '@luminaw/ui';
import brandMark from '@luminaw/ui/brands/lumina-w/icon-192.png';
import { useLanguage } from '@/contexts/LanguageContext';

export function LoadingPage({ active = true }: { active?: boolean }) {
  const { t } = useLanguage();
  return <PageLoader active={active} mark={brandMark} label={t.common.loading} />;
}
