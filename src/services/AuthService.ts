import { IndexedDBManager } from '../db/db';
import { atomic,request } from '../db/atomic';
import { assertAdmin } from '../context/RoleContext';

export type AuthRole = 'admin' | 'cashier';

/** One record per role, both kept in the settings store of this device only. */
const KEY: Record<AuthRole, string> = { admin: 'admin_auth', cashier: 'cashier_auth' };
const ITER = 150000;
export const MIN_PASSWORD_LENGTH = 6;

interface AuthRecord { salt: string; hash: string; iter: number }

/**
 * Thrown when the page is not a secure context (a plain http address on the network).
 * Browsers hide crypto.subtle there, so a password cannot be hashed. The screens turn
 * this into one instruction: open the app on http://localhost.
 */
export class InsecureContextError extends Error {
  constructor() {
    super('INSECURE_CONTEXT');
    this.name = 'InsecureContextError';
  }
}

const toHex = (b: ArrayBuffer) => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => new Uint8Array(h.match(/.{2}/g)!.map(x => parseInt(x, 16)));

const subtle = (): SubtleCrypto => {
  const c = typeof globalThis === 'undefined' ? undefined : globalThis.crypto;
  if (!c || !c.subtle) throw new InsecureContextError();
  return c.subtle;
};

async function derive(password: string, salt: Uint8Array, iter: number): Promise<string> {
  const key = await subtle().importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle().deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations: iter, hash: 'SHA-256' }, key, 256);
  return toHex(bits);
}

/**
 * Passwords are never written into the source and never stored as typed: each role gets a
 * random salt and a PBKDF2 hash, kept on this device. Nothing here is recoverable, so a
 * forgotten password is replaced from Settings (admin) instead of looked up.
 */
export class AuthService {
  static async getRecord(role: AuthRole): Promise<AuthRecord | null> {
    return IndexedDBManager.get<AuthRecord>('settings', KEY[role]);
  }
  static async isSetUp(role: AuthRole): Promise<boolean> {
    return (await this.getRecord(role)) !== null;
  }
  private static async makeRecord(password:string):Promise<AuthRecord>{
    if(password.length<MIN_PASSWORD_LENGTH)throw new Error('Password too short');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derive(password, salt, ITER);
    return {salt:toHex(salt.buffer),hash,iter:ITER};
  }
  static async setPassword(role:AuthRole,password:string):Promise<void>{await IndexedDBManager.put('settings',await this.makeRecord(password),KEY[role]);}
  static async setupPasswords(admin:string,cashier:string):Promise<void>{
    if(admin===cashier)throw new Error('Use different passwords');
    const [a,c]=await Promise.all([this.makeRecord(admin),this.makeRecord(cashier)]);
    await atomic(['settings'],async tx=>{const s=tx.objectStore('settings');if(await request(s.get(KEY.admin)))throw new Error('Manager already configured');await request(s.add(a,KEY.admin));await request(s.put(c,KEY.cashier));});
  }
  static async verify(role: AuthRole, password: string): Promise<boolean> {
    const rec = await this.getRecord(role);
    if (!rec) return false;
    return (await derive(password, fromHex(rec.salt), rec.iter)) === rec.hash;
  }
  static async changePassword(role: AuthRole, oldPw: string, newPw: string): Promise<boolean> {
    assertAdmin();
    if (!(await this.verify(role, oldPw))) return false;
    await this.setPassword(role, newPw);
    return true;
  }
  /** The stored hashes, so a restore of lounge data can put them back untouched. */
  static async readStoredRecords(): Promise<Partial<Record<AuthRole, AuthRecord>>> {
    const out: Partial<Record<AuthRole, AuthRecord>> = {};
    for (const role of ['admin', 'cashier'] as AuthRole[]) {
      const rec = await this.getRecord(role);
      if (rec) out[role] = rec;
    }
    return out;
  }
  static async restoreStoredRecords(records: Partial<Record<AuthRole, AuthRecord>>): Promise<void> {
    for (const role of ['admin', 'cashier'] as AuthRole[]) {
      const rec = records[role];
      if (rec) await IndexedDBManager.put<AuthRecord>('settings', rec, KEY[role]);
    }
  }
}
