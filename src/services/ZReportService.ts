import { Receipt, CustomerEntry } from '../types';
import { money } from '../utils/money';

export interface ZTopItem {
  name: string;
  quantity: number;
  revenue: number;
}

export interface ZReport {
  dayStart: number;
  dayEnd: number;
  label: string;
  openingCash: number;
  cash: number;
  card: number;
  wallet: number;
  tab: number;
  totalSales: number;
  roomSales: number;
  itemSales: number;
  discounts: number;
  receiptsCount: number;
  sessionCount: number;
  hoursSold: number;
  averageTicket: number;
  expectedCash: number;
  customerCollections: number;
  grossMargin: number;
  topItems: ZTopItem[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Day boundaries in the device's own timezone: the counter's day, not UTC's. */
export const dayBounds = (d: Date = new Date()) => {
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
  return { start, end };
};

export const buildZReport = (receipts: Receipt[], openingCash: number, day: Date = new Date(), entries:CustomerEntry[] = [], shiftStart?:number): ZReport => {
  const bounds = dayBounds(day);
  const start=shiftStart??bounds.start, end=shiftStart===undefined?bounds.end:day.getTime()+1;
  const today = receipts.filter((r) => r.timestamp >= start && r.timestamp < end);

  let cash = 0, card = 0, wallet = 0, tab = 0;
  let roomSales = 0, itemSales = 0, discounts = 0, seconds = 0;

  for (const r of today) {
    if (r.paymentMethod === 'cash') cash += r.total;
    else if (r.paymentMethod === 'card') card += r.total;
    else if (r.paymentMethod === 'wallet') wallet += r.total;
    else if (r.paymentMethod === 'tab') tab += r.total;
    roomSales += r.roomCharges;
    itemSales += r.itemCharges;
    discounts += r.discountAmount || 0;
    seconds += r.duration || 0;
  }

  const itemMap = new Map<string, ZTopItem>();
  for (const r of today) {
    for (const item of r.items || []) {
      const key = item.itemId || item.nameEnglish;
      const prev = itemMap.get(key);
      const revenue = item.quantity * item.sellingPrice;
      if (prev) {
        prev.quantity += item.quantity;
        prev.revenue = round2(prev.revenue + revenue);
      } else {
        itemMap.set(key, { name: item.nameArabic || item.nameEnglish, quantity: item.quantity, revenue: round2(revenue) });
      }
    }
  }

  const totalSales = round2(cash + card + wallet + tab);
  const customerCollections=round2(entries.filter(e=>e.kind==='payment'&&e.ts>=start&&e.ts<end).reduce((sum,e)=>sum+e.amount,0));
  const grossMargin=round2(totalSales-today.reduce((sum,r)=>sum+r.items.reduce((cost,i)=>cost+i.quantity*i.costPrice,0),0));
  const expectedCash = round2(openingCash + cash + customerCollections);

  return {
    dayStart: start,
    dayEnd: end,
    label: new Date(start).toLocaleDateString('ar-EG-u-nu-latn', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    openingCash: round2(openingCash),
    cash: round2(cash),
    card: round2(card),
    wallet: round2(wallet),
    tab: round2(tab),
    totalSales,
    roomSales: round2(roomSales),
    itemSales: round2(itemSales),
    discounts: round2(discounts),
    receiptsCount: today.length,
    sessionCount: today.filter(r=>r.kind!=='counter').length,
    customerCollections,
    grossMargin,
    hoursSold: round2(seconds / 3600),
    averageTicket: today.length ? round2(totalSales / today.length) : 0,
    expectedCash,
    topItems: [...itemMap.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 8)
  };
};

/** Plain text version, so the owner can keep or send the day's numbers. */
export const zReportToText = (z: ZReport, businessName: string): string => {
  const line = '-'.repeat(34);
  const rows: string[] = [
    businessName,
    'تقرير نهاية اليوم (Z)',
    z.label,
    line,
    `رصيد افتتاحي: ${money(z.openingCash)}`,
    `إجمالي المبيعات: ${money(z.totalSales)}`,
    line,
    `كاش: ${money(z.cash)}`,
    `بطاقة: ${money(z.card)}`,
    `محفظة: ${money(z.wallet)}`,
    `آجل: ${money(z.tab)}`,
    line,
    `إيجار غرف: ${money(z.roomSales)}`,
    `مشروبات وأصناف: ${money(z.itemSales)}`,
    `خصومات: ${money(z.discounts)}`,
    line,
    `عدد الجلسات: ${z.sessionCount}`,
    `ساعات مبيعة: ${z.hoursSold}`,
    `متوسط الفاتورة: ${money(z.averageTicket)}`,
    `تحصيل ديون نقداً: ${money(z.customerCollections)}`,
    `المبيعات بعد تكلفة الأصناف: ${money(z.grossMargin)}`,
    `النقدية المتوقعة: ${money(z.expectedCash)}`,
    line,
    'أكثر الأصناف:',
    ...(z.topItems.length ? z.topItems.map((i) => `${i.name} ×${i.quantity} = ${money(i.revenue)}`) : ['لا يوجد']),
    line
  ];
  return rows.join('\n');
};
