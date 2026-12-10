import { Backup } from '../types';
import { IndexedDBManager } from '../db/db';
import { RoomRepository } from '../repositories/RoomRepository';
import { SessionRepository } from '../repositories/SessionRepository';
import { InventoryRepository } from '../repositories/InventoryRepository';
import { ReceiptRepository } from '../repositories/ReceiptRepository';
import { AuditLogRepository } from '../repositories/AuditLogRepository';
import { SettingRepository } from '../repositories/SettingRepository';
import { CustomerRepository } from '../repositories/CustomerRepository';
import { AuthService } from './AuthService';
import { atomic, request } from '../db/atomic';
import { validateBackup } from './BackupValidation';

const SHIFT_KEY = 'v30_pos_shift';

const LAST_EXPORT_KEY = 'loungelink_last_backup_at';

/** Bumped only if the shape of the file ever changes, so support can tell files apart. */
const FILE_FORMAT = 2;

export class BackupService {
  /** Writes the whole lounge to one JSON file the owner keeps on a flash drive. */
  public static async exportToFile(role: 'admin' | 'cashier' = 'admin'): Promise<void> {
    const backup = await this.createBackup('manual', role);
    const blob = new Blob([backup.data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const d = new Date();
    const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const link = document.createElement('a');
    link.href = url;
    link.download = `LoungeLink-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    localStorage.setItem(LAST_EXPORT_KEY, String(Date.now()));
  }

  /** When the lounge last had a copy taken off the device, or null if never. */
  public static async getLastBackupAt(): Promise<number | null> {
    const stored = Number(localStorage.getItem(LAST_EXPORT_KEY) || 0);
    const backups = await this.getAllBackups();
    const newest = backups.length ? backups[0].timestamp : 0;
    const best = Math.max(stored, newest);
    return best > 0 ? best : null;
  }

  /** Counts inside a backup file, so the restore warning can say what will be replaced. */
  public static describeBackup(jsonString: string): { rooms: number; inventory: number; receipts: number; sessions: number; customers: number; exportedAt: number | null } {
    const data = JSON.parse(jsonString);
    const exportedAt = typeof data?.exportedAt === 'number' ? data.exportedAt : null;
    return {
      rooms: Array.isArray(data?.rooms) ? data.rooms.length : 0,
      inventory: Array.isArray(data?.inventory) ? data.inventory.length : 0,
      receipts: Array.isArray(data?.receipts) ? data.receipts.length : 0,
      sessions: Array.isArray(data?.sessions) ? data.sessions.length : 0,
      customers: Array.isArray(data?.customers) ? data.customers.length : 0,
      exportedAt
    };
  }

  /**
   * Generates a full system backup and saves it in IndexedDB.
   * Auto-prunes older backups to keep at most 10.
   */
  public static async createBackup(type: 'manual' | 'auto', role: 'admin' | 'cashier' = 'cashier'): Promise<Backup> {
    const defaults = await SettingRepository.getSettings();
    const {settings,rooms,sessions,inventory,receipts,auditLogs,customers,customerLedger} = await atomic(['settings','rooms','sessions','inventory','receipts','audit_logs','customers','customer_ledger'],async tx=>({
      settings: (await request(tx.objectStore('settings').get('current_settings'))) ?? defaults,
      rooms: await request(tx.objectStore('rooms').getAll()),
      sessions: await request(tx.objectStore('sessions').getAll()),
      inventory: await request(tx.objectStore('inventory').getAll()),
      receipts: await request(tx.objectStore('receipts').getAll()),
      auditLogs: await request(tx.objectStore('audit_logs').getAll()),
      customers: await request(tx.objectStore('customers').getAll()),
      customerLedger: await request(tx.objectStore('customer_ledger').getAll())
    }),'readonly');
    // The open shift lives in localStorage, not in the database
    const shift = localStorage.getItem(SHIFT_KEY);
    const timestamp = Date.now();

    const backupData = {
      app: 'LoungeLink POS',
      format: FILE_FORMAT,
      exportedAt: timestamp,
      settings,
      rooms,
      sessions,
      inventory,
      receipts,
      auditLogs,
      customers,
      customerLedger,
      shift
    };
    const backup: Backup = {
      id: `backup-${timestamp}-${Math.random().toString(36).substr(2, 5)}`,
      timestamp,
      type,
      data: JSON.stringify(backupData)
    };

    // Save backup
    await IndexedDBManager.put('backups', backup);

    // Keep last 10 backups
    const allBackups = await IndexedDBManager.getAll<Backup>('backups');
    allBackups.sort((a, b) => b.timestamp - a.timestamp); // Newest first

    if (allBackups.length > 10) {
      const backupsToDelete = allBackups.slice(10);
      for (const oldBackup of backupsToDelete) {
        await IndexedDBManager.delete('backups', oldBackup.id);
      }
    }

    await AuditLogRepository.log(
      type === 'auto' ? 'admin' : role,
      'Create Backup',
      `Created ${type} backup: ${backup.id}`
    );

    return backup;
  }

  /**
   * Keeps a copy of everything on this device before an action that deletes or overwrites
   * data (deleting a room, an item, a customer tab, re-pricing every room). If the action
   * then goes wrong, Settings > Backups still holds the state from a moment before it.
   */
  public static async snapshotBefore(reason: string, role: 'admin' | 'cashier' = 'admin'): Promise<void> {
    await this.createBackup('auto', role);
    await AuditLogRepository.log(role, 'Pre-action Backup', `Saved a copy of the data before: ${reason}`);
  }

  public static async getAllBackups(): Promise<Backup[]> {
    const backups = await IndexedDBManager.getAll<Backup>('backups');
    return backups.sort((a, b) => b.timestamp - a.timestamp);
  }

  public static async deleteBackup(id: string): Promise<void> {
    await IndexedDBManager.delete('backups', id);
  }

  /**
   * Restores the complete POS state from a backup object.
   */
  public static async restoreFromBackup(backupId: string, role: 'admin' | 'cashier' = 'admin'): Promise<void> {
    const backup = await IndexedDBManager.get<Backup>('backups', backupId);
    if (!backup) throw new Error('Backup not found');

    await this.restoreFromJSON(backup.data, role);
  }

  /**
   * Validates and restores POS state from a raw JSON string.
   */
  public static async restoreFromJSON(jsonString: string, role: 'admin' | 'cashier' = 'admin'): Promise<void> {
    const backupData = validateBackup(JSON.parse(jsonString));
    await this.createBackup('auto', role);
    const mapping = {rooms:'rooms',sessions:'sessions',inventory:'inventory',receipts:'receipts',auditLogs:'audit_logs',customers:'customers',customerLedger:'customer_ledger'} as const;
    await atomic(['settings',...Object.values(mapping)], async tx => {
      await request(tx.objectStore('settings').put(backupData.settings,'current_settings'));
      for(const [key,storeName] of Object.entries(mapping)){
        const store=tx.objectStore(storeName);await request(store.clear());
        for(const record of backupData[key as keyof typeof mapping] ?? []) await request(store.add(record));
      }
    });
    if (typeof backupData.shift === 'string' && backupData.shift) {
      localStorage.setItem(SHIFT_KEY, backupData.shift);
    } else {
      localStorage.removeItem(SHIFT_KEY);
    }

    await AuditLogRepository.log(
      role,
      'Restore Backup',
      `Restored system state from backup containing: ${backupData.rooms.length} rooms, ${backupData.inventory.length} inventory items, ${backupData.receipts.length} receipts.`
    );
  }
}
