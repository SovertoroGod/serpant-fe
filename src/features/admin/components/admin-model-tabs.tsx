import { Link } from '@tanstack/react-router';
import { useTranslation } from '@/shared/i18n/i18n';

const TABS = [
  { to: '/admin/model', key: 'admin.model.tabOverview', exact: true },
  { to: '/admin/model/preprocessing', key: 'admin.model.tabPreprocessing', exact: false },
  { to: '/admin/model/evaluation', key: 'admin.model.tabEvaluation', exact: false },
] as const;

export function AdminModelTabs() {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('admin.model.tabsAria')}
      className="flex flex-wrap gap-1 rounded-2xl border border-border bg-surface p-1"
    >
      {TABS.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
          activeOptions={{ exact: tab.exact }}
          activeProps={{ 'aria-current': 'page', className: 'bg-forest text-on-forest' }}
          className="min-h-11 content-center rounded-xl px-4 text-sm font-semibold text-muted transition-colors hover:bg-accent/60 hover:text-forest"
        >
          {t(tab.key)}
        </Link>
      ))}
    </nav>
  );
}
