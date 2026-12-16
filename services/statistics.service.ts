import {
  AppSettings,
  AttendanceRecord,
  DailyDurationPoint,
  HolidayRecord,
  MonthlyStatPoint,
  OverallStatistics,
  WeekdayStatPoint,
} from '../types';
import {
  calculateDurationMinutes,
  enumerateDates,
  getWeekdayIndex,
  toDateStringInTimezone,
} from '../utils/date';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Aggregates multiple sessions on the same day into a single daily summary.
 */
interface DailySummary {
  date: string;
  status: AttendanceRecord['status'];
  durationMinutes: number;
}

const STATUS_PRIORITY: Record<AttendanceRecord['status'], number> = {
  holiday: 6,
  present: 5,
  late: 4,
  half_day: 3,
  leave: 2,
  absent: 1,
};

function aggregateByDate(records: AttendanceRecord[]): Map<string, DailySummary> {
  const map = new Map<string, DailySummary>();

  for (const r of records) {
    const mins = calculateDurationMinutes(r.check_in, r.check_out);
    const existing = map.get(r.attendance_date);
    if (!existing) {
      map.set(r.attendance_date, {
        date: r.attendance_date,
        status: r.status,
        durationMinutes: mins,
      });
    } else {
      existing.durationMinutes += mins;
      if (STATUS_PRIORITY[r.status] > STATUS_PRIORITY[existing.status]) {
        existing.status = r.status;
      }
    }
  }

  return map;
}

/**
 * Calculates overall attendance statistics for a given date range [startDate, endDate].
 *
 * Formula:
 *   Recorded Attendance % = (Weighted Present Days / Eligible Recorded Working Days) * 100
 *   Expected Attendance % = (Weighted Present Days / Expected Working Days up to today) * 100
 *
 * Rules:
 *   - Holidays (from records or holidays table) are excluded from eligible working days.
 *   - Approved leave is excluded from eligible working days when settings.excludeApprovedLeave is true.
 *   - Half days contribute settings.halfDayWeight (default 0.5) to present days.
 *   - Late days count as present (1.0) in attendance percentage.
 *   - Future dates (> today in user's timezone) are never counted as absences.
 */
export function calculateOverallStatistics(
  records: AttendanceRecord[],
  holidays: HolidayRecord[],
  settings: AppSettings,
  startDate?: string,
  endDate?: string
): OverallStatistics {
  const todayStr = toDateStringInTimezone(new Date(), settings.timezone);
  const effectiveEnd = endDate && endDate < todayStr ? endDate : todayStr;

  const filtered = records.filter((r) => {
    if (startDate && r.attendance_date < startDate) return false;
    if (r.attendance_date > effectiveEnd) return false;
    return true;
  });

  const holidayDates = new Set(holidays.map((h) => h.holiday_date));
  const dailyMap = aggregateByDate(filtered);

  let totalPresentDays = 0;
  let totalAbsentDays = 0;
  let totalHalfDays = 0;
  let totalLateDays = 0;
  let totalLeaveDays = 0;
  let totalHolidays = 0;
  let totalDurationMinutes = 0;

  for (const summary of dailyMap.values()) {
    totalDurationMinutes += summary.durationMinutes;

    if (holidayDates.has(summary.date) || summary.status === 'holiday') {
      totalHolidays++;
      continue;
    }

    switch (summary.status) {
      case 'present':
        totalPresentDays++;
        break;
      case 'late':
        totalLateDays++;
        break;
      case 'half_day':
        totalHalfDays++;
        break;
      case 'absent':
        totalAbsentDays++;
        break;
      case 'leave':
        totalLeaveDays++;
        break;
    }
  }

  // Count additional holidays from holidays table in range that had no attendance record
  for (const hDate of holidayDates) {
    if (
      (!startDate || hDate >= startDate) &&
      hDate <= effectiveEnd &&
      !dailyMap.has(hDate)
    ) {
      totalHolidays++;
    }
  }

  const weightedPresent =
    totalPresentDays + totalLateDays + totalHalfDays * settings.halfDayWeight;

  const recordedNonHolidayDays =
    totalPresentDays +
    totalLateDays +
    totalHalfDays +
    totalAbsentDays +
    (settings.excludeApprovedLeave ? 0 : totalLeaveDays);

  const recordedAttendancePercentage =
    recordedNonHolidayDays > 0
      ? Math.min(100, Math.round((weightedPresent / recordedNonHolidayDays) * 1000) / 10)
      : 0;

  // Expected working days in [startDate, effectiveEnd] based on settings.workingDays
  let expectedWorkingDays = 0;
  if (startDate && startDate <= effectiveEnd) {
    const allDates = enumerateDates(startDate, effectiveEnd);
    for (const d of allDates) {
      const weekday = getWeekdayIndex(d);
      if (!settings.workingDays.includes(weekday)) continue;
      if (holidayDates.has(d)) continue;
      const rec = dailyMap.get(d);
      if (rec?.status === 'holiday') continue;
      if (settings.excludeApprovedLeave && rec?.status === 'leave') continue;
      expectedWorkingDays++;
    }
  } else {
    expectedWorkingDays = recordedNonHolidayDays;
  }

  const expectedAttendancePercentage =
    expectedWorkingDays > 0
      ? Math.min(100, Math.round((weightedPresent / expectedWorkingDays) * 1000) / 10)
      : 0;

  const activeWorkDays = totalPresentDays + totalLateDays + totalHalfDays;
  const averageDailyDurationMinutes =
    activeWorkDays > 0 ? Math.round(totalDurationMinutes / activeWorkDays) : 0;

  return {
    totalRecordedDays: dailyMap.size,
    totalPresentDays: totalPresentDays + totalLateDays,
    totalAbsentDays,
    totalHalfDays,
    totalLateDays,
    totalLeaveDays,
    totalHolidays,
    eligibleWorkingDays: recordedNonHolidayDays,
    expectedWorkingDays,
    recordedAttendancePercentage,
    expectedAttendancePercentage,
    totalDurationMinutes,
    averageDailyDurationMinutes,
  };
}

/**
 * Calculates monthly statistics for a given year (e.g. 2026).
 */
export function calculateMonthlyStatistics(
  records: AttendanceRecord[],
  holidays: HolidayRecord[],
  settings: AppSettings,
  year: number
): MonthlyStatPoint[] {
  const todayStr = toDateStringInTimezone(new Date(), settings.timezone);
  const points: MonthlyStatPoint[] = [];

  for (let m = 0; m < 12; m++) {
    const monthStr = String(m + 1).padStart(2, '0');
    const monthKey = `${year}-${monthStr}`;
    const startDate = `${monthKey}-01`;
    const lastDay = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    const endDate = `${monthKey}-${String(lastDay).padStart(2, '0')}`;

    if (startDate > todayStr) {
      points.push({
        monthKey,
        label: MONTH_NAMES[m],
        presentDays: 0,
        absentDays: 0,
        halfDays: 0,
        lateDays: 0,
        leaveDays: 0,
        holidays: 0,
        eligibleWorkingDays: 0,
        attendancePercentage: 0,
        totalDurationMinutes: 0,
        averageDailyDurationMinutes: 0,
      });
      continue;
    }

    const stats = calculateOverallStatistics(
      records,
      holidays,
      settings,
      startDate,
      endDate
    );

    points.push({
      monthKey,
      label: MONTH_NAMES[m],
      presentDays: stats.totalPresentDays,
      absentDays: stats.totalAbsentDays,
      halfDays: stats.totalHalfDays,
      lateDays: stats.totalLateDays,
      leaveDays: stats.totalLeaveDays,
      holidays: stats.totalHolidays,
      eligibleWorkingDays: stats.eligibleWorkingDays,
      attendancePercentage: stats.recordedAttendancePercentage,
      totalDurationMinutes: stats.totalDurationMinutes,
      averageDailyDurationMinutes: stats.averageDailyDurationMinutes,
    });
  }

  return points;
}

/**
 * Calculates attendance breakdown by weekday (Sun-Sat).
 */
export function calculateWeeklyStatistics(
  records: AttendanceRecord[],
  settings: AppSettings,
  startDate?: string,
  endDate?: string
): WeekdayStatPoint[] {
  const todayStr = toDateStringInTimezone(new Date(), settings.timezone);
  const effectiveEnd = endDate && endDate < todayStr ? endDate : todayStr;

  const filtered = records.filter((r) => {
    if (startDate && r.attendance_date < startDate) return false;
    if (r.attendance_date > effectiveEnd) return false;
    return true;
  });

  const dailyMap = aggregateByDate(filtered);

  const buckets = Array.from({ length: 7 }, (_, i) => ({
    weekday: i,
    label: WEEKDAY_NAMES[i],
    presentCount: 0,
    weightedPresent: 0,
    eligibleCount: 0,
    totalDurationMinutes: 0,
  }));

  for (const summary of dailyMap.values()) {
    const wd = getWeekdayIndex(summary.date);
    const b = buckets[wd];
    if (summary.status === 'holiday') continue;
    if (settings.excludeApprovedLeave && summary.status === 'leave') continue;

    b.eligibleCount++;
    b.totalDurationMinutes += summary.durationMinutes;

    if (summary.status === 'present' || summary.status === 'late') {
      b.presentCount++;
      b.weightedPresent += 1;
    } else if (summary.status === 'half_day') {
      b.weightedPresent += settings.halfDayWeight;
    }
  }

  return buckets.map((b) => ({
    weekday: b.weekday,
    label: b.label,
    presentDays: b.presentCount,
    totalRecordedDays: b.eligibleCount,
    averageDurationMinutes:
      b.presentCount > 0 ? Math.round(b.totalDurationMinutes / b.presentCount) : 0,
    attendancePercentage:
      b.eligibleCount > 0
        ? Math.round((b.weightedPresent / b.eligibleCount) * 1000) / 10
        : 0,
  }));
}

/**
 * Returns daily attendance duration points for charting (up to last N days in range).
 */
export function calculateDailyDurations(
  records: AttendanceRecord[],
  startDate: string,
  endDate: string,
  maxPoints = 14
): DailyDurationPoint[] {
  const filtered = records.filter(
    (r) => r.attendance_date >= startDate && r.attendance_date <= endDate
  );
  const dailyMap = aggregateByDate(filtered);

  const sorted = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return sorted.slice(-maxPoints).map((d) => ({
    date: d.date,
    label: d.date.slice(5), // MM-DD
    hours: Math.round((d.durationMinutes / 60) * 10) / 10,
    status: d.status,
  }));
}
