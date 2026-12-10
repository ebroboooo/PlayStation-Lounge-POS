import React, { useState, useEffect } from 'react';
import { usePOS } from '../context/POSContext';
import { useTranslation } from '../context/TranslationContext';
import { useRole } from '../context/RoleContext';
import { Clock, Globe, LogOut, Timer } from 'lucide-react';
import { ShiftModal } from './ShiftModal';
import { money } from '../utils/money';
import { useDemoClock } from '../utils/demoClock';
import { clearSession, readSession } from '../services/LoginService';

interface HeaderProps {
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onLogout }) => {
  const { currentShift, settings, loading } = usePOS();
  const { t, language, setLanguage } = useTranslation();
  const { role } = useRole();
  const [time, setTime] = useState<string>('');
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const clock = useDemoClock();
  const session = readSession();

  useEffect(() => {
    if (!loading && !currentShift?.isOpen) {
      setIsShiftModalOpen(true);
    }
  }, [loading, currentShift?.isOpen]);

  useEffect(() => {
    const update = () =>
      setTime(new Date().toLocaleTimeString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { hour: '2-digit', minute: '2-digit' }));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [language]);

  return (
    <header className="glass-panel sticky top-0 z-40 flex h-16 w-full items-center justify-between gap-2 overflow-hidden border-b border-zinc-800 px-3 lg:px-6">
      {/* Brand Logo & Name */}
      <div className="flex min-w-0 items-center gap-2 lg:gap-3">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Logo" className="h-9 w-9 shrink-0" />
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold tracking-wider text-white lg:text-lg">
            {settings?.businessName || 'LoungeLink POS'}
          </h1>
          <p className="hidden truncate text-xs font-mono text-zinc-400 lg:block">
            {language === 'ar' ? 'نظام إدارة صالات البلايستيشن' : 'PlayStation lounge POS'}
          </p>
        </div>
      </div>

      {/* Demo badge and countdown */}
      {clock.active && (
        <div className="flex shrink-0 items-center gap-2 rounded-full border border-purple-500/30 bg-purple-500/10 px-3 py-1">
          <span className="text-xs font-bold text-purple-200">نسخة تجريبية</span>
          <span className="flex items-center gap-1 font-mono text-xs text-purple-300">
            <Timer className="h-3.5 w-3.5" />
            {clock.label}
          </span>
        </div>
      )}

      {/* Center Shift Status */}
      <div className="flex min-w-0 items-center gap-2 lg:gap-3">
        {currentShift?.isOpen ? (
          <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping"></span>
            <div className="flex flex-col">
              <span className="whitespace-nowrap text-xs font-semibold leading-tight text-emerald-400">
                {t('shiftOpenSince')}: {new Date(currentShift.openTime).toLocaleTimeString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="hidden whitespace-nowrap text-xs font-mono text-zinc-400 lg:block">
                {t('openingCash')}: {money(currentShift.openingCash.toFixed(2))}
              </span>
            </div>
            {role === 'admin' ? (
              <button
                onClick={() => setIsShiftModalOpen(true)}
                className="ml-2 whitespace-nowrap text-xs text-zinc-300 underline hover:text-white cursor-pointer"
              >
                {t('closeShift')}
              </button>
            ) : (
              <span
                title={language === 'ar' ? 'إغلاق المناوبة وتسويتها للمدير فقط' : 'Closing and reconciling the shift is manager-only'}
                className="ml-2 whitespace-nowrap text-xs text-zinc-500"
              >
                {language === 'ar' ? 'الإغلاق للمدير' : 'Manager closes'}
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-4 py-1">
            <span className="h-2 w-2 rounded-full bg-rose-500"></span>
            <span className="whitespace-nowrap text-xs font-semibold text-rose-400">
              {t('roleCashier')}: {language === 'ar' ? 'مغلقة' : 'Closed'}
            </span>
            <button
              onClick={() => setIsShiftModalOpen(true)}
              className="ml-2 whitespace-nowrap text-xs font-bold text-zinc-300 underline hover:text-white cursor-pointer"
            >
              {t('openShift')}
            </button>
          </div>
        )}
      </div>

      {/* Right controls */}
      <div className="flex shrink-0 items-center gap-2 lg:gap-3">
        <div className="hidden items-center gap-2 font-mono text-sm text-zinc-300 lg:flex">
          <Clock className="h-4 w-4 text-purple-400" />
          <span>{time}</span>
        </div>

        <button
          onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
          className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white cursor-pointer"
        >
          <Globe className="h-4 w-4 text-blue-400" />
          <span>{language === 'en' ? 'العربية' : 'English'}</span>
        </button>

        {/* Signed-in user */}
        <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1">
          <span className={`whitespace-nowrap rounded px-2 py-1 text-xs font-bold ${role === 'admin' ? 'bg-amber-600 text-white' : 'bg-purple-600 text-white'}`}>
            {role === 'admin' ? t('roleAdmin') : t('roleCashier')}
          </span>
          <button
            onClick={() => {
              clearSession();
              onLogout();
            }}
            data-testid="logout" title={language === 'ar' ? 'خروج' : 'Log out'}
            className="flex items-center gap-1 rounded px-1.5 py-1 text-xs font-semibold text-zinc-400 transition-colors hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden lg:inline">{language === 'ar' ? 'خروج' : 'Log out'}</span>
          </button>
        </div>
      </div>

      {isShiftModalOpen && (
        <ShiftModal
          onClose={() => setIsShiftModalOpen(false)}
          required={!currentShift?.isOpen}
        />
      )}
    </header>
  );
};
