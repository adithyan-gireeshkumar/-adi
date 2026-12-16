import type { SQLiteDatabase } from 'expo-sqlite';
import { isOnline } from '../lib/network';
import { getDatabase } from '../lib/sqlite';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { AttendanceRecord, HolidayRecord, SyncQueueItem } from '../types';
import { generateUUID } from '../utils/uuid';

export interface SyncSummary {
  pushed: number;
  pulled: number;
  failed: number;
  lastSyncedAt: string | null;
  error: string | null;
}

let isSyncing = false;

export async function enqueueSyncItem(
  userId: string,
  entityType: SyncQueueItem['entity_type'],
  entityId: string,
  operation: SyncQueueItem['operation'],
  payload: unknown,
  dbOverride?: SQLiteDatabase
): Promise<void> {
  const db = dbOverride ?? (await getDatabase());
  const now = new Date().toISOString();

  // Deduplicate pending queue items for the same user + entity
  await db.runAsync(
    'DELETE FROM sync_queue WHERE user_id = ? AND entity_type = ? AND entity_id = ?',
    [userId, entityType, entityId]
  );

  await db.runAsync(
    `INSERT INTO sync_queue (id, user_id, entity_type, entity_id, operation, payload, retry_count, last_error, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
    [
      generateUUID(),
      userId,
      entityType,
      entityId,
      operation,
      JSON.stringify(payload),
      now,
      now,
    ]
  );
}

export async function getPendingSyncCount(userId: string): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM sync_queue WHERE user_id = ?',
    [userId]
  );
  return row?.count ?? 0;
}

export async function getFailedSyncCount(userId: string): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) as count FROM attendance WHERE user_id = ? AND sync_status = 'sync_failed' AND deleted_at IS NULL",
    [userId]
  );
  return row?.count ?? 0;
}

/**
 * Synchronizes pending local changes to Supabase and pulls newer remote records.
 * Uses updated_at conflict resolution: newer timestamp wins.
 */
export async function synchronizeAll(userId: string): Promise<SyncSummary> {
  if (isSyncing) {
    return {
      pushed: 0,
      pulled: 0,
      failed: 0,
      lastSyncedAt: null,
      error: 'Sync already in progress',
    };
  }

  if (!isSupabaseConfigured) {
    return {
      pushed: 0,
      pulled: 0,
      failed: 0,
      lastSyncedAt: null,
      error: 'Supabase is not configured',
    };
  }

  const online = await isOnline();
  if (!online) {
    return {
      pushed: 0,
      pulled: 0,
      failed: 0,
      lastSyncedAt: null,
      error: 'Device is offline',
    };
  }

  isSyncing = true;
  let pushed = 0;
  let pulled = 0;
  let failed = 0;

  try {
    const db = await getDatabase();
    const queueItems = await db.getAllAsync<SyncQueueItem>(
      'SELECT * FROM sync_queue WHERE user_id = ? ORDER BY created_at ASC',
      [userId]
    );

    for (const item of queueItems) {
      try {
        if (item.entity_type === 'attendance') {
          if (item.operation === 'delete') {
            const { error } = await supabase
              .from('attendance')
              .delete()
              .eq('id', item.entity_id)
              .eq('user_id', userId);

            if (error) throw error;
            await db.runAsync('DELETE FROM attendance WHERE id = ?', [item.entity_id]);
          } else {
            const record = JSON.parse(item.payload) as AttendanceRecord;

            // Check remote updated_at for conflict resolution
            const { data: remote } = await supabase
              .from('attendance')
              .select('id, updated_at')
              .eq('id', record.id)
              .maybeSingle();

            if (
              remote &&
              new Date(remote.updated_at).getTime() >
                new Date(record.updated_at).getTime()
            ) {
              // Remote is newer; skip overwriting remote, will be pulled below
            } else {
              const { error } = await supabase.from('attendance').upsert(
                {
                  id: record.id,
                  user_id: record.user_id,
                  attendance_date: record.attendance_date,
                  session_number: record.session_number,
                  check_in: record.check_in,
                  check_out: record.check_out,
                  status: record.status,
                  notes: record.notes,
                  is_manual: record.is_manual,
                  created_at: record.created_at,
                  updated_at: record.updated_at,
                },
                { onConflict: 'id' }
              );
              if (error) throw error;
            }

            await db.runAsync(
              "UPDATE attendance SET sync_status = 'synced', sync_error = NULL WHERE id = ?",
              [record.id]
            );
          }
        } else if (item.entity_type === 'holiday') {
          if (item.operation === 'delete') {
            const { error } = await supabase
              .from('holidays')
              .delete()
              .eq('id', item.entity_id)
              .eq('user_id', userId);
            if (error) throw error;
            await db.runAsync('DELETE FROM holidays WHERE id = ?', [item.entity_id]);
          } else {
            const holiday = JSON.parse(item.payload) as HolidayRecord;
            const { error } = await supabase.from('holidays').upsert(
              {
                id: holiday.id,
                user_id: holiday.user_id,
                holiday_date: holiday.holiday_date,
                title: holiday.title,
                created_at: holiday.created_at,
              },
              { onConflict: 'id' }
            );
            if (error) throw error;
            await db.runAsync(
              "UPDATE holidays SET sync_status = 'synced' WHERE id = ?",
              [holiday.id]
            );
          }
        } else if (item.entity_type === 'subject_attendance') {
          const record = JSON.parse(item.payload) as {
            id: string;
            user_id: string;
            attendance_date: string;
            period: number;
            subject_code: string;
            status: 'present' | 'absent' | 'leave';
            created_at: string;
            updated_at: string;
          };
          const { error } = await supabase.from('subject_attendance').upsert(
            {
              id: record.id,
              user_id: userId,
              attendance_date: record.attendance_date,
              period: record.period,
              subject_code: record.subject_code,
              status: record.status,
              created_at: record.created_at,
              updated_at: record.updated_at,
            },
            { onConflict: 'user_id,attendance_date,period' }
          );
          if (error) throw error;
        }

        await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [item.id]);
        pushed++;
      } catch (err: any) {
        failed++;
        const msg = err?.message ?? 'Unknown sync error';
        await db.runAsync(
          'UPDATE sync_queue SET retry_count = retry_count + 1, last_error = ?, updated_at = ? WHERE id = ?',
          [msg, new Date().toISOString(), item.id]
        );
        if (item.entity_type === 'attendance') {
          await db.runAsync(
            "UPDATE attendance SET sync_status = 'sync_failed', sync_error = ? WHERE id = ?",
            [msg, item.entity_id]
          );
        }
      }
    }

    const pullErrors: string[] = [];
    const PAGE_SIZE = 500;
    let from = 0;

    // Pull latest attendance from Supabase with pagination
    while (true) {
      const { data: remoteAttendance, error: pullError } = await supabase
        .from('attendance')
        .select('*')
        .eq('user_id', userId)
        .order('attendance_date', { ascending: false })
        .range(from, from + PAGE_SIZE - 1);

      if (pullError) {
        pullErrors.push(`Attendance pull failed: ${pullError.message}`);
        break;
      }

      if (!remoteAttendance || remoteAttendance.length === 0) {
        break;
      }

      for (const remote of remoteAttendance) {
        const local = await db.getFirstAsync<{
          updated_at: string;
          sync_status: string;
          deleted_at: string | null;
        }>('SELECT updated_at, sync_status, deleted_at FROM attendance WHERE id = ?', [
          remote.id,
        ]);

        if (local?.deleted_at) continue;

        const shouldUpdate =
          !local ||
          (local.sync_status === 'synced' &&
            new Date(remote.updated_at).getTime() >=
              new Date(local.updated_at).getTime());

        if (shouldUpdate) {
          await db.runAsync(
            `INSERT INTO attendance (
              id, user_id, attendance_date, session_number, check_in, check_out,
              status, notes, is_manual, created_at, updated_at, sync_status, sync_error, deleted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', NULL, NULL)
            ON CONFLICT(id) DO UPDATE SET
              attendance_date = excluded.attendance_date,
              session_number = excluded.session_number,
              check_in = excluded.check_in,
              check_out = excluded.check_out,
              status = excluded.status,
              notes = excluded.notes,
              is_manual = excluded.is_manual,
              updated_at = excluded.updated_at,
              sync_status = 'synced',
              sync_error = NULL`,
            [
              remote.id,
              remote.user_id,
              remote.attendance_date,
              remote.session_number,
              remote.check_in,
              remote.check_out,
              remote.status,
              remote.notes,
              remote.is_manual ? 1 : 0,
              remote.created_at,
              remote.updated_at,
            ]
          );
          pulled++;
        }
      }

      if (remoteAttendance.length < PAGE_SIZE) {
        break;
      }
      from += PAGE_SIZE;
    }

    // Pull latest holidays
    const { data: remoteHolidays, error: holidayPullError } = await supabase
      .from('holidays')
      .select('*')
      .eq('user_id', userId);

    if (holidayPullError) {
      pullErrors.push(`Holidays pull failed: ${holidayPullError.message}`);
    } else if (remoteHolidays) {
      for (const h of remoteHolidays) {
        await db.runAsync(
          `INSERT INTO holidays (id, user_id, holiday_date, title, created_at, sync_status)
           VALUES (?, ?, ?, ?, ?, 'synced')
           ON CONFLICT(id) DO UPDATE SET
             holiday_date = excluded.holiday_date,
             title = excluded.title,
             sync_status = 'synced'`,
          [h.id, h.user_id, h.holiday_date, h.title, h.created_at]
        );
      }
    }

    // Pull subject marks while preserving any local edits still waiting to sync.
    const { data: remoteSubjectAttendance, error: subjectPullError } = await supabase
      .from('subject_attendance')
      .select('*')
      .eq('user_id', userId);

    if (subjectPullError) {
      pullErrors.push(`Subject attendance pull failed: ${subjectPullError.message}`);
    } else if (remoteSubjectAttendance) {
      for (const remote of remoteSubjectAttendance) {
        const local = await db.getFirstAsync<{ updated_at: string }>(
          `SELECT updated_at FROM subject_attendance
           WHERE user_id = ? AND attendance_date = ? AND period = ?`,
          [userId, remote.attendance_date, remote.period]
        );
        const hasPendingEdit = await db.getFirstAsync<{ id: string }>(
          `SELECT id FROM sync_queue
           WHERE user_id = ? AND entity_type = 'subject_attendance' AND entity_id = ?`,
          [userId, `${remote.attendance_date}:${remote.period}`]
        );
        if (hasPendingEdit) continue;
        if (!local || new Date(remote.updated_at).getTime() >= new Date(local.updated_at).getTime()) {
          await db.runAsync(
            `INSERT INTO subject_attendance (
              id, user_id, attendance_date, period, subject_code, status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, attendance_date, period) DO UPDATE SET
              subject_code = excluded.subject_code,
              status = excluded.status,
              updated_at = excluded.updated_at`,
            [remote.id, remote.user_id, remote.attendance_date, remote.period,
              remote.subject_code, remote.status, remote.created_at, remote.updated_at]
          );
          pulled++;
        }
      }
    }

    return {
      pushed,
      pulled,
      failed,
      lastSyncedAt: pullErrors.length === 0 ? new Date().toISOString() : null,
      error: pullErrors.length > 0 ? pullErrors.join('; ') : null,
    };
  } catch (err: any) {
    return {
      pushed,
      pulled,
      failed,
      lastSyncedAt: null,
      error: err?.message ?? 'Sync failed',
    };
  } finally {
    isSyncing = false;
  }
}
