import React, { useState } from 'react';
import { useTranslation } from '../context/TranslationContext';
import { ACCOUNTS, LoginRole, LoginSession, startDemoClock, verifyLogin, demoLimitApplies } from '../services/LoginService';
import { resetDemoData } from '../services/DemoSeed';
import { Gamepad2, Globe, LogIn, Play, ShieldCheck } from 'lucide-react';

interface LoginScreenProps {
  onLogin: (session: LoginSession) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const { language, setLanguage } = useTranslation();
  const [role, setRole] = useState<LoginRole>('admin');
  const [user, setUser] = useState('manager');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const pickRole = (next: LoginRole) => {
    setRole(next);
    setUser(next === 'admin' ? 'manager' : 'cashier');
    setPassword('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await verifyLogin(role, user, password);
      if (!result.ok) {
        setError(
          language === 'ar'
            ? result.error === 'user'
              ? 'اسم المستخدم مش صح'
              : 'كلمة المرور مش صح'
            : result.error === 'user'
              ? 'Wrong username'
              : 'Wrong password'
        );
        return;
      }
      onLogin({
        role,
        name: role === 'admin' ? 'مدير' : 'كاشير',
        mode: 'live',
        startedAt: Date.now()
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    setBusy(true);
    setError('');
    try {
      await resetDemoData();
      startDemoClock();
      onLogin({ role: 'admin', name: 'زيارة تجريبية', mode: 'demo', startedAt: Date.now() });
    } catch {
      setError(language === 'ar' ? 'مشكلة في تحضير البيانات التجريبية' : 'Could not prepare the demo data');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div dir="rtl" lang="ar" className="flex min-h-screen items-center justify-center bg-zinc-950 p-4">
      <div className="w-full max-w-md">
        {/* Brand */}
        <div className="mb-6 text-center">
          <img src="/logo.svg" alt="" className="mx-auto mb-3 h-12 w-12" />
          <h1 className="text-2xl font-extrabold text-white">اللوج بلايستيشن</h1>
          <p className="text-xs text-zinc-400">نظام كاشير الصالة · يشتغل من غير إنترنت</p>
        </div>

        <div className="glass-panel rounded-2xl border border-zinc-800 p-5">
          {/* Role tabs */}
          <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-zinc-950 p-1">
            {(['admin', 'cashier'] as LoginRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => pickRole(r)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                  role === r ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                {r === 'admin' ? 'مدير' : 'كاشير'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">اسم المستخدم</label>
              <input
                value={user}
                onChange={(e) => setUser(e.target.value)}
                autoComplete="username"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">كلمة المرور</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-zinc-800 py-3 text-sm font-bold text-white transition-colors hover:bg-zinc-700 disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              دخول
            </button>
          </form>

          <div className="my-4 flex items-center gap-2">
            <span className="h-px flex-1 bg-zinc-800" />
            <span className="text-xs text-zinc-500">أو</span>
            <span className="h-px flex-1 bg-zinc-800" />
          </div>

          <button
            type="button"
            onClick={handleDemo}
            disabled={busy}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-purple-600 py-3.5 text-base font-bold text-white transition-colors hover:bg-purple-500 disabled:opacity-50"
          >
            <Play className="h-5 w-5" />
            دخول تجريبي
          </button>
          <p className="mt-2 text-center text-xs text-zinc-500">
            بيانات جاهزة تشوف بيها النظام كله من غير أي إعداد.
          </p>

          {/* Credentials are printed here so nobody gets stuck */}
          <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-400">
            <p className="mb-1 font-bold text-zinc-300">بيانات الدخول</p>
            {ACCOUNTS.map((a) => (
              <p key={a.role} className="flex items-center justify-between gap-2">
                <span>{a.labelAr}</span>
                <span dir="ltr" className="font-mono text-zinc-300">
                  {a.user} / {a.password}
                </span>
              </p>
            ))}
          </div>

          {demoLimitApplies() && (
            <p className="mt-3 text-center text-xs text-amber-300/80">
              الدخول التجريبي ١٠ دقايق، وبيبدأ من أول ما تدخل.
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
          >
            <Globe className="h-4 w-4" />
            {language === 'en' ? 'العربية' : 'English'}
          </button>
          <span className="flex items-center gap-1.5 text-xs text-zinc-600">
            <Gamepad2 className="h-3.5 w-3.5" />
            LoungeLink POS
          </span>
        </div>
      </div>
    </div>
  );
};
