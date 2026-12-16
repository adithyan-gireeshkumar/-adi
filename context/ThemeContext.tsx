import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { DarkColors, LightColors, ThemeColors } from '../constants/theme';
import { getAppSettings, saveAppSettings } from '../lib/sqlite';
import { ThemePreference } from '../types';

interface ThemeContextValue {
  preference: ThemePreference;
  isDark: boolean;
  colors: ThemeColors;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  preference: 'system',
  isDark: false,
  colors: LightColors,
  setThemePreference: async () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>('system');

  useEffect(() => {
    getAppSettings().then((s) => {
      if (s.theme) setPreference(s.theme);
    });
  }, []);

  const setThemePreference = async (pref: ThemePreference) => {
    setPreference(pref);
    const current = await getAppSettings();
    await saveAppSettings({ ...current, theme: pref });
  };

  const isDark =
    preference === 'dark' || (preference === 'system' && systemScheme === 'dark');
  const colors = isDark ? DarkColors : LightColors;

  return (
    <ThemeContext.Provider
      value={{ preference, isDark, colors, setThemePreference }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
