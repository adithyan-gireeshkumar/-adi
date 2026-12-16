import { AttendanceStatus } from '../types';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  primary: string;
  primaryLight: string;
  success: string;
  successLight: string;
  danger: string;
  dangerLight: string;
  warning: string;
  warningLight: string;
  info: string;
  infoLight: string;
  neutral: string;
  neutralLight: string;
  tabBar: string;
  cardShadow: string;
}

export const LightColors: ThemeColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#F1F5F9',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  primary: '#2563EB',
  primaryLight: '#EFF6FF',
  success: '#16A34A',
  successLight: '#DCFCE7',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  info: '#0284C7',
  infoLight: '#E0F2FE',
  neutral: '#64748B',
  neutralLight: '#F1F5F9',
  tabBar: '#FFFFFF',
  cardShadow: 'rgba(15, 23, 42, 0.06)',
};

export const DarkColors: ThemeColors = {
  background: '#0B1120',
  surface: '#151E32',
  surfaceElevated: '#1E293B',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#64748B',
  border: '#26334D',
  primary: '#3B82F6',
  primaryLight: '#172554',
  success: '#22C55E',
  successLight: '#052E16',
  danger: '#EF4444',
  dangerLight: '#450A0A',
  warning: '#F59E0B',
  warningLight: '#451A03',
  info: '#38BDF8',
  infoLight: '#082F49',
  neutral: '#94A3B8',
  neutralLight: '#1E293B',
  tabBar: '#0F172A',
  cardShadow: 'rgba(0, 0, 0, 0.35)',
};

export const STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  half_day: 'Half Day',
  late: 'Late',
  holiday: 'Holiday',
  leave: 'Leave',
};

export function getStatusColor(status: AttendanceStatus, colors: ThemeColors): {
  fg: string;
  bg: string;
} {
  switch (status) {
    case 'present':
      return { fg: colors.success, bg: colors.successLight };
    case 'absent':
      return { fg: colors.danger, bg: colors.dangerLight };
    case 'half_day':
      return { fg: colors.warning, bg: colors.warningLight };
    case 'late':
      return { fg: '#EA580C', bg: colors.warningLight };
    case 'leave':
      return { fg: colors.info, bg: colors.infoLight };
    case 'holiday':
      return { fg: colors.neutral, bg: colors.neutralLight };
  }
}
