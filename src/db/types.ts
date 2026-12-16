export type SchemaType = 'WEEKLY' | 'MONTHLY' | 'DAILY';
export type TransactionSection = 'EXTRA_INCOME' | 'POKOK' | 'TAMBAHAN';
export type MealSession = 'PAGI' | 'SIANG' | 'MALAM';
export type SyncStatus = 'PENDING' | 'SYNCED' | 'FAILED';
export type SyncOperation = 'INSERT' | 'UPDATE' | 'DELETE';

export interface Schema {
  id: string;
  name:string;
  title: string;
  subtitle?: string;
  type: SchemaType;
  anchor_day?: number; // 0-6 (0=Sunday)
  is_primary: boolean;
  is_locked: boolean;
  created_at: string;
  updated_at: string;
  is_synced: boolean;
}

export interface SchemaPeriod {
  id: string;
  schema_id: string;
  sequence_index: number;
  month_key: string; // YYYY-MM
  label: string;
  tag?: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  duration_days: number;
  prev_balance: number;
  main_income: number;
  snack_budget_limit?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  is_synced: boolean;
}

export interface PeriodTransaction {
  id: string;
  period_id: string;
  section: TransactionSection;
  category: string;
  title: string;
  amount: number;
  transaction_at: string; // ISO-8601
  note?: string;
  created_at: string;
  updated_at: string;
  is_synced: boolean;
}

// Alias for Transaction if needed
export type Transaction = PeriodTransaction;

export interface MealLog {
  id: string;
  period_id: string;
  day_index: number;
  date: string; // YYYY-MM-DD
  session: MealSession;
  food_name: string;
  price: number;
  updated_at: string;
  is_synced: boolean;
}

export interface SnackLog {
  id: string;
  period_id: string;
  day_index: number;
  date: string; // YYYY-MM-DD
  items_description: string;
  total_price: number;
  updated_at: string;
  is_synced: boolean;
}

export interface DailyLedgerEntry {
  id: string;
  schema_id: string;
  flow_type: 'IN' | 'OUT';
  category: string;
  note?: string;
  amount: number;
  transaction_at: string;
  created_at: string;
  updated_at: string;
  is_synced: boolean;
}

export interface SyncQueueItem {
  id?: number;
  entity_table: string;
  entity_id: string;
  operation: SyncOperation;
  payload_json: string;
  created_at: string;
  status: SyncStatus;
}

export type AppSchema = Schema;