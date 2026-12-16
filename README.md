# Personal Attendance Manager (@adi)

A private, offline-first, cross-platform (Android & iOS) personal attendance management application built with **React Native**, **Expo Router**, **TypeScript**, **Expo SQLite**, and **Supabase**.

## Features

- **Dashboard**: Live clock, today's attendance status, Check In / Check Out quick actions, summary cards, and recent activity.
- **Attendance History**: Searchable, filterable, sortable attendance list with pagination, manual entry, editing, and delete confirmation.
- **Statistics**: Overall, monthly, and weekly statistics with 5 SVG charts (Monthly Trend Line, Distribution Donut, Weekly Bar, Daily Duration Bar, Yearly Comparison Bar) and date range presets.
- **Calendar**: Monthly calendar with color-coded status indicators, month/year navigation, and tap-to-view/add/edit.
- **S6 IT A Timetable**: Day-by-day period timetable with present, absent, or leave marks and subject-wise attendance percentages. Marks are stored offline and sync through Supabase when available.
- **Offline-First Sync**: Local Expo SQLite database + persistent sync queue + automatic sync on startup, foregrounding, and network reconnection, with `updated_at` conflict resolution.
- **Settings**: Theme (System/Light/Dark), timezone, single/multi-session mode, working days, holiday management, manual sync, CSV export, and logout.
- **Automated Keep-Alive**: GitHub Actions workflow to ping Supabase `health_checks` every 24 hours.

## 1. Environment Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Fill in your Supabase Project URL and Anon Key:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
   > **Security**: Never place `service_role` keys in `.env` or anywhere in the mobile app.

## 2. Supabase Database Setup

1. Create a new Supabase project.
2. Open the **SQL Editor** in your Supabase Dashboard.
3. Run the migration scripts in order: `supabase/migrations/001_initial_schema.sql`, then `supabase/migrations/002_subject_attendance.sql`.
4. Verify that Row Level Security (RLS) is enabled on `profiles`, `attendance`, `holidays`, `health_checks`, and `subject_attendance`.

## 3. GitHub Actions Keep-Alive Setup

Supabase Free Plan projects may pause after 7 days of inactivity. `.github/workflows/supabase-keepalive.yml` runs every 24 hours to insert a row into `health_checks`.

Add the following **GitHub Repository Secrets**:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_KEEPALIVE_EMAIL` (a dedicated authenticated user email)
- `SUPABASE_KEEPALIVE_PASSWORD`

> **Important Note**: Scheduled GitHub Actions can occasionally be delayed or skipped, and Supabase's Free Plan inactivity policy may change. If uninterrupted availability is critical, upgrading to a paid Supabase plan is recommended.

## 4. Running Locally

```bash
npm install
npx expo start
```

Run unit tests and type-checking:
```bash
npm test
npx tsc --noEmit
```

## 5. Private Distribution (Android APK & iOS Ad Hoc)

### Android APK (No Play Store)
`eas.json` is configured with `"buildType": "apk"` for `development`, `preview`, and `production` profiles.

```bash
npm install -g eas-cli
eas login
eas build --platform android --profile production
```
Download the generated `.apk` from the EAS build link and install it directly on your Android device (enable "Install from unknown sources" if prompted).

### iOS Ad Hoc (No App Store)
1. Requires an **Apple Developer Program** account.
2. Register your target iOS device UDID: `eas device:create`.
3. Build with internal distribution:
   ```bash
   eas build --platform ios --profile production
   ```
4. Install via the EAS distribution link on the registered device.
