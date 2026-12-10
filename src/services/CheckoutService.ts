import { atomic, request } from '../db/atomic';
import { SessionService } from './SessionService';
import { getCurrentRole } from '../context/RoleContext';
import type { Room, Session, Receipt, DiscountType, PaymentMethod, CustomerEntry, Customer, AuditLog } from '../types';
export class CheckoutService {
  static async complete(sessionId: string, roomId: string, discountValue: number, discountType: DiscountType, paymentMethod: PaymentMethod, notes?: string, customerId?: string): Promise<Receipt> {
    return atomic(['sessions','rooms','receipts','customers','customer_ledger','audit_logs'], async tx => {
      const sessions = tx.objectStore('sessions'), rooms = tx.objectStore('rooms'), receipts = tx.objectStore('receipts');
      const session = await request<Session | undefined>(sessions.get(sessionId));
      if (!session || session.roomId !== roomId) throw new Error('Session not found');
      const existing = (await request<Receipt[]>(receipts.getAll())).find(r => r.sessionId === sessionId);
      if (existing) {
        if (session.status !== 'completed') throw new Error('Existing receipt with unfinished session; manager reconciliation required');
        return existing; // retries must not create a second payment
      }
      if (session.status === 'completed') throw new Error('Session already completed');
      const room = await request<Room | undefined>(rooms.get(roomId));
      if (!room) throw new Error('Room not found');
      if (!['cash','card','wallet','tab'].includes(paymentMethod)) throw new Error('Invalid payment method');
      if (!['fixed','percentage'].includes(discountType)) throw new Error('INVALID_DISCOUNT');
      if (paymentMethod === 'tab') {
        if (!customerId || !await request<Customer | undefined>(tx.objectStore('customers').get(customerId))) throw new Error('Select an existing customer');
      }
      const now = Date.now();
      const charges = SessionService.calculateCharges({...session, discountValue: 0}, now);
      const subtotal = charges.roomCharges + charges.itemCharges;
      SessionService.enforceDiscountCap(subtotal, discountValue, discountType);
      const discountAmount = Number(Math.min(subtotal, discountType === 'percentage' ? subtotal * discountValue / 100 : discountValue).toFixed(2));
      const total = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
      const prefix = 'LL-' + new Date(now).getFullYear() + '-';
      const numbers = (await request<Receipt[]>(receipts.getAll())).filter(r => r.receiptNumber.startsWith(prefix)).map(r => Number(r.receiptNumber.slice(prefix.length))).filter(Number.isSafeInteger);
      const receiptNumber = prefix + String(numbers.reduce((max,n)=>Math.max(max,n),0) + 1).padStart(6,'0');
      const receipt: Receipt = { kind:'session', playMode:session.playMode, receiptNumber, sessionId, roomName: room.name, customerName: session.customerName, startTime: session.startTime, endTime: now, duration: charges.elapsedSeconds, roomCharges: charges.roomCharges, itemCharges: charges.itemCharges, items: session.items, discountValue, discountType, discountAmount: Math.round(discountAmount * 100) / 100, total, paymentMethod, notes: notes || session.notes, timestamp: now };
      await request(receipts.add(receipt));
      if (paymentMethod === 'tab' && customerId) {
        const entry: CustomerEntry = {id: 'charge-' + receiptNumber, customerId, ts: now, kind: 'charge', amount: total, description: 'Receipt ' + receiptNumber, receiptNumber};
        await request(tx.objectStore('customer_ledger').add(entry));
      }
      await request(sessions.put({...session, status:'completed', endTime:now, duration:charges.elapsedSeconds, discountValue, discountType, grandTotal:total, lastUpdated:now, notes:receipt.notes}));
      await request(rooms.put({...room, status:'Available'}));
      const log: AuditLog = {id:'checkout-'+receiptNumber, timestamp:now, employeeRole:getCurrentRole(), action:'End Session', details:'Completed '+room.name+' · '+receiptNumber+' · '+paymentMethod+' · EGP '+total};
      await request(tx.objectStore('audit_logs').add(log));
      return receipt;
    });
  }
}
