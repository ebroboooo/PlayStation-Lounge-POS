import React from 'react';
import { useTranslation } from '../context/TranslationContext';
import { useRole } from '../context/RoleContext';
import { LayoutGrid, Gamepad2, Package, ReceiptText, History, Settings, User, NotebookPen } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const { t, language } = useTranslation();
  const { role, canAccessAuditLogs, canChangeSettings, canViewRevenue } = useRole();

  const menuItems = [
    { id: 'rooms', label: t('rooms'), icon: Gamepad2, show: true },
    { id: 'dashboard', label: t('dashboard'), icon: LayoutGrid, show: canViewRevenue },
    { id: 'counter', label: language==='ar'?'بيع مباشر':'Counter sales', icon: ReceiptText, show: true },
    { id: 'inventory', label: t('inventory'), icon: Package, show: true },
    { id: 'receipts', label: t('receipts'), icon: ReceiptText, show: true },
    { id: 'customers', label: t('customers'), icon: NotebookPen, show: true },
    { id: 'auditLogs', label: t('auditLogs'), icon: History, show: canAccessAuditLogs },
    { id: 'settings', label: t('settings'), icon: Settings, show: canChangeSettings },
  ];

  return (
    <aside className="sticky top-16 flex h-[calc(100vh-4rem)] w-14 sm:w-20 shrink-0 flex-col justify-between border-r border-zinc-800 bg-zinc-950 p-2 lg:w-60 lg:p-4 xl:w-64">
      {/* Menu List */}
      <nav className="flex flex-col gap-2 overflow-y-auto">
        {menuItems
          .filter(item => item.show)
          .map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                title={item.label} aria-label={item.label} data-testid={'nav-'+item.id}
                className={`flex w-full items-center justify-center gap-3 rounded-xl px-2 py-3 text-sm font-semibold transition-all duration-250 cursor-pointer lg:justify-start lg:px-4 ${
                  isActive
                    ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                }`}
              >
                <Icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-white' : 'text-purple-400'}`} />
                <span className="hidden lg:block">{item.label}</span>
              </button>
            );
          })}
      </nav>

      {/* Logged User Info */}
      <div className="hidden items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 lg:flex">
        <div className="rounded-lg bg-purple-500/10 p-2 text-purple-400">
          <User className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs uppercase font-bold tracking-widest text-zinc-500">
            {t('currentRole')}
          </p>
          <h4 className="text-xs font-bold text-white">
            {role === 'admin' ? t('roleAdmin') : t('roleCashier')}
          </h4>
        </div>
      </div>
    </aside>
  );
};
