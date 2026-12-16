import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ArrowUpDown,
  Edit2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react-native';
import { AttendanceFormModal } from '../../components/attendance/AttendanceFormModal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { SyncBanner } from '../../components/common/SyncBanner';
import { STATUS_LABELS } from '../../constants/theme';
import { useAttendance } from '../../context/AttendanceContext';
import { useTheme } from '../../context/ThemeContext';
import { AttendanceRecord, AttendanceStatus } from '../../types';
import {
  calculateDurationMinutes,
  formatDisplayDate,
  formatDuration,
  formatTimeInTimezone,
  getDayOfWeek,
} from '../../utils/date';

const STATUS_FILTERS: Array<'all' | AttendanceStatus> = [
  'all',
  'present',
  'absent',
  'half_day',
  'late',
  'leave',
  'holiday',
];

const PAGE_SIZE = 25;

export default function AttendanceScreen() {
  const {
    records,
    settings,
    createManual,
    updateRecord,
    deleteRecord,
  } = useAttendance();
  const { colors } = useTheme();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [sortDesc, setSortDesc] = useState(true);
  const [page, setPage] = useState(1);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = records.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.attendance_date} ${r.notes ?? ''} ${r.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      const cmp = a.attendance_date.localeCompare(b.attendance_date);
      return sortDesc ? -cmp : cmp;
    });
  }, [records, search, statusFilter, sortDesc]);

  const paginatedRecords = useMemo(
    () => filteredRecords.slice(0, page * PAGE_SIZE),
    [filteredRecords, page]
  );

  const confirmDelete = (record: AttendanceRecord) => {
    Alert.alert(
      'Delete Attendance',
      `Are you sure you want to delete the record for ${formatDisplayDate(record.attendance_date)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteRecord(record.id);
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: AttendanceRecord }) => {
    const mins = calculateDurationMinutes(item.check_in, item.check_out);
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.cardTop}>
          <View>
            <Text style={[styles.cardDate, { color: colors.text }]}>
              {formatDisplayDate(item.attendance_date)}
            </Text>
            <Text style={[styles.cardDay, { color: colors.textSecondary }]}>
              {getDayOfWeek(item.attendance_date)}
              {item.session_number > 1 ? ` • Session #${item.session_number}` : ''}
            </Text>
          </View>
          <StatusBadge status={item.status} />
        </View>

        <View style={[styles.cardTimes, { borderTopColor: colors.border }]}>
          <View style={styles.timeCol}>
            <Text style={[styles.timeLabel, { color: colors.textMuted }]}>
              Check In
            </Text>
            <Text style={[styles.timeVal, { color: colors.text }]}>
              {formatTimeInTimezone(item.check_in, settings.timezone)}
            </Text>
          </View>
          <View style={styles.timeCol}>
            <Text style={[styles.timeLabel, { color: colors.textMuted }]}>
              Check Out
            </Text>
            <Text style={[styles.timeVal, { color: colors.text }]}>
              {formatTimeInTimezone(item.check_out, settings.timezone)}
            </Text>
          </View>
          <View style={styles.timeCol}>
            <Text style={[styles.timeLabel, { color: colors.textMuted }]}>
              Duration
            </Text>
            <Text style={[styles.timeVal, { color: colors.primary }]}>
              {formatDuration(mins)}
            </Text>
          </View>
        </View>

        {item.notes ? (
          <Text style={[styles.notes, { color: colors.textSecondary }]}>
            {item.notes}
          </Text>
        ) : null}

        <View style={styles.cardFooter}>
          <Text style={{ fontSize: 11, color: colors.textMuted }}>
            {item.sync_status === 'synced'
              ? 'Synced'
              : item.sync_status === 'sync_failed'
              ? 'Sync Failed'
              : 'Pending Sync'}
          </Text>
          <View style={styles.actionBtns}>
            <Pressable
              style={[styles.iconBtn, { backgroundColor: colors.primaryLight }]}
              onPress={() => {
                setEditingRecord(item);
                setModalVisible(true);
              }}
            >
              <Edit2 size={15} color={colors.primary} />
            </Pressable>
            <Pressable
              style={[styles.iconBtn, { backgroundColor: colors.dangerLight }]}
              onPress={() => confirmDelete(item)}
            >
              <Trash2 size={15} color={colors.danger} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.controls}>
        <SyncBanner />

        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Search size={17} color={colors.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder="Search date or notes..."
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          <Pressable
            style={[
              styles.sortBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={() => setSortDesc((v) => !v)}
          >
            <ArrowUpDown size={18} color={colors.textSecondary} />
          </Pressable>

          <Pressable
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
            onPress={() => {
              setEditingRecord(null);
              setModalVisible(true);
            }}
          >
            <Plus size={18} color="#FFFFFF" />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f;
            return (
              <Pressable
                key={f}
                onPress={() => {
                  setStatusFilter(f);
                  setPage(1);
                }}
                style={[
                  styles.filterChip,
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
                  {f === 'all' ? 'All' : STATUS_LABELS[f]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={paginatedRecords}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={{ color: colors.textMuted, fontSize: 14 }}>
              No attendance records match your filter.
            </Text>
          </View>
        }
        ListFooterComponent={
          paginatedRecords.length < filteredRecords.length ? (
            <Pressable
              style={[
                styles.loadMoreBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => setPage((p) => p + 1)}
            >
              <Text style={{ color: colors.primary, fontWeight: '600' }}>
                Load More ({filteredRecords.length - paginatedRecords.length} remaining)
              </Text>
            </Pressable>
          ) : undefined
        }
      />

      <AttendanceFormModal
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setEditingRecord(null);
        }}
        initialRecord={editingRecord}
        timezone={settings.timezone}
        onSubmit={async (data) => {
          if (editingRecord) {
            return updateRecord(editingRecord.id, data);
          }
          return createManual(data);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  controls: { paddingHorizontal: 16, paddingTop: 12 },
  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14 },
  sortBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterRow: { gap: 8, paddingBottom: 10 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  listContent: { padding: 16, paddingTop: 4, gap: 12, paddingBottom: 32 },
  card: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cardDate: { fontSize: 15, fontWeight: '700' },
  cardDay: { fontSize: 12, marginTop: 2 },
  cardTimes: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 10,
    marginBottom: 8,
  },
  timeCol: { flex: 1 },
  timeLabel: { fontSize: 11, marginBottom: 2 },
  timeVal: { fontSize: 14, fontWeight: '600' },
  notes: { fontSize: 12, marginBottom: 8, fontStyle: 'italic' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  actionBtns: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyBox: { padding: 32, alignItems: 'center' },
  loadMoreBtn: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 4,
  },
});
