import { getCurrentRole } from '../context/RoleContext';
import { Session, DiscountType, Room, InventoryItem, AuditLog } from '../types';
import { atomic, request } from '../db/atomic';
import { SessionRepository } from '../repositories/SessionRepository';
import { RoomRepository } from '../repositories/RoomRepository';
import { InventoryRepository } from '../repositories/InventoryRepository';
import { AuditLogRepository } from '../repositories/AuditLogRepository';

export interface ExtendedSessionInfo extends Session {
  elapsedSeconds: number;
  roomCharges: number;
  itemCharges: number;
  discountAmount: number;
  calculatedGrandTotal: number;
}

export class SessionService {
  /**
   * Helper to compute session charges in real-time
   */
  public static calculateCharges(session: Session, currentTime = Date.now()): {
    elapsedSeconds: number;
    roomCharges: number;
    itemCharges: number;
    discountAmount: number;
    grandTotal: number;
  } {
    let elapsedSeconds = session.duration;
    
    if (session.status === 'active') {
      const totalElapsedSec = Math.max(0, Math.floor((currentTime - session.startTime) / 1000));
      elapsedSeconds = Math.max(0, totalElapsedSec - session.totalPausedDuration);
    } else if (session.status === 'paused' && session.pauseStart) {
      const totalElapsedSec = Math.max(0, Math.floor((session.pauseStart - session.startTime) / 1000));
      elapsedSeconds = Math.max(0, totalElapsedSec - session.totalPausedDuration);
    }

    // Room charges calculation
    let roomCharges = 0;
    if (session.hourlyRateAtStart > 0) {
      if (session.limitMinutes && session.limitMinutes > 0) {
        // Limited session charges based on the allocated limit
        roomCharges = (session.limitMinutes / 60) * session.hourlyRateAtStart;
      } else {
        // Open session charges pro-rated per second
        roomCharges = (elapsedSeconds / 3600) * session.hourlyRateAtStart;
      }
    }

    // Item charges
    const itemCharges = session.items.reduce((sum, item) => sum + (item.quantity * item.sellingPrice), 0);

    // Discount charges
    let discountAmount = 0;
    if (session.discountType === 'percentage') {
      discountAmount = (roomCharges + itemCharges) * (session.discountValue / 100);
    } else {
      discountAmount = session.discountValue;
    }

    roomCharges = Number(roomCharges.toFixed(2));
    itemCharges = Number(itemCharges.toFixed(2));
    // Calculate discounts against the same rounded line totals that appear on the receipt.
    discountAmount = Math.min(roomCharges + itemCharges, Math.max(0, session.discountType === 'percentage' ? (roomCharges + itemCharges) * session.discountValue / 100 : session.discountValue));
    discountAmount = Number(discountAmount.toFixed(2));
    const grandTotal = Math.max(0, roomCharges + itemCharges - discountAmount);

    return {
      elapsedSeconds,
      roomCharges: Number(roomCharges.toFixed(2)),
      itemCharges: Number(itemCharges.toFixed(2)),
      discountAmount: Number(discountAmount.toFixed(2)),
      grandTotal: Number(grandTotal.toFixed(2))
    };
  }

  // Check and extend a session with limit checking if it reaches the limit
  public static getLimitMinutes(session: Session): number | undefined {
    return session.limitMinutes;
  }

  private static async log(tx: IDBTransaction, role: 'admin'|'cashier', action: string, details: string) {
    const entry: AuditLog = { id: crypto.randomUUID(), timestamp: Date.now(), employeeRole: role, action, details };
    await request(tx.objectStore('audit_logs').add(entry));
  }
  private static async current(tx: IDBTransaction, id: string): Promise<Session> {
    const session = await request<Session | undefined>(tx.objectStore('sessions').get(id));
    if (!session || session.status === 'completed') throw new Error('No active session');
    return session;
  }
  private static validateQuantity(q: number) {
    if (!Number.isSafeInteger(q) || q <= 0) throw new Error('Invalid item quantity');
  }
  public static async startSession(roomId: string, customerName?: string, limitMinutes?: number, role: 'admin'|'cashier' = 'cashier', playMode: 'single'|'multi' = 'single'): Promise<Session> {
    if (!['single','multi'].includes(playMode)) throw new Error('Invalid play mode');
    if (limitMinutes !== undefined && (!Number.isFinite(limitMinutes) || limitMinutes <= 0)) throw new Error('Invalid time limit');
    return atomic(['rooms','sessions','audit_logs'], async tx => {
      const rooms = tx.objectStore('rooms'), sessions = tx.objectStore('sessions');
      const room = await request<Room | undefined>(rooms.get(roomId));
      if (!room || room.status !== 'Available') throw new Error('Room unavailable');
      const hourlyRate = playMode === 'multi' ? room.multiplayerRate : room.hourlyRate;
      if (hourlyRate === undefined || !Number.isFinite(hourlyRate) || hourlyRate < 0) throw new Error('Invalid or unconfigured room rate');
      if ((await request<Session[]>(sessions.getAll())).some(s=>s.roomId===roomId && s.status!=='completed')) throw new Error('Room already has an active session');
      const now=Date.now();
      const session: Session = {id:crypto.randomUUID(), roomId, startTime:now, endTime:null, duration:0, customerName:customerName||'', notes:'', hourlyRateAtStart:hourlyRate, playMode, items:[], discountValue:0, discountType:'fixed', grandTotal:0, status:'active', pauseStart:null, totalPausedDuration:0, lastUpdated:now, limitMinutes};
      await request(sessions.add(session));
      await request(rooms.put({...room,status:'Active'}));
      await this.log(tx,role,'Start Session',room.name);
      return session;
    });
  }
  private static async changePause(id: string, pause: boolean, role: 'admin'|'cashier'): Promise<Session> {
    return atomic(['sessions','rooms','audit_logs'],async tx=>{
      const session=await this.current(tx,id), rooms=tx.objectStore('rooms');
      const room=await request<Room|undefined>(rooms.get(session.roomId));
      if(!room)throw new Error('Room not found');
      const now=Date.now();
      if(pause){if(session.status!=='active')throw new Error('Session is not active');session.duration=this.calculateCharges(session,now).elapsedSeconds;session.status='paused';session.pauseStart=now;}
      else{if(session.status!=='paused'||session.pauseStart===null)throw new Error('Session is not paused');session.totalPausedDuration+=Math.max(0,Math.floor((now-session.pauseStart)/1000));session.status='active';session.pauseStart=null;}
      session.lastUpdated=now;
      await request(tx.objectStore('sessions').put(session));await request(rooms.put({...room,status:pause?'Paused':'Active'}));await this.log(tx,role,pause?'Pause Session':'Resume Session',room.name);return session;
    });
  }
  public static pauseSession(id:string,role:'admin'|'cashier'='cashier'){return this.changePause(id,true,role);}
  public static resumeSession(id:string,role:'admin'|'cashier'='cashier'){return this.changePause(id,false,role);}
  private static async changeItem(id:string,itemId:string,quantity:number,remove:boolean,role:'admin'|'cashier'):Promise<Session>{
    this.validateQuantity(quantity);
    return atomic(['sessions','inventory','audit_logs'],async tx=>{
      const session=await this.current(tx,id), stock=tx.objectStore('inventory');
      const item=await request<InventoryItem|undefined>(stock.get(itemId));
      const index=session.items.findIndex(i=>i.itemId===itemId);
      if(remove){
        if(index<0||session.items[index].quantity<quantity)throw new Error('Cannot remove more than existing quantity');
        if(item){item.stockQuantity+=quantity;await request(stock.put(item));}
        session.items[index].quantity-=quantity;if(session.items[index].quantity===0)session.items.splice(index,1);
      }else{
        if(!item||!Number.isSafeInteger(item.stockQuantity)||item.stockQuantity<quantity)throw new Error('Insufficient stock');
        if(!Number.isFinite(item.sellingPrice)||item.sellingPrice<0)throw new Error('Invalid selling price');
        item.stockQuantity-=quantity;await request(stock.put(item));
        if(index>=0)session.items[index].quantity+=quantity;
        else session.items.push({itemId,nameEnglish:item.nameEnglish,nameArabic:item.nameArabic,quantity,sellingPrice:item.sellingPrice,costPrice:item.costPrice});
      }
      session.lastUpdated=Date.now();session.grandTotal=this.calculateCharges(session).grandTotal;
      await request(tx.objectStore('sessions').put(session));await this.log(tx,role,remove?'Remove Item':'Add Item',quantity+' × '+itemId+' · '+session.roomId);return session;
    });
  }
  public static addSessionItem(id:string,itemId:string,q:number,role:'admin'|'cashier'='cashier'){return this.changeItem(id,itemId,q,false,role);}
  public static removeSessionItem(id:string,itemId:string,q:number,role:'admin'|'cashier'='cashier'){return this.changeItem(id,itemId,q,true,role);}
  public static readonly CASHIER_MAX_DISCOUNT_PERCENT=10;
  public static enforceDiscountCap(subtotal:number,value:number,type:DiscountType):void{
    if(!Number.isFinite(subtotal)||subtotal<0||!Number.isFinite(value)||value<0||!['fixed','percentage'].includes(type)||type==='percentage'&&value>100||type==='fixed'&&value>subtotal)throw new Error('INVALID_DISCOUNT');
    if(getCurrentRole()!=='admin'&&(type==='percentage'?subtotal*value/100:value)>subtotal*this.CASHIER_MAX_DISCOUNT_PERCENT/100+0.01)throw new Error('DISCOUNT_CAP');
  }
  public static async updateSessionDiscounts(id:string,value:number,type:DiscountType,role:'admin'|'cashier'='cashier'):Promise<Session>{
    return atomic(['sessions','audit_logs'],async tx=>{const session=await this.current(tx,id);const base=this.calculateCharges({...session,discountValue:0});this.enforceDiscountCap(base.roomCharges+base.itemCharges,value,type);Object.assign(session,{discountValue:value,discountType:type,lastUpdated:Date.now()});session.grandTotal=this.calculateCharges(session).grandTotal;await request(tx.objectStore('sessions').put(session));await this.log(tx,role,'Add Discount',String(value));return session;});
  }
  public static async updateSessionNotes(id:string,notes:string):Promise<Session>{
    return atomic(['sessions'],async tx=>{const session=await this.current(tx,id);session.notes=notes;session.lastUpdated=Date.now();await request(tx.objectStore('sessions').put(session));return session;});
  }
  public static async extendSession(id:string,minutes:number,role:'admin'|'cashier'='cashier'):Promise<Session>{
    if(!Number.isFinite(minutes)||minutes<=0)throw new Error('Invalid extension');
    return atomic(['sessions','audit_logs'],async tx=>{const session=await this.current(tx,id);if(session.status!=='active'||!session.limitMinutes)throw new Error('Only active timed sessions can be extended');session.limitMinutes+=minutes;session.lastUpdated=Date.now();await request(tx.objectStore('sessions').put(session));await this.log(tx,role,'Extend Session',String(minutes));return session;});
  }
}
