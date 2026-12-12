import React, { createContext, useContext, useState, useEffect } from 'react';
import { Room, Session, InventoryItem, Receipt, AuditLog, SystemSettings, Backup, DiscountType, PaymentMethod, ShiftReport, Customer, CustomerEntry } from '../types';
import { assertAdmin, getCurrentRole } from './RoleContext';
import { IndexedDBManager } from '../db/db';
import { RoomRepository } from '../repositories/RoomRepository';
import { SessionRepository } from '../repositories/SessionRepository';
import { InventoryRepository } from '../repositories/InventoryRepository';
import { ReceiptRepository } from '../repositories/ReceiptRepository';
import { AuditLogRepository } from '../repositories/AuditLogRepository';
import { SettingRepository } from '../repositories/SettingRepository';
import { SessionService } from '../services/SessionService';
import { CheckoutService } from '../services/CheckoutService';
import { CounterSaleService, type SaleLine, type CounterPayment } from '../services/CounterSaleService';
import { atomic, request } from '../db/atomic';
import { BackupService } from '../services/BackupService';
import { ReportService } from '../services/ReportService';
import { CustomerRepository } from '../repositories/CustomerRepository';
import { CustomerService } from '../services/CustomerService';
import { useRole } from './RoleContext';
import { getDefaultSettings } from '../utils/defaults';
import { DeviceLockService } from '../services/DeviceLockService';

interface ShiftState {
  isOpen: boolean;
  openingCash: number;
  openTime: number;
}

interface POSContextType {
  rooms: Room[];
  inventory: InventoryItem[];
  receipts: Receipt[];
  logs: AuditLog[];
  backups: Backup[];
  settings: SystemSettings;
  activeSessions: { [roomId: string]: Session };
  currentShift: ShiftState | null;
  loading: boolean;
  initializationError: string|null;
  
  // Shift Operations
  openShift: (openingCash: number) => Promise<void>;
  closeShift: (actualCash: number) => Promise<ShiftReport>;
  
  // Room Actions
  startSession: (roomId: string, customerName?: string, limitMinutes?: number, playMode?: 'single'|'multi') => Promise<void>;
  counterSale: (id:string, lines:SaleLine[], payment:CounterPayment)=>Promise<Receipt>;
  pauseSession: (roomId: string) => Promise<void>;
  resumeSession: (roomId: string) => Promise<void>;
  extendSession: (roomId: string, minutes: number) => Promise<void>;
  addSessionItem: (roomId: string, itemId: string, quantity: number) => Promise<void>;
  removeSessionItem: (roomId: string, itemId: string, quantity: number) => Promise<void>;
  updateSessionNotes: (roomId: string, notes: string) => Promise<void>;
  updateSessionDiscounts: (roomId: string, discountValue: number, discountType: DiscountType) => Promise<void>;
  checkoutSession: (
    roomId: string,
    discountValue: number,
    discountType: DiscountType,
    paymentMethod: PaymentMethod,
    notes?: string,
    customerId?: string
  ) => Promise<Receipt>;

  // Customer tabs (حساب آجل)
  customers: Customer[];
  customerEntries: CustomerEntry[];
  createCustomer: (name: string, phone?: string) => Promise<Customer>;
  settleCustomerTab: (customerId: string, amount: number, note?: string) => Promise<void>;
  deleteCustomer: (customerId: string) => Promise<void>;
  
  // Configuration
  updateRoomConfig: (room: Room) => Promise<void>;
  addRoom: (room: Room) => Promise<void>;
  deleteRoom: (roomId: string) => Promise<void>;
  bulkApplyRate: (rate: number) => Promise<void>;
  saveSettings: (settings: SystemSettings) => Promise<void>;
  
  // Inventory Operations
  saveInventoryItem: (item: InventoryItem) => Promise<void>;
  deleteInventoryItem: (id: string) => Promise<void>;
  
  // Backup Operations
  createManualBackup: () => Promise<void>;
  restoreBackup: (backupId: string) => Promise<void>;
  importBackupFile: (jsonString: string) => Promise<void>;
  deleteBackup: (backupId: string) => Promise<void>;
}

const POSContext = createContext<POSContextType | undefined>(undefined);

export const POSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role } = useRole();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [backups, setBackups] = useState<Backup[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerEntries, setCustomerEntries] = useState<CustomerEntry[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(getDefaultSettings());
  const [activeSessions, setActiveSessions] = useState<{ [roomId: string]: Session }>({});
  const [currentShift, setCurrentShift] = useState<ShiftState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [initializationError,setInitializationError]=useState<string|null>(null);

  // Initialize DB and load data
  useEffect(() => {
    const initialize = async () => {
      try {
        await IndexedDBManager.getDB();
        await IndexedDBManager.initializeSeedData();

        // Load settings, rooms, inventory, receipts, logs, backups
        const dbSettings = await SettingRepository.getSettings();
        setSettings(dbSettings);

        const dbRooms = await RoomRepository.getAll();
        setRooms(dbRooms);

        const dbInventory = await InventoryRepository.getAll();
        setInventory(dbInventory);

        const dbReceipts = await ReceiptRepository.getAll();
        setReceipts(dbReceipts);

        const dbLogs = await AuditLogRepository.getAll();
        setLogs(dbLogs);

        const dbBackups = await BackupService.getAllBackups();
        setBackups(dbBackups);

        setCustomers(await CustomerRepository.getAll());
        setCustomerEntries(await CustomerRepository.getAllEntries());

        // Resolve active sessions from DB
        const dbSessions = await SessionRepository.getAll();
        const active: { [roomId: string]: Session } = {};
        for (const session of dbSessions) {
          if (session.status !== 'completed') {
            active[session.roomId] = session;
          }
        }
        setActiveSessions(active);

        // Load shift status from localStorage
        const savedShift = localStorage.getItem('v30_pos_shift');
        if (savedShift) {
          setCurrentShift(JSON.parse(savedShift));
        }

        setLoading(false);
      } catch (err) {
        console.error('Failed to initialize database', err);
        setInitializationError(err instanceof Error?err.message:String(err));
        setLoading(false);
      }
    };
    initialize();
  }, []);

  // Set up 30-minute automatic backup cron
  useEffect(() => {
    const interval = setInterval(async () => {
      if (currentShift?.isOpen) {
        try {
          await BackupService.createBackup('auto');
          const dbBackups = await BackupService.getAllBackups();
          setBackups(dbBackups);
          console.log('Automated periodic backup completed.');
        } catch (err) {
          console.error('Automated backup failed', err);
        }
      }
    }, 30 * 60 * 1000); // 30 minutes

    return () => clearInterval(interval);
  }, [currentShift]);

  // Publish the room/session state to the device lock bridge on this PC, when the owner
  // turned it on. The agents on the gaming PCs read it from there and lock their screens.
  // A missing bridge is ignored: the POS never waits on it.
  useEffect(() => {
    if (!settings.deviceLock?.enabled) return;
    const publish = () => { void DeviceLockService.publish(rooms, activeSessions, settings); };
    publish();
    const timer = setInterval(publish, 20000);
    return () => clearInterval(timer);
  }, [rooms, activeSessions, settings]);

  // Refresh methods
  const refreshRooms = async () => setRooms(await RoomRepository.getAll());
  const refreshInventory = async () => setInventory(await InventoryRepository.getAll());
  const refreshReceipts = async () => setReceipts(await ReceiptRepository.getAll());
  const refreshLogs = async () => setLogs(await AuditLogRepository.getAll());
  const refreshBackups = async () => setBackups(await BackupService.getAllBackups());

  // Shift Operations
  const openShift = async (openingCash: number) => {
    if (!Number.isFinite(openingCash) || openingCash < 0) throw new Error('Invalid opening cash');
    if (currentShift?.isOpen) throw new Error('Shift already open');
    const newShift: ShiftState = {
      isOpen: true,
      openingCash,
      openTime: Date.now()
    };
    setCurrentShift(newShift);
    localStorage.setItem('v30_pos_shift', JSON.stringify(newShift));
    await AuditLogRepository.log(role, 'Open Shift', `Opened new shift with EGP ${openingCash} opening cash.`);
    await refreshLogs();
  };

  const closeShift = async (actualCash: number): Promise<ShiftReport> => {
    assertAdmin();
    if (!currentShift?.isOpen) throw new Error('No active shift');
    if (!Number.isFinite(actualCash) || actualCash < 0) throw new Error('Invalid actual cash');
    if (Object.keys(activeSessions).length) throw new Error('Complete active sessions before closing the shift');
    
    const report = await ReportService.getCurrentShiftReport(currentShift.openingCash, actualCash, currentShift.openTime);
    
    // Log audit
    await AuditLogRepository.log(
      role,
      'Close Shift',
      `Closed shift. Expected Cash: EGP ${report.expectedCash}, Actual Cash: EGP ${report.actualCash}, Diff: EGP ${report.difference}`
    );

    // Reset shift
    setCurrentShift(null);
    localStorage.removeItem('v30_pos_shift');
    await refreshLogs();
    
    return report;
  };

  // Session Operations
  const startSession = async (roomId: string, customerName?: string, limitMinutes?: number, playMode:'single'|'multi'='single') => {
    if (!currentShift?.isOpen) throw new Error('Open a shift before starting a session');
    const session = await SessionService.startSession(roomId, customerName, limitMinutes, role, playMode);
    setActiveSessions(prev => ({ ...prev, [roomId]: session }));
    await refreshRooms();
    await refreshLogs();
  };

  const pauseSession = async (roomId: string) => {
    const session = activeSessions[roomId];
    if (!session) return;
    const updated = await SessionService.pauseSession(session.id, role);
    setActiveSessions(prev => ({ ...prev, [roomId]: updated }));
    await refreshRooms();
    await refreshLogs();
  };

  const resumeSession = async (roomId: string) => {
    const session = activeSessions[roomId];
    if (!session) return;
    const updated = await SessionService.resumeSession(session.id, role);
    setActiveSessions(prev => ({ ...prev, [roomId]: updated }));
    await refreshRooms();
    await refreshLogs();
  };

  const addSessionItem = async (roomId: string, itemId: string, quantity: number) => {
    const session = activeSessions[roomId];
    if (!session) return;
    const updated = await SessionService.addSessionItem(session.id, itemId, quantity, role);
    setActiveSessions(prev => ({ ...prev, [roomId]: updated }));
    await refreshInventory();
    await refreshLogs();
  };

  const removeSessionItem = async (roomId: string, itemId: string, quantity: number) => {
    const session = activeSessions[roomId];
    if (!session) return;
    const updated = await SessionService.removeSessionItem(session.id, itemId, quantity, role);
    setActiveSessions(prev => ({ ...prev, [roomId]: updated }));
    await refreshInventory();
    await refreshLogs();
  };

  const updateSessionNotes = async (roomId: string, notes: string) => {
    const session = activeSessions[roomId];
    if (!session) return;
    const updated = await SessionService.updateSessionNotes(session.id, notes);
    setActiveSessions(prev => ({ ...prev, [roomId]: updated }));
  };

  const updateSessionDiscounts = async (roomId: string, discountValue: number, discountType: DiscountType) => {
    const session = activeSessions[roomId];
    if (!session) return;
    const updated = await SessionService.updateSessionDiscounts(session.id, discountValue, discountType, role);
    setActiveSessions(prev => ({ ...prev, [roomId]: updated }));
    await refreshLogs();
  };

  const checkoutSession = async (
    roomId: string,
    discountValue: number,
    discountType: DiscountType,
    paymentMethod: PaymentMethod,
    notes?: string,
    customerId?: string
  ): Promise<Receipt> => {
    const session = activeSessions[roomId];
    if (!session) throw new Error('No session active for checkout');
    const receipt = await CheckoutService.complete(session.id, roomId, discountValue, discountType, paymentMethod, notes, customerId);
    setActiveSessions(prev => { const copy = {...prev}; if (copy[roomId]?.id === session.id) delete copy[roomId]; return copy; });
    // The financial operation is committed. A view refresh must not turn success into a retry.
    try { await refreshRooms(); await refreshReceipts(); await refreshCustomers(); await refreshLogs(); }
    catch (error) { console.error('Checkout committed; refresh failed', error); }
    return receipt;
  };

  const counterSale = async (id:string, lines:SaleLine[], payment:CounterPayment) => {
    if (!currentShift?.isOpen) throw new Error('Open a shift before selling');
    const receipt = await CounterSaleService.sell(id,lines,payment);
    try { await refreshInventory(); await refreshReceipts(); await refreshLogs(); } catch(error) { console.error('Sale committed; refresh failed',error); }
    return receipt;
  };

  // Extend a timed session without opening its detail panel
  const extendSession = async (roomId: string, minutes: number) => {
    const session = activeSessions[roomId];
    if (!session) throw new Error('No session active for this room');
    if (session.status === 'paused') throw new Error('Session is paused');
    const updated = await SessionService.extendSession(session.id, minutes, role);
    setActiveSessions(prev => ({ ...prev, [roomId]: updated }));
    await AuditLogRepository.log(role, 'Extend Session', `Extended session in room ${roomId} by ${minutes} minutes.`);
    await refreshLogs();
  };

  // Customer tabs (حساب آجل)
  const refreshCustomers = async () => {
    setCustomers(await CustomerRepository.getAll());
    setCustomerEntries(await CustomerRepository.getAllEntries());
  };

  const createCustomer = async (name: string, phone?: string): Promise<Customer> => {
    const customer = await CustomerService.create(name, phone);
    await refreshCustomers();
    await AuditLogRepository.log(role, 'Customer Tab', `Added customer ${customer.name}.`);
    return customer;
  };

  const settleCustomerTab = async (customerId: string, amount: number, note?: string) => {
    if (!currentShift?.isOpen) throw new Error('Open a shift before receiving customer payments');
    const customer = customers.find((c) => c.id === customerId);
    await CustomerService.addPayment(customerId, amount, note?.trim() || 'دفعة');
    await refreshCustomers();
    await AuditLogRepository.log(
      role,
      'Customer Payment',
      `Received EGP ${amount} from ${customer?.name || customerId}.`
    );
    await refreshLogs();
  };

  const deleteCustomer = async (customerId: string) => {
    assertAdmin();
    const customer = customers.find((c) => c.id === customerId);
    await BackupService.snapshotBefore(`deleting customer tab ${customer?.name || customerId}`, role);
    await refreshBackups();
    await CustomerService.deleteIfUnused(customerId);
    await refreshCustomers();
    await AuditLogRepository.log(role, 'Customer Tab', `Deleted customer ${customer?.name || customerId}.`);
  };

  // Configurations
  const validateRoom = (room:Room) => {
    if(!room.name.trim()||!Number.isFinite(room.hourlyRate)||room.hourlyRate<0||room.multiplayerRate!==undefined&&(!Number.isFinite(room.multiplayerRate)||room.multiplayerRate<0)) throw new Error('Invalid room name or rate');
  };
  const updateRoomConfig = async (room: Room) => {
    validateRoom(room);
    if (getCurrentRole() !== 'admin') {
      // Cashier may only change a room's status (maintenance lock/unlock), nothing else.
      const existing = rooms.find(r => r.id === room.id);
      if (!existing || existing.name !== room.name || existing.category !== room.category ||
          existing.hourlyRate !== room.hourlyRate || existing.multiplayerRate !== room.multiplayerRate || existing.icon !== room.icon || existing.color !== room.color) {
        throw new Error('PERMISSION_DENIED');
      }
      if (existing.status === 'Active' || existing.status === 'Paused') throw new Error('PERMISSION_DENIED');
    }
    await atomic(['rooms','sessions'],async tx=>{
      const current=await request<Room|undefined>(tx.objectStore('rooms').get(room.id));
      if(!current)throw new Error('Room not found');
      const active=(await request<Session[]>(tx.objectStore('sessions').getAll())).find(s=>s.roomId===room.id&&s.status!=='completed');
      const status=active?(active.status==='paused'?'Paused':'Active'):room.status;
      if(!active&&status!=='Available'&&status!=='Maintenance')throw new Error('Invalid room status');
      await request(tx.objectStore('rooms').put({...room,status}));
    });
    await refreshRooms();
    await AuditLogRepository.log(role, 'Edit Pricing', `Modified configurations for ${room.name} (${room.category}). Rate: EGP ${room.hourlyRate}/hr.`);
    await refreshLogs();
  };

  const addRoom = async (room: Room) => {
    assertAdmin();
    validateRoom(room);
    if(room.status!=='Available'&&room.status!=='Maintenance')throw new Error('Invalid room status');
    await RoomRepository.save(room);
    await refreshRooms();
    await AuditLogRepository.log(role, 'Edit Pricing', `Added room ${room.name} (${room.category}). Rate: EGP ${room.hourlyRate}/hr.`);
    await refreshLogs();
  };

  const deleteRoom = async (roomId: string) => {
    assertAdmin();
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;
    if (activeSessions[roomId] || room.status === 'Active' || room.status === 'Paused') {
      throw new Error('ROOM_HAS_ACTIVE_SESSION');
    }
    await BackupService.snapshotBefore(`deleting room ${room.name}`, role);
    await refreshBackups();
    await atomic(['rooms','sessions'],async tx=>{if((await request<Session[]>(tx.objectStore('sessions').getAll())).some(s=>s.roomId===roomId&&s.status!=='completed'))throw new Error('ROOM_HAS_ACTIVE_SESSION');await request(tx.objectStore('rooms').delete(roomId));});
    await refreshRooms();
    await AuditLogRepository.log(role, 'Edit Pricing', `Deleted room ${room.name}.`);
    await refreshLogs();
  };

  const bulkApplyRate = async (rate: number) => {
    assertAdmin();
    if(!Number.isFinite(rate)||rate<0)throw new Error('Invalid rate');
    await BackupService.snapshotBefore(`applying EGP ${rate}/hr to every room`, role);
    await refreshBackups();
    await atomic(['rooms'],async tx=>{const store=tx.objectStore('rooms');for(const room of await request<Room[]>(store.getAll()))await request(store.put({...room,hourlyRate:rate}));});
    await refreshRooms();
    await AuditLogRepository.log(role, 'Edit Pricing', `Bulk applied hourly rate of EGP ${rate}/hr to all rooms.`);
    await refreshLogs();
  };

  const saveSettings = async (newSettings: SystemSettings) => {
    assertAdmin();
    await SettingRepository.saveSettings(newSettings);
    setSettings(newSettings);
    await AuditLogRepository.log(role, 'Change Settings', 'Updated system preferences and localizations.');
    await refreshLogs();
  };

  // Inventory Operations
  const saveInventoryItem = async (item: InventoryItem) => {
    if(!item.nameEnglish.trim()&&!item.nameArabic.trim()||!Number.isSafeInteger(item.stockQuantity)||item.stockQuantity<0||!Number.isFinite(item.costPrice)||item.costPrice<0||!Number.isFinite(item.sellingPrice)||item.sellingPrice<0||!Number.isSafeInteger(item.lowStockThreshold)||item.lowStockThreshold<0)throw new Error('Invalid product values');
    if (getCurrentRole() !== 'admin') {
      // Cashier may only adjust stock / favorites, never names, prices or categories, and cannot create items.
      const existing = inventory.find(i => i.id === item.id);
      if (!existing || existing.nameEnglish !== item.nameEnglish || existing.nameArabic !== item.nameArabic ||
          existing.sellingPrice !== item.sellingPrice || existing.costPrice !== item.costPrice || existing.category !== item.category) {
        throw new Error('PERMISSION_DENIED');
      }
    }
    await InventoryRepository.save(item);
    await refreshInventory();
    await AuditLogRepository.log(role, 'Edit Inventory', `Saved inventory item ${item.nameEnglish} (Stock: ${item.stockQuantity}).`);
    await refreshLogs();
  };

  const deleteInventoryItem = async (id: string) => {
    assertAdmin();
    const item = inventory.find(i => i.id === id);
    await BackupService.snapshotBefore(`deleting inventory item ${item?.nameEnglish || id}`, role);
    await refreshBackups();
    await atomic(['inventory','sessions'],async tx=>{if((await request<Session[]>(tx.objectStore('sessions').getAll())).some(s=>s.status!=='completed'&&s.items.some(i=>i.itemId===id)))throw new Error('Product is on an active bill');await request(tx.objectStore('inventory').delete(id));});
    await refreshInventory();
    if (item) {
      await AuditLogRepository.log(role, 'Edit Inventory', `Deleted inventory item ${item.nameEnglish}.`);
      await refreshLogs();
    }
  };

  // Backup Operations
  const createManualBackup = async () => {
    await BackupService.createBackup('manual', role);
    await refreshBackups();
    await refreshLogs();
  };

  const restoreBackup = async (backupId: string) => {
    assertAdmin();
    await BackupService.restoreFromBackup(backupId, role);
    
    // Reload state after restoration
    const dbSettings = await SettingRepository.getSettings();
    setSettings(dbSettings);
    setRooms(await RoomRepository.getAll());
    setInventory(await InventoryRepository.getAll());
    setReceipts(await ReceiptRepository.getAll());
    setLogs(await AuditLogRepository.getAll());
    setBackups(await BackupService.getAllBackups());

    // Resolve sessions
    const dbSessions = await SessionRepository.getAll();
    const active: { [roomId: string]: Session } = {};
    for (const s of dbSessions) {
      if (s.status !== 'completed') active[s.roomId] = s;
    }
    setActiveSessions(active);
  };

  const importBackupFile = async (jsonString: string) => {
    assertAdmin();
    await BackupService.restoreFromJSON(jsonString, role);
    window.location.reload();
    
    // Reload state after import restoration
    const dbSettings = await SettingRepository.getSettings();
    setSettings(dbSettings);
    setRooms(await RoomRepository.getAll());
    setInventory(await InventoryRepository.getAll());
    setReceipts(await ReceiptRepository.getAll());
    setLogs(await AuditLogRepository.getAll());
    setBackups(await BackupService.getAllBackups());
    setCustomers(await CustomerRepository.getAll());
    setCustomerEntries(await CustomerRepository.getAllEntries());

    const dbSessions = await SessionRepository.getAll();
    const active: { [roomId: string]: Session } = {};
    for (const s of dbSessions) {
      if (s.status !== 'completed') active[s.roomId] = s;
    }
    setActiveSessions(active);
  };

  const deleteBackup = async (backupId: string) => {
    assertAdmin();
    await BackupService.deleteBackup(backupId);
    await refreshBackups();
  };

  return (
    <POSContext.Provider
      value={{
        rooms,
        inventory,
        receipts,
        logs,
        backups,
        settings,
        activeSessions,
        currentShift,
        loading,
        initializationError,
        openShift,
        closeShift,
        startSession,
        pauseSession,
        resumeSession,
        extendSession,
        addSessionItem,
        removeSessionItem,
        updateSessionNotes,
        updateSessionDiscounts,
        checkoutSession,
        counterSale,
        updateRoomConfig,
        addRoom,
        deleteRoom,
        bulkApplyRate,
        saveSettings,
        saveInventoryItem,
        deleteInventoryItem,
        createManualBackup,
        restoreBackup,
        importBackupFile,
        deleteBackup,
        customers,
        customerEntries,
        createCustomer,
        settleCustomerTab,
        deleteCustomer
      }}
    >
      {children}
    </POSContext.Provider>
  );
};

export const usePOS = () => {
  const context = useContext(POSContext);
  if (!context) {
    throw new Error('usePOS must be used within a POSProvider');
  }
  return context;
};
