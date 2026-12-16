export type AttendanceStatus =
  | 'present'
  | 'absent'
  | 'half_day'
  | 'late'
  | 'holiday'
  | 'leave';

export type SyncStatus = 'synced' | 'pending' | 'sync_failed';

export type AttendanceMode = 'single' | 'multi';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface Profile {
  id: string;
  display_name: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  user_id: string;
  attendance_date: string; // YYYY-MM-DD
  session_number: number;
  check_in: string | null; // ISO UTC timestamp
  check_out: string | null; // ISO UTC timestamp
  status: AttendanceStatus;
  notes: string | null;
  is_manual: boolean;
  created_at: string; // ISO UTC timestamp
  updated_at: string; // ISO UTC timestamp
  sync_status?: SyncStatus;
  sync_error?: string | null;
  deleted_at?: string | null;
}

export interface HolidayRecord {
  id: string;
  user_id: string;
  holiday_date: string; // YYYY-MM-DD
  title: string;
  created_at: string;
  sync_status?: SyncStatus;
}

export interface SyncQueueItem {
  id: string;
  user_id: string;
  entity_type: 'attendance' | 'holiday' | 'profile' | 'subject_attendance';
  entity_id: string;
  operation: 'upsert' | 'delete';
  payload: string; // JSON stringified
  retry_count: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppSettings {
  theme: ThemePreference;
  timezone: string;
  attendanceMode: AttendanceMode;
  halfDayWeight: number; // e.g. 0.5
  excludeApprovedLeave: boolean;
  workingDays: number[]; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  lateThresholdTime: string; // HH:mm, e.g. "09:30"
  defaultCheckInStatus: AttendanceStatus;
}

export interface DateRangeFilter {
  preset:
    | 'this_week'
    | 'this_month'
    | 'last_month'
    | 'last_3_months'
    | 'last_6_months'
    | 'this_year'
    | 'custom';
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

export interface OverallStatistics {
  totalRecordedDays: number;
  totalPresentDays: number;
  totalAbsentDays: number;
  totalHalfDays: number;
  totalLateDays: number;
  totalLeaveDays: number;
  totalHolidays: number;
  eligibleWorkingDays: number;
  expectedWorkingDays: number;
  recordedAttendancePercentage: number;
  expectedAttendancePercentage: number;
  totalDurationMinutes: number;
  averageDailyDurationMinutes: number;
}

export interface MonthlyStatPoint {
  monthKey: string; // YYYY-MM
  label: string; // e.g. "Jan"
  presentDays: number;
  absentDays: number;
  halfDays: number;
  lateDays: number;
  leaveDays: number;
  holidays: number;
  eligibleWorkingDays: number;
  attendancePercentage: number;
  totalDurationMinutes: number;
  averageDailyDurationMinutes: number;
}

export interface WeekdayStatPoint {
  weekday: number; // 0-6
  label: string; // Sun, Mon, ...
  presentDays: number;
  totalRecordedDays: number;
  averageDurationMinutes: number;
  attendancePercentage: number;
}

export interface DailyDurationPoint {
  date: string; // YYYY-MM-DD
  label: string;
  hours: number;
  status: AttendanceStatus;
}
