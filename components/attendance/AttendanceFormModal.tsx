import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { STATUS_LABELS } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { AttendanceRecord, AttendanceStatus } from '../../types';
import { toDateStringInTimezone } from '../../utils/date';

interface AttendanceFormModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: {
    attendance_date: string;
    check_in: string | null;
    check_out: string | null;
    status: AttendanceStatus;
    notes: string | null;
  }) => Promise<{ error: string | null }>;
  initialRecord?: AttendanceRecord | null;
  initialDate?: string;
  timezone: string;
}

const ALL_STATUSES: AttendanceStatus[] = [
  'present',
  'absent',
  'half_day',
  'late',
  'leave',
  'holiday',
];

function isoToLocalHHMM(iso: string | null | undefined, timezone: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return d.toISOString().slice(11, 16);
  }
}

function combineDateAndHHMM(dateStr: string, hhmm: string): string | null {
  const trimmed = hhmm.trim();
  if (!trimmed) return null;
  if (!/^\d{2}:\d{2}$/.test(trimmed)) return null;
  // Interpret as local time on that date and convert to ISO UTC
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = trimmed.split(':').map(Number);
  if (!y || !m || !d || hh > 23 || mm > 59) return null;
  const dt = new Date(y, m - 1, d, hh, mm, 0, 0);
  return dt.toISOString();
}

export function AttendanceFormModal({
  visible,
  onClose,
  onSubmit,
  initialRecord,
  initialDate,
  timezone,
}: AttendanceFormModalProps) {
  const { colors } = useTheme();
  const [date, setDate] = useState('');
  const [checkInTime, setCheckInTime] = useState('');
  const [checkOutTime, setCheckOutTime] = useState('');
  const [status, setStatus] = useState<AttendanceStatus>('present');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setError(null);
      if (initialRecord) {
        setDate(initialRecord.attendance_date);
        setCheckInTime(isoToLocalHHMM(initialRecord.check_in, timezone));
        setCheckOutTime(isoToLocalHHMM(initialRecord.check_out, timezone));
        setStatus(initialRecord.status);
        setNotes(initialRecord.notes ?? '');
      } else {
        setDate(initialDate || toDateStringInTimezone(new Date(), timezone));
        setCheckInTime('09:00');
        setCheckOutTime('17:30');
        setStatus('present');
        setNotes('');
      }
    }
  }, [visible, initialRecord, initialDate, timezone]);

  const handleSave = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setError('Date must be in YYYY-MM-DD format.');
      return;
    }
    if (checkInTime.trim() && !/^\d{2}:\d{2}$/.test(checkInTime.trim())) {
      setError('Check-in time must be in HH:MM (24h) format.');
      return;
    }
    if (checkOutTime.trim() && !/^\d{2}:\d{2}$/.test(checkOutTime.trim())) {
      setError('Check-out time must be in HH:MM (24h) format.');
      return;
    }

    const checkInIso = combineDateAndHHMM(date.trim(), checkInTime);
    const checkOutIso = combineDateAndHHMM(date.trim(), checkOutTime);

    if (
      checkInIso &&
      checkOutIso &&
      new Date(checkOutIso).getTime() < new Date(checkInIso).getTime()
    ) {
      setError('Check-out time cannot be earlier than check-in time.');
      return;
    }

    setSaving(true);
    const res = await onSubmit({
      attendance_date: date.trim(),
      check_in: checkInIso,
      check_out: checkOutIso,
      status,
      notes: notes.trim() || null,
    });
    setSaving(false);

    if (res.error) {
      setError(res.error);
    } else {
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>
              {initialRecord ? 'Edit Attendance' : 'Manual Attendance'}
            </Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <X size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {error && (
              <View
                style={[
                  styles.errorBox,
                  { backgroundColor: colors.dangerLight },
                ]}
              >
                <Text style={{ color: colors.danger, fontSize: 13 }}>
                  {error}
                </Text>
              </View>
            )}

            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Date (YYYY-MM-DD)
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
              value={date}
              onChangeText={setDate}
              placeholder="2026-12-16"
              placeholderTextColor={colors.textMuted}
            />

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Check In (HH:MM)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                  value={checkInTime}
                  onChangeText={setCheckInTime}
                  placeholder="09:00"
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Check Out (HH:MM)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                  value={checkOutTime}
                  onChangeText={setCheckOutTime}
                  placeholder="17:30"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Status
            </Text>
            <View style={styles.statusGrid}>
              {ALL_STATUSES.map((s) => {
                const selected = status === s;
                return (
                  <Pressable
                    key={s}
                    onPress={() => setStatus(s)}
                    style={[
                      styles.statusChip,
                      {
                        backgroundColor: selected
                          ? colors.primary
                          : colors.background,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? '#FFFFFF' : colors.textSecondary,
                        fontSize: 13,
                        fontWeight: '600',
                      }}
                    >
                      {STATUS_LABELS[s]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Notes (optional)
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.textArea,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Add any notes..."
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={3}
            />

            <Pressable
              style={[
                styles.saveBtn,
                { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 },
              ]}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.saveBtnText}>
                {saving ? 'Saving...' : initialRecord ? 'Update Record' : 'Save Attendance'}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 19, fontWeight: '700' },
  errorBox: { padding: 10, borderRadius: 10, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 10 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 15,
  },
  textArea: {
    height: 80,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', gap: 12 },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  saveBtn: {
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 12,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
