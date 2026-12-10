export type RoomCategory = 'PS5' | 'PS4' | 'VIP' | 'Standard';
export type RoomStatus = 'Available' | 'Active' | 'Paused' | 'Maintenance';

export interface Room {
  id: string;
  name: string;
  category: RoomCategory;
  hourlyRate: number;
  multiplayerRate?: number;
  icon: string;
  status: RoomStatus;
  color: string;
}

export type DiscountType = 'percentage' | 'fixed';
export type PaymentMethod = 'cash' | 'card' | 'wallet' | 'tab';

export interface SessionItem {
  itemId: string;
  nameEnglish: string;
  nameArabic: string;
  quantity: number;
  sellingPrice: number; // Price when added
  costPrice: number; // Cost price when added (for revenue/profit stats)
}

export interface Session {
  id: string;
  roomId: string;
  startTime: number; // Timestamp ms
  endTime: number | null; // Timestamp ms
  duration: number; // Current active duration in seconds (excluding paused time)
  customerName?: string;
  notes?: string;
  limitMinutes?: number;
  hourlyRateAtStart: number;
  playMode?: 'single' | 'multi';
  items: SessionItem[];
  discountValue: number;
  discountType: DiscountType;
  grandTotal: number;
  status: 'active' | 'paused' | 'completed';
  pauseStart: number | null; // Timestamp when pause started
  totalPausedDuration: number; // Total pause duration in seconds
  lastUpdated: number; // For sync / timer survival
}

export type ItemCategory = 'Snacks' | 'Bar' | 'Hot Drinks' | 'Cold Drinks';

export interface InventoryItem {
  id: string;
  nameEnglish: string;
  nameArabic: string;
  category: ItemCategory;
  costPrice: number;
  sellingPrice: number;
  stockQuantity: number;
  lowStockThreshold: number;
  favoriteItem: boolean;
  favoriteOrder: number;
}

export interface Receipt {
  kind?: 'session' | 'counter';
  operationId?: string;
  playMode?: 'single' | 'multi';
  receiptNumber: string; // V30-YYYY-000001
  sessionId?: string;
  roomName: string;
  customerName?: string;
  startTime: number;
  endTime: number;
  duration: number; // In seconds
  roomCharges: number;
  itemCharges: number;
  items: SessionItem[];
  discountValue: number;
  discountType: DiscountType;
  discountAmount: number; // The calculated discount amount
  total: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  timestamp: number; // Checkout timestamp
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  createdAt: number;
}

/** One line on a customer's tab: a charge (what he took) or a payment (what he paid). */
export interface CustomerEntry {
  id: string;
  customerId: string;
  ts: number;
  kind: 'charge' | 'payment';
  amount: number;
  description: string;
  receiptNumber?: string;
}

export type EmployeeRole = 'admin' | 'cashier';

export interface AuditLog {
  id: string;
  timestamp: number;
  employeeRole: EmployeeRole;
  action: string;
  details: string;
}

export interface SystemSettings {
  businessName: string;
  currency: string;
  receiptFooter: string;
  language: 'en' | 'ar';
  theme: 'dark';
  printWidth: '58mm' | '80mm';
  statusColors: {
    Available: string;
    Active: string;
    Paused: string;
    Maintenance: string;
  };
  /**
   * The device lock agents on the gaming PCs (device-lock/ in the repo). Off by default:
   * a lounge with no agents behaves exactly like before.
   */
  deviceLock?: {
    enabled: boolean;
    bridgeUrl: string;
    token: string;
  };
}

export interface Backup {
  id: string;
  timestamp: number;
  type: 'manual' | 'auto';
  data: string; // Compressed or raw JSON string of all tables
}

export interface ShiftReport {
  openingCash: number;
  customerCollections?: number;
  revenue: number;
  paymentBreakdown: {
    cash: number;
    card: number;
    wallet: number;
    tab: number;
  };
  expectedCash: number;
  actualCash: number;
  difference: number;
}

export interface POSDatabase {
  settings: SystemSettings;
  customers: Customer[];
  customerLedger: CustomerEntry[];
  rooms: Room[];
  sessions: Session[];
  inventory: InventoryItem[];
  receipts: Receipt[];
  auditLogs: AuditLog[];
}
