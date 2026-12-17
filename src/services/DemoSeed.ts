import { IndexedDBManager } from '../db/db';
import { InventoryRepository } from '../repositories/InventoryRepository';
import { RoomRepository } from '../repositories/RoomRepository';
import { ReceiptRepository } from '../repositories/ReceiptRepository';
import { SessionRepository } from '../repositories/SessionRepository';
import { SessionService } from './SessionService';
import { PaymentMethod, Receipt, SessionItem } from '../types';
import { CustomerService } from './CustomerService';
import { isDemoBuild } from '../utils/demo';

const SEED_FLAG = 'demo_seed_v4';

// A demo that lives forever goes stale: the trial sends every visitor back after ten
// minutes, so the next visit lands on sessions started days ago and shows impossible
// timers. Seed again once the data is old enough, once the browser holds no rooms, or
// once a session has been "running" for longer than any real shift.
const SEED_MAX_AGE_MS = 30 * 60 * 1000;
const STALE_SESSION_MS = 12 * 60 * 60 * 1000;

async function seedIsStale(): Promise<boolean> {
  const seededAt = Number(localStorage.getItem(SEED_FLAG) || 0);
  if (!Number.isFinite(seededAt) || seededAt <= 0) return true;
  if (Date.now() - seededAt > SEED_MAX_AGE_MS) return true;
  if ((await RoomRepository.getAll()).length === 0) return true;
  const sessions = await SessionRepository.getAll();
  return sessions.some((s) => s.status !== 'completed' && Date.now() - s.startTime > STALE_SESSION_MS);
}

// Small deterministic random generator so the demo always looks the same
const makeRandom = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const CUSTOMERS = ['أحمد', 'محمد', 'عمر', 'يوسف', 'كريم', 'مصطفى', 'محمود', 'حسن', 'علي', 'إبراهيم', 'طارق', 'ياسين'];

/** Wipes the browser's demo data and seeds it again, so every visitor starts clean. */
export async function resetDemoData(): Promise<void> {
  // Seeding empties nine stores. Outside a demo build it must never run, whatever
  // screen calls it, so this is checked here as well as at every call site.
  if (!isDemoBuild()) return;
  localStorage.removeItem(SEED_FLAG);
  await seedDemoData();
}

let pending: Promise<void> | null = null;
export function seedDemoData(): Promise<void> {
  if(!pending) pending=prepareDemo().finally(()=>{pending=null;});
  return pending;
}
async function prepareDemo(): Promise<void> {
  if (!isDemoBuild()) return;
  if (!(await seedIsStale())) return;

  // Start from a clean slate so old saved demo data cannot clash
  for (const store of ['settings', 'rooms', 'sessions', 'inventory', 'receipts', 'audit_logs', 'backups', 'customers', 'customer_ledger']) {
    await IndexedDBManager.clear(store);
  }
  await IndexedDBManager.initializeSeedData();

  const rand = makeRandom(20261204);
  const rooms = await RoomRepository.getAll();
  const inventory = await InventoryRepository.getAll();
  const now = Date.now();
  const minute = 60000;
  const year = new Date().getFullYear();

  // Past receipts: busy lounge over the last two weeks
  const receipts: Receipt[] = [];
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const minutesSinceMidnight = Math.floor((now - startOfToday.getTime()) / minute);

  const addReceipt = (endTs: number) => {
    const room = rooms[Math.floor(rand() * rooms.length)];
    const durationMin = 30 + Math.floor(rand() * 11) * 15; // 30 to 180 min
    const hours = durationMin / 60;
    const roomCharges = Number((hours * room.hourlyRate).toFixed(2));
    const items: SessionItem[] = [];
    const itemCount = Math.floor(rand() * 4); // 0 to 3 different items
    const pool = [...inventory].sort(() => rand() - 0.5).slice(0, itemCount);
    for (const inv of pool) {
      items.push({
        itemId: inv.id,
        nameEnglish: inv.nameEnglish,
        nameArabic: inv.nameArabic,
        quantity: 1 + Math.floor(rand() * 3),
        sellingPrice: inv.sellingPrice,
        costPrice: inv.costPrice
      });
    }
    const itemCharges = items.reduce((s, i) => s + i.quantity * i.sellingPrice, 0);
    const hasDiscount = rand() < 0.12;
    const discountAmount = hasDiscount ? 10 : 0;
    const total = Math.max(0, roomCharges + itemCharges - discountAmount);
    const p = rand();
    const paymentMethod: PaymentMethod = p < 0.62 ? 'cash' : p < 0.9 ? 'wallet' : 'card';
    receipts.push({
      receiptNumber: '',
      roomName: room.name,
      customerName: CUSTOMERS[Math.floor(rand() * CUSTOMERS.length)],
      startTime: endTs - durationMin * minute,
      endTime: endTs,
      duration: durationMin * 60,
      roomCharges,
      itemCharges: Number(itemCharges.toFixed(2)),
      items,
      discountValue: discountAmount,
      discountType: 'fixed',
      discountAmount,
      total: Number(total.toFixed(2)),
      paymentMethod,
      timestamp: endTs
    });
  };

  // Today: sessions that already finished before now
  const todayCount = 11;
  const spread = Math.max(60, Math.min(minutesSinceMidnight - 10, 9 * 60));
  for (let i = 0; i < todayCount; i++) {
    addReceipt(now - (25 + Math.floor((i / todayCount) * (spread - 25))) * minute);
  }
  // Previous days
  for (let d = 1; d <= 14; d++) {
    const dayStart = startOfToday.getTime() - d * 86400000;
    const monthStart = new Date(startOfToday.getFullYear(), startOfToday.getMonth(), 1).getTime();
    // Keep the weekly total above the monthly one when the week spills into last month
    const dayCount = dayStart < monthStart ? (d <= 6 ? 2 : 14) : 12 + Math.floor(rand() * 8);
    for (let i = 0; i < dayCount; i++) {
      const base = startOfToday.getTime() - (d - 1) * 86400000;
      addReceipt(base - (60 + Math.floor(rand() * 10 * 60)) * minute);
    }
  }
  receipts.sort((a, b) => a.timestamp - b.timestamp);
  receipts.forEach((r, i) => {
    r.receiptNumber = `LL-${year}-${String(i + 1).padStart(6, '0')}`;
  });
  // One transaction rather than hundreds of separate durable commits on mobile Safari.
  const db=await IndexedDBManager.getDB();
  await new Promise<void>((resolve,reject)=>{const tx=db.transaction('receipts','readwrite');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??new Error('Demo receipt transaction aborted'));const store=tx.objectStore('receipts');for(const r of receipts)store.put(r);});

  // Live sessions
  const live: { room: string; who: string; mins: number; limit?: number; items: [string, number][] }[] = [
    { room: 'room-1', who: 'أحمد', mins: 95, items: [['inv-1', 2], ['inv-5', 1]] },
    { room: 'room-2', who: 'عمر', mins: 48, items: [['inv-3', 1]] },
    { room: 'room-3', who: 'يوسف', mins: 38, limit: 60, items: [['inv-2', 2]] },
    { room: 'room-5', who: 'كريم', mins: 130, items: [['inv-2', 3], ['inv-6', 2], ['inv-1', 2]] },
    { room: 'room-7', who: 'مصطفى', mins: 52, limit: 120, items: [['inv-4', 2], ['inv-5', 2]] }
  ];
  for (const l of live) {
    if (!rooms.some((r) => r.id === l.room)) continue;
    try {
      const s = await SessionService.startSession(l.room, l.who, l.limit, 'admin');
      for (const [iid, q] of l.items) await SessionService.addSessionItem(s.id, iid, q, 'admin');
      const saved = await SessionRepository.getById(s.id);
      if (saved) await SessionRepository.save({ ...saved, startTime: now - l.mins * minute });
    } catch (err) {
      console.error('Demo session failed', err);
    }
  }

  // Customer tabs: a few regulars with money still owed
  const tabs: { name: string; phone: string; charge: number; paid: number; note: string }[] = [
    { name: 'عم صابر', phone: '01001234567', charge: 240, paid: 100, note: 'غرفة 3 + مشروبات' },
    { name: 'محمد الشاب', phone: '01122334455', charge: 145, paid: 0, note: 'غرفة 1 ساعتين' },
    { name: 'أحمد جيمنج', phone: '01233445566', charge: 320, paid: 200, note: 'غرفة 5 + سفن أب' },
    { name: 'حسن', phone: '', charge: 60, paid: 0, note: 'شاي وشيبس' },
    { name: 'كريم VIP', phone: '01099887766', charge: 480, paid: 480, note: 'فاتورة قاعة كبار الشخصيات' }
  ];
  for (const tab of tabs) {
    try {
      const customer = await CustomerService.create(tab.name, tab.phone || undefined);
      await CustomerService.addCharge(customer.id, tab.charge, tab.note);
      if (tab.paid > 0) await CustomerService.addPayment(customer.id, tab.paid, 'دفعة');
    } catch (err) {
      console.error('Demo customer failed', err);
    }
  }

  // Shift already open since the morning
  const openTime = Math.max(startOfToday.getTime() + 10 * 3600000, now - 9 * 3600000);
  localStorage.setItem('v30_pos_shift', JSON.stringify({ isOpen: true, openingCash: 500, openTime: Math.min(openTime, now - 60 * minute) }));
  localStorage.setItem(SEED_FLAG, String(Date.now()));
}
