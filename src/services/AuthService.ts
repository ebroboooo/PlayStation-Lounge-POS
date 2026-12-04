import { IndexedDBManager } from '../db/db';
import { assertAdmin } from '../context/RoleContext';

const KEY = 'admin_auth';
const ITER = 150000;

interface AuthRecord { salt: string; hash: string; iter: number }

const toHex = (b: ArrayBuffer) => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => new Uint8Array(h.match(/.{2}/g)!.map(x => parseInt(x, 16)));

async function derive(password: string, salt: Uint8Array, iter: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations: iter, hash: 'SHA-256' }, key, 256);
  return toHex(bits);
}

export class AuthService {
  static async getRecord(): Promise<AuthRecord | null> {
    return IndexedDBManager.get<AuthRecord>('settings', KEY);
  }
  static async isSetUp(): Promise<boolean> {
    return (await this.getRecord()) !== null;
  }
  static async setPassword(password: string): Promise<void> {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derive(password, salt, ITER);
    await IndexedDBManager.put<AuthRecord>('settings', { salt: toHex(salt.buffer), hash, iter: ITER }, KEY);
  }
  static async verify(password: string): Promise<boolean> {
    const rec = await this.getRecord();
    if (!rec) return false;
    return (await derive(password, fromHex(rec.salt), rec.iter)) === rec.hash;
  }
  static async changePassword(oldPw: string, newPw: string): Promise<boolean> {
    assertAdmin();
    if (!(await this.verify(oldPw))) return false;
    await this.setPassword(newPw);
    return true;
  }
}
