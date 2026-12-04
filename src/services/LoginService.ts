import { AuthService } from './AuthService';

export type LoginRole = 'admin' | 'cashier';
export type LoginMode = 'live' | 'demo';

export interface LoginSession {
  role: LoginRole;
  name: string;
  mode: LoginMode;
  startedAt: number;
}

const SESSION_KEY = 'loungelink_session';
export const DEMO_START_KEY = 'loungelink_demo_start';
export const DEMO_DURATION_MS = 10 * 60 * 1000;
const DEMO_RESET_AFTER_MS = 24 * 60 * 60 * 1000;

/** Credentials shown on the login screen. The demo is public on purpose. */
export const ACCOUNTS: { role: LoginRole; user: string; password: string; labelAr: string; labelEn: string }[] = [
  { role: 'admin', user: 'manager', password: 'manager', labelAr: 'مدير', labelEn: 'Manager' },
  { role: 'cashier', user: 'cashier', password: 'cashier', labelAr: 'كاشير', labelEn: 'Cashier' }
];

export const readSession = (): LoginSession | null => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LoginSession;
    if (!parsed || (parsed.role !== 'admin' && parsed.role !== 'cashier')) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const writeSession = (session: LoginSession): void => {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

export const clearSession = (): void => {
  localStorage.removeItem(SESSION_KEY);
};

/** Only the hosted demo is time limited. The offline package runs on localhost and never expires. */
export const demoLimitApplies = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '';
  return !isLocal;
};

/** First demo entry sets the clock; a reload keeps it; 24 hours later a fresh run may start. */
export const startDemoClock = (): number => {
  const stored = Number(localStorage.getItem(DEMO_START_KEY) || 0);
  const now = Date.now();
  if (stored && now - stored < DEMO_RESET_AFTER_MS) return stored;
  localStorage.setItem(DEMO_START_KEY, String(now));
  return now;
};

export const readDemoStart = (): number => Number(localStorage.getItem(DEMO_START_KEY) || 0);

export const resetDemoClock = (): void => {
  localStorage.removeItem(DEMO_START_KEY);
};

/**
 * True while a started demo is over its 10 minutes and still inside the 24 hour
 * window. Used to shut the whole app (login included) until the window passes.
 */
export const demoExpiredNow = (): boolean => {
  if (!demoLimitApplies()) return false;
  const start = readDemoStart();
  if (!start) return false;
  const elapsed = Date.now() - start;
  return elapsed >= DEMO_DURATION_MS && elapsed < DEMO_RESET_AFTER_MS;
};

/**
 * Checks a typed login.
 * The manager password is the one set in Settings once it exists; before that the
 * printed default is accepted and becomes the stored password.
 */
export const verifyLogin = async (role: LoginRole, user: string, password: string): Promise<{ ok: boolean; error?: string }> => {
  const account = ACCOUNTS.find((a) => a.role === role);
  if (!account) return { ok: false, error: 'role' };
  if (user.trim().toLowerCase() !== account.user) return { ok: false, error: 'user' };

  if (role === 'cashier') {
    return password === account.password ? { ok: true } : { ok: false, error: 'password' };
  }

  try {
    const hasStored = await AuthService.isSetUp();
    if (!hasStored) {
      if (password !== account.password) return { ok: false, error: 'password' };
      await AuthService.setPassword(password);
      return { ok: true };
    }
    const valid = await AuthService.verify(password);
    return valid ? { ok: true } : { ok: false, error: 'password' };
  } catch {
    // Password hashing needs a secure context (https or localhost). On a plain http
    // network link the manager still gets in with the password printed on the screen
    // instead of the app crashing.
    return password === account.password ? { ok: true } : { ok: false, error: 'password' };
  }
};
