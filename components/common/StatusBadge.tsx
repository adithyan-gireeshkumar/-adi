import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getStatusColor, STATUS_LABELS } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { AttendanceStatus } from '../../types';

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  const { colors } = useTheme();
  const { fg, bg } = getStatusColor(status, colors);

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <View style={[styles.dot, { backgroundColor: fg }]} />
      <Text style={[styles.text, { color: fg }]}>{STATUS_LABELS[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
