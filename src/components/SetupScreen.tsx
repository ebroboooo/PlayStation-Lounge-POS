import React, { useState } from 'react';
import { useTranslation } from '../context/TranslationContext';
import { AuthService, InsecureContextError, MIN_PASSWORD_LENGTH } from '../services/AuthService';
import { Gamepad2, Globe, KeyRound, ShieldCheck, UserCog } from 'lucide-react';

interface SetupScreenProps {
  onDone: () => void;
}

const TEXT = {
  ar: {
    title: 'LoungeLink POS',
    subtitle: 'أول تشغيل · ظبط كلمة مرور المدير والكاشير',
    intro: 'كلمة المرور بتتظبط هنا مرة واحدة، وبتتحفظ على الجهاز ده بس — مش في الكود ولا على أي سيرفر.',
    adminTitle: 'المدير',
    adminNote: 'المدير بيشوف الأرباح ولوحة التحكم وسجل العمليات، وبيغيّر الأسعار ويقفل المناوبة.',
    cashierTitle: 'الكاشير',
    cashierNote: 'الكاشير بيبيع بس: مش بيشوف أرباح، ومش بيمسح حاجة، والخصم بتاعه متحدد بـ 10%.',
    password: 'كلمة المرور',
    confirm: 'أعد كتابتها',
    min: `على الأقل ${MIN_PASSWORD_LENGTH} حروف`,
    save: 'حفظ وبدء التشغيل',
    warn: 'اكتب الكلمتين في مكان آمن. مفيش استرجاع لكلمة المرور: لو نسيتها، المدير بس يقدر يغيّرها من الإعدادات وهو داخل.',
    errMin: `كلمة المرور لازم ${MIN_PASSWORD_LENGTH} حروف على الأقل`,
    errMatch: 'كلمتا المرور غير متطابقتين',
    errSame: 'خلي كلمة مرور المدير مختلفة عن كلمة مرور الكاشير',
    insecure: 'المتصفح مش بيسمح بتأمين كلمة المرور على العنوان ده. افتح البرنامج من http://localhost:8089 وبعدين ظبط الكلمة.',
    langToggle: 'English'
  },
  en: {
    title: 'LoungeLink POS',
    subtitle: 'First run · set the manager and cashier passwords',
    intro: 'You set the passwords here once. They are stored on this PC only, never in the code and never on a server.',
    adminTitle: 'Manager',
    adminNote: 'The manager sees revenue, the dashboard and the audit log, changes prices and closes the shift.',
    cashierTitle: 'Cashier',
    cashierNote: 'The cashier only sells: no revenue, no deletes, and their discount is capped at 10%.',
    password: 'Password',
    confirm: 'Type it again',
    min: `At least ${MIN_PASSWORD_LENGTH} characters`,
    save: 'Save and start',
    warn: 'Write both down somewhere safe. There is no password recovery: if one is forgotten, the manager can only change it from Settings while signed in.',
    errMin: `A password needs at least ${MIN_PASSWORD_LENGTH} characters`,
    errMatch: 'The two passwords do not match',
    errSame: 'Make the manager password different from the cashier password',
    insecure: 'This browser will not let the app secure a password on this address. Open the app on http://localhost:8089 and set the password there.',
    langToggle: 'العربية'
  }
};

export const SetupScreen: React.FC<SetupScreenProps> = ({ onDone }) => {
  const { language, setLanguage } = useTranslation();
  const t = TEXT[language];

  const [adminPw, setAdminPw] = useState('');
  const [adminPw2, setAdminPw2] = useState('');
  const [cashierPw, setCashierPw] = useState('');
  const [cashierPw2, setCashierPw2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (adminPw.length < MIN_PASSWORD_LENGTH || cashierPw.length < MIN_PASSWORD_LENGTH) return setError(t.errMin);
    if (adminPw !== adminPw2 || cashierPw !== cashierPw2) return setError(t.errMatch);
    if (adminPw === cashierPw) return setError(t.errSame);

    setBusy(true);
    try {
      await AuthService.setPassword('admin', adminPw);
      await AuthService.setPassword('cashier', cashierPw);
      onDone();
    } catch (err) {
      setError(err instanceof InsecureContextError ? t.insecure : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const field = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    autoComplete: string
  ) => (
    <div>
      <label className="mb-1 block text-xs font-semibold text-zinc-400">{label}</label>
      <input
        type="password"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        dir="ltr"
        className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-purple-500 focus:outline-none"
      />
    </div>
  );

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language} className="flex min-h-screen items-center justify-center bg-zinc-950 p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" className="mx-auto mb-3 h-12 w-12" />
          <h1 className="text-2xl font-extrabold text-white">{t.title}</h1>
          <p className="text-xs text-zinc-400">{t.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="glass-panel rounded-2xl border border-zinc-800 p-5 space-y-4">
          <p className="text-xs leading-6 text-zinc-400">{t.intro}</p>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-purple-400" />
              <h2 className="text-sm font-bold text-white">{t.adminTitle}</h2>
            </div>
            <p className="text-xs text-zinc-500">{t.adminNote}</p>
            {field(t.password, adminPw, setAdminPw, 'new-password')}
            {field(t.confirm, adminPw2, setAdminPw2, 'new-password')}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <UserCog className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-white">{t.cashierTitle}</h2>
            </div>
            <p className="text-xs text-zinc-500">{t.cashierNote}</p>
            {field(t.password, cashierPw, setCashierPw, 'new-password')}
            {field(t.confirm, cashierPw2, setCashierPw2, 'new-password')}
          </div>

          {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            data-testid="setup-save"
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-purple-600 py-3.5 text-base font-bold text-white transition-colors hover:bg-purple-500 disabled:opacity-50"
          >
            <KeyRound className="h-5 w-5" />
            {t.save}
          </button>

          <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-6 text-amber-300/90">{t.warn}</p>
        </form>

        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
            className="flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white"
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
