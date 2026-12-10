import { AuthService, InsecureContextError, type AuthRole } from './AuthService';
import { isDemoBuild } from '../utils/demo';

export type LoginRole = AuthRole;
export type LoginMode = 'live' | 'demo';

export interface LoginSession {
  role: LoginRole;
  name: string;
  mode: LoginMode;
  startedAt: number;
}

export type LoginError = 'user' | 'password' | 'not_setup' | 'insecure';

const SESSION_KEY = 'loungelink_session';
let liveSession: LoginSession|null=null;
export const DEMO_START_KEY = 'loungelink_demo_start';
export const DEMO_DURATION_MS = 10 * 60 * 1000;
const DEMO_RESET_AFTER_MS = 24 * 60 * 60 * 1000;

/** Usernames are fixed and public. The passwords are the owner's own, set on first run. */
export const USERS: Record<LoginRole, string> = { admin: 'manager', cashier: 'cashier' };

/**
 * The hosted demo keeps one known pair so a visitor can look around without setting
 * anything up. It lives only on the demo build: a real lounge never has these, and the
 * demo never reads or writes the passwords stored on a lounge's PC.
 */
export const DEMO_PASSWORD: Record<LoginRole, string> = { admin: 'manager', cashier: 'cashier' };

export const readSession = (): LoginSession | null => {
  if(!isDemoBuild())return liveSession;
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
  if(isDemoBuild())localStorage.setItem(SESSION_KEY, JSON.stringify(session));else {liveSession=session;localStorage.removeItem(SESSION_KEY);}
};

export const clearSession = (): void => {
  liveSession=null;
  localStorage.removeItem(SESSION_KEY);
};

/** Only the hosted demo is time limited. A lounge's own install never expires. */
export const demoLimitApplies = (): boolean => isDemoBuild();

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
 * On the demo build the printed demo pair is accepted and nothing is stored.
 * On a real install the typed password is checked against the hash this device holds,
 * and a role that was never set up says so instead of accepting a default.
 */
export const verifyLogin = async (role: LoginRole, user: string, password: string): Promise<{ ok: boolean; error?: LoginError }> => {
  if (user.trim().toLowerCase() !== USERS[role]) return { ok: false, error: 'user' };

  if (isDemoBuild()) {
    return password === DEMO_PASSWORD[role] ? { ok: true } : { ok: false, error: 'password' };
  }

  try {
    if (!(await AuthService.isSetUp(role))) return { ok: false, error: 'not_setup' };
    const valid = await AuthService.verify(role, password);
    return valid ? { ok: true } : { ok: false, error: 'password' };
  } catch (err) {
    if (err instanceof InsecureContextError) return { ok: false, error: 'insecure' };
    throw err;
  }
};
