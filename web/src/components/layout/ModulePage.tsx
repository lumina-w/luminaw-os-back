import { Card, EmptyState, StatusBadge, Tabs, TextLink, type TabItem } from '@lumina-w/w-ui';
import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { apiRequest } from '../../lib/api';
import { activeTab, moduleByKey, type ModuleKey } from '../../navigation';
import type { HandbookArticleSummary } from '../../types/api';

function PendingPanel({
  title,
  description,
  badge,
}: {
  title: string;
  description?: string;
  badge: string;
}) {
  return (
    <Card as="section" className="grid justify-items-start gap-(--w-space-3)">
      <StatusBadge tone="info">{badge}</StatusBadge>
      <EmptyState title={title} description={description} level={2} />
    </Card>
  );
}

/** Renders a module: its tabs follow the URL, so every tab can be linked and reloaded. */
export function ModulePage({ moduleKey }: { moduleKey: ModuleKey }) {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const module = moduleByKey(moduleKey);
  const copy = t.shell.modules[moduleKey];
  const help = useModuleHelp(moduleKey);

  if (module.visible && !module.visible(auth.user)) return <Navigate to="/" replace />;
  if (module.plannedPhase) {
    return (
      <PendingPanel
        title={`${t.shell.plannedTitle}: ${copy.label}`}
        description={copy.description}
        badge={`${t.shell.phase} ${module.plannedPhase}`}
      />
    );
  }
  if (!module.tabs) return <WithHelp help={help}>{module.element}</WithHelp>;

  const tabs = module.tabs.filter((tab) => !tab.visible || tab.visible(auth.user));
  const current = activeTab(tabs, pathname);
  const items: TabItem[] = tabs.map((tab) => {
    const text = copy.tabs?.[tab.value];
    const label = text?.label ?? tab.value;
    return {
      value: tab.value,
      label,
      icon: tab.icon,
      content:
        tab.value !== current.value
          ? null
          : (tab.element ?? (
              <PendingPanel
                title={`${label}: ${t.shell.pendingTitle}`}
                description={text?.description}
                badge={`${t.shell.stage} ${tab.stage}`}
              />
            )),
    };
  });

  return (
    <WithHelp help={help}>
      <Tabs
        label={`${copy.label}: ${t.shell.tabsLabel}`}
        items={items}
        value={current.value}
        onValueChange={(value) => {
          const target = tabs.find((tab) => tab.value === value);
          if (target && target.path !== pathname) navigate(target.path);
        }}
        className="min-w-0"
      />
    </WithHelp>
  );
}

/** The handbook articles the owner tied to this module, for its help links. */
function useModuleHelp(moduleKey: ModuleKey) {
  const [articles, setArticles] = useState<HandbookArticleSummary[]>([]);
  useEffect(() => {
    const request = new AbortController();
    apiRequest<HandbookArticleSummary[]>(`/api/v1/handbook/articles/?module=${moduleKey}`, {
      signal: request.signal,
    })
      .then((data) => {
        if (!request.signal.aborted) setArticles(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setArticles([]);
      });
    return () => request.abort();
  }, [moduleKey]);
  return articles;
}

function WithHelp({ help, children }: { help: HandbookArticleSummary[]; children: ReactNode }) {
  const { t, locale } = useLanguage();
  const navigate = useNavigate();
  if (help.length === 0) return <>{children}</>;
  return (
    <div className="grid gap-(--w-space-4)">
      <nav aria-label={t.handbook.help} className="flex flex-wrap justify-end gap-(--w-space-4)">
        {help.map((article) => (
          <TextLink
            key={article.id}
            href={`/handbook/${article.slug}`}
            onClick={(event) => {
              event.preventDefault();
              navigate(`/handbook/${article.slug}`);
            }}
          >
            {`${t.handbook.help}: ${locale === 'es' ? article.title_es : article.title_en}`}
          </TextLink>
        ))}
      </nav>
      {children}
    </div>
  );
}
