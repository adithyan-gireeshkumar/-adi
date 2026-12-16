-- Migration: 002_subject_attendance.sql
-- Subject-wise & period-wise attendance for S6 IT A

CREATE TABLE IF NOT EXISTS public.subject_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  period INTEGER NOT NULL CHECK (period BETWEEN 1 AND 6),
  subject_code TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'leave')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT subject_attendance_unique_user_date_period UNIQUE (user_id, attendance_date, period)
);

CREATE INDEX IF NOT EXISTS idx_subject_attendance_user_date
  ON public.subject_attendance (user_id, attendance_date DESC);

DROP TRIGGER IF EXISTS set_subject_attendance_updated_at ON public.subject_attendance;
CREATE TRIGGER set_subject_attendance_updated_at
  BEFORE UPDATE ON public.subject_attendance
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.subject_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own subject_attendance" ON public.subject_attendance;
CREATE POLICY "Users can view own subject_attendance"
  ON public.subject_attendance FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own subject_attendance" ON public.subject_attendance;
CREATE POLICY "Users can insert own subject_attendance"
  ON public.subject_attendance FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own subject_attendance" ON public.subject_attendance;
CREATE POLICY "Users can update own subject_attendance"
  ON public.subject_attendance FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own subject_attendance" ON public.subject_attendance;
CREATE POLICY "Users can delete own subject_attendance"
  ON public.subject_attendance FOR DELETE
  USING (auth.uid() = user_id);
