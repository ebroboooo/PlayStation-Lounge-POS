import React, { useState } from 'react';
import { useTranslation } from '../context/TranslationContext';
import { USERS, DEMO_PASSWORD, LoginRole, LoginSession, startDemoClock, verifyLogin, demoLimitApplies } from '../services/LoginService';
import { resetDemoData } from '../services/DemoSeed';
import { isDemoBuild } from '../utils/demo';
import { Gamepad2, Globe, LogIn, Play, ShieldCheck } from 'lucide-react';

interface LoginScreenProps {
  onLogin: (session: LoginSession) => void;
}

const TEXT = {
  ar: {
    title: 'LoungeLink POS',
    subtitle: 'نظام كاشير الصالة · يشتغل من غير إنترنت',
    manager: 'مدير',
    cashier: 'كاشير',
    username: 'اسم المستخدم',
    password: 'كلمة المرور',
    login: 'دخول',
    or: 'أو',
    demo: 'دخول تجريبي',
    demoNote: 'بيانات جاهزة تشوف بيها النظام كله من غير أي إعداد.',
    credentials: 'بيانات الدخول',
    credentialsDemo: 'بيانات الدخول في النسخة التجريبية',
    firstRunNote: 'كلمة المرور اللي ظبطتها أول تشغيل. المدير يقدر يغيّرها من الإعدادات.',
    demoLength: 'الدخول التجريبي ١٠ دقايق، وبيبدأ من أول ما تدخل.',
    demoFailed: 'مشكلة في تحضير البيانات التجريبية',
    wrongUser: 'اسم المستخدم مش صح',
    wrongPassword: 'كلمة المرور مش صح',
    notSetup: 'الدور ده لسه مفيهوش كلمة مرور. المدير يظبطها من الإعدادات.',
    insecure: 'المتصفح مش بيسمح بتأمين كلمة المرور على العنوان ده. افتح البرنامج من http://localhost:8089.',
    langToggle: 'English'
  },
  en: {
    title: 'LoungeLink POS',
    subtitle: 'Lounge POS · works with no internet',
    manager: 'Manager',
    cashier: 'Cashier',
    username: 'Username',
    password: 'Password',
    login: 'Log in',
    or: 'or',
    demo: 'Open the demo',
    demoNote: 'Ready-made data so you can see the whole system with no setup.',
    credentials: 'Sign-in details',
    credentialsDemo: 'Sign-in details for the demo',
    firstRunNote: 'The password you set on first run. The manager can change it in Settings.',
    demoLength: 'The demo runs for 10 minutes, starting the moment you enter.',
    demoFailed: 'Could not prepare the demo data',
    wrongUser: 'Wrong username',
    wrongPassword: 'Wrong password',
    notSetup: 'This role has no password yet. The manager sets it in Settings.',
    insecure: 'This browser will not let the app secure a password on this address. Open the app on http://localhost:8089.',
    langToggle: 'العربية'
  }
};

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const { language, setLanguage } = useTranslation();
  const t = TEXT[language];
  const [role, setRole] = useState<LoginRole>('admin');
  const [user, setUser] = useState('manager');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const demoAllowed = demoLimitApplies();
  const onDemo = isDemoBuild();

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
        const message = result.error === 'user'
          ? t.wrongUser
          : result.error === 'not_setup'
            ? t.notSetup
            : result.error === 'insecure'
              ? t.insecure
              : t.wrongPassword;
        setError(message);
        return;
      }
      onLogin({
        role,
        name: role === 'admin' ? t.manager : t.cashier,
        mode: 'live',
        startedAt: Date.now()
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    // The demo wipes this browser. It only exists in a demo build, which is the only
    // build where the seeder runs at all.
    if (!demoAllowed) return;
    setBusy(true);
    setError('');
    try {
      await resetDemoData();
      startDemoClock();
      onLogin({ role: 'admin', name: language === 'ar' ? 'زيارة تجريبية' : 'Demo visitor', mode: 'demo', startedAt: Date.now() });
    } catch {
      setError(t.demoFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language} className="flex min-h-screen items-center justify-center bg-zinc-950 p-4">
      <div className="w-full max-w-md">
        {/* Brand */}
        <div className="mb-6 text-center">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" className="mx-auto mb-3 h-12 w-12" />
          <h1 className="text-2xl font-extrabold text-white">{t.title}</h1>
          <p className="text-xs text-zinc-400">{t.subtitle}</p>
        </div>

        <div className="glass-panel rounded-2xl border border-zinc-800 p-5">
          {/* Role tabs */}
          <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-zinc-950 p-1">
            {(['admin', 'cashier'] as LoginRole[]).map((r) => (
              <button
                key={r}
                type="button"
                data-testid={'login-role-'+r} onClick={() => pickRole(r)}
                className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                  role === r ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {r === 'admin' ? <ShieldCheck className="h-4 w-4" /> : <Gamepad2 className="h-4 w-4" />}
                {r === 'admin' ? t.manager : t.cashier}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">{t.username}</label>
              <input
                value={user}
                onChange={(e) => setUser(e.target.value)}
                autoComplete="username"
                dir="ltr"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-purple-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">{t.password}</label>
              <input
                type="password" data-testid="login-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                dir="ltr"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-purple-500 focus:outline-none"
              />
            </div>

            {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400">{error}</p>}

            <button
              type="submit" data-testid="login-submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-800 py-3 text-sm font-bold text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {t.login}
            </button>
          </form>

          {/* Demo entry only exists in a demo build. A lounge's own install never shows
              it, because entering it wipes the lounge's real data. */}
          {demoAllowed && (
            <>
              <div className="my-4 flex items-center gap-3">
                <span className="h-px flex-1 bg-zinc-800" />
                <span className="text-xs text-zinc-500">{t.or}</span>
                <span className="h-px flex-1 bg-zinc-800" />
              </div>
              <button
                type="button"
                data-testid="open-demo" onClick={handleDemo}
                disabled={busy}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-purple-600 py-3.5 text-base font-bold text-white transition-colors hover:bg-purple-500 disabled:opacity-50"
              >
                <Play className="h-5 w-5" />
                {t.demo}
              </button>
              <p className="mt-2 text-center text-xs text-zinc-500">{t.demoNote}</p>
            </>
          )}

          {/* The demo prints its own known pair. A real lounge has no default to print:
              its passwords were chosen on first run and are stored on this device. */}
          <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-400">
            <p className="mb-1 font-bold text-zinc-300">{onDemo ? t.credentialsDemo : t.credentials}</p>
            {(['admin', 'cashier'] as LoginRole[]).map((r) => (
              <p key={r} className="flex items-center justify-between gap-2">
                <span>{r === 'admin' ? t.manager : t.cashier}</span>
                <span dir="ltr" className="font-mono text-zinc-300">
                  {onDemo ? `${USERS[r]} / ${DEMO_PASSWORD[r]}` : USERS[r]}
                </span>
              </p>
            ))}
            {!onDemo && <p className="mt-2 leading-5 text-zinc-500">{t.firstRunNote}</p>}
          </div>

          {demoAllowed && <p className="mt-3 text-center text-xs text-amber-300/80">{t.demoLength}</p>}
        </div>

        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
          >
            <Globe className="h-4 w-4" />
            {t.langToggle}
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
