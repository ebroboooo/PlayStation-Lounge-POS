import { Customer, CustomerEntry } from '../types';
import { CustomerRepository } from '../repositories/CustomerRepository';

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
    const customer: Customer = {
      id: newId('cust'),
      name: name.trim(),
      phone: phone?.trim() || undefined,
      createdAt: Date.now()
    };
    await CustomerRepository.save(customer);
    return customer;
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
    const entry: CustomerEntry = {
      id: newId('pay'),
      customerId,
      ts: Date.now(),
      kind: 'payment',
      amount: round2(amount),
      description
    };
    await CustomerRepository.saveEntry(entry);
    return entry;
  }
}
