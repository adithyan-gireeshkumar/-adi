import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import {
  SimpleBarChart,
  SimpleDonutChart,
  SimpleLineChart,
} from '../../components/statistics/Charts';
import { useAttendance } from '../../context/AttendanceContext';
import { useTheme } from '../../context/ThemeContext';
import {
  calculateDailyDurations,
  calculateMonthlyStatistics,
  calculateOverallStatistics,
  calculateWeeklyStatistics,
} from '../../services/statistics.service';
import { DateRangeFilter } from '../../types';
import {
  formatDuration,
  getDateRangeForPreset,
  toDateStringInTimezone,
} from '../../utils/date';

const PRESETS: Array<{
  key: DateRangeFilter['preset'];
  label: string;
}> = [
  { key: 'this_week', label: 'This Week' },
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'last_3_months', label: '3 Months' },
  { key: 'last_6_months', label: '6 Months' },
  { key: 'this_year', label: 'This Year' },
  { key: 'custom', label: 'Custom' },
];

export default function StatisticsScreen() {
  const { records, holidays, settings } = useAttendance();
  const { colors } = useTheme();

  const todayStr = toDateStringInTimezone(new Date(), settings.timezone);
  const currentYear = new Date().getFullYear();

  const [preset, setPreset] = useState<DateRangeFilter['preset']>('this_month');
  const [customStart, setCustomStart] = useState(`${currentYear}-01-01`);
  const [customEnd, setCustomEnd] = useState(todayStr);
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const isCustomValid =
    /^\d{4}-\d{2}-\d{2}$/.test(customStart) &&
    /^\d{4}-\d{2}-\d{2}$/.test(customEnd) &&
    customStart <= customEnd;

  const dateRange = useMemo(() => {
    if (preset === 'custom') {
      if (isCustomValid) {
        return { preset, startDate: customStart, endDate: customEnd };
      }
      return getDateRangeForPreset('this_month', settings.timezone);
    }
    return getDateRangeForPreset(preset, settings.timezone);
  }, [preset, customStart, customEnd, isCustomValid, settings.timezone]);

  const overall = useMemo(
    () =>
      calculateOverallStatistics(
        records,
        holidays,
        settings,
        dateRange.startDate,
        dateRange.endDate
      ),
    [records, holidays, settings, dateRange]
  );

  const monthly = useMemo(
    () =>
      calculateMonthlyStatistics(records, holidays, settings, selectedYear),
    [records, holidays, settings, selectedYear]
  );

  const weekly = useMemo(
    () =>
      calculateWeeklyStatistics(
        records,
        settings,
        dateRange.startDate,
        dateRange.endDate
      ),
    [records, settings, dateRange]
  );

  const dailyDurations = useMemo(
    () =>
      calculateDailyDurations(
        records,
        dateRange.startDate,
        dateRange.endDate,
        10
      ),
    [records, dateRange]
  );

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Date Range Presets */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.presetRow}
      >
        {PRESETS.map((p) => {
          const active = preset === p.key;
          return (
            <Pressable
              key={p.key}
              onPress={() => setPreset(p.key)}
              style={[
                styles.presetChip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? '#FFFFFF' : colors.textSecondary,
                  fontSize: 12,
                  fontWeight: '600',
                }}
              >
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {preset === 'custom' && (
        <View style={styles.customRow}>
          <TextInput
            style={[
              styles.dateInput,
              {
                color: colors.text,
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            value={customStart}
            onChangeText={setCustomStart}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.textMuted}
          />
          <Text style={{ color: colors.textSecondary }}>to</Text>
          <TextInput
            style={[
              styles.dateInput,
              {
                color: colors.text,
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            value={customEnd}
            onChangeText={setCustomEnd}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.textMuted}
          />
        </View>
      )}

      {/* Overall Statistics */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>
          Overall Statistics ({dateRange.startDate} → {dateRange.endDate})
        </Text>
        <View style={styles.statGrid}>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.primary }]}>
              {overall.recordedAttendancePercentage}%
            </Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>
              Recorded %
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.info }]}>
              {overall.expectedAttendancePercentage}%
            </Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>
              Expected %
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.text }]}>
              {overall.totalRecordedDays}
            </Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>
              Recorded Days
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.success }]}>
              {overall.totalPresentDays}
            </Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>
              Present
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.danger }]}>
              {overall.totalAbsentDays}
            </Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>
              Absent
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.warning }]}>
              {overall.totalHalfDays}
            </Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>
              Half Days
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.info }]}>
              {overall.totalLeaveDays}
            </Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>
              Leave
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.neutral }]}>
              {overall.totalHolidays}
            </Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>
              Holidays
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.text }]}>
              {formatDuration(overall.totalDurationMinutes)}
            </Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>
              Total Hours
            </Text>
          </View>
        </View>
      </View>

      {/* Chart 1: Attendance Distribution (Donut) */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>
          Attendance Distribution
        </Text>
        <SimpleDonutChart
          data={[
            { label: 'Present', value: overall.totalPresentDays, color: colors.success },
            { label: 'Absent', value: overall.totalAbsentDays, color: colors.danger },
            { label: 'Half Day', value: overall.totalHalfDays, color: colors.warning },
            { label: 'Leave', value: overall.totalLeaveDays, color: colors.info },
            { label: 'Holiday', value: overall.totalHolidays, color: colors.neutral },
          ]}
        />
      </View>

      {/* Chart 2: Weekly Attendance (Bar) */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>
          Weekly Attendance (Present Days by Weekday)
        </Text>
        <SimpleBarChart
          data={weekly.map((w) => ({
            label: w.label,
            value: w.presentDays,
          }))}
          barColor={colors.success}
        />
      </View>

      {/* Chart 3: Daily Attendance Duration (Bar) */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>
          Daily Attendance Duration (Hours)
        </Text>
        {dailyDurations.length === 0 ? (
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>
            No duration data in this range.
          </Text>
        ) : (
          <SimpleBarChart
            data={dailyDurations.map((d) => ({
              label: d.label,
              value: d.hours,
            }))}
            unit="h"
            barColor={colors.info}
          />
        )}
      </View>

      {/* Year Switcher for Monthly & Yearly Charts */}
      <View style={styles.yearSwitcher}>
        <Pressable
          onPress={() => setSelectedYear((y) => y - 1)}
          style={[styles.yearBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <ChevronLeft size={18} color={colors.text} />
        </Pressable>
        <Text style={[styles.yearText, { color: colors.text }]}>
          {selectedYear} Overview
        </Text>
        <Pressable
          onPress={() => setSelectedYear((y) => y + 1)}
          style={[styles.yearBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <ChevronRight size={18} color={colors.text} />
        </Pressable>
      </View>

      {/* Chart 4: Monthly Attendance Trend (Line) */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>
          Monthly Attendance Trend (%)
        </Text>
        <SimpleLineChart
          data={monthly.map((m) => ({
            label: m.label,
            value: m.attendancePercentage,
          }))}
          maxValue={100}
        />
      </View>

      {/* Chart 5: Yearly Attendance Overview (Bar) */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>
          Yearly Attendance Comparison (%)
        </Text>
        <SimpleBarChart
          data={monthly.map((m) => ({
            label: m.label,
            value: Math.round(m.attendancePercentage),
          }))}
          maxValue={100}
          unit="%"
          barColor={colors.primary}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  presetRow: { gap: 8, paddingBottom: 4 },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: 12 },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statBox: {
    width: '30.5%',
    paddingVertical: 6,
  },
  statVal: { fontSize: 18, fontWeight: '700' },
  statLbl: { fontSize: 11, marginTop: 2 },
  yearSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  yearBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  yearText: { fontSize: 16, fontWeight: '700' },
});
