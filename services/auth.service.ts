import { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getDatabase } from '../lib/sqlite';
import { Profile } from '../types';
import { DEFAULT_TIMEZONE } from '../utils/date';

export interface AuthResult {
  user: User | null;
  session: Session | null;
  error: string | null;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthResult> {
  if (!isSupabaseConfigured) {
    return {
      user: null,
      session: null,
      error: 'Supabase is not configured. Please set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.',
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return { user: null, session: null, error: error.message };
  }

  return {
    user: data.user,
    session: data.session,
    error: null,
  };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<AuthResult> {
  if (!isSupabaseConfigured) {
    return {
      user: null,
      session: null,
      error: 'Supabase is not configured. Please set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.',
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        display_name: displayName?.trim() || email.split('@')[0],
        timezone: DEFAULT_TIMEZONE,
      },
    },
  });

  if (error) {
    return { user: null, session: null, error: error.message };
  }

  return {
    user: data.user,
    session: data.session,
    error: null,
  };
}

export async function signOut(): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured) {
    return { error: null };
  }
  const { error } = await supabase.auth.signOut();
  return { error: error ? error.message : null };
}

export async function getCurrentSession(): Promise<Session | null> {
  if (!isSupabaseConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function fetchAndCacheProfile(userId: string): Promise<Profile | null> {
  const db = await getDatabase();

  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      await db.runAsync(
        `INSERT INTO profiles (id, display_name, timezone, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           display_name = excluded.display_name,
           timezone = excluded.timezone,
           updated_at = excluded.updated_at`,
        [
          data.id,
          data.display_name,
          data.timezone ?? DEFAULT_TIMEZONE,
          data.created_at,
          data.updated_at,
        ]
      );
      return data as Profile;
    }
  }

  const local = await db.getFirstAsync<Profile>(
    'SELECT * FROM profiles WHERE id = ?',
    [userId]
  );
  return local ?? null;
}

export async function updateProfile(
  userId: string,
  updates: { display_name?: string; timezone?: string }
): Promise<{ error: string | null }> {
  const now = new Date().toISOString();
  const db = await getDatabase();

  await db.runAsync(
    `UPDATE profiles
     SET display_name = COALESCE(?, display_name),
         timezone = COALESCE(?, timezone),
         updated_at = ?
     WHERE id = ?`,
    [updates.display_name ?? null, updates.timezone ?? null, now, userId]
  );

  if (isSupabaseConfigured) {
    const { error } = await supabase
      .from('profiles')
      .update({ ...updates, updated_at: now })
      .eq('id', userId);
    if (error) return { error: error.message };
  }

  return { error: null };
}
