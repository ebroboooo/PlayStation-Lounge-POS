import { IndexedDBManager } from './db';
export function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error ?? new Error('Database request failed')); });
}
/** Only await requests from this transaction inside work. Resolve after durable transaction completion. */
export async function atomic<T>(stores: string[], work: (tx: IDBTransaction) => Promise<T>, mode: IDBTransactionMode = 'readwrite'): Promise<T> {
  const db = await IndexedDBManager.getDB();
  const tx = db.transaction(stores, mode);
  const finished = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('Database transaction aborted'));
    tx.onerror = () => {}; // request errors abort unless prevented
  });
  // Attach a rejection handler immediately; work may reject before completion.
  void finished.catch(() => {});
  try {
    const result = await work(tx);
    await finished;
    return result;
  } catch (err) {
    try { tx.abort(); } catch { /* already completed or aborted */ }
    await finished.catch(() => {});
    throw err;
  }
}
