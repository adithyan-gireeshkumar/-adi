import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { isOnline, subscribeToNetworkChanges } from '../lib/network';
import {
  DEFAULT_SETTINGS,
  getAppSettings,
  saveAppSettings,
} from '../lib/sqlite';
import {
  addHoliday as svcAddHoliday,
  checkIn as svcCheckIn,
  checkOut as svcCheckOut,
  createManualAttendance as svcCreateManual,
  deleteAttendanceRecord as svcDeleteAttendance,
  deleteHoliday as svcDeleteHoliday,
  getAttendanceRecords,
  getHolidays,
  ManualAttendanceInput,
  updateAttendanceRecord as svcUpdateAttendance,
} from '../services/attendance.service';
import {
  getFailedSyncCount,
  getPendingSyncCount,
  synchronizeAll,
  SyncSummary,
} from '../services/sync.service';
import { AppSettings, AttendanceRecord, HolidayRecord } from '../types';
import { useAuth } from './AuthContext';

interface AttendanceContextValue {
  records: AttendanceRecord[];
  holidays: HolidayRecord[];
  settings: AppSettings;
  isLoading: boolean;
  isSyncing: boolean;
  online: boolean;
  pendingCount: number;
  failedCount: number;
  lastSyncedAt: string | null;
  refreshData: () => Promise<void>;
  syncNow: () => Promise<SyncSummary>;
  updateSettings: (next: Partial<AppSettings>) => Promise<void>;
  checkIn: () => Promise<{ error: string | null }>;
  checkOut: () => Promise<{ error: string | null }>;
  createManual: (
    input: ManualAttendanceInput
  ) => Promise<{ error: string | null }>;
  updateRecord: (
    id: string,
    updates: Partial<ManualAttendanceInput>
  ) => Promise<{ error: string | null }>;
  deleteRecord: (id: string) => Promise<{ error: string | null }>;
  addHoliday: (date: string, title: string) => Promise<{ error: string | null }>;
  deleteHoliday: (id: string) => Promise<void>;
}

const AttendanceContext = createContext<AttendanceContextValue>({
  records: [],
  holidays: [],
  settings: DEFAULT_SETTINGS,
  isLoading: true,
  isSyncing: false,
  online: true,
  pendingCount: 0,
  failedCount: 0,
  lastSyncedAt: null,
  refreshData: async () => {},
  syncNow: async () => ({
    pushed: 0,
    pulled: 0,
    failed: 0,
    lastSyncedAt: null,
    error: null,
  }),
  updateSettings: async () => {},
  checkIn: async () => ({ error: null }),
  checkOut: async () => ({ error: null }),
  createManual: async () => ({ error: null }),
  updateRecord: async () => ({ error: null }),
  deleteRecord: async () => ({ error: null }),
  addHoliday: async () => ({ error: null }),
  deleteHoliday: async () => {},
});

export function AttendanceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [holidays, setHolidays] = useState<HolidayRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [online, setOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    const loadedSettings = await getAppSettings();
    setSettings(loadedSettings);

    if (!user) {
      setRecords([]);
      setHolidays([]);
      setPendingCount(0);
      setFailedCount(0);
      setIsLoading(false);
      return;
    }

    try {
      const [recs, hols, pending, failed] = await Promise.all([
        getAttendanceRecords(user.id),
        getHolidays(user.id),
        getPendingSyncCount(user.id),
        getFailedSyncCount(user.id),
      ]);
      setRecords(recs);
      setHolidays(hols);
      setPendingCount(pending);
      setFailedCount(failed);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const syncNow = useCallback(async (): Promise<SyncSummary> => {
    if (!user) {
      return {
        pushed: 0,
        pulled: 0,
        failed: 0,
        lastSyncedAt: null,
        error: 'Not authenticated',
      };
    }
    setIsSyncing(true);
    try {
      const summary = await synchronizeAll(user.id);
      if (summary.lastSyncedAt) {
        setLastSyncedAt(summary.lastSyncedAt);
      }
      await refreshData();
      return summary;
    } finally {
      setIsSyncing(false);
    }
  }, [user, refreshData]);

  // Initial load & sync on user login
  useEffect(() => {
    refreshData().then(() => {
      if (user) {
        syncNow();
      }
    });
  }, [user, refreshData, syncNow]);

  // Network state listener: auto-sync when reconnecting
  useEffect(() => {
    isOnline().then(setOnline);
    const unsubscribe = subscribeToNetworkChanges((isNowOnline) => {
      setOnline(isNowOnline);
      if (isNowOnline && user) {
        syncNow();
      }
    });
    return unsubscribe;
  }, [user, syncNow]);

  // AppState listener: sync when app returns to foreground
  useEffect(() => {
    const sub = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState === 'active' && user) {
          syncNow();
        }
      }
    );
    return () => sub.remove();
  }, [user, syncNow]);

  const updateSettings = async (next: Partial<AppSettings>) => {
    const merged = { ...settings, ...next };
    setSettings(merged);
    await saveAppSettings(merged);
  };

  const checkIn = async () => {
    if (!user) return { error: 'Please sign in first.' };
    const res = await svcCheckIn(user.id, settings);
    await refreshData();
    return { error: res.error };
  };

  const checkOut = async () => {
    if (!user) return { error: 'Please sign in first.' };
    const res = await svcCheckOut(user.id, settings);
    await refreshData();
    return { error: res.error };
  };

  const createManual = async (input: ManualAttendanceInput) => {
    if (!user) return { error: 'Please sign in first.' };
    const res = await svcCreateManual(user.id, input, settings);
    await refreshData();
    return { error: res.error };
  };

  const updateRecord = async (
    id: string,
    updates: Partial<ManualAttendanceInput>
  ) => {
    if (!user) return { error: 'Please sign in first.' };
    const res = await svcUpdateAttendance(user.id, id, updates);
    await refreshData();
    return { error: res.error };
  };

  const deleteRecord = async (id: string) => {
    if (!user) return { error: 'Please sign in first.' };
    const res = await svcDeleteAttendance(user.id, id);
    await refreshData();
    return { error: res.error };
  };

  const addHoliday = async (date: string, title: string) => {
    if (!user) return { error: 'Please sign in first.' };
    const res = await svcAddHoliday(user.id, date, title);
    await refreshData();
    return { error: res.error };
  };

  const deleteHoliday = async (id: string) => {
    if (!user) return;
    await svcDeleteHoliday(user.id, id);
    await refreshData();
  };

  return (
    <AttendanceContext.Provider
      value={{
        records,
        holidays,
        settings,
        isLoading,
        isSyncing,
        online,
        pendingCount,
        failedCount,
        lastSyncedAt,
        refreshData,
        syncNow,
        updateSettings,
        checkIn,
        checkOut,
        createManual,
        updateRecord,
        deleteRecord,
        addHoliday,
        deleteHoliday,
      }}
    >
      {children}
    </AttendanceContext.Provider>
  );
}

export function useAttendance() {
  return useContext(AttendanceContext);
}
