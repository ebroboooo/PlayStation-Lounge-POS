import { atomic, request } from '../db/atomic';
import { getCurrentRole } from '../context/RoleContext';
import type { Receipt, InventoryItem, SessionItem, AuditLog } from '../types';
export type SaleLine = {itemId:string; quantity:number; unitPrice:number};
export type CounterPayment = 'cash'|'card'|'wallet';
export class CounterSaleService {
  static async sell(operationId:string, lines:SaleLine[], payment:CounterPayment):Promise<Receipt>{
    if (!operationId || !lines.length || !['cash','card','wallet'].includes(payment)) throw new Error('Invalid sale');
    if (new Set(lines.map(l=>l.itemId)).size!==lines.length || lines.some(l=>!Number.isSafeInteger(l.quantity)||l.quantity<=0||!Number.isFinite(l.unitPrice)||l.unitPrice<0)) throw new Error('Invalid sale items');
    return atomic(['receipts','inventory','audit_logs'],async tx=>{
      const receipts=tx.objectStore('receipts'), inventory=tx.objectStore('inventory');
      const all=await request<Receipt[]>(receipts.getAll());
      const existing=all.find(r=>r.operationId===operationId);
      if(existing) {
        if(existing.kind!=='counter'||existing.paymentMethod!==payment||existing.items.length!==lines.length||lines.some(l=>!existing.items.some(i=>i.itemId===l.itemId&&i.quantity===l.quantity&&i.sellingPrice===l.unitPrice)))throw new Error('Sale reference already used');
        return existing;
      }
      const items:SessionItem[]=[];
      for(const l of lines){
        const item=await request<InventoryItem|undefined>(inventory.get(l.itemId));
        if(!item||!Number.isSafeInteger(item.stockQuantity)||item.stockQuantity<l.quantity)throw new Error('Insufficient stock: '+l.itemId);
        if(item.sellingPrice!==l.unitPrice||!Number.isFinite(item.costPrice)||item.costPrice<0)throw new Error('Price changed; review the cart');
        items.push({itemId:item.id,nameEnglish:item.nameEnglish,nameArabic:item.nameArabic,quantity:l.quantity,sellingPrice:item.sellingPrice,costPrice:item.costPrice});
        await request(inventory.put({...item,stockQuantity:item.stockQuantity-l.quantity}));
      }
      const now=Date.now(),prefix='LL-'+new Date(now).getFullYear()+'-';
      const next=all.filter(r=>r.receiptNumber.startsWith(prefix)).map(r=>Number(r.receiptNumber.slice(prefix.length))).filter(Number.isSafeInteger).reduce((max,n)=>Math.max(max,n),0)+1;
      const receiptNumber=prefix+String(next).padStart(6,'0');
      const total=Number(items.reduce((sum,i)=>sum+i.quantity*i.sellingPrice,0).toFixed(2));
      const receipt:Receipt={kind:'counter',operationId,receiptNumber,roomName:'Counter sale / بيع مباشر',startTime:now,endTime:now,duration:0,roomCharges:0,itemCharges:total,items,discountValue:0,discountType:'fixed',discountAmount:0,total,paymentMethod:payment,timestamp:now};
      await request(receipts.add(receipt));
      const log:AuditLog={id:'sale-'+receiptNumber,timestamp:now,employeeRole:getCurrentRole(),action:'Counter Sale',details:receiptNumber+' · EGP '+total+' · '+payment};
      await request(tx.objectStore('audit_logs').add(log));
      return receipt;
    });
  }
}
