import { Card, EmptyState, StatusBadge, Tabs, type TabItem } from '@lumina-w/w-ui';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { activeTab, moduleByKey, type ModuleKey } from '../../navigation';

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
  if (!module.tabs) return <>{module.element}</>;

  const current = activeTab(module.tabs, pathname);
  const items: TabItem[] = module.tabs.map((tab) => {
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
    <Tabs
      label={`${copy.label}: ${t.shell.tabsLabel}`}
      items={items}
      value={current.value}
      onValueChange={(value) => {
        const target = module.tabs?.find((tab) => tab.value === value);
        if (target && target.path !== pathname) navigate(target.path);
      }}
      className="min-w-0"
    />
  );
}
