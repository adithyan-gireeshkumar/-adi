import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import {
  Download,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react-native';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { exportAttendanceToCSV } from '../../services/attendance.service';
import { ThemePreference } from '../../types';

const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'Europe/London',
  'Asia/Dubai',
  'Asia/Singapore',
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function SettingsScreen() {
  const { user, profile, signOut } = useAuth();
  const { preference, setThemePreference, colors } = useTheme();
  const {
    records,
    holidays,
    settings,
    online,
    pendingCount,
    failedCount,
    isSyncing,
    lastSyncedAt,
    syncNow,
    updateSettings,
    addHoliday,
    deleteHoliday,
  } = useAttendance();

  const [holidayDate, setHolidayDate] = useState('');
  const [holidayTitle, setHolidayTitle] = useState('');

  const handleExportCSV = async () => {
    try {
      const csv = exportAttendanceToCSV(records, settings.timezone);
      const fileUri = `${FileSystem.documentDirectory}attendance_export_${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, csv, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'Export Attendance CSV',
        });
      } else {
        Alert.alert('Exported', `Saved to ${fileUri}`);
      }
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message ?? 'Could not export CSV');
    }
  };

  const handleAddHoliday = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(holidayDate.trim())) {
      Alert.alert('Invalid Date', 'Please enter date as YYYY-MM-DD');
      return;
    }
    const res = await addHoliday(holidayDate.trim(), holidayTitle);
    if (res.error) {
      Alert.alert('Error', res.error);
    } else {
      setHolidayDate('');
      setHolidayTitle('');
    }
  };

  const toggleWorkingDay = (dayIdx: number) => {
    const exists = settings.workingDays.includes(dayIdx);
    const next = exists
      ? settings.workingDays.filter((d) => d !== dayIdx)
      : [...settings.workingDays, dayIdx].sort((a, b) => a - b);
    updateSettings({ workingDays: next });
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Profile */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Profile
        </Text>
        <Text style={[styles.profileName, { color: colors.text }]}>
          {profile?.display_name || user?.email?.split('@')[0] || 'User'}
        </Text>
        <Text style={[styles.profileEmail, { color: colors.textSecondary }]}>
          {user?.email ?? 'Not signed in'}
        </Text>
      </View>

      {/* Theme */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Appearance
        </Text>
        <View style={styles.chipRow}>
          {(['system', 'light', 'dark'] as ThemePreference[]).map((t) => {
            const active = preference === t;
            return (
              <Pressable
                key={t}
                onPress={() => setThemePreference(t)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.background,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#FFFFFF' : colors.textSecondary,
                    fontWeight: '600',
                    textTransform: 'capitalize',
                  }}
                >
                  {t}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Attendance & Timezone */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Attendance Preferences
        </Text>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>
              Multi-Session Mode
            </Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              Allow multiple check-in/out sessions per day
            </Text>
          </View>
          <Switch
            value={settings.attendanceMode === 'multi'}
            onValueChange={(val) =>
              updateSettings({ attendanceMode: val ? 'multi' : 'single' })
            }
          />
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>
              Exclude Approved Leave
            </Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              Exclude leave days from eligible working days
            </Text>
          </View>
          <Switch
            value={settings.excludeApprovedLeave}
            onValueChange={(val) =>
              updateSettings({ excludeApprovedLeave: val })
            }
          />
        </View>

        <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
          Working Days
        </Text>
        <View style={styles.chipRow}>
          {WEEKDAY_SHORT.map((label, idx) => {
            const active = settings.workingDays.includes(idx);
            return (
              <Pressable
                key={label}
                onPress={() => toggleWorkingDay(idx)}
                style={[
                  styles.dayChip,
                  {
                    backgroundColor: active ? colors.primary : colors.background,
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
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
          Timezone
        </Text>
        <View style={styles.chipRow}>
          {TIMEZONES.map((tz) => {
            const active = settings.timezone === tz;
            return (
              <Pressable
                key={tz}
                onPress={() => updateSettings({ timezone: tz })}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.background,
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
                  {tz}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Holidays */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Holiday Management
        </Text>
        <View style={styles.holidayInputRow}>
          <TextInput
            style={[
              styles.input,
              {
                flex: 1,
                color: colors.text,
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.textMuted}
            value={holidayDate}
            onChangeText={setHolidayDate}
          />
          <TextInput
            style={[
              styles.input,
              {
                flex: 1.4,
                color: colors.text,
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
            placeholder="Holiday title"
            placeholderTextColor={colors.textMuted}
            value={holidayTitle}
            onChangeText={setHolidayTitle}
          />
          <Pressable
            style={[styles.iconAddBtn, { backgroundColor: colors.primary }]}
            onPress={handleAddHoliday}
          >
            <Plus size={18} color="#FFFFFF" />
          </Pressable>
        </View>

        {holidays.length === 0 ? (
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>
            No holidays configured.
          </Text>
        ) : (
          <View style={{ gap: 8, marginTop: 8 }}>
            {holidays.map((h) => (
              <View
                key={h.id}
                style={[
                  styles.holidayItem,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View>
                  <Text style={{ color: colors.text, fontWeight: '600' }}>
                    {h.title}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {h.holiday_date}
                  </Text>
                </View>
                <Pressable onPress={() => deleteHoliday(h.id)}>
                  <Trash2 size={16} color={colors.danger} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Sync & Data */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Synchronization & Data
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 10 }}>
          Status: {online ? 'Online' : 'Offline'} • Pending: {pendingCount} •
          Failed: {failedCount}
          {lastSyncedAt
            ? `\nLast synced: ${new Date(lastSyncedAt).toLocaleString()}`
            : ''}
        </Text>

        <View style={styles.btnStack}>
          <Pressable
            style={[styles.actionBtn, { backgroundColor: colors.primary }]}
            onPress={() => syncNow()}
            disabled={isSyncing}
          >
            <RefreshCw size={16} color="#FFFFFF" />
            <Text style={styles.actionBtnText}>
              {isSyncing ? 'Syncing...' : 'Sync Now'}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.actionBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}
            onPress={handleExportCSV}
          >
            <Download size={16} color={colors.text} />
            <Text style={[styles.actionBtnText, { color: colors.text }]}>
              Export Attendance CSV
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Logout */}
      <Pressable
        style={[styles.logoutBtn, { backgroundColor: colors.dangerLight }]}
        onPress={signOut}
      >
        <LogOut size={18} color={colors.danger} />
        <Text style={{ color: colors.danger, fontSize: 15, fontWeight: '700' }}>
          Sign Out
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  profileName: { fontSize: 17, fontWeight: '700' },
  profileEmail: { fontSize: 13, marginTop: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  dayChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 12,
  },
  rowTitle: { fontSize: 14, fontWeight: '600' },
  rowSub: { fontSize: 12, marginTop: 2 },
  subLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 8,
  },
  holidayInputRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  input: {
    height: 40,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  iconAddBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  holidayItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  btnStack: { gap: 10 },
  actionBtn: {
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  actionBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  logoutBtn: {
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
});
