import { Room, InventoryItem, SystemSettings } from '../types';
import { getDefaultSettings } from '../utils/defaults';
import { isDemoBuild } from '../utils/demo';

const DB_NAME = 'Villa30POS';
const DB_VERSION = 2;

export class IndexedDBManager {
  private static db: IDBDatabase | null = null;

  public static async getDB(): Promise<IDBDatabase> {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        reject(new Error('Failed to open database'));
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create Object Stores
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings');
        }
        if (!db.objectStoreNames.contains('rooms')) {
          db.createObjectStore('rooms', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('sessions')) {
          db.createObjectStore('sessions', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('inventory')) {
          db.createObjectStore('inventory', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('receipts')) {
          db.createObjectStore('receipts', { keyPath: 'receiptNumber' });
        }
        if (!db.objectStoreNames.contains('audit_logs')) {
          db.createObjectStore('audit_logs', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('backups')) {
          db.createObjectStore('backups', { keyPath: 'id' });
        }
        // v2: running customer tabs (حساب آجل)
        if (!db.objectStoreNames.contains('customers')) {
          db.createObjectStore('customers', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('customer_ledger')) {
          db.createObjectStore('customer_ledger', { keyPath: 'id' });
        }
      };
    });
  }

  public static async executeTransaction<T>(
    storeName: string,
    mode: IDBTransactionMode,
    callback: (store: IDBObjectStore) => IDBRequest | Promise<any>
  ): Promise<T> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const store = transaction.objectStore(storeName);

      let requestResult: any;

      transaction.oncomplete = () => {
        resolve(requestResult);
      };

      transaction.onerror = () => {
        reject(transaction.error);
      };

      const result = callback(store);
      if (result instanceof Promise) {
        result.then(() => {}).catch(reject);
      } else {
        result.onsuccess = (event) => {
          requestResult = (event.target as IDBRequest).result;
        };
      }
    });
  }

  // Repository standard helper methods
  public static async getAll<T>(storeName: string): Promise<T[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  public static async get<T>(storeName: string, key: string): Promise<T | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.get(key);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  public static async put<T>(storeName: string, value: T, key?: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = key !== undefined ? store.put(value, key) : store.put(value);

      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error('Database transaction aborted'));
      request.onerror = () => reject(request.error);
    });
  }

  public static async delete(storeName: string, key: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(key);

      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error('Database transaction aborted'));
      request.onerror = () => reject(request.error);
    });
  }

  public static async clear(storeName: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.clear();

      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error('Database transaction aborted'));
      request.onerror = () => reject(request.error);
    });
  }

  // Seeding operation
  public static async initializeSeedData(): Promise<void> {
    const initialized=await this.get<boolean>('settings','initial_catalog_v1');
    const settings = await this.get<SystemSettings>('settings', 'current_settings');
    if (!settings) {
      // Seed default settings
      const defaultSettings: SystemSettings = getDefaultSettings();
      await this.put('settings', defaultSettings, 'current_settings');
    }

    // Rooms and products are seeded on their own emptiness, not on settings:
    // a settings row already exists on a fresh install, which used to leave a
    // brand new lounge with no rooms and no products at all.
    if(initialized)return;
    const existingRooms = await this.getAll<Room>('rooms');
    const hasHistory=(await this.getAll('receipts')).length>0||(await this.getAll('sessions')).length>0;
    if (existingRooms.length === 0 && !hasHistory) {
      // Seed default rooms
      const defaultRooms: Room[] = [
        { id: 'room-1', name: 'غرفة 1', category: 'PS5', hourlyRate: 60, icon: 'Gamepad', status: 'Available', color: '#22c55e' },
        { id: 'room-2', name: 'غرفة 2', category: 'PS5', hourlyRate: 60, icon: 'Gamepad', status: 'Available', color: '#22c55e' },
        { id: 'room-3', name: 'غرفة 3', category: 'PS4', hourlyRate: 40, icon: 'Monitor', status: 'Available', color: '#22c55e' },
        { id: 'room-4', name: 'غرفة 4', category: 'PS4', hourlyRate: 40, icon: 'Monitor', status: 'Available', color: '#22c55e' },
        { id: 'room-5', name: 'غرفة 5', category: 'VIP', hourlyRate: 100, icon: 'Crown', status: 'Available', color: '#22c55e' },
        { id: 'room-6', name: 'غرفة 6', category: 'Standard', hourlyRate: 30, icon: 'Sofa', status: 'Available', color: '#22c55e' }
      ];
      if (isDemoBuild()) {
        defaultRooms.forEach((r, i) => { r.name = `غرفة ${i + 1}`; });
        defaultRooms.push(
          { id: 'room-7', name: 'غرفة 7', category: 'PS5', hourlyRate: 60, icon: 'Gamepad', status: 'Available', color: '#22c55e' },
          { id: 'room-8', name: 'غرفة 8', category: 'PS4', hourlyRate: 40, icon: 'Monitor', status: 'Available', color: '#22c55e' }
        );
      }
      for (const room of defaultRooms) {
        await this.put('rooms', room);
      }
    }

    const existingInventory = await this.getAll<InventoryItem>('inventory');
    if (existingInventory.length === 0 && !hasHistory) {
      // Seed default inventory items
      const defaultInventory: InventoryItem[] = [
        { id: 'inv-1', nameEnglish: 'Pepsi', nameArabic: 'ببسي', category: 'Cold Drinks', costPrice: 10, sellingPrice: 15, stockQuantity: 100, lowStockThreshold: 15, favoriteItem: true, favoriteOrder: 0 },
        { id: 'inv-2', nameEnglish: 'Water', nameArabic: 'مياه', category: 'Cold Drinks', costPrice: 5, sellingPrice: 8, stockQuantity: 150, lowStockThreshold: 20, favoriteItem: true, favoriteOrder: 1 },
        { id: 'inv-3', nameEnglish: 'Coffee', nameArabic: 'قهوة', category: 'Hot Drinks', costPrice: 15, sellingPrice: 30, stockQuantity: 50, lowStockThreshold: 10, favoriteItem: true, favoriteOrder: 2 },
        { id: 'inv-4', nameEnglish: 'Tea', nameArabic: 'شاي', category: 'Hot Drinks', costPrice: 8, sellingPrice: 20, stockQuantity: 80, lowStockThreshold: 10, favoriteItem: false, favoriteOrder: 99 },
        { id: 'inv-5', nameEnglish: 'Chips', nameArabic: 'شيبس', category: 'Snacks', costPrice: 10, sellingPrice: 15, stockQuantity: 120, lowStockThreshold: 15, favoriteItem: true, favoriteOrder: 3 },
        { id: 'inv-6', nameEnglish: 'Chocolate', nameArabic: 'شوكولاتة', category: 'Snacks', costPrice: 15, sellingPrice: 25, stockQuantity: 90, lowStockThreshold: 12, favoriteItem: false, favoriteOrder: 99 },
        { id: 'inv-7', nameEnglish: '7Up', nameArabic: 'سفن أب', category: 'Cold Drinks', costPrice: 10, sellingPrice: 15, stockQuantity: 100, lowStockThreshold: 15, favoriteItem: false, favoriteOrder: 99 },
        { id: 'inv-8', nameEnglish: 'Indomie', nameArabic: 'اندومي', category: 'Snacks', costPrice: 8, sellingPrice: 15, stockQuantity: 60, lowStockThreshold: 10, favoriteItem: false, favoriteOrder: 99 },
        { id: 'inv-9', nameEnglish: 'Energy Drink', nameArabic: 'مشروب طاقة', category: 'Cold Drinks', costPrice: 20, sellingPrice: 35, stockQuantity: 40, lowStockThreshold: 8, favoriteItem: false, favoriteOrder: 99 }
      ];
      for (const item of defaultInventory) {
        await this.put('inventory', isDemoBuild()?item:{...item,stockQuantity:0});
      }
    }
    await this.put('settings',true,'initial_catalog_v1');
  }
}
