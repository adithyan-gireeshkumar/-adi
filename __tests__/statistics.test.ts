/// <reference types="jest" />
import {
  calculateMonthlyStatistics,
  calculateOverallStatistics,
  calculateWeeklyStatistics,
} from '../services/statistics.service';
import { AppSettings, AttendanceRecord } from '../types';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  timezone: 'Asia/Kolkata',
  attendanceMode: 'single',
  halfDayWeight: 0.5,
  excludeApprovedLeave: true,
  workingDays: [1, 2, 3, 4, 5],
  lateThresholdTime: '09:30',
  defaultCheckInStatus: 'present',
};

const makeRecord = (
  date: string,
  status: AttendanceRecord['status'],
  checkInHour = 9,
  checkOutHour = 17
): AttendanceRecord => ({
  id: `id-${date}`,
  user_id: 'user-1',
  attendance_date: date,
  session_number: 1,
  check_in: `${date}T0${checkInHour}:00:00.000Z`,
  check_out: `${date}T${checkOutHour}:00:00.000Z`,
  status,
  notes: null,
  is_manual: false,
  created_at: `${date}T00:00:00.000Z`,
  updated_at: `${date}T00:00:00.000Z`,
});

describe('Statistics Service', () => {
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    timezone: 'UTC',
  };

  it('calculates overall attendance percentage excluding holidays and leave', () => {
    const records: AttendanceRecord[] = [
      makeRecord('2026-01-05', 'present'),
      makeRecord('2026-01-06', 'absent'),
      makeRecord('2026-01-07', 'half_day', 9, 13),
      makeRecord('2026-01-08', 'leave'),
      makeRecord('2026-01-09', 'holiday'),
    ];

    const stats = calculateOverallStatistics(
      records,
      [],
      settings,
      '2026-01-05',
      '2026-01-09'
    );

    expect(stats.totalPresentDays).toBe(1);
    expect(stats.totalAbsentDays).toBe(1);
    expect(stats.totalHalfDays).toBe(1);
    expect(stats.totalLeaveDays).toBe(1);
    expect(stats.totalHolidays).toBe(1);
    expect(stats.eligibleWorkingDays).toBe(3);
    expect(stats.recordedAttendancePercentage).toBe(50);
  });

  it('calculates monthly statistics for a given year', () => {
    const records: AttendanceRecord[] = [
      makeRecord('2026-02-02', 'present'),
      makeRecord('2026-02-03', 'present'),
    ];
    const monthly = calculateMonthlyStatistics(records, [], settings, 2026);
    expect(monthly).toHaveLength(12);
    expect(monthly[1].label).toBe('Feb');
    expect(monthly[1].presentDays).toBe(2);
    expect(monthly[1].attendancePercentage).toBe(100);
  });

  it('calculates weekly statistics by weekday', () => {
    const records: AttendanceRecord[] = [
      makeRecord('2026-01-05', 'present'),
      makeRecord('2026-01-12', 'absent'),
    ];
    const weekly = calculateWeeklyStatistics(
      records,
      settings,
      '2026-01-01',
      '2026-01-31'
    );
    const monday = weekly.find((w) => w.weekday === 1);
    expect(monday?.presentDays).toBe(1);
    expect(monday?.totalRecordedDays).toBe(2);
    expect(monday?.attendancePercentage).toBe(50);
  });

  it('counts holidays without attendance records even when no startDate is supplied', () => {
    const records: AttendanceRecord[] = [makeRecord('2026-01-05', 'present')];
    const holidays = [
      {
        id: 'h-1',
        user_id: 'user-1',
        holiday_date: '2026-01-26',
        title: 'Republic Day',
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ];
    const stats = calculateOverallStatistics(records, holidays, settings);
    expect(stats.totalHolidays).toBe(1);
    expect(stats.totalPresentDays).toBe(1);
  });

  it('aggregates multiple sessions on the same day using status priority', () => {
    const s1 = makeRecord('2026-01-05', 'absent', 9, 9);
    const s2 = {
      ...makeRecord('2026-01-05', 'half_day', 13, 17),
      id: 'id-2026-01-05-2',
      session_number: 2,
    };
    const stats = calculateOverallStatistics([s1, s2], [], settings);
    expect(stats.totalRecordedDays).toBe(1);
    expect(stats.totalHalfDays).toBe(1);
    expect(stats.totalAbsentDays).toBe(0);
  });
});
