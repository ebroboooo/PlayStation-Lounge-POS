import { Customer, CustomerEntry } from '../types';
import { IndexedDBManager } from '../db/db';

/** Storage for running customer tabs (حساب آجل) and their ledger lines. */
export class CustomerRepository {
  public static async getAll(): Promise<Customer[]> {
    return IndexedDBManager.getAll<Customer>('customers');
  }

  public static async save(customer: Customer): Promise<void> {
    await IndexedDBManager.put('customers', customer);
  }

  public static async remove(id: string): Promise<void> {
    await IndexedDBManager.delete('customers', id);
  }

  public static async getAllEntries(): Promise<CustomerEntry[]> {
    return IndexedDBManager.getAll<CustomerEntry>('customer_ledger');
  }

  public static async saveEntry(entry: CustomerEntry): Promise<void> {
    await IndexedDBManager.put('customer_ledger', entry);
  }

  public static async removeEntriesOf(customerId: string): Promise<void> {
    const entries = await this.getAllEntries();
    for (const e of entries) {
      if (e.customerId === customerId) await IndexedDBManager.delete('customer_ledger', e.id);
    }
  }
}
