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
    const settings = await SettingRepository.getSettings();
    const rooms = await RoomRepository.getAll();
    const sessions = await SessionRepository.getAll();
    const inventory = await InventoryRepository.getAll();
    const receipts = await ReceiptRepository.getAll();
    const auditLogs = await AuditLogRepository.getAll();
    const customers = await CustomerRepository.getAll();
    const customerLedger = await CustomerRepository.getAllEntries();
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
    const backupData = JSON.parse(jsonString);

    // Basic structure validation
    if (
      !backupData.settings ||
      !Array.isArray(backupData.rooms) ||
      !Array.isArray(backupData.sessions) ||
      !Array.isArray(backupData.inventory) ||
      !Array.isArray(backupData.receipts) ||
      !Array.isArray(backupData.auditLogs)
    ) {
      throw new Error('Invalid backup file structure');
    }

    // Keep a copy of what is on this device before anything is cleared, so a bad
    // file can never leave the lounge with nothing.
    await this.createBackup('auto', role);

    // Clear existing tables. The password hashes are device-local: they are not in the
    // backup file and a restore must never change them.
    const authRecords = await AuthService.readStoredRecords();
    await IndexedDBManager.clear('settings');
    await AuthService.restoreStoredRecords(authRecords);
    await IndexedDBManager.clear('rooms');
    await IndexedDBManager.clear('sessions');
    await IndexedDBManager.clear('inventory');
    await IndexedDBManager.clear('receipts');
    await IndexedDBManager.clear('audit_logs');
    await IndexedDBManager.clear('customers');
    await IndexedDBManager.clear('customer_ledger');

    // Populate data
    await SettingRepository.saveSettings(backupData.settings);
    
    for (const r of backupData.rooms) {
      await RoomRepository.save(r);
    }
    for (const s of backupData.sessions) {
      await SessionRepository.save(s);
    }
    for (const i of backupData.inventory) {
      await InventoryRepository.save(i);
    }
    for (const rcpt of backupData.receipts) {
      await ReceiptRepository.save(rcpt);
    }
    for (const log of backupData.auditLogs) {
      await AuditLogRepository.save(log);
    }

    // Customer tabs and their debts (older backup files do not carry them)
    if (Array.isArray(backupData.customers)) {
      for (const c of backupData.customers) await CustomerRepository.save(c);
    }
    if (Array.isArray(backupData.customerLedger)) {
      for (const e of backupData.customerLedger) await CustomerRepository.saveEntry(e);
    }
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
