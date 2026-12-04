let currentLang: 'en' | 'ar' = 'en';

export const setMoneyLang = (lang: 'en' | 'ar') => {
  currentLang = lang;
};

// Formats an already-rounded amount with the currency label for the active language
export const money = (value: string | number): string => {
  const raw = Number(value);
  // Round before showing: running timers produce fractions of a piastre.
  const n = Number.isFinite(raw) ? Math.round(raw * 100) / 100 : NaN;
  const text = Number.isFinite(n)
    ? n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })
    : String(value);
  return currentLang === 'ar' ? `${text} ج.م` : `EGP ${text}`;
};

export const currencyLabel = (): string => (currentLang === 'ar' ? 'ج.م' : 'EGP');
