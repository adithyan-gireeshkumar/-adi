import { ITA_SUBJECTS } from '../constants/timetable';
import { getDatabase } from '../lib/sqlite';
import { isSupabaseConfigured } from '../lib/supabase';
import { generateUUID } from '../utils/uuid';
import { enqueueSyncItem } from './sync.service';

export type SubjectAttendanceStatus = 'present' | 'absent' | 'leave';

export interface SubjectAttendanceRecord {
  id: string;
  user_id: string;
  attendance_date: string;
  period: number;
  subject_code: string;
  status: SubjectAttendanceStatus;
  created_at: string;
  updated_at: string;
}

export interface SubjectStat {
  code: string;
  shortName: string;
  name: string;
  courseCode: string;
  present: number;
  absent: number;
  leave: number;
  total: number;
  percentage: number;
}

export async function getSubjectAttendance(
  userId: string
): Promise<SubjectAttendanceRecord[]> {
  const db = await getDatabase();
  return db.getAllAsync<SubjectAttendanceRecord>(
    `SELECT * FROM subject_attendance
     WHERE user_id = ?
     ORDER BY attendance_date DESC, period ASC`,
    [userId]
  );
}

export async function markPeriodAttendance(
  userId: string,
  attendanceDate: string,
  period: number,
  subjectCode: string,
  status: SubjectAttendanceStatus
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = generateUUID();

  await db.runAsync(
    `INSERT INTO subject_attendance (
      id, user_id, attendance_date, period, subject_code, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, attendance_date, period) DO UPDATE SET
      subject_code = excluded.subject_code,
      status = excluded.status,
      updated_at = excluded.updated_at`,
    [id, userId, attendanceDate, period, subjectCode, status, now, now]
  );

  const record = await db.getFirstAsync<SubjectAttendanceRecord>(
    `SELECT * FROM subject_attendance
     WHERE user_id = ? AND attendance_date = ? AND period = ?`,
    [userId, attendanceDate, period]
  );
  if (record && isSupabaseConfigured) {
    await enqueueSyncItem(
      userId,
      'subject_attendance',
      `${attendanceDate}:${period}`,
      'upsert',
      record,
      db
    );
  }
}

export function calculateSubjectStats(
  records: SubjectAttendanceRecord[]
): SubjectStat[] {
  const counts = new Map<
    string,
    { present: number; absent: number; leave: number }
  >();

  for (const code of Object.keys(ITA_SUBJECTS)) {
    counts.set(code, { present: 0, absent: 0, leave: 0 });
  }

  for (const r of records) {
    const c = counts.get(r.subject_code) ?? { present: 0, absent: 0, leave: 0 };
    if (r.status === 'present') c.present++;
    else if (r.status === 'absent') c.absent++;
    else if (r.status === 'leave') c.leave++;
    counts.set(r.subject_code, c);
  }

  return Object.values(ITA_SUBJECTS).map((subj) => {
    const c = counts.get(subj.code) ?? { present: 0, absent: 0, leave: 0 };
    const eligible = c.present + c.absent;
    const percentage =
      eligible > 0 ? Math.round((c.present / eligible) * 1000) / 10 : 0;

    return {
      code: subj.code,
      shortName: subj.shortName,
      name: subj.name,
      courseCode: subj.courseCode,
      present: c.present,
      absent: c.absent,
      leave: c.leave,
      total: eligible,
      percentage,
    };
  });
}
