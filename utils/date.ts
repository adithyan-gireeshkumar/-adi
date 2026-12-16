import { DateRangeFilter } from '../types';

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns YYYY-MM-DD in the given IANA timezone for a Date (defaults to now).
 */
export function toDateStringInTimezone(
  date: Date = new Date(),
  timezone: string = DEFAULT_TIMEZONE
): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);

    const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
    const month = parts.find((p) => p.type === 'month')?.value ?? '01';
    const day = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${year}-${month}-${day}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Converts a YYYY-MM-DD date string and HH:MM time string in a specific IANA timezone
 * into a UTC ISO string.
 */
export function zonedDateTimeToUtcIso(
  dateStr: string,
  hhmm: string,
  timezone: string = DEFAULT_TIMEZONE
): string | null {
  const trimmed = hhmm.trim();
  if (!trimmed || !/^\d{2}:\d{2}$/.test(trimmed)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = trimmed.split(':').map(Number);
  if (!y || !m || !d || hh > 23 || mm > 59) return null;

  // Start with a UTC guess
  const utcGuess = new Date(Date.UTC(y, m - 1, d, hh, mm, 0, 0));
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(utcGuess);

    const p = (type: string) =>
      Number(parts.find((x) => x.type === type)?.value ?? 0);
    const tzHour = p('hour') === 24 ? 0 : p('hour');
    const tzAsUtc = Date.UTC(
      p('year'),
      p('month') - 1,
      p('day'),
      tzHour,
      p('minute'),
      p('second')
    );

    const offsetMs = tzAsUtc - utcGuess.getTime();
    return new Date(utcGuess.getTime() - offsetMs).toISOString();
  } catch {
    return utcGuess.toISOString();
  }
}

/**
 * Formats an ISO UTC timestamp into a localized time string (e.g. "09:30 AM").
 */
export function formatTimeInTimezone(
  isoString: string | null | undefined,
  timezone: string = DEFAULT_TIMEZONE
): string {
  if (!isoString) return '--:--';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--:--';
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toTimeString().slice(0, 5);
  }
}

/**
 * Formats YYYY-MM-DD into a readable date, e.g., "16 Dec 2026".
 */
export function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Returns the day of week name for YYYY-MM-DD, e.g., "Wednesday" or "Wed".
 */
export function getDayOfWeek(dateStr: string, short = false): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return '';
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: short ? 'short' : 'long',
  }).format(date);
}

/**
 * Returns 0 (Sunday) through 6 (Saturday) for YYYY-MM-DD.
 */
export function getWeekdayIndex(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return 0;
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Computes duration in whole minutes between two ISO timestamps.
 */
export function calculateDurationMinutes(
  checkInIso: string | null | undefined,
  checkOutIso: string | null | undefined
): number {
  if (!checkInIso || !checkOutIso) return 0;
  const start = new Date(checkInIso).getTime();
  const end = new Date(checkOutIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.round((end - start) / 60000);
}

/**
 * Formats minutes into "Xh Ym" (e.g. "8h 15m").
 */
export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '0h 0m';
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `${hrs}h ${mins}m`;
}

/**
 * Builds a DateRangeFilter for a given preset relative to today in the user's timezone.
 */
export function getDateRangeForPreset(
  preset: Exclude<DateRangeFilter['preset'], 'custom'>,
  timezone: string = DEFAULT_TIMEZONE
): DateRangeFilter {
  const todayStr = toDateStringInTimezone(new Date(), timezone);
  const [y, m, d] = todayStr.split('-').map(Number);
  const today = new Date(Date.UTC(y, m - 1, d));

  let start = new Date(today);
  let end = new Date(today);

  switch (preset) {
    case 'this_week': {
      const day = today.getUTCDay();
      const diffToMonday = day === 0 ? 6 : day - 1;
      start.setUTCDate(today.getUTCDate() - diffToMonday);
      break;
    }
    case 'this_month': {
      start = new Date(Date.UTC(y, m - 1, 1));
      break;
    }
    case 'last_month': {
      start = new Date(Date.UTC(y, m - 2, 1));
      end = new Date(Date.UTC(y, m - 1, 0));
      break;
    }
    case 'last_3_months': {
      start = new Date(Date.UTC(y, m - 3, 1));
      break;
    }
    case 'last_6_months': {
      start = new Date(Date.UTC(y, m - 6, 1));
      break;
    }
    case 'this_year': {
      start = new Date(Date.UTC(y, 0, 1));
      break;
    }
  }

  return {
    preset,
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

/**
 * Enumerates all YYYY-MM-DD dates between startDate and endDate inclusive.
 */
export function enumerateDates(startDate: string, endDate: string): string[] {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return [];

  const current = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));
  const dates: string[] = [];

  while (current <= end) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}
