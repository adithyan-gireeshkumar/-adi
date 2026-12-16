import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ChevronLeft, ChevronRight, Edit2, Plus } from 'lucide-react-native';
import { AttendanceFormModal } from '../../components/attendance/AttendanceFormModal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { getStatusColor } from '../../constants/theme';
import { useAttendance } from '../../context/AttendanceContext';
import { useTheme } from '../../context/ThemeContext';
import { AttendanceRecord } from '../../types';
import {
  calculateDurationMinutes,
  formatDisplayDate,
  formatDuration,
  formatTimeInTimezone,
  toDateStringInTimezone,
} from '../../utils/date';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function CalendarScreen() {
  const {
    records,
    holidays,
    settings,
    createManual,
    updateRecord,
  } = useAttendance();
  const { colors } = useTheme();

  const todayStr = toDateStringInTimezone(new Date(), settings.timezone);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth()); // 0-11
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);

  const recordsByDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord[]>();
    for (const r of records) {
      const list = map.get(r.attendance_date) ?? [];
      list.push(r);
      map.set(r.attendance_date, list);
    }
    return map;
  }, [records]);

  const holidayByDate = useMemo(() => {
    const map = new Map<string, string>();
    for (const h of holidays) {
      map.set(h.holiday_date, h.title);
    }
    return map;
  }, [holidays]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const cells: Array<{ day: number | null; dateStr: string | null }> = [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push({ day: null, dateStr: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(
        d
      ).padStart(2, '0')}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  }, [year, month]);

  const goPrevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const selectedRecords = recordsByDate.get(selectedDate) ?? [];
  const selectedHoliday = holidayByDate.get(selectedDate);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Month / Year Navigation */}
      <View
        style={[
          styles.headerCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Pressable onPress={goPrevMonth} style={styles.navBtn}>
          <ChevronLeft size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.monthTitle, { color: colors.text }]}>
          {MONTH_NAMES[month]} {year}
        </Text>
        <Pressable onPress={goNextMonth} style={styles.navBtn}>
          <ChevronRight size={20} color={colors.text} />
        </Pressable>
      </View>

      {/* Calendar Grid */}
      <View
        style={[
          styles.calendarCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.weekHeader}>
          {WEEKDAYS.map((w) => (
            <Text key={w} style={[styles.weekLabel, { color: colors.textMuted }]}>
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.dateStr) {
              return <View key={`empty-${idx}`} style={styles.cell} />;
            }

            const dayRecs = recordsByDate.get(cell.dateStr);
            const isHol = holidayByDate.has(cell.dateStr);
            const isSelected = selectedDate === cell.dateStr;
            const isToday = todayStr === cell.dateStr;

            let dotColor: string | null = null;
            if (isHol) {
              dotColor = colors.neutral;
            } else if (dayRecs && dayRecs.length > 0) {
              dotColor = getStatusColor(dayRecs[0].status, colors).fg;
            }

            return (
              <Pressable
                key={cell.dateStr}
                onPress={() => setSelectedDate(cell.dateStr!)}
                style={[
                  styles.cell,
                  isSelected && {
                    backgroundColor: colors.primaryLight,
                    borderColor: colors.primary,
                    borderWidth: 1.5,
                  },
                  isToday &&
                    !isSelected && {
                      borderColor: colors.border,
                      borderWidth: 1,
                    },
                ]}
              >
                <Text
                  style={[
                    styles.dayNum,
                    {
                      color: isSelected ? colors.primary : colors.text,
                      fontWeight: isToday || isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {cell.day}
                </Text>
                {dotColor ? (
                  <View style={[styles.dot, { backgroundColor: dotColor }]} />
                ) : (
                  <View style={styles.dotPlaceholder} />
                )}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Selected Date Details */}
      <View
        style={[
          styles.detailCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.detailHeader}>
          <Text style={[styles.detailTitle, { color: colors.text }]}>
            {formatDisplayDate(selectedDate)}
          </Text>
          <Pressable
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
            onPress={() => {
              setEditingRecord(null);
              setModalVisible(true);
            }}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600' }}>
              Add
            </Text>
          </Pressable>
        </View>

        {selectedHoliday && (
          <View
            style={[
              styles.holidayBanner,
              { backgroundColor: colors.neutralLight },
            ]}
          >
            <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>
              Holiday: {selectedHoliday}
            </Text>
          </View>
        )}

        {selectedRecords.length === 0 ? (
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>
            No attendance recorded for this date.
          </Text>
        ) : (
          <View style={{ gap: 10 }}>
            {selectedRecords.map((rec) => {
              const mins = calculateDurationMinutes(rec.check_in, rec.check_out);
              return (
                <View
                  key={rec.id}
                  style={[
                    styles.recItem,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <StatusBadge status={rec.status} />
                    <Text
                      style={[
                        styles.recTime,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {formatTimeInTimezone(rec.check_in, settings.timezone)} →{' '}
                      {formatTimeInTimezone(rec.check_out, settings.timezone)} (
                      {formatDuration(mins)})
                    </Text>
                    {rec.notes ? (
                      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                        {rec.notes}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    style={[
                      styles.editBtn,
                      { backgroundColor: colors.primaryLight },
                    ]}
                    onPress={() => {
                      setEditingRecord(rec);
                      setModalVisible(true);
                    }}
                  >
                    <Edit2 size={15} color={colors.primary} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </View>

      <AttendanceFormModal
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setEditingRecord(null);
        }}
        initialRecord={editingRecord}
        initialDate={selectedDate}
        timezone={settings.timezone}
        onSubmit={async (data) => {
          if (editingRecord) {
            return updateRecord(editingRecord.id, data);
          }
          return createManual(data);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  headerCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  navBtn: { padding: 6 },
  monthTitle: { fontSize: 17, fontWeight: '700' },
  calendarCard: {
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
  },
  weekHeader: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekLabel: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    gap: 3,
  },
  dayNum: { fontSize: 14 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotPlaceholder: { width: 6, height: 6 },
  detailCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailTitle: { fontSize: 16, fontWeight: '700' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  holidayBanner: {
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
  },
  recItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  recTime: { fontSize: 12, marginTop: 6 },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
