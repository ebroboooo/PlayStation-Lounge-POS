import type { POSDatabase } from '../types';
type Data = POSDatabase & {shift?: string|null};
type Obj = Record<string, unknown>;
const obj=(x:unknown):x is Obj=>!!x&&typeof x==='object'&&!Array.isArray(x);
const str=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const num=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const int=(x:unknown):x is number=>num(x)&&Number.isSafeInteger(x);
const one=(x:unknown,values:string[])=>typeof x==='string'&&values.includes(x);
function requireValid(x:unknown,label:string):asserts x {if(!x)throw new Error('Invalid backup: '+label);}
const items=(x:unknown)=>Array.isArray(x)&&x.every(v=>obj(v)&&str(v.itemId)&&typeof v.nameEnglish==='string'&&typeof v.nameArabic==='string'&&int(v.quantity)&&v.quantity>0&&num(v.sellingPrice)&&num(v.costPrice));
export function validateBackup(raw:unknown):Data{
  requireValid(obj(raw),'root');
  const settings=raw.settings;
  requireValid(obj(settings)&&str(settings.businessName)&&str(settings.currency)&&typeof settings.receiptFooter==='string'&&one(settings.language,['en','ar'])&&one(settings.printWidth,['58mm','80mm'])&&obj(settings.statusColors),'settings');
  if(raw.format!==undefined)requireValid(raw.format===1||raw.format===2,'unsupported format');
  const validators:Record<string,(v:Obj)=>boolean>={
    rooms:v=>str(v.id)&&str(v.name)&&one(v.category,['PS5','PS4','VIP','Standard'])&&one(v.status,['Available','Active','Paused','Maintenance'])&&num(v.hourlyRate)&&(v.multiplayerRate===undefined||num(v.multiplayerRate)),
    sessions:v=>str(v.id)&&str(v.roomId)&&num(v.startTime)&&num(v.duration)&&num(v.hourlyRateAtStart)&&num(v.totalPausedDuration)&&num(v.discountValue)&&one(v.discountType,['fixed','percentage'])&&one(v.status,['active','paused','completed'])&&items(v.items)&&(v.limitMinutes===undefined||num(v.limitMinutes))&&(v.status!=='paused'||num(v.pauseStart)),
    inventory:v=>str(v.id)&&typeof v.nameEnglish==='string'&&typeof v.nameArabic==='string'&&num(v.costPrice)&&num(v.sellingPrice)&&int(v.stockQuantity)&&num(v.lowStockThreshold)&&one(v.category,['Snacks','Bar','Hot Drinks','Cold Drinks']),
    receipts:v=>str(v.receiptNumber)&&num(v.timestamp)&&num(v.duration)&&num(v.roomCharges)&&num(v.itemCharges)&&num(v.discountAmount)&&num(v.total)&&items(v.items)&&one(v.paymentMethod,['cash','card','wallet','tab']),
    auditLogs:v=>str(v.id)&&num(v.timestamp)&&one(v.employeeRole,['admin','cashier'])&&str(v.action)&&typeof v.details==='string',
    customers:v=>str(v.id)&&str(v.name)&&num(v.createdAt),
    customerLedger:v=>str(v.id)&&str(v.customerId)&&num(v.ts)&&one(v.kind,['charge','payment'])&&num(v.amount)&&typeof v.description==='string'
  };
  for(const [key,check] of Object.entries(validators)){
    const value=raw[key]??(['customers','customerLedger'].includes(key)?[]:undefined);
    requireValid(Array.isArray(value),key);const seen=new Set<string>();
    for(const row of value){requireValid(obj(row)&&check(row),key+' record');const id=String(key==='receipts'?row.receiptNumber:row.id);requireValid(!seen.has(id),key+' duplicate ID');seen.add(id);}
    raw[key]=value;
  }
  const data=raw as unknown as Data;
  const active=new Set<string>();
  for(const session of data.sessions.filter(s=>s.status!=='completed')){requireValid(!active.has(session.roomId),'duplicate active room');active.add(session.roomId);requireValid(data.rooms.some(r=>r.id===session.roomId&&r.status===(session.status==='paused'?'Paused':'Active')),'active room mismatch');}
  for(const room of data.rooms.filter(r=>r.status==='Active'||r.status==='Paused'))requireValid(active.has(room.id),'room without active session');
  for(const entry of data.customerLedger)requireValid(data.customers.some(c=>c.id===entry.customerId),'missing customer');
  if(data.shift){requireValid(typeof data.shift==='string','shift');const shift=JSON.parse(data.shift);requireValid(obj(shift)&&shift.isOpen===true&&num(shift.openTime)&&num(shift.openingCash),'shift values');}
  return data;
}
