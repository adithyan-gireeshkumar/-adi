import * as SQLite from 'expo-sqlite';
import { AppSettings } from '../types';
import { DEFAULT_TIMEZONE } from '../utils/date';

const DB_NAME = 'attendance_manager.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  timezone: DEFAULT_TIMEZONE,
  attendanceMode: 'single',
  halfDayWeight: 0.5,
  excludeApprovedLeave: true,
  workingDays: [1, 2, 3, 4, 5], // Mon-Fri
  lateThresholdTime: '09:30',
  defaultCheckInStatus: 'present',
};

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY,
        display_name TEXT,
        timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS attendance (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        attendance_date TEXT NOT NULL,
        session_number INTEGER NOT NULL DEFAULT 1,
        check_in TEXT,
        check_out TEXT,
        status TEXT NOT NULL DEFAULT 'present',
        notes TEXT,
        is_manual INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'pending',
        sync_error TEXT,
        deleted_at TEXT,
        UNIQUE (user_id, attendance_date, session_number)
      );

      CREATE INDEX IF NOT EXISTS idx_local_attendance_user_date
        ON attendance (user_id, attendance_date DESC);

      CREATE INDEX IF NOT EXISTS idx_local_attendance_sync
        ON attendance (sync_status);

      CREATE TABLE IF NOT EXISTS holidays (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        holiday_date TEXT NOT NULL,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'pending',
        UNIQUE (user_id, holiday_date)
      );

      CREATE TABLE IF NOT EXISTS sync_queue (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL DEFAULT '',
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        payload TEXT NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sync_queue_user
        ON sync_queue (user_id, created_at ASC);

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subject_attendance (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        attendance_date TEXT NOT NULL,
        period INTEGER NOT NULL,
        subject_code TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (user_id, attendance_date, period)
      );

      CREATE INDEX IF NOT EXISTS idx_local_subject_attendance_user_date
        ON subject_attendance (user_id, attendance_date DESC);
    `);

    dbInstance = db;
    return db;
  })();

  return initPromise;
}

export async function getAppSettings(): Promise<AppSettings> {
  try {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM app_settings WHERE key = ?',
      ['settings']
    );
    if (!row) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ['settings', JSON.stringify(settings)]
  );
}
