import { getDatabase } from '../lib/sqlite';
import {
  AppSettings,
  AttendanceRecord,
  AttendanceStatus,
  HolidayRecord,
} from '../types';
import {
  calculateDurationMinutes,
  formatDisplayDate,
  formatDuration,
  formatTimeInTimezone,
  getDayOfWeek,
  toDateStringInTimezone,
} from '../utils/date';
import { generateUUID } from '../utils/uuid';
import { enqueueSyncItem, synchronizeAll } from './sync.service';

interface AttendanceRow {
  id: string;
  user_id: string;
  attendance_date: string;
  session_number: number;
  check_in: string | null;
  check_out: string | null;
  status: AttendanceStatus;
  notes: string | null;
  is_manual: number;
  created_at: string;
  updated_at: string;
  sync_status: 'synced' | 'pending' | 'sync_failed';
  sync_error: string | null;
  deleted_at: string | null;
}

function mapRowToRecord(row: AttendanceRow): AttendanceRecord {
  return {
    ...row,
    is_manual: Boolean(row.is_manual),
  };
}

export async function getAttendanceRecords(
  userId: string
): Promise<AttendanceRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<AttendanceRow>(
    `SELECT * FROM attendance
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY attendance_date DESC, session_number DESC`,
    [userId]
  );
  return rows.map(mapRowToRecord);
}

export async function getTodayAttendance(
  userId: string,
  timezone: string
): Promise<AttendanceRecord[]> {
  const today = toDateStringInTimezone(new Date(), timezone);
  const db = await getDatabase();
  const rows = await db.getAllAsync<AttendanceRow>(
    `SELECT * FROM attendance
     WHERE user_id = ? AND attendance_date = ? AND deleted_at IS NULL
     ORDER BY session_number ASC`,
    [userId, today]
  );
  return rows.map(mapRowToRecord);
}

export async function checkIn(
  userId: string,
  settings: AppSettings
): Promise<{ record: AttendanceRecord | null; error: string | null }> {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = toDateStringInTimezone(now, settings.timezone);
  const db = await getDatabase();

  const existingToday = await getTodayAttendance(userId, settings.timezone);

  // Check if there is an active (unclosed) session
  const activeSession = existingToday.find((r) => r.check_in && !r.check_out);
  if (activeSession) {
    return {
      record: null,
      error: 'You already have an active check-in session. Please check out first.',
    };
  }

  // In single-session mode, prevent duplicate check-in for the same day
  if (settings.attendanceMode === 'single' && existingToday.length > 0) {
    return {
      record: null,
      error:
        'Attendance is already registered for today. Enable multi-session mode in Settings to add another session.',
    };
  }

  const nextSessionNumber =
    existingToday.length > 0
      ? Math.max(...existingToday.map((r) => r.session_number)) + 1
      : 1;

  // Determine if late based on settings.lateThresholdTime (HH:mm)
  let status: AttendanceStatus = settings.defaultCheckInStatus || 'present';
  if (status === 'present' && settings.lateThresholdTime) {
    const [thH, thM] = settings.lateThresholdTime.split(':').map(Number);
    const localTimeStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: settings.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
    const [curH, curM] = localTimeStr.split(':').map(Number);
    if (
      !Number.isNaN(thH) &&
      !Number.isNaN(curH) &&
      (curH > thH || (curH === thH && curM > thM))
    ) {
      status = 'late';
    }
  }

  const record: AttendanceRecord = {
    id: generateUUID(),
    user_id: userId,
    attendance_date: today,
    session_number: nextSessionNumber,
    check_in: nowIso,
    check_out: null,
    status,
    notes: null,
    is_manual: false,
    created_at: nowIso,
    updated_at: nowIso,
    sync_status: 'pending',
    sync_error: null,
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO attendance (
        id, user_id, attendance_date, session_number, check_in, check_out,
        status, notes, is_manual, created_at, updated_at, sync_status, sync_error, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'pending', NULL, NULL)`,
      [
        record.id,
        record.user_id,
        record.attendance_date,
        record.session_number,
        record.check_in,
        record.check_out,
        record.status,
        record.notes,
        record.created_at,
        record.updated_at,
      ]
    );

    await enqueueSyncItem(userId, 'attendance', record.id, 'upsert', record, db);
  });
  synchronizeAll(userId).catch(() => {});

  return { record, error: null };
}

export async function checkOut(
  userId: string,
  settings: AppSettings
): Promise<{ record: AttendanceRecord | null; error: string | null }> {
  const now = new Date();
  const nowIso = now.toISOString();
  const existingToday = await getTodayAttendance(userId, settings.timezone);

  const activeSession = existingToday.find((r) => r.check_in && !r.check_out);
  if (!activeSession) {
    return {
      record: null,
      error: 'No active check-in found for today. Please check in first.',
    };
  }

  if (
    activeSession.check_in &&
    new Date(nowIso).getTime() < new Date(activeSession.check_in).getTime()
  ) {
    return {
      record: null,
      error: 'Check-out time cannot be earlier than check-in time.',
    };
  }

  const updatedRecord: AttendanceRecord = {
    ...activeSession,
    check_out: nowIso,
    updated_at: nowIso,
    sync_status: 'pending',
    sync_error: null,
  };

  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE attendance
       SET check_out = ?, updated_at = ?, sync_status = 'pending', sync_error = NULL
       WHERE id = ? AND user_id = ?`,
      [updatedRecord.check_out, updatedRecord.updated_at, updatedRecord.id, userId]
    );

    await enqueueSyncItem(
      userId,
      'attendance',
      updatedRecord.id,
      'upsert',
      updatedRecord,
      db
    );
  });
  synchronizeAll(userId).catch(() => {});

  return { record: updatedRecord, error: null };
}

export interface ManualAttendanceInput {
  attendance_date: string; // YYYY-MM-DD
  check_in: string | null; // ISO UTC
  check_out: string | null; // ISO UTC
  status: AttendanceStatus;
  notes: string | null;
}

export async function createManualAttendance(
  userId: string,
  input: ManualAttendanceInput,
  settings: AppSettings
): Promise<{ record: AttendanceRecord | null; error: string | null }> {
  if (input.check_in && input.check_out) {
    if (new Date(input.check_out).getTime() < new Date(input.check_in).getTime()) {
      return {
        record: null,
        error: 'Check-out time cannot be earlier than check-in time.',
      };
    }
  }

  const db = await getDatabase();
  const existing = await db.getAllAsync<AttendanceRow>(
    `SELECT * FROM attendance
     WHERE user_id = ? AND attendance_date = ? AND deleted_at IS NULL
     ORDER BY session_number ASC`,
    [userId, input.attendance_date]
  );

  if (settings.attendanceMode === 'single' && existing.length > 0) {
    return {
      record: null,
      error:
        'An attendance record already exists for this date. Edit the existing record or enable multi-session mode.',
    };
  }

  const nextSession =
    existing.length > 0
      ? Math.max(...existing.map((r) => r.session_number)) + 1
      : 1;

  const nowIso = new Date().toISOString();
  const record: AttendanceRecord = {
    id: generateUUID(),
    user_id: userId,
    attendance_date: input.attendance_date,
    session_number: nextSession,
    check_in: input.check_in,
    check_out: input.check_out,
    status: input.status,
    notes: input.notes?.trim() || null,
    is_manual: true,
    created_at: nowIso,
    updated_at: nowIso,
    sync_status: 'pending',
    sync_error: null,
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO attendance (
        id, user_id, attendance_date, session_number, check_in, check_out,
        status, notes, is_manual, created_at, updated_at, sync_status, sync_error, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'pending', NULL, NULL)`,
      [
        record.id,
        record.user_id,
        record.attendance_date,
        record.session_number,
        record.check_in,
        record.check_out,
        record.status,
        record.notes,
        record.created_at,
        record.updated_at,
      ]
    );

    await enqueueSyncItem(userId, 'attendance', record.id, 'upsert', record, db);
  });
  synchronizeAll(userId).catch(() => {});

  return { record, error: null };
}

export async function updateAttendanceRecord(
  userId: string,
  id: string,
  updates: Partial<ManualAttendanceInput>
): Promise<{ record: AttendanceRecord | null; error: string | null }> {
  const db = await getDatabase();
  const existingRow = await db.getFirstAsync<AttendanceRow>(
    'SELECT * FROM attendance WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
    [id, userId]
  );

  if (!existingRow) {
    return { record: null, error: 'Attendance record not found.' };
  }

  const existing = mapRowToRecord(existingRow);
  const nextCheckIn =
    updates.check_in !== undefined ? updates.check_in : existing.check_in;
  const nextCheckOut =
    updates.check_out !== undefined ? updates.check_out : existing.check_out;

  if (nextCheckIn && nextCheckOut) {
    if (new Date(nextCheckOut).getTime() < new Date(nextCheckIn).getTime()) {
      return {
        record: null,
        error: 'Check-out time cannot be earlier than check-in time.',
      };
    }
  }

  const nowIso = new Date().toISOString();
  const updated: AttendanceRecord = {
    ...existing,
    attendance_date: updates.attendance_date ?? existing.attendance_date,
    check_in: nextCheckIn,
    check_out: nextCheckOut,
    status: updates.status ?? existing.status,
    notes: updates.notes !== undefined ? updates.notes?.trim() || null : existing.notes,
    updated_at: nowIso,
    sync_status: 'pending',
    sync_error: null,
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE attendance
       SET attendance_date = ?, check_in = ?, check_out = ?, status = ?, notes = ?,
           updated_at = ?, sync_status = 'pending', sync_error = NULL
       WHERE id = ? AND user_id = ?`,
      [
        updated.attendance_date,
        updated.check_in,
        updated.check_out,
        updated.status,
        updated.notes,
        updated.updated_at,
        updated.id,
        userId,
      ]
    );

    await enqueueSyncItem(userId, 'attendance', updated.id, 'upsert', updated, db);
  });
  synchronizeAll(userId).catch(() => {});

  return { record: updated, error: null };
}

export async function deleteAttendanceRecord(
  userId: string,
  id: string
): Promise<{ error: string | null }> {
  const db = await getDatabase();
  const nowIso = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE attendance
       SET deleted_at = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      [nowIso, nowIso, id, userId]
    );

    await enqueueSyncItem(userId, 'attendance', id, 'delete', { id, user_id: userId }, db);
  });
  synchronizeAll(userId).catch(() => {});

  return { error: null };
}

export async function getHolidays(userId: string): Promise<HolidayRecord[]> {
  const db = await getDatabase();
  return db.getAllAsync<HolidayRecord>(
    'SELECT * FROM holidays WHERE user_id = ? ORDER BY holiday_date ASC',
    [userId]
  );
}

export async function addHoliday(
  userId: string,
  holidayDate: string,
  title: string
): Promise<{ holiday: HolidayRecord | null; error: string | null }> {
  if (!title.trim()) {
    return { holiday: null, error: 'Holiday title is required.' };
  }

  const db = await getDatabase();
  const nowIso = new Date().toISOString();
  const holiday: HolidayRecord = {
    id: generateUUID(),
    user_id: userId,
    holiday_date: holidayDate,
    title: title.trim(),
    created_at: nowIso,
    sync_status: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO holidays (id, user_id, holiday_date, title, created_at, sync_status)
       VALUES (?, ?, ?, ?, ?, 'pending')
       ON CONFLICT(user_id, holiday_date) DO UPDATE SET
         title = excluded.title,
         sync_status = 'pending'`,
      [holiday.id, holiday.user_id, holiday.holiday_date, holiday.title, holiday.created_at]
    );

    await enqueueSyncItem(userId, 'holiday', holiday.id, 'upsert', holiday, db);
  });
  synchronizeAll(userId).catch(() => {});

  return { holiday, error: null };
}

export async function deleteHoliday(
  userId: string,
  id: string
): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM holidays WHERE id = ? AND user_id = ?', [id, userId]);
    await enqueueSyncItem(userId, 'holiday', id, 'delete', { id, user_id: userId }, db);
  });
  synchronizeAll(userId).catch(() => {});
}

export function exportAttendanceToCSV(
  records: AttendanceRecord[],
  timezone: string
): string {
  const header = [
    'Date',
    'Day',
    'Session',
    'Check In',
    'Check Out',
    'Duration',
    'Status',
    'Notes',
    'Manual',
  ].join(',');

  const rows = records.map((r) => {
    const mins = calculateDurationMinutes(r.check_in, r.check_out);
    const escape = (val: string | null | undefined) => {
      const s = (val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };

    return [
      escape(formatDisplayDate(r.attendance_date)),
      escape(getDayOfWeek(r.attendance_date, true)),
      r.session_number,
      escape(formatTimeInTimezone(r.check_in, timezone)),
      escape(formatTimeInTimezone(r.check_out, timezone)),
      escape(formatDuration(mins)),
      escape(r.status),
      escape(r.notes),
      r.is_manual ? 'Yes' : 'No',
    ].join(',');
  });

  return [header, ...rows].join('\n');
}
