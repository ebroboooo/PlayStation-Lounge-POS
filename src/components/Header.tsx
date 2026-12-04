import React, { useState, useEffect } from 'react';
import { usePOS } from '../context/POSContext';
import { useTranslation } from '../context/TranslationContext';
import { useRole, EmployeeRole } from '../context/RoleContext';
import { Clock, Globe, Key } from 'lucide-react';
import { ShiftModal } from './ShiftModal';
import { AuthService } from '../services/AuthService';
import { money } from '../utils/money';

export const Header: React.FC = () => {
  const { currentShift, settings, loading } = usePOS();
  const { t, language, setLanguage } = useTranslation();
  const { role, setRole } = useRole();
  const [time, setTime] = useState<string>('');
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [rolePassword, setRolePassword] = useState('');
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [, setRoleToSwitch] = useState<EmployeeRole | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isFirstRun, setIsFirstRun] = useState(false);
  const [confirmPw, setConfirmPw] = useState('');

  // Start-of-day: auto-open shift modal when no shift is active after load
  useEffect(() => {
    if (!loading && !currentShift?.isOpen) {
      setIsShiftModalOpen(true);
    }
  }, [loading, currentShift?.isOpen]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [language]);

  const handleRoleClick = async (newRole: EmployeeRole) => {
    if (newRole === role) return;
    if (newRole === 'admin') {
      setIsFirstRun(!(await AuthService.isSetUp()));
      setConfirmPw('');
      setShowPasswordPrompt(true);
      setRoleToSwitch('admin');
      setRolePassword('');
      setErrorMsg('');
    } else {
      setRole('cashier');
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isFirstRun) {
      if (rolePassword.length < 6) {
        setErrorMsg(language === 'ar' ? 'كلمة المرور لازم 6 حروف على الأقل' : 'Password must be at least 6 characters');
        return;
      }
      if (rolePassword !== confirmPw) {
        setErrorMsg(language === 'ar' ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match');
        return;
      }
      await AuthService.setPassword(rolePassword);
      setRole('admin');
      setShowPasswordPrompt(false);
      setRoleToSwitch(null);
      return;
    }
    if (await AuthService.verify(rolePassword)) {
      setRole('admin');
      setShowPasswordPrompt(false);
      setRoleToSwitch(null);
    } else {
      setErrorMsg(language === 'ar' ? 'كلمة المرور خاطئة!' : 'Incorrect Password!');
    }
  };

  return (
    <header className="glass-panel sticky top-0 z-40 flex h-16 w-full items-center justify-between gap-2 overflow-hidden border-b border-zinc-800 px-3 lg:px-6">
      {/* Brand Logo & Name */}
      <div className="flex min-w-0 items-center gap-2 lg:gap-3">
        <img src="/logo.svg" alt="Logo" className="h-9 w-9 shrink-0 animate-pulse" />
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold tracking-wider text-white lg:text-lg">
            {settings?.businessName || 'PlayStation Lounge'}
          </h1>
          <p className="hidden truncate text-xs font-mono text-zinc-400 lg:block">
            {language === 'ar' ? 'نظام إدارة صالات البلايستيشن' : `${t('dashboard')} • PWA ACTIVE`}
          </p>
        </div>
      </div>

      {/* Center Shift Status */}
      <div className="flex min-w-0 items-center gap-2 lg:gap-3">
        {currentShift?.isOpen ? (
          <div className="flex items-center gap-2 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-4 py-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping"></span>
            <div className="flex flex-col">
              <span className="whitespace-nowrap text-xs font-semibold text-emerald-400 leading-tight">
                {t('shiftOpenSince')}: {new Date(currentShift.openTime).toLocaleTimeString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="hidden whitespace-nowrap text-xs font-mono text-zinc-400 lg:block">
                {t('openingCash')}: {money(currentShift.openingCash.toFixed(2))}
              </span>
            </div>
            <button
              onClick={() => setIsShiftModalOpen(true)}
              className="ml-2 text-xs text-zinc-300 hover:text-white underline"
            >
              {t('closeShift')}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-full bg-rose-500/10 border border-rose-500/30 px-4 py-1">
            <span className="h-2 w-2 rounded-full bg-rose-500"></span>
            <span className="text-xs font-semibold text-rose-400">
              {t('roleCashier')}: {language === 'ar' ? 'مغلقة' : 'Closed'}
            </span>
            <button
              onClick={() => setIsShiftModalOpen(true)}
              className="ml-2 text-xs text-zinc-300 hover:text-white underline font-bold"
            >
              {t('openShift')}
            </button>
          </div>
        )}
      </div>

      {/* Right controls */}
      <div className="flex shrink-0 items-center gap-2 lg:gap-4">
        {/* Live Clock */}
        <div className="hidden items-center gap-2 font-mono text-sm text-zinc-300 lg:flex">
          <Clock className="h-4 w-4 text-purple-400" />
          <span>{time}</span>
        </div>

        {/* Language Switcher */}
        <button
          onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
        >
          <Globe className="h-4 w-4 text-blue-400" />
          <span>{language === 'en' ? 'العربية' : 'English'}</span>
        </button>

        {/* Role Switcher */}
        <div className="flex items-center gap-1.5 rounded-lg bg-zinc-900 p-1 border border-zinc-800">
          <button
            onClick={() => handleRoleClick('cashier')}
            className={`whitespace-nowrap rounded px-2 py-1 text-xs font-bold transition-all ${
              role === 'cashier'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t('roleCashier')}
          </button>
          <button
            onClick={() => handleRoleClick('admin')}
            className={`whitespace-nowrap rounded px-2 py-1 text-xs font-bold transition-all ${
              role === 'admin'
                ? 'bg-amber-600 text-white shadow-md'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t('roleAdmin')}
          </button>
        </div>
      </div>

      {/* Shift reconciliation modal */}
      {isShiftModalOpen && (
        <ShiftModal
          onClose={() => setIsShiftModalOpen(false)}
          required={!currentShift?.isOpen}
        />
      )}

      {/* Admin Password Prompt */}
      {showPasswordPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <form
            onSubmit={handlePasswordSubmit}
            className="glass-panel w-96 rounded-xl p-6 border border-zinc-700 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-amber-500/10 p-2 text-amber-500">
                <Key className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-md font-bold text-white">
                  {isFirstRun
                    ? (language === 'ar' ? 'إنشاء كلمة مرور المدير' : 'Set Admin Password')
                    : (language === 'ar' ? 'التحقق من هوية المدير' : 'Admin Credentials')}
                </h3>
                <p className="text-sm font-bold text-amber-500 mt-1">
                  {isFirstRun
                    ? (language === 'ar' ? 'أول تشغيل: اختر كلمة مرور خاصة بك' : 'First run: choose your own password')
                    : ''}
                </p>
              </div>
            </div>

            <div className="mb-4">
              <input
                type="password"
                required
                value={rolePassword}
                onChange={(e) => setRolePassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-lg bg-zinc-950 px-4 py-2 text-center text-lg tracking-widest text-white border border-zinc-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                autoFocus
              />
              {isFirstRun && (
                <input
                  type="password"
                  required
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder={language === 'ar' ? 'أعد كتابة كلمة المرور' : 'Confirm password'}
                  className="mt-2 w-full rounded-lg bg-zinc-950 px-4 py-2 text-center text-lg tracking-widest text-white border border-zinc-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              )}
              {errorMsg && <p className="mt-2 text-xs text-red-500">{errorMsg}</p>}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordPrompt(false);
                  setRoleToSwitch(null);
                }}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-zinc-400 hover:bg-zinc-800 transition-colors"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 text-xs font-semibold transition-colors"
              >
                {language === 'ar' ? 'تأكيد' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </header>
  );
};
