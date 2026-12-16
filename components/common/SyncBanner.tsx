import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CloudOff, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react-native';
import { useAttendance } from '../../context/AttendanceContext';
import { useTheme } from '../../context/ThemeContext';

export function SyncBanner() {
  const { online, pendingCount, failedCount, isSyncing, syncNow } =
    useAttendance();
  const { colors } = useTheme();

  if (online && pendingCount === 0 && failedCount === 0 && !isSyncing) {
    return null;
  }

  let bg = colors.infoLight;
  let fg = colors.info;
  let message = 'Synchronizing...';
  let Icon = RefreshCw;

  if (!online) {
    bg = colors.warningLight;
    fg = colors.warning;
    message = `Offline mode${pendingCount > 0 ? ` • ${pendingCount} pending` : ''}`;
    Icon = CloudOff;
  } else if (failedCount > 0) {
    bg = colors.dangerLight;
    fg = colors.danger;
    message = `${failedCount} record(s) failed to sync • Tap to retry`;
    Icon = AlertCircle;
  } else if (pendingCount > 0) {
    bg = colors.primaryLight;
    fg = colors.primary;
    message = `${pendingCount} pending sync • Tap to sync now`;
    Icon = RefreshCw;
  } else if (isSyncing) {
    bg = colors.primaryLight;
    fg = colors.primary;
    message = 'Syncing with Supabase...';
    Icon = RefreshCw;
  } else {
    bg = colors.successLight;
    fg = colors.success;
    message = 'All records synced';
    Icon = CheckCircle2;
  }

  return (
    <Pressable
      onPress={() => syncNow()}
      style={[styles.banner, { backgroundColor: bg }]}
    >
      <Icon size={15} color={fg} />
      <Text style={[styles.text, { color: fg }]}>{message}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    gap: 8,
    marginBottom: 12,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
