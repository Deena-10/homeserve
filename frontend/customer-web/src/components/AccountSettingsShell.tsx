import type { ReactNode } from 'react';
import { Lock, MapPin, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Breadcrumb } from './ui/breadcrumb';
import { cn } from './ui/cn';
import { PageHeader } from './ui/page-header';

export type AccountSettingsSection = 'profile' | 'addresses' | 'security';

interface AccountSettingsShellProps {
  activeSection: AccountSettingsSection;
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  key: AccountSettingsSection;
  label: string;
  to: string;
  icon: typeof User;
}> = [
  { key: 'profile', label: 'Profile details', to: '/profile', icon: User },
  {
    key: 'addresses',
    label: 'Saved addresses',
    to: '/addresses',
    icon: MapPin,
  },
  {
    key: 'security',
    label: 'Security & password',
    to: '/profile#security',
    icon: Lock,
  },
];

export function AccountSettingsShell({
  activeSection,
  title,
  description,
  actions,
  children,
}: AccountSettingsShellProps) {
  const breadcrumbLabel =
    activeSection === 'addresses' ? 'Saved Addresses' : 'Profile & Settings';

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Breadcrumb
        items={[{ label: 'Home', to: '/' }, { label: breadcrumbLabel }]}
      />

      <PageHeader title={title} description={description} actions={actions} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside aria-label="Account settings menu" className="min-w-0">
          <nav
            aria-label="Account settings"
            className="flex flex-row gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1.5 shadow-xs lg:flex-col"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.key === activeSection;
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200',
                    active
                      ? 'bg-primary-subtle text-primary-subtle-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 space-y-6">{children}</div>
      </div>
    </div>
  );
}
