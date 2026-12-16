-- Database Schema for Money Tracker (SQLite)

-- 1. Wadah Skema Kontinu
CREATE TABLE IF NOT EXISTS schemas (
    id TEXT PRIMARY KEY, -- UUID v4
    title TEXT NOT NULL,
    subtitle TEXT,
    type TEXT NOT NULL CHECK(type IN ('WEEKLY', 'MONTHLY', 'DAILY')),
    anchor_day INTEGER CHECK(anchor_day BETWEEN 0 AND 6), -- 0=Minggu, 1=Senin, ..., 6=Sabtu
    is_primary INTEGER DEFAULT 0, -- 1=Primary, 0=Secondary
    is_locked INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    is_synced INTEGER DEFAULT 0
);

-- 2. Blok Periode di Dalam Skema
CREATE TABLE IF NOT EXISTS schema_periods (
    id TEXT PRIMARY KEY, -- UUID v4
    schema_id TEXT NOT NULL,
    sequence_index INTEGER NOT NULL,
    month_key TEXT NOT NULL, -- Format 'YYYY-MM'
    label TEXT NOT NULL,
    tag TEXT,
    start_date TEXT NOT NULL, -- 'YYYY-MM-DD'
    end_date TEXT NOT NULL,   -- 'YYYY-MM-DD'
    duration_days INTEGER NOT NULL,
    prev_balance REAL DEFAULT 0,
    main_income REAL DEFAULT 0,
    snack_budget_limit REAL,
    is_active INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    is_synced INTEGER DEFAULT 0,
    FOREIGN KEY (schema_id) REFERENCES schemas(id) ON DELETE CASCADE
);

-- 3. Pemasukan Dadakan, Pokok, & Tambahan
CREATE TABLE IF NOT EXISTS period_transactions (
    id TEXT PRIMARY KEY, -- UUID v4
    period_id TEXT NOT NULL,
    section TEXT NOT NULL CHECK(section IN ('EXTRA_INCOME', 'POKOK', 'TAMBAHAN')),
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    amount REAL NOT NULL,
    transaction_at TEXT NOT NULL, -- ISO-8601
    note TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    is_synced INTEGER DEFAULT 0,
    FOREIGN KEY (period_id) REFERENCES schema_periods(id) ON DELETE CASCADE
);

-- 4. Jadwal Makan 3 Sesi
CREATE TABLE IF NOT EXISTS meal_logs (
    id TEXT PRIMARY KEY, -- UUID v4
    period_id TEXT NOT NULL,
    day_index INTEGER NOT NULL,
    date TEXT NOT NULL, -- 'YYYY-MM-DD'
    session TEXT NOT NULL CHECK(session IN ('PAGI', 'SIANG', 'MALAM')),
    food_name TEXT,
    price REAL DEFAULT 0,
    updated_at TEXT DEFAULT (datetime('now')),
    is_synced INTEGER DEFAULT 0,
    FOREIGN KEY (period_id) REFERENCES schema_periods(id) ON DELETE CASCADE
);

-- 5. Daftar Jajan Harian
CREATE TABLE IF NOT EXISTS snack_logs (
    id TEXT PRIMARY KEY, -- UUID v4
    period_id TEXT NOT NULL,
    day_index INTEGER NOT NULL,
    date TEXT NOT NULL, -- 'YYYY-MM-DD'
    items_description TEXT,
    total_price REAL DEFAULT 0,
    updated_at TEXT DEFAULT (datetime('now')),
    is_synced INTEGER DEFAULT 0,
    FOREIGN KEY (period_id) REFERENCES schema_periods(id) ON DELETE CASCADE
);

-- 6. Khusus Skema Tipe DAILY
CREATE TABLE IF NOT EXISTS daily_ledger_entries (
    id TEXT PRIMARY KEY, -- UUID v4
    schema_id TEXT NOT NULL,
    flow_type TEXT NOT NULL CHECK(flow_type IN ('IN', 'OUT')),
    category TEXT NOT NULL,
    note TEXT,
    amount REAL NOT NULL,
    transaction_at TEXT NOT NULL, -- ISO-8601
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    is_synced INTEGER DEFAULT 0,
    FOREIGN KEY (schema_id) REFERENCES schemas(id) ON DELETE CASCADE
);

-- 7. Antrean Sinkronisasi
CREATE TABLE IF NOT EXISTS sync_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_table TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    operation TEXT NOT NULL CHECK(operation IN ('INSERT', 'UPDATE', 'DELETE')),
    payload_json TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'SYNCED', 'FAILED'))
);
