import * as SQLite from 'expo-sqlite';
import { AppSchema, SchemaPeriod, PeriodTransaction, MealLog, SnackLog } from './types';

let dbInstance: SQLite.SQLiteDatabase | null = null;

async function getDB(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInstance) {
    dbInstance = await SQLite.openDatabaseAsync('money_tracker.db');
    await initTables(dbInstance);
  }
  return dbInstance;
}

async function initTables(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS schemas (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      anchor_day INTEGER,
      is_primary INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS schema_periods (
      id TEXT PRIMARY KEY NOT NULL,
      schema_id TEXT NOT NULL,
      sequence_index INTEGER NOT NULL,
      month_key TEXT NOT NULL,
      label TEXT NOT NULL,
      tag TEXT,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      duration_days INTEGER NOT NULL,
      prev_balance REAL DEFAULT 0,
      main_income REAL DEFAULT 0,
      snack_budget_limit REAL DEFAULT 50000,
      is_active INTEGER DEFAULT 1,
      created_at TEXT,
      updated_at TEXT,
      is_synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS period_transactions (
      id TEXT PRIMARY KEY NOT NULL,
      period_id TEXT NOT NULL,
      section TEXT NOT NULL,
      category TEXT,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      transaction_at TEXT NOT NULL,
      created_at TEXT,
      updated_at TEXT,
      is_synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS meal_logs (
      id TEXT PRIMARY KEY NOT NULL,
      period_id TEXT NOT NULL,
      day_index INTEGER NOT NULL,
      date TEXT NOT NULL,
      session TEXT NOT NULL,
      food_name TEXT NOT NULL,
      price REAL NOT NULL,
      updated_at TEXT,
      is_synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS snack_logs (
      id TEXT PRIMARY KEY NOT NULL,
      period_id TEXT NOT NULL,
      day_index INTEGER NOT NULL,
      date TEXT NOT NULL,
      items_description TEXT NOT NULL,
      total_price REAL NOT NULL,
      updated_at TEXT,
      is_synced INTEGER DEFAULT 0
    );
  `);
}

export const Repository = {
  async getAllSchemas(): Promise<AppSchema[]> {
    const db = await getDB();
    const rows = await db.getAllAsync<any>('SELECT * FROM schemas ORDER BY is_primary DESC, created_at ASC');
    return rows.map((r) => ({ ...r, is_primary: Boolean(r.is_primary) }));
  },

  async createSchema(schema: Partial<AppSchema> & { id: string; name: string; type: any }) {
    const db = await getDB();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO schemas (id, name, type, anchor_day, is_primary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [schema.id, schema.name, schema.type, schema.anchor_day ?? 2, schema.is_primary ? 1 : 0, now, now]
    );
  },

  async updateSchemaAnchorDay(schemaId: string, anchorDay: number) {
    const db = await getDB();
    await db.runAsync(
      'UPDATE schemas SET anchor_day = ?, updated_at = ? WHERE id = ?',
      [anchorDay, new Date().toISOString(), schemaId]
    );
  },

  async getPeriodsBySchema(schemaId: string): Promise<SchemaPeriod[]> {
    const db = await getDB();
    const rows = await db.getAllAsync<any>(
      'SELECT * FROM schema_periods WHERE schema_id = ? ORDER BY sequence_index ASC',
      [schemaId]
    );
    return rows.map((r) => ({ ...r, is_active: Boolean(r.is_active), is_synced: Boolean(r.is_synced) }));
  },

  async createPeriod(p: Partial<SchemaPeriod> & { id: string; schema_id: string }) {
    const db = await getDB();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO schema_periods (id, schema_id, sequence_index, month_key, label, tag, start_date, end_date, duration_days, prev_balance, main_income, snack_budget_limit, is_active, created_at, updated_at, is_synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.id, p.schema_id, p.sequence_index ?? 1, p.month_key ?? '2026-10',
        p.label ?? 'Periode Baru', p.tag ?? 'Normal 7 Hari',
        p.start_date ?? '2026-10-27', p.end_date ?? '2026-11-02', p.duration_days ?? 7,
        p.prev_balance ?? 0, p.main_income ?? 0, p.snack_budget_limit ?? 50000,
        1, now, now, 0,
      ]
    );
  },

  async updatePeriodMainIncome(periodId: string, mainIncome: number) {
    const db = await getDB();
    await db.runAsync(
      'UPDATE schema_periods SET main_income = ?, updated_at = ? WHERE id = ?',
      [mainIncome, new Date().toISOString(), periodId]
    );
  },

  async updatePeriod(
    periodId: string,
    payload: {
      label: string;
      tag?: string;
      start_date?: string;
      end_date?: string;
      duration_days?: number;
      month_key?: string;
      main_income: number;
      snack_budget_limit: number;
    }
  ) {
    const db = await getDB();
    await db.runAsync(
      `UPDATE schema_periods
       SET label = ?,
           tag = ?,
           start_date = COALESCE(?, start_date),
           end_date = COALESCE(?, end_date),
           duration_days = COALESCE(?, duration_days),
           month_key = COALESCE(?, month_key),
           main_income = ?,
           snack_budget_limit = ?,
           updated_at = ?
       WHERE id = ?`,
      [
        payload.label,
        payload.tag ?? '',
        payload.start_date ?? null,
        payload.end_date ?? null,
        payload.duration_days ?? null,
        payload.month_key ?? null,
        payload.main_income,
        payload.snack_budget_limit,
        new Date().toISOString(),
        periodId,
      ]
    );
  },

  async deletePeriod(periodId: string) {
    const db = await getDB();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM period_transactions WHERE period_id = ?', [periodId]);
      await db.runAsync('DELETE FROM meal_logs WHERE period_id = ?', [periodId]);
      await db.runAsync('DELETE FROM snack_logs WHERE period_id = ?', [periodId]);
      await db.runAsync('DELETE FROM schema_periods WHERE id = ?', [periodId]);
    });
  },

  async getTransactionsByPeriod(periodId: string): Promise<PeriodTransaction[]> {
    const db = await getDB();
    const rows = await db.getAllAsync<any>(
      'SELECT * FROM period_transactions WHERE period_id = ? ORDER BY transaction_at DESC',
      [periodId]
    );
    return rows.map((r) => ({ ...r, is_synced: Boolean(r.is_synced) }));
  },

  async addTransaction(tx: PeriodTransaction) {
    const db = await getDB();
    await db.runAsync(
      `INSERT INTO period_transactions (id, period_id, section, category, title, amount, transaction_at, created_at, updated_at, is_synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [tx.id, tx.period_id, tx.section, tx.category ?? '', tx.title, tx.amount, tx.transaction_at, tx.created_at, tx.updated_at, 0]
    );
  },

  async updateTransaction(id: string, title: string, amount: number) {
    const db = await getDB();
    await db.runAsync(
      'UPDATE period_transactions SET title = ?, amount = ?, updated_at = ? WHERE id = ?',
      [title, amount, new Date().toISOString(), id]
    );
  },

  async deleteTransaction(id: string) {
    const db = await getDB();
    await db.runAsync('DELETE FROM period_transactions WHERE id = ?', [id]);
  },

  async getMealLogs(periodId: string): Promise<MealLog[]> {
    const db = await getDB();
    const rows = await db.getAllAsync<any>(
      'SELECT * FROM meal_logs WHERE period_id = ? ORDER BY day_index ASC',
      [periodId]
    );
    return rows.map((r) => ({ ...r, is_synced: Boolean(r.is_synced) }));
  },

  async upsertMealLog(log: MealLog) {
    const db = await getDB();
    const existing = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM meal_logs WHERE period_id = ? AND date = ? AND session = ?',
      [log.period_id, log.date, log.session]
    );
    if (existing) {
      await db.runAsync(
        'UPDATE meal_logs SET food_name = ?, price = ?, updated_at = ? WHERE id = ?',
        [log.food_name, log.price, new Date().toISOString(), existing.id]
      );
    } else {
      await db.runAsync(
        `INSERT INTO meal_logs (id, period_id, day_index, date, session, food_name, price, updated_at, is_synced)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [log.id, log.period_id, log.day_index, log.date, log.session, log.food_name, log.price, log.updated_at, 0]
      );
    }
  },

  async getSnackLogs(periodId: string): Promise<SnackLog[]> {
    const db = await getDB();
    const rows = await db.getAllAsync<any>(
      'SELECT * FROM snack_logs WHERE period_id = ? ORDER BY day_index ASC',
      [periodId]
    );
    return rows.map((r) => ({ ...r, is_synced: Boolean(r.is_synced) }));
  },

  async upsertSnackLog(log: SnackLog) {
    const db = await getDB();
    const existing = await db.getFirstAsync<{ id: string; items_description: string; total_price: number }>(
      'SELECT id, items_description, total_price FROM snack_logs WHERE period_id = ? AND date = ?',
      [log.period_id, log.date]
    );
    if (existing) {
      const mergedItems = existing.items_description
        ? `${existing.items_description}, ${log.items_description}`
        : log.items_description;
      await db.runAsync(
        'UPDATE snack_logs SET items_description = ?, total_price = ?, updated_at = ? WHERE id = ?',
        [mergedItems, existing.total_price + log.total_price, new Date().toISOString(), existing.id]
      );
    } else {
      await db.runAsync(
        `INSERT INTO snack_logs (id, period_id, day_index, date, items_description, total_price, updated_at, is_synced)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [log.id, log.period_id, log.day_index, log.date, log.items_description, log.total_price, log.updated_at, 0]
      );
    }
  },

  async replaceSnackLog(periodId: string, dayIndex: number, date: string, items: string, totalPrice: number) {
    const db = await getDB();
    const existing = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM snack_logs WHERE period_id = ? AND date = ?',
      [periodId, date]
    );
    const now = new Date().toISOString();
    if (existing) {
      await db.runAsync(
        'UPDATE snack_logs SET items_description = ?, total_price = ?, updated_at = ? WHERE id = ?',
        [items, totalPrice, now, existing.id]
      );
    } else {
      await db.runAsync(
        `INSERT INTO snack_logs (id, period_id, day_index, date, items_description, total_price, updated_at, is_synced)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [`snack_${Date.now()}`, periodId, dayIndex, date, items, totalPrice, now, 0]
      );
    }
  },
  // Simpan atau perbarui nominal pos Pengeluaran Pokok (Galon, Internet, Bensin, Listrik)
  async upsertPokokItem(periodId: string, category: string, amount: number, transactionAt: string) {
    const db = await getDB();
    const existing = await db.getFirstAsync<{ id: string }>(
      "SELECT id FROM period_transactions WHERE period_id = ? AND section = 'POKOK' AND category = ?",
      [periodId, category]
    );
    const now = new Date().toISOString();
    if (existing) {
      await db.runAsync(
        'UPDATE period_transactions SET amount = ?, transaction_at = ?, updated_at = ? WHERE id = ?',
        [amount, transactionAt, now, existing.id]
      );
    } else {
      await db.runAsync(
        `INSERT INTO period_transactions (id, period_id, section, category, title, amount, transaction_at, created_at, updated_at, is_synced)
         VALUES (?, ?, 'POKOK', ?, ?, ?, ?, ?, ?, 0)`,
        [`pokok_${Date.now()}_${category}`, periodId, category, category, amount, transactionAt, now, now]
      );
    }
  },

  // Persiapan fitur major: Ubah nama skema & Hapus skema beserta seluruh isinya
  async updateSchemaName(schemaId: string, newName: string) {
    const db = await getDB();
    await db.runAsync(
      'UPDATE schemas SET name = ?, updated_at = ? WHERE id = ?',
      [newName, new Date().toISOString(), schemaId]
    );
  },

  async deleteSchema(schemaId: string) {
    const db = await getDB();
    const periods = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM schema_periods WHERE schema_id = ?',
      [schemaId]
    );
    for (const p of periods) {
      await db.runAsync('DELETE FROM period_transactions WHERE period_id = ?', [p.id]);
      await db.runAsync('DELETE FROM meal_logs WHERE period_id = ?', [p.id]);
      await db.runAsync('DELETE FROM snack_logs WHERE period_id = ?', [p.id]);
    }
    await db.runAsync('DELETE FROM schema_periods WHERE schema_id = ?', [schemaId]);
    await db.runAsync('DELETE FROM schemas WHERE id = ?', [schemaId]);
  },

  // Export seluruh tabel database ke objek JSON terstruktur
  async exportAllData() {
    const db = await getDB();
    const schemas = await db.getAllAsync<any>('SELECT * FROM schemas');
    const schema_periods = await db.getAllAsync<any>('SELECT * FROM schema_periods');
    const period_transactions = await db.getAllAsync<any>('SELECT * FROM period_transactions');
    const meal_logs = await db.getAllAsync<any>('SELECT * FROM meal_logs');
    const snack_logs = await db.getAllAsync<any>('SELECT * FROM snack_logs');

    return {
      app: 'Dompetku',
      version: 1,
      exported_at: new Date().toISOString(),
      data: {
        schemas,
        schema_periods,
        period_transactions,
        meal_logs,
        snack_logs,
      },
    };
  },

  // Restore / Import seluruh data dari file backup JSON ke SQLite
  async importAllData(payload: any) {
    if (!payload || payload.app !== 'Dompetku' || !payload.data) {
      throw new Error('Format file backup tidak valid atau bukan berasal dari Dompetku.');
    }

    const {
      schemas = [],
      schema_periods = [],
      period_transactions = [],
      meal_logs = [],
      snack_logs = [],
    } = payload.data;

    const db = await getDB();

    await db.withTransactionAsync(async () => {
      // Bersihkan data lama sebelum restore agar tidak terjadi bentrok Primary Key
      await db.runAsync('DELETE FROM snack_logs');
      await db.runAsync('DELETE FROM meal_logs');
      await db.runAsync('DELETE FROM period_transactions');
      await db.runAsync('DELETE FROM schema_periods');
      await db.runAsync('DELETE FROM schemas');

      for (const s of schemas) {
        await db.runAsync(
          `INSERT INTO schemas (id, name, type, anchor_day, is_primary, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [s.id, s.name, s.type, s.anchor_day ?? 2, s.is_primary ? 1 : 0, s.created_at, s.updated_at]
        );
      }

      for (const p of schema_periods) {
        await db.runAsync(
          `INSERT INTO schema_periods (id, schema_id, sequence_index, month_key, label, tag, start_date, end_date, duration_days, prev_balance, main_income, snack_budget_limit, is_active, created_at, updated_at, is_synced)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            p.id, p.schema_id, p.sequence_index, p.month_key, p.label, p.tag,
            p.start_date, p.end_date, p.duration_days, p.prev_balance ?? 0,
            p.main_income ?? 0, p.snack_budget_limit ?? 50000,
            p.is_active ? 1 : 0, p.created_at, p.updated_at, p.is_synced ? 1 : 0,
          ]
        );
      }

      for (const tx of period_transactions) {
        await db.runAsync(
          `INSERT INTO period_transactions (id, period_id, section, category, title, amount, transaction_at, created_at, updated_at, is_synced)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            tx.id, tx.period_id, tx.section, tx.category ?? '', tx.title,
            tx.amount, tx.transaction_at, tx.created_at, tx.updated_at, tx.is_synced ? 1 : 0,
          ]
        );
      }

      for (const m of meal_logs) {
        await db.runAsync(
          `INSERT INTO meal_logs (id, period_id, day_index, date, session, food_name, price, updated_at, is_synced)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            m.id, m.period_id, m.day_index, m.date, m.session,
            m.food_name, m.price, m.updated_at, m.is_synced ? 1 : 0,
          ]
        );
      }

      for (const sn of snack_logs) {
        await db.runAsync(
          `INSERT INTO snack_logs (id, period_id, day_index, date, items_description, total_price, updated_at, is_synced)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            sn.id, sn.period_id, sn.day_index, sn.date,
            sn.items_description, sn.total_price, sn.updated_at, sn.is_synced ? 1 : 0,
          ]
        );
      }
    });
  },
};