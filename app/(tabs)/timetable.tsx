import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleMinus,
  X,
} from 'lucide-react-native';
import { ITA_SUBJECTS, ITA_TIMETABLE } from '../../constants/timetable';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import {
  calculateSubjectStats,
  getSubjectAttendance,
  markPeriodAttendance,
  SubjectAttendanceRecord,
  SubjectAttendanceStatus,
} from '../../services/subjectAttendance.service';
import {
  formatDisplayDate,
  getDayOfWeek,
  getWeekdayIndex,
  toDateStringInTimezone,
} from '../../utils/date';

function shiftDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export default function TimetableScreen() {
  const { user } = useAuth();
  const { settings, syncNow, isSyncing } = useAttendance();
  const { colors } = useTheme();

  const todayStr = toDateStringInTimezone(new Date(), settings.timezone);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [records, setRecords] = useState<SubjectAttendanceRecord[]>([]);

  const loadRecords = useCallback(async () => {
    if (!user) return;
    const data = await getSubjectAttendance(user.id);
    setRecords(data);
  }, [user]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, isSyncing]);

  const weekday = getWeekdayIndex(selectedDate);
  const daySlots = ITA_TIMETABLE[weekday] ?? [];

  const dayStatusMap = useMemo(() => {
    const map = new Map<number, SubjectAttendanceStatus>();
    for (const r of records) {
      if (r.attendance_date === selectedDate) {
        map.set(r.period, r.status);
      }
    }
    return map;
  }, [records, selectedDate]);

  const subjectStats = useMemo(
    () => calculateSubjectStats(records),
    [records]
  );

  const handleMark = async (
    period: number,
    subjectCode: string,
    status: SubjectAttendanceStatus
  ) => {
    if (!user) return;
    await markPeriodAttendance(user.id, selectedDate, period, subjectCode, status);
    await loadRecords();
    void syncNow();
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Date Navigator */}
      <View
        style={[
          styles.dateCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Pressable
          onPress={() => setSelectedDate((d) => shiftDate(d, -1))}
          style={styles.navBtn}
        >
          <ChevronLeft size={20} color={colors.text} />
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={[styles.dateTitle, { color: colors.text }]}>
            {getDayOfWeek(selectedDate)}
          </Text>
          <Text style={[styles.dateSub, { color: colors.textSecondary }]}>
            {formatDisplayDate(selectedDate)} • S6 IT A
          </Text>
        </View>
        <Pressable
          onPress={() => setSelectedDate((d) => shiftDate(d, 1))}
          style={styles.navBtn}
        >
          <ChevronRight size={20} color={colors.text} />
        </Pressable>
      </View>

      {/* Periods for Selected Day */}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        Classes ({daySlots.length} periods)
      </Text>

      {daySlots.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={{ color: colors.textMuted, fontSize: 14 }}>
            No classes scheduled on {getDayOfWeek(selectedDate)}.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {daySlots.map((slot) => {
            const subj = ITA_SUBJECTS[slot.subjectCode];
            const currentStatus = dayStatusMap.get(slot.period);

            return (
              <View
                key={slot.period}
                style={[
                  styles.periodCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.periodMeta, { color: colors.textMuted }]}>
                    Period {slot.period} • {slot.timeLabel}
                  </Text>
                  <Text style={[styles.subjectName, { color: colors.text }]}>
                    {subj?.shortName ?? slot.subjectCode}
                  </Text>
                  <Text style={[styles.courseCode, { color: colors.textSecondary }]}>
                    {subj?.name} ({subj?.courseCode})
                  </Text>
                </View>

                <View style={styles.btnGroup}>
                  <Pressable
                    onPress={() =>
                      handleMark(slot.period, slot.subjectCode, 'present')
                    }
                    style={[
                      styles.markBtn,
                      {
                        backgroundColor:
                          currentStatus === 'present'
                            ? colors.success
                            : colors.successLight,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Mark ${subj?.shortName ?? slot.subjectCode} period ${slot.period} present`}
                  >
                    <Check
                      size={16}
                      color={
                        currentStatus === 'present' ? '#FFFFFF' : colors.success
                      }
                    />
                  </Pressable>

                  <Pressable
                    onPress={() =>
                      handleMark(slot.period, slot.subjectCode, 'absent')
                    }
                    style={[
                      styles.markBtn,
                      {
                        backgroundColor:
                          currentStatus === 'absent'
                            ? colors.danger
                            : colors.dangerLight,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Mark ${subj?.shortName ?? slot.subjectCode} period ${slot.period} absent`}
                  >
                    <X
                      size={16}
                      color={
                        currentStatus === 'absent' ? '#FFFFFF' : colors.danger
                      }
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => handleMark(slot.period, slot.subjectCode, 'leave')}
                    style={[
                      styles.markBtn,
                      {
                        backgroundColor:
                          currentStatus === 'leave'
                            ? colors.primary
                            : colors.surfaceElevated,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Mark ${subj?.shortName ?? slot.subjectCode} period ${slot.period} as leave`}
                  >
                    <CircleMinus
                      size={16}
                      color={currentStatus === 'leave' ? '#FFFFFF' : colors.textSecondary}
                    />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Subject-wise Summary */}
      <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 18 }]}>
        Subject-wise Attendance (IT A)
      </Text>

      <View style={styles.list}>
        {subjectStats.map((s) => {
          const isLow = s.total > 0 && s.percentage < 75;
          return (
            <View
              key={s.code}
              style={[
                styles.statCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.subjectName, { color: colors.text }]}>
                  {s.shortName}
                </Text>
                <Text style={[styles.courseCode, { color: colors.textSecondary }]}>
                  {s.name} • {s.present}/{s.total} attended
                </Text>
              </View>
              <View
                style={[
                  styles.pctBadge,
                  {
                    backgroundColor:
                      s.total === 0
                        ? colors.surfaceElevated
                        : isLow
                        ? colors.dangerLight
                        : colors.successLight,
                  },
                ]}
              >
                <Text
                  style={{
                    color:
                      s.total === 0
                        ? colors.textMuted
                        : isLow
                        ? colors.danger
                        : colors.success,
                    fontWeight: '700',
                    fontSize: 13,
                  }}
                >
                  {s.total === 0 ? '--' : `${s.percentage}%`}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  dateCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
  },
  navBtn: { padding: 6 },
  dateTitle: { fontSize: 16, fontWeight: '700' },
  dateSub: { fontSize: 12, marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  emptyCard: {
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  list: { gap: 10 },
  periodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  periodMeta: { fontSize: 11, fontWeight: '600', marginBottom: 2 },
  subjectName: { fontSize: 15, fontWeight: '700' },
  courseCode: { fontSize: 12, marginTop: 2 },
  btnGroup: { flexDirection: 'row', gap: 8 },
  markBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  pctBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
});
