import { Customer, CustomerEntry } from '../types';
import { CustomerRepository } from '../repositories/CustomerRepository';
import { atomic, request } from '../db/atomic';

export interface CustomerTab {
  customer: Customer;
  balance: number;      // positive = customer owes the lounge
  charged: number;
  paid: number;
  lastActivity: number | null;
  openLines: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export const newId = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export class CustomerService {
  /** Everything the tab screen needs, biggest debt first. */
  public static buildTabs(customers: Customer[], entries: CustomerEntry[]): CustomerTab[] {
    return customers
      .map((customer) => {
        const mine = entries.filter((e) => e.customerId === customer.id);
        const charged = round2(mine.filter((e) => e.kind === 'charge').reduce((s, e) => s + e.amount, 0));
        const paid = round2(mine.filter((e) => e.kind === 'payment').reduce((s, e) => s + e.amount, 0));
        const last = mine.reduce((max, e) => (e.ts > max ? e.ts : max), 0);
        return {
          customer,
          charged,
          paid,
          balance: round2(charged - paid),
          lastActivity: last || null,
          openLines: mine.filter((e) => e.kind === 'charge').length
        };
      })
      .sort((a, b) => b.balance - a.balance || (b.lastActivity || 0) - (a.lastActivity || 0));
  }

  public static totalOutstanding(tabs: CustomerTab[]): number {
    return round2(tabs.reduce((s, t) => s + Math.max(0, t.balance), 0));
  }

  public static async create(name: string, phone?: string): Promise<Customer> {
    if (!name.trim()) throw new Error('Customer name is required');
    const customer: Customer = {
      id: newId('cust'),
      name: name.trim(),
      phone: phone?.trim() || undefined,
      createdAt: Date.now()
    };
    await CustomerRepository.save(customer);
    return customer;
  }

  public static async deleteIfUnused(customerId: string): Promise<void> {
    await atomic(['customers','customer_ledger'], async tx => {
      const entries = await request<CustomerEntry[]>(tx.objectStore('customer_ledger').getAll());
      if (entries.some(e=>e.customerId===customerId)) throw new Error('Cannot delete customer with transaction history');
      await request(tx.objectStore('customers').delete(customerId));
    });
  }

  public static async addCharge(customerId: string, amount: number, description: string, receiptNumber?: string): Promise<CustomerEntry> {
    const entry: CustomerEntry = {
      id: newId('tab'),
      customerId,
      ts: Date.now(),
      kind: 'charge',
      amount: round2(amount),
      description,
      receiptNumber
    };
    await CustomerRepository.saveEntry(entry);
    return entry;
  }

  public static async addPayment(customerId: string, amount: number, description: string): Promise<CustomerEntry> {
    if (!Number.isFinite(amount) || amount <= 0 || round2(amount) <= 0) throw new Error('Invalid payment amount');
    const entry: CustomerEntry = {
      id: newId('pay'),
      customerId,
      ts: Date.now(),
      kind: 'payment',
      amount: round2(amount),
      description
    };
    await atomic(['customers','customer_ledger'], async tx => {
      if (!await request(tx.objectStore('customers').get(customerId))) throw new Error('Customer not found');
      const entries = await request<CustomerEntry[]>(tx.objectStore('customer_ledger').getAll());
      const balance = round2(entries.filter(e=>e.customerId===customerId).reduce((sum,e)=>sum+(e.kind==='charge'?e.amount:-e.amount),0));
      if (entry.amount > balance) throw new Error('Payment exceeds outstanding balance');
      await request(tx.objectStore('customer_ledger').add(entry));
    });
    return entry;
  }
}
