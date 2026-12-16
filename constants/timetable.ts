export interface SubjectInfo {
  code: string;
  shortName: string;
  name: string;
  courseCode: string;
}

export interface PeriodSlot {
  period: number;
  timeLabel: string;
  subjectCode: string;
}

export const ITA_SUBJECTS: Record<string, SubjectInfo> = {
  APM: {
    code: 'APM',
    shortName: 'APM',
    name: 'Agile Project Methodology',
    courseCode: '23-204-0601',
  },
  DSC: {
    code: 'DSC',
    shortName: 'DSC',
    name: 'Data Security and Cryptography',
    courseCode: '23-204-0602',
  },
  DL: {
    code: 'DL',
    shortName: 'DL',
    name: 'Deep Learning',
    courseCode: '23-204-0603',
  },
  CC: {
    code: 'CC',
    shortName: 'CC',
    name: 'Cloud Computing',
    courseCode: '23-204-0604',
  },
  DDMA: {
    code: 'DDMA',
    shortName: 'DDMA',
    name: 'Design & Dev Mobile App',
    courseCode: '23-204-0605',
  },
  DEVOPS: {
    code: 'DEVOPS',
    shortName: 'DevOps',
    name: 'DevOps Engineering (Elective II)',
    courseCode: '23-204-0606(IE)',
  },
  CLOUD_LAB: {
    code: 'CLOUD_LAB',
    shortName: 'Cloud Lab / Mini Project',
    name: 'Cloud Lab / Mini Project',
    courseCode: '23-204-0610 / 0611',
  },
};

export const PERIOD_TIMES: Record<number, string> = {
  1: '09:00 - 10:00 AM',
  2: '10:00 - 11:00 AM',
  3: '11:00 - 12:00 PM',
  4: '01:00 - 02:00 PM',
  5: '02:00 - 03:00 PM',
  6: '03:00 - 04:00 PM',
};

// Weekday index: 1 = Monday ... 5 = Friday
export const ITA_TIMETABLE: Record<number, PeriodSlot[]> = {
  1: [
    { period: 1, timeLabel: PERIOD_TIMES[1], subjectCode: 'CLOUD_LAB' },
    { period: 2, timeLabel: PERIOD_TIMES[2], subjectCode: 'CLOUD_LAB' },
    { period: 3, timeLabel: PERIOD_TIMES[3], subjectCode: 'CLOUD_LAB' },
    { period: 4, timeLabel: PERIOD_TIMES[4], subjectCode: 'DL' },
    { period: 5, timeLabel: PERIOD_TIMES[5], subjectCode: 'DEVOPS' },
    { period: 6, timeLabel: PERIOD_TIMES[6], subjectCode: 'DEVOPS' },
  ],
  2: [
    { period: 1, timeLabel: PERIOD_TIMES[1], subjectCode: 'DL' },
    { period: 2, timeLabel: PERIOD_TIMES[2], subjectCode: 'APM' },
    { period: 3, timeLabel: PERIOD_TIMES[3], subjectCode: 'CC' },
    { period: 4, timeLabel: PERIOD_TIMES[4], subjectCode: 'DSC' },
    { period: 5, timeLabel: PERIOD_TIMES[5], subjectCode: 'DEVOPS' },
    { period: 6, timeLabel: PERIOD_TIMES[6], subjectCode: 'DEVOPS' },
  ],
  3: [
    { period: 1, timeLabel: PERIOD_TIMES[1], subjectCode: 'DDMA' },
    { period: 2, timeLabel: PERIOD_TIMES[2], subjectCode: 'CC' },
    { period: 3, timeLabel: PERIOD_TIMES[3], subjectCode: 'DL' },
    { period: 4, timeLabel: PERIOD_TIMES[4], subjectCode: 'CLOUD_LAB' },
    { period: 5, timeLabel: PERIOD_TIMES[5], subjectCode: 'CLOUD_LAB' },
    { period: 6, timeLabel: PERIOD_TIMES[6], subjectCode: 'CLOUD_LAB' },
  ],
  4: [
    { period: 1, timeLabel: PERIOD_TIMES[1], subjectCode: 'APM' },
    { period: 2, timeLabel: PERIOD_TIMES[2], subjectCode: 'DSC' },
    { period: 3, timeLabel: PERIOD_TIMES[3], subjectCode: 'DL' },
    { period: 4, timeLabel: PERIOD_TIMES[4], subjectCode: 'DDMA' },
    { period: 5, timeLabel: PERIOD_TIMES[5], subjectCode: 'APM' },
    { period: 6, timeLabel: PERIOD_TIMES[6], subjectCode: 'CC' },
  ],
  5: [
    { period: 1, timeLabel: PERIOD_TIMES[1], subjectCode: 'CC' },
    { period: 2, timeLabel: PERIOD_TIMES[2], subjectCode: 'DSC' },
    { period: 3, timeLabel: PERIOD_TIMES[3], subjectCode: 'APM' },
    { period: 4, timeLabel: PERIOD_TIMES[4], subjectCode: 'DDMA' },
    { period: 5, timeLabel: PERIOD_TIMES[5], subjectCode: 'DDMA' },
    { period: 6, timeLabel: PERIOD_TIMES[6], subjectCode: 'DSC' },
  ],
};
