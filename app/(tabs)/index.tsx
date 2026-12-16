import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowRight,
  Clock,
  LogIn,
  LogOut,
  Plus,
} from 'lucide-react-native';
import { StatusBadge } from '../../components/common/StatusBadge';
import { SyncBanner } from '../../components/common/SyncBanner';
import { AttendanceFormModal } from '../../components/attendance/AttendanceFormModal';
import { useAttendance } from '../../context/AttendanceContext';
import { useTheme } from '../../context/ThemeContext';
import { calculateOverallStatistics } from '../../services/statistics.service';
import {
  calculateDurationMinutes,
  formatDisplayDate,
  formatDuration,
  formatTimeInTimezone,
  getDateRangeForPreset,
  getDayOfWeek,
  toDateStringInTimezone,
} from '../../utils/date';

export default function DashboardScreen() {
  const {
    records,
    holidays,
    settings,
    isLoading,
    checkIn,
    checkOut,
    createManual,
    syncNow,
  } = useAttendance();
  const { colors } = useTheme();
  const router = useRouter();

  const [now, setNow] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [manualModalVisible, setManualModalVisible] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const todayStr = toDateStringInTimezone(now, settings.timezone);
  const currentTimeStr = new Intl.DateTimeFormat('en-US', {
    timeZone: settings.timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);

  const todayRecords = useMemo(
    () => records.filter((r) => r.attendance_date === todayStr),
    [records, todayStr]
  );

  const activeSession = todayRecords.find((r) => r.check_in && !r.check_out);
  const latestToday = todayRecords[todayRecords.length - 1];

  const todayTotalMinutes = useMemo(
    () =>
      todayRecords.reduce((acc, r) => {
        if (r.check_in && r.check_out) {
          return acc + calculateDurationMinutes(r.check_in, r.check_out);
        }
        if (r.check_in && !r.check_out) {
          return acc + calculateDurationMinutes(r.check_in, now.toISOString());
        }
        return acc;
      }, 0),
    [todayRecords, now]
  );

  const overallStats = useMemo(
    () => calculateOverallStatistics(records, holidays, settings),
    [records, holidays, settings]
  );

  const monthRange = useMemo(
    () => getDateRangeForPreset('this_month', settings.timezone),
    [settings.timezone]
  );

  const monthStats = useMemo(
    () =>
      calculateOverallStatistics(
        records,
        holidays,
        settings,
        monthRange.startDate,
        monthRange.endDate
      ),
    [records, holidays, settings, monthRange]
  );

  const recentRecords = useMemo(() => records.slice(0, 5), [records]);

  const handleCheckIn = async () => {
    setActionLoading(true);
    const res = await checkIn();
    setActionLoading(false);
    if (res.error) {
      Alert.alert('Check In', res.error);
    }
  };

  const handleCheckOut = async () => {
    setActionLoading(true);
    const res = await checkOut();
    setActionLoading(false);
    if (res.error) {
      Alert.alert('Check Out', res.error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await syncNow();
    setRefreshing(false);
  };

  if (isLoading) {
    return (
      <View
        style={[
          styles.centered,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <SyncBanner />

      {/* Today's Attendance Card */}
      <View
        style={[
          styles.heroCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.heroHeader}>
          <View>
            <Text style={[styles.dateText, { color: colors.textSecondary }]}>
              {getDayOfWeek(todayStr)}, {formatDisplayDate(todayStr)}
            </Text>
            <View style={styles.clockRow}>
              <Clock size={18} color={colors.primary} />
              <Text style={[styles.clockText, { color: colors.text }]}>
                {currentTimeStr}
              </Text>
            </View>
          </View>
          {latestToday ? (
            <StatusBadge status={latestToday.status} />
          ) : (
            <View
              style={[
                styles.unrecordedPill,
                { backgroundColor: colors.surfaceElevated },
              ]}
            >
              <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '600' }}>
                Not Marked
              </Text>
            </View>
          )}
        </View>

        <View style={[styles.timeGrid, { borderTopColor: colors.border }]}>
          <View style={styles.timeCol}>
            <Text style={[styles.timeLabel, { color: colors.textMuted }]}>
              Check In
            </Text>
            <Text style={[styles.timeValue, { color: colors.text }]}>
              {formatTimeInTimezone(todayRecords[0]?.check_in, settings.timezone)}
            </Text>
          </View>
          <View style={styles.timeCol}>
            <Text style={[styles.timeLabel, { color: colors.textMuted }]}>
              Check Out
            </Text>
            <Text style={[styles.timeValue, { color: colors.text }]}>
              {formatTimeInTimezone(latestToday?.check_out, settings.timezone)}
            </Text>
          </View>
          <View style={styles.timeCol}>
            <Text style={[styles.timeLabel, { color: colors.textMuted }]}>
              Duration
            </Text>
            <Text style={[styles.timeValue, { color: colors.primary }]}>
              {formatDuration(todayTotalMinutes)}
            </Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsRow}>
          <Pressable
            style={[
              styles.actionBtn,
              {
                backgroundColor: activeSession
                  ? colors.surfaceElevated
                  : colors.primary,
              },
            ]}
            onPress={handleCheckIn}
            disabled={actionLoading || Boolean(activeSession)}
          >
            <LogIn
              size={18}
              color={activeSession ? colors.textMuted : '#FFFFFF'}
            />
            <Text
              style={[
                styles.actionBtnText,
                { color: activeSession ? colors.textMuted : '#FFFFFF' },
              ]}
            >
              Check In
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.actionBtn,
              {
                backgroundColor: activeSession
                  ? colors.danger
                  : colors.surfaceElevated,
              },
            ]}
            onPress={handleCheckOut}
            disabled={actionLoading || !activeSession}
          >
            <LogOut
              size={18}
              color={activeSession ? '#FFFFFF' : colors.textMuted}
            />
            <Text
              style={[
                styles.actionBtnText,
                { color: activeSession ? '#FFFFFF' : colors.textMuted },
              ]}
            >
              Check Out
            </Text>
          </Pressable>
        </View>

        <View style={styles.secondaryActions}>
          <Pressable
            style={[styles.linkBtn, { borderColor: colors.border }]}
            onPress={() => setManualModalVisible(true)}
          >
            <Plus size={16} color={colors.primary} />
            <Text style={[styles.linkBtnText, { color: colors.primary }]}>
              Manual Entry
            </Text>
          </Pressable>

          <Pressable
            style={[styles.linkBtn, { borderColor: colors.border }]}
            onPress={() => router.push('/(tabs)/attendance')}
          >
            <Text style={[styles.linkBtnText, { color: colors.textSecondary }]}>
              View History
            </Text>
            <ArrowRight size={16} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      {/* Summary Cards */}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        Overview
      </Text>
      <View style={styles.summaryGrid}>
        <View
          style={[
            styles.summaryCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.summaryValue, { color: colors.primary }]}>
            {monthStats.recordedAttendancePercentage}%
          </Text>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            This Month
          </Text>
        </View>

        <View
          style={[
            styles.summaryCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.summaryValue, { color: colors.text }]}>
            {overallStats.recordedAttendancePercentage}%
          </Text>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            Overall Avg
          </Text>
        </View>

        <View
          style={[
            styles.summaryCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.summaryValue, { color: colors.success }]}>
            {overallStats.totalPresentDays}
          </Text>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            Present Days
          </Text>
        </View>

        <View
          style={[
            styles.summaryCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.summaryValue, { color: colors.danger }]}>
            {overallStats.totalAbsentDays}
          </Text>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            Absent Days
          </Text>
        </View>

        <View
          style={[
            styles.summaryCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.summaryValue, { color: colors.text }]}>
            {overallStats.eligibleWorkingDays}
          </Text>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            Working Days
          </Text>
        </View>

        <View
          style={[
            styles.summaryCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.summaryValue, { color: colors.info }]}>
            {formatDuration(overallStats.averageDailyDurationMinutes)}
          </Text>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            Avg Duration
          </Text>
        </View>
      </View>

      {/* Recent Activity */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Recent Activity
        </Text>
        <Pressable onPress={() => router.push('/(tabs)/attendance')}>
          <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 13 }}>
            See All
          </Text>
        </Pressable>
      </View>

      {recentRecords.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={{ color: colors.textMuted, fontSize: 14 }}>
            No attendance records yet. Tap Check In to get started!
          </Text>
        </View>
      ) : (
        <View style={styles.recentList}>
          {recentRecords.map((item) => {
            const mins = calculateDurationMinutes(item.check_in, item.check_out);
            return (
              <View
                key={item.id}
                style={[
                  styles.recentItem,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.recentDate, { color: colors.text }]}>
                    {formatDisplayDate(item.attendance_date)} (
                    {getDayOfWeek(item.attendance_date, true)})
                  </Text>
                  <Text
                    style={[styles.recentTimes, { color: colors.textSecondary }]}
                  >
                    {formatTimeInTimezone(item.check_in, settings.timezone)} →{' '}
                    {formatTimeInTimezone(item.check_out, settings.timezone)} •{' '}
                    {formatDuration(mins)}
                  </Text>
                </View>
                <StatusBadge status={item.status} />
              </View>
            );
          })}
        </View>
      )}

      <AttendanceFormModal
        visible={manualModalVisible}
        onClose={() => setManualModalVisible(false)}
        onSubmit={createManual}
        timezone={settings.timezone}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  heroCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    marginBottom: 20,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  dateText: { fontSize: 13, fontWeight: '600', marginBottom: 4 },
  clockRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  clockText: { fontSize: 22, fontWeight: '700' },
  unrecordedPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  timeGrid: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 14,
    marginBottom: 16,
  },
  timeCol: { flex: 1 },
  timeLabel: { fontSize: 12, marginBottom: 4 },
  timeValue: { fontSize: 15, fontWeight: '700' },
  actionsRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  actionBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  actionBtnText: { fontSize: 15, fontWeight: '700' },
  secondaryActions: { flexDirection: 'row', gap: 10 },
  linkBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  linkBtnText: { fontSize: 13, fontWeight: '600' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 10 },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  summaryCard: {
    width: '31.5%',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  summaryValue: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  summaryLabel: { fontSize: 12, fontWeight: '500' },
  emptyCard: {
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    alignItems: 'center',
  },
  recentList: { gap: 10 },
  recentItem: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recentDate: { fontSize: 14, fontWeight: '600', marginBottom: 3 },
  recentTimes: { fontSize: 12 },
});
