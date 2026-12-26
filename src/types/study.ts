export type AppView =
  | 'dashboard'
  | 'curriculum'
  | 'schedule'
  | 'assistant'
  | 'voice'
  | 'errors'
  | 'settings';

export type ThemeMode = 'dark' | 'light';

export interface BookTask {
  id: string;
  bookName: string;
  label: string;
  completed: boolean;
}

export interface Lesson {
  id: string;
  title: string;
  estimatedMinutes: number;
  completed: boolean;
  completedAt?: string; // ISO date YYYY-MM-DD
  bookTasks: BookTask[];
  notes?: string;
}

export interface UnitBranch {
  id: string;
  name: string; // e.g., كلمات، قواعد، مهارات، الوحدة الأولى
  lessons: Lesson[];
}

export interface Subject {
  id: string;
  name: string;
  color: string; // accent hex for visual progress bar
  examWeight: 'high' | 'medium' | 'normal';
  units: UnitBranch[];
  books: string[]; // list of external book names attached to subject
}

export type ScheduleTaskType = 'lesson' | 'review' | 'rest';

export interface ScheduleItem {
  id: string;
  date: string; // YYYY-MM-DD
  subjectId?: string;
  subjectName?: string;
  lessonId?: string;
  title: string;
  durationMinutes: number;
  type: ScheduleTaskType;
  reviewStage?: 1 | 3 | 7 | 30; // Spaced repetition stage in days
  completed: boolean;
  rescheduledCount?: number;
}

export interface ErrorBankItem {
  id: string;
  subjectName: string;
  lessonTitle?: string;
  question: string;
  studentAttempt?: string;
  correctAnswer: string;
  explanation: string;
  severity: 'high' | 'medium' | 'low';
  mastered: boolean;
  createdAt: string; // YYYY-MM-DD
  source: 'manual' | 'image' | 'voice';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  mode: 'companion' | 'crunch';
}

export interface DailyStudyLog {
  date: string; // YYYY-MM-DD
  minutes: number;
  sessions: number;
}

export interface PrivateNote {
  id: string;
  title: string;
  updatedAt: string;
  encryptedContent: string; // AES-GCM encrypted payload (JSON string) or plain fallback
}

export interface AppSettings {
  studentName: string;
  gradeLevel: string;
  examDate: string; // ISO datetime local string e.g. 2027-01-15T09:00
  examLabel: string;
  dailyAvailableMinutes: number;
  dailyBurnoutLimitHours: number;
  workDaysPerWeek: number[]; // 0=Sun..6=Sat
  pinEnabled: boolean;
  pinHash?: string; // SHA-256 hex of PIN
  preferredVoiceLang: 'ar-EG' | 'ar-SA' | 'ar-AE';
  preferredVoiceName?: 'Zephyr' | 'Puck' | 'Charon' | 'Kore' | 'Fenrir';
  enjazUrl?: string;
  enjazLastSyncAt?: string;
}

export interface AppState {
  subjects: Subject[];
  schedule: ScheduleItem[];
  errorBank: ErrorBankItem[];
  chatMessages: ChatMessage[];
  studyLogs: DailyStudyLog[];
  privateNotes: PrivateNote[];
  settings: AppSettings;
  theme: ThemeMode;
  crunchMode: boolean;
  onboardingCompleted?: boolean;
}
