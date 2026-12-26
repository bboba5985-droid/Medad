import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  Compass,
  EyeOff,
  LayoutDashboard,
  Link2,
  Menu,
  Mic,
  Moon,
  ScanLine,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { buildEmptyState, buildWelcomeMessage } from './data/seedData';
import {
  AppSettings,
  AppState,
  AppView,
  ChatMessage,
  ErrorBankItem,
  PrivateNote,
  ScheduleItem,
  Subject,
} from './types/study';
import {
  assessBurnout,
  createId,
  generateSpacedReviewsForLesson,
  generateWeeklySchedule,
  getTodayISO,
  insertSmartRestDay,
  smartRescheduleOverdue,
} from './utils/scheduler';
import { DashboardView } from './components/DashboardView';
import { CurriculumView } from './components/CurriculumView';
import { ScheduleView } from './components/ScheduleView';
import { ImageAssistantView } from './components/ImageAssistantView';
import { VoiceTutorView } from './components/VoiceTutorView';
import { ErrorBankView } from './components/ErrorBankView';
import { SettingsPrivacyView } from './components/SettingsPrivacyView';
import { CompanionDrawer } from './components/CompanionDrawer';
import { PinLockScreen } from './components/PinLockScreen';
import { AiAvatar } from './components/AiAvatar';
import { FloatingCompanion, TOUR_STEPS } from './components/FloatingCompanion';
import { OnboardingModal } from './components/OnboardingModal';
import { EnjazSyncModal } from './components/EnjazSyncModal';
import {
  DEFAULT_ENJAZ_URL,
  EnjazImportPreview,
  mergeEnjazSubjects,
} from './utils/enjazBridge';

const STORAGE_KEY = 'medad_study_organizer_state_v2';

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (Array.isArray(parsed.subjects) && Array.isArray(parsed.schedule)) {
        const empty = buildEmptyState();
        const mergedSettings = { ...empty.settings, ...(parsed.settings || {}) };

        // One-time upgrade to unmistakably deep male voice Charon while keeping saved user data
        const voiceMigrationKey = 'medad_male_voice_v3';
        if (!localStorage.getItem(voiceMigrationKey)) {
          mergedSettings.preferredVoiceName = 'Charon';
          localStorage.setItem(voiceMigrationKey, '1');
        } else if (!mergedSettings.preferredVoiceName) {
          mergedSettings.preferredVoiceName = 'Charon';
        }

        return {
          ...empty,
          ...parsed,
          settings: mergedSettings,
          onboardingCompleted: Boolean(parsed.onboardingCompleted && mergedSettings.studentName.trim()),
        };
      }
    }
  } catch {
    // Fallback cleanly to empty state
  }
  return buildEmptyState();
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'لوحة المتابعة', icon: LayoutDashboard },
  { id: 'curriculum', label: 'المواد والكتب', icon: BookOpen },
  { id: 'schedule', label: 'الجدول الذكي', icon: CalendarDays },
  { id: 'assistant', label: 'مصحح الصور', icon: ScanLine },
  { id: 'voice', label: 'التسميع الصوتي', icon: Mic },
  { id: 'errors', label: 'بنك الأخطاء', icon: AlertTriangle },
  { id: 'settings', label: 'الخصوصية والنسخ', icon: ShieldCheck },
];

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [companionOpen, setCompanionOpen] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [toast, setToast] = useState('');
  const [highlightedTool, setHighlightedTool] = useState<AppView | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [enjazOpen, setEnjazOpen] = useState(false);
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const initial = loadInitialState();
    return Boolean(initial.settings.pinEnabled && initial.settings.pinHash);
  });

  const lastEscRef = useRef<number>(0);

  // Save state to localStorage on every update
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Sync theme classes on <html> for Tailwind v4 dark + Crunch Mode
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', state.theme === 'dark' || state.crunchMode);
    root.classList.toggle('crunch-mode', state.crunchMode);
  }, [state.theme, state.crunchMode]);

  // Double-ESC Panic Lock shortcut
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        const now = Date.now();
        if (now - lastEscRef.current < 450) {
          triggerPanicHide();
          lastEscRef.current = 0;
        } else {
          lastEscRef.current = now;
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 3200);
  }

  function triggerPanicHide() {
    setCompanionOpen(false);
    setMobileMenuOpen(false);
    setActiveView('schedule');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    showToast('تم تفعيل الاختفاء السريع وإغلاق الشات.');
  }

  const burnout = useMemo(
    () => assessBurnout(state.studyLogs, state.settings.dailyBurnoutLimitHours),
    [state.studyLogs, state.settings.dailyBurnoutLimitHours]
  );

  const overdueCount = useMemo(() => {
    const today = getTodayISO();
    return state.schedule.filter((s) => !s.completed && s.type !== 'rest' && s.date < today).length;
  }, [state.schedule]);

  const daysToExam = useMemo(() => {
    const target = new Date(state.settings.examDate).getTime();
    if (Number.isNaN(target)) return undefined;
    return Math.max(0, Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24)));
  }, [state.settings.examDate]);

  // Dynamic compact summary of the student's actual curriculum sent to every AI route
  const curriculumSummary = useMemo(() => {
    if (state.subjects.length === 0) return '';
    return state.subjects
      .map((s) => {
        const unitsText = s.units
          .map((u) => {
            const lessonsText = u.lessons
              .map((l) => `${l.title}${l.completed ? ' (مكتمل)' : ''}`)
              .join('، ');
            return `${u.name}: ${lessonsText || 'بدون دروس'}`;
          })
          .join(' | ');
        return `• ${s.name} [${unitsText}]`;
      })
      .join('\n');
  }, [state.subjects]);

  // --- Handlers ---
  function handleToggleScheduleComplete(id: string) {
    setState((prev) => {
      const target = prev.schedule.find((s) => s.id === id);
      const nextSchedule = prev.schedule.map((s) =>
        s.id === id ? { ...s, completed: !s.completed } : s
      );
      if (target && !target.completed && target.type !== 'rest') {
        // Log completed duration
        const today = getTodayISO();
        const existingLog = prev.studyLogs.find((l) => l.date === today);
        const studyLogs = existingLog
          ? prev.studyLogs.map((l) =>
              l.date === today
                ? { ...l, minutes: l.minutes + target.durationMinutes, sessions: l.sessions }
                : l
            )
          : [...prev.studyLogs, { date: today, minutes: target.durationMinutes, sessions: 1 }];
        return { ...prev, schedule: nextSchedule, studyLogs };
      }
      return { ...prev, schedule: nextSchedule };
    });
  }

  function handleGenerateSchedule() {
    setState((prev) => ({
      ...prev,
      schedule: generateWeeklySchedule(
        prev.subjects,
        prev.schedule,
        prev.settings.dailyAvailableMinutes,
        prev.settings.workDaysPerWeek
      ),
    }));
    showToast('تم توليد الجدول الأسبوعي المتوازن تلقائياً.');
  }

  function handleSmartReschedule() {
    let moved = 0;
    setState((prev) => {
      const result = smartRescheduleOverdue(prev.schedule, prev.settings.dailyAvailableMinutes);
      moved = result.movedCount;
      return { ...prev, schedule: result.schedule };
    });
    if (moved > 0) {
      showToast(`تم إعادة توزيع ${moved} دروس متأخرة بهدوء على الأيام القادمة.`);
    } else {
      showToast('ممتاز! لا توجد مهام متأخرة لإعادة جدولتها.');
    }
  }

  function handleInsertRestDay(dateIso?: string) {
    const target = dateIso || getTodayISO();
    setState((prev) => ({
      ...prev,
      schedule: insertSmartRestDay(prev.schedule, target),
    }));
    showToast('تم إضافة يوم راحة ذكي وترحيل المهام غير المكتملة لليوم التالي.');
  }

  function handleLogPomodoro(minutes: number) {
    const today = getTodayISO();
    setState((prev) => {
      const existing = prev.studyLogs.find((l) => l.date === today);
      const studyLogs = existing
        ? prev.studyLogs.map((l) =>
            l.date === today ? { ...l, minutes: l.minutes + minutes, sessions: l.sessions + 1 } : l
          )
        : [...prev.studyLogs, { date: today, minutes, sessions: 1 }];
      return { ...prev, studyLogs };
    });
    showToast(`تم تسجيل ${minutes} دقيقة تركيز في سجلك اليومي.`);
  }

  // Curriculum Handlers
  function handleToggleLessonComplete(subjectId: string, unitId: string, lessonId: string) {
    const today = getTodayISO();
    let addedReviews = 0;

    setState((prev) => {
      const targetSubject = prev.subjects.find((s) => s.id === subjectId);
      const targetLesson = targetSubject?.units
        .find((u) => u.id === unitId)
        ?.lessons.find((l) => l.id === lessonId);

      const willComplete = targetLesson ? !targetLesson.completed : false;

      const subjects = prev.subjects.map((sub) =>
        sub.id !== subjectId
          ? sub
          : {
              ...sub,
              units: sub.units.map((u) =>
                u.id !== unitId
                  ? u
                  : {
                      ...u,
                      lessons: u.lessons.map((l) =>
                        l.id !== lessonId
                          ? l
                          : { ...l, completed: willComplete, completedAt: willComplete ? today : undefined }
                      ),
                    }
              ),
            }
      );

      let schedule = prev.schedule;
      if (willComplete && targetSubject && targetLesson) {
        // Avoid duplicating spaced repetition reviews if already scheduled
        const hasReviews = schedule.some((s) => s.lessonId === lessonId && s.type === 'review');
        if (!hasReviews) {
          const newReviews = generateSpacedReviewsForLesson(
            targetSubject,
            lessonId,
            targetLesson.title,
            today
          );
          schedule = [...schedule, ...newReviews].sort((a, b) => a.date.localeCompare(b.date));
          addedReviews = newReviews.length;
        }
      }
      return { ...prev, subjects, schedule };
    });

    if (addedReviews > 0) {
      showToast('أحسنت! تمت جدولة المراجعة المتباعدة (1 · 3 · 7 · 30 يوماً) تلقائياً.');
    }
  }

  function handleAddBookToSubject(subjectId: string, bookName: string) {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) =>
        s.id === subjectId && !s.books.includes(bookName)
          ? { ...s, books: [...s.books, bookName] }
          : s
      ),
    }));
  }

  function handleAddUnit(subjectId: string, unitName: string) {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) =>
        s.id === subjectId
          ? { ...s, units: [...s.units, { id: createId('unit'), name: unitName, lessons: [] }] }
          : s
      ),
    }));
  }

  function handleAddLesson(subjectId: string, unitId: string, title: string, minutes: number) {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) =>
        s.id !== subjectId
          ? s
          : {
              ...s,
              units: s.units.map((u) =>
                u.id !== unitId
                  ? u
                  : {
                      ...u,
                      lessons: [
                        ...u.lessons,
                        {
                          id: createId('les'),
                          title,
                          estimatedMinutes: minutes,
                          completed: false,
                          bookTasks: [],
                        },
                      ],
                    }
              ),
            }
      ),
    }));
  }

  function handleAddBookTask(
    subjectId: string,
    unitId: string,
    lessonId: string,
    bookName: string,
    label: string
  ) {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) =>
        s.id !== subjectId
          ? s
          : {
              ...s,
              units: s.units.map((u) =>
                u.id !== unitId
                  ? u
                  : {
                      ...u,
                      lessons: u.lessons.map((l) =>
                        l.id !== lessonId
                          ? l
                          : {
                              ...l,
                              bookTasks: [
                                ...l.bookTasks,
                                { id: createId('bt'), bookName, label, completed: false },
                              ],
                            }
                      ),
                    }
              ),
            }
      ),
    }));
  }

  function handleToggleBookTask(
    subjectId: string,
    unitId: string,
    lessonId: string,
    taskId: string
  ) {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) =>
        s.id !== subjectId
          ? s
          : {
              ...s,
              units: s.units.map((u) =>
                u.id !== unitId
                  ? u
                  : {
                      ...u,
                      lessons: u.lessons.map((l) =>
                        l.id !== lessonId
                          ? l
                          : {
                              ...l,
                              bookTasks: l.bookTasks.map((bt) =>
                                bt.id === taskId ? { ...bt, completed: !bt.completed } : bt
                              ),
                            }
                      ),
                    }
              ),
            }
      ),
    }));
  }

  // Companion AI Chat (Real-Time SSE Streaming for instant perceived speed)
  async function handleSendCompanionMessage(text: string) {
    const mode = state.crunchMode ? 'crunch' : 'companion';
    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
      mode,
    };
    const aiMsgId = createId('msg');
    const placeholderMsg: ChatMessage = {
      id: aiMsgId,
      role: 'assistant',
      text: '',
      timestamp: new Date().toISOString(),
      mode,
    };

    const updatedHistory = [...state.chatMessages, userMsg];
    setState((prev) => ({
      ...prev,
      chatMessages: [...updatedHistory, placeholderMsg],
    }));
    setChatLoading(true);
    setChatError('');

    try {
      const res = await fetch('/api/ai/chat-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedHistory.map((m) => ({ role: m.role, text: m.text })),
          mode,
          studyHoursToday: burnout.hoursToday,
          dailyLimit: burnout.limitHours,
          daysToExam,
          overdueCount,
          studentName: state.settings.studentName,
          gradeLevel: state.settings.gradeLevel || '',
          curriculumSummary,
          language: state.settings.preferredVoiceLang,
        }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setChatError(data.error || 'تعذّر الاتصال بالرفيق الذكي.');
        setState((prev) => ({
          ...prev,
          chatMessages: prev.chatMessages.filter((m) => m.id !== aiMsgId),
        }));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const chunk of events) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const rawJson = line.slice(5).trim();
          if (!rawJson) continue;
          try {
            const parsed = JSON.parse(rawJson);
            if (parsed.error) {
              setChatError(parsed.error);
            } else if (parsed.delta) {
              accumulated += parsed.delta;
              setState((prev) => ({
                ...prev,
                chatMessages: prev.chatMessages.map((m) =>
                  m.id === aiMsgId ? { ...m, text: accumulated } : m
                ),
              }));
            }
          } catch {
            // Skip malformed SSE chunk
          }
        }
      }
    } catch {
      setChatError('حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setChatLoading(false);
    }
  }

  function handleAddErrorItem(item: ErrorBankItem) {
    setState((prev) => ({ ...prev, errorBank: [item, ...prev.errorBank] }));
    showToast('تم حفظ السؤال في بنك الأخطاء بنجاح.');
  }

  function handleUpdateSettings(patch: Partial<AppSettings>) {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }

  function handleApplyEnjazImport({
    preview,
    mode,
    scheduleStrategy,
  }: {
    preview: EnjazImportPreview;
    mode: 'replace' | 'merge';
    scheduleStrategy: 'generate' | 'import' | 'none';
  }) {
    setState((prev) => {
      const nextSubjects =
        mode === 'replace'
          ? preview.subjects
          : mergeEnjazSubjects(prev.subjects, preview.subjects);

      const nextSchedule =
        scheduleStrategy === 'generate'
          ? generateWeeklySchedule(
              nextSubjects,
              [],
              prev.settings.dailyAvailableMinutes,
              prev.settings.workDaysPerWeek
            )
          : scheduleStrategy === 'import'
            ? preview.schedules
            : prev.schedule;

      return {
        ...prev,
        subjects: nextSubjects,
        schedule: nextSchedule,
        settings: {
          ...prev.settings,
          enjazLastSyncAt: new Date().toISOString(),
        },
      };
    });

    setActiveView(scheduleStrategy === 'none' ? 'curriculum' : 'schedule');
    showToast(
      `تم الربط مع إنجاز بنجاح (${preview.subjectCount} مواد، ${preview.lessonCount} درساً).`
    );
  }

  function handleCompleteOnboarding(profile: {
    studentName: string;
    gradeLevel: string;
    examLabel: string;
    examDate: string;
  }) {
    setState((prev) => ({
      ...prev,
      onboardingCompleted: true,
      settings: {
        ...prev.settings,
        studentName: profile.studentName,
        gradeLevel: profile.gradeLevel,
        examLabel: profile.examLabel,
        examDate: profile.examDate,
      },
      chatMessages: [buildWelcomeMessage(profile.studentName, profile.gradeLevel)],
    }));
    showToast(`أهلاً بك يا ${profile.studentName}! ابدأ بإضافة موادك في "المواد والكتب".`);
  }

  if (!state.onboardingCompleted) {
    return <OnboardingModal onComplete={handleCompleteOnboarding} />;
  }

  if (isLocked && state.settings.pinEnabled && state.settings.pinHash) {
    return (
      <PinLockScreen
        pinHash={state.settings.pinHash}
        studentName={state.settings.studentName}
        onUnlock={() => setIsLocked(false)}
      />
    );
  }

  return (
    <div
      className={`min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors ${
        state.crunchMode ? 'crunch-viewport-frame' : ''
      }`}
    >
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <div className="flex min-h-screen">
        {/* RTL Right Sidebar */}
        <aside
          className={`no-print fixed inset-y-0 right-0 z-40 flex w-64 shrink-0 flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-transform duration-200 lg:static lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-[var(--border-hairline)] px-5">
            <span className="font-display text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
              مِداد
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-1.5 text-[var(--text-muted)] lg:hidden"
              aria-label="إغلاق القائمة"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              const spotlighted = highlightedTool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  } ${spotlighted ? 'tool-spotlight bg-[var(--accent-primary-soft)] text-[var(--text-primary)]' : ''}`}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span>{item.label}</span>
                  {spotlighted && (
                    <span className="mr-auto text-[10px] font-bold text-[var(--accent-primary)]">
                      هنا
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Companion Launcher inside Sidebar (Original Place) */}
          <div className="space-y-2 border-t border-[var(--border-hairline)] p-3">
            <button
              type="button"
              onClick={() => {
                setCompanionOpen(true);
                setTourOpen(false);
                setMobileMenuOpen(false);
              }}
              className="flex w-full items-center gap-3 whitespace-nowrap rounded-xl bg-[var(--accent-secondary-soft)] px-3 py-2 text-right transition-colors hover:opacity-90"
            >
              <AiAvatar size="sm" active={chatLoading} crunchMode={state.crunchMode} />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {state.crunchMode ? 'قائد العمليات' : 'رفيقك الذكي'}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">مِداد · جاهز للمساعدة</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setEnjazOpen(true);
                setMobileMenuOpen(false);
              }}
              className="flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-primary-soft)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-primary)] transition-colors hover:opacity-90"
            >
              <Link2 className="h-3.5 w-3.5 shrink-0" />
              <span>الربط مع برنامج إنجاز</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTourIndex(0);
                setTourOpen(true);
                setActiveView(TOUR_STEPS[0].view);
                setMobileMenuOpen(false);
              }}
              className="flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <Compass className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
              <span>جولة سريعة في الأدوات</span>
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-sm sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:hidden"
                aria-label="فتح القائمة"
              >
                <Menu className="h-5 w-5" />
              </button>
              <h1 className="truncate font-display text-lg font-bold text-[var(--text-primary)]">
                {NAV_ITEMS.find((n) => n.id === activeView)?.label}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={triggerPanicHide}
                title="إخفاء الشات فوراً (ESC × 2)"
                className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:flex"
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>إخفاء سريع</span>
              </button>

              {!state.crunchMode && (
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      theme: prev.theme === 'dark' ? 'light' : 'dark',
                    }))
                  }
                  aria-label="تبديل الوضع الليلي والنهاري"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  {state.theme === 'dark' ? (
                    <Sun className="h-4 w-4" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const next = !state.crunchMode;
                  setState((prev) => ({ ...prev, crunchMode: next }));
                  showToast(
                    next
                      ? 'تم تفعيل وضع الإنقاذ السريع — ركّز على الخلاصة الآن.'
                      : 'عدت إلى وضع التركيز العميق الهادئ.'
                  );
                }}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  state.crunchMode
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : 'border border-rose-500/45 bg-rose-500/12 text-rose-500 hover:bg-rose-500/20'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{state.crunchMode ? 'إنهاء الإنقاذ' : 'وضع الإنقاذ السريع'}</span>
              </button>
            </div>
          </header>

          {/* Main Content Viewport */}
          <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
            {activeView === 'dashboard' && (
              <DashboardView
                subjects={state.subjects}
                schedule={state.schedule}
                errorBank={state.errorBank}
                studyLogs={state.studyLogs}
                burnout={burnout}
                examDate={state.settings.examDate}
                examLabel={state.settings.examLabel}
                crunchMode={state.crunchMode}
                onToggleScheduleComplete={handleToggleScheduleComplete}
                onSmartReschedule={handleSmartReschedule}
                onInsertRestDay={() => handleInsertRestDay()}
                onLogPomodoro={(mins) => handleLogPomodoro(mins)}
                onNavigate={setActiveView}
                onOpenCompanion={() => setCompanionOpen(true)}
              />
            )}

            {activeView === 'curriculum' && (
              <CurriculumView
                subjects={state.subjects}
                onAddSubject={(sub: Subject) =>
                  setState((prev) => ({ ...prev, subjects: [...prev.subjects, sub] }))
                }
                onDeleteSubject={(id: string) =>
                  setState((prev) => ({
                    ...prev,
                    subjects: prev.subjects.filter((s) => s.id !== id),
                    schedule: prev.schedule.filter((sc) => sc.subjectId !== id),
                  }))
                }
                onAddBookToSubject={handleAddBookToSubject}
                onAddUnit={handleAddUnit}
                onAddLesson={handleAddLesson}
                onToggleLessonComplete={handleToggleLessonComplete}
                onAddBookTask={handleAddBookTask}
                onToggleBookTask={handleToggleBookTask}
                onReplaceAllSubjects={(newSubjects: Subject[]) => {
                  setState((prev) => ({
                    ...prev,
                    subjects: newSubjects,
                    schedule: generateWeeklySchedule(
                      newSubjects,
                      [],
                      prev.settings.dailyAvailableMinutes,
                      prev.settings.workDaysPerWeek
                    ),
                  }));
                  showToast('تم اعتماد منهجك الجديد وبناء الجدول عليه بالكامل.');
                }}
                onOpenEnjazSync={() => setEnjazOpen(true)}
              />
            )}

            {activeView === 'schedule' && (
              <ScheduleView
                schedule={state.schedule}
                subjects={state.subjects}
                dailyAvailableMinutes={state.settings.dailyAvailableMinutes}
                studentName={state.settings.studentName}
                examLabel={state.settings.examLabel}
                onGenerateSchedule={handleGenerateSchedule}
                onSmartReschedule={handleSmartReschedule}
                onInsertRestDay={handleInsertRestDay}
                onToggleComplete={handleToggleScheduleComplete}
                onAddManualTask={(item: ScheduleItem) =>
                  setState((prev) => ({
                    ...prev,
                    schedule: [...prev.schedule, item].sort((a, b) => a.date.localeCompare(b.date)),
                  }))
                }
                onDeleteTask={(id: string) =>
                  setState((prev) => ({
                    ...prev,
                    schedule: prev.schedule.filter((s) => s.id !== id),
                  }))
                }
                onOpenEnjazSync={() => setEnjazOpen(true)}
              />
            )}

            {activeView === 'assistant' && (
              <ImageAssistantView
                subjects={state.subjects}
                crunchMode={state.crunchMode}
                studentName={state.settings.studentName}
                gradeLevel={state.settings.gradeLevel || ''}
                onAddErrorItem={handleAddErrorItem}
              />
            )}

            {activeView === 'voice' && (
              <VoiceTutorView
                subjects={state.subjects}
                preferredLang={state.settings.preferredVoiceLang}
                preferredVoice={state.settings.preferredVoiceName || 'Charon'}
                onChangeVoice={(voice) => handleUpdateSettings({ preferredVoiceName: voice })}
                crunchMode={state.crunchMode}
                studentName={state.settings.studentName}
                gradeLevel={state.settings.gradeLevel || ''}
                curriculumSummary={curriculumSummary}
                onAddErrorItem={handleAddErrorItem}
              />
            )}

            {activeView === 'errors' && (
              <ErrorBankView
                items={state.errorBank}
                subjects={state.subjects}
                onAddItem={handleAddErrorItem}
                onToggleMastered={(id) =>
                  setState((prev) => ({
                    ...prev,
                    errorBank: prev.errorBank.map((e) =>
                      e.id === id ? { ...e, mastered: !e.mastered } : e
                    ),
                  }))
                }
                onDeleteItem={(id) =>
                  setState((prev) => ({
                    ...prev,
                    errorBank: prev.errorBank.filter((e) => e.id !== id),
                  }))
                }
              />
            )}

            {activeView === 'settings' && (
              <SettingsPrivacyView
                state={state}
                onUpdateSettings={handleUpdateSettings}
                onAddPrivateNote={(note: PrivateNote) =>
                  setState((prev) => ({ ...prev, privateNotes: [note, ...prev.privateNotes] }))
                }
                onDeletePrivateNote={(id: string) =>
                  setState((prev) => ({
                    ...prev,
                    privateNotes: prev.privateNotes.filter((n) => n.id !== id),
                  }))
                }
                onImportBackup={(data) => {
                  setState(data);
                  showToast('تم استيراد النسخة الاحتياطية بنجاح.');
                }}
                onResetAll={() => {
                  const empty = buildEmptyState();
                  localStorage.removeItem(STORAGE_KEY);
                  setState(empty);
                  setIsLocked(false);
                  setTourOpen(false);
                  showToast('تم مسح البيانات وبدء جلسة جديدة.');
                }}
                onLockNow={() => setIsLocked(true)}
              />
            )}
          </main>
        </div>
      </div>

      {/* Full-Screen AI Companion Studio */}
      <CompanionDrawer
        open={companionOpen}
        onClose={() => setCompanionOpen(false)}
        onPanicHide={triggerPanicHide}
        onNavigate={setActiveView}
        messages={state.chatMessages}
        onSendMessage={handleSendCompanionMessage}
        onClearChat={() =>
          setState((prev) => ({
            ...prev,
            chatMessages: [
              {
                id: createId('msg'),
                role: 'assistant',
                text: prev.crunchMode
                  ? 'تم مسح السجل. اذكر الدرس الحرج الذي سننهيه الآن.'
                  : 'تم مسح السجل. أنا هنا متى أردت الحديث من جديد.',
                timestamp: new Date().toISOString(),
                mode: prev.crunchMode ? 'crunch' : 'companion',
              },
            ],
          }))
        }
        loading={chatLoading}
        error={chatError}
        crunchMode={state.crunchMode}
        burnout={burnout}
        onInsertRestDay={() => handleInsertRestDay()}
        preferredVoice={state.settings.preferredVoiceName || 'Charon'}
        preferredLang={state.settings.preferredVoiceLang}
        studentName={state.settings.studentName}
        gradeLevel={state.settings.gradeLevel || ''}
        overdueCount={overdueCount}
      />

      {/* On-Demand Guided Tour Card (hidden by default; static far-left when active) */}
      <FloatingCompanion
        open={tourOpen && !companionOpen}
        crunchMode={state.crunchMode}
        onClose={() => {
          setTourOpen(false);
          setHighlightedTool(null);
        }}
        onNavigate={(view) => {
          setActiveView(view);
          setMobileMenuOpen(false);
        }}
        onHighlightTool={setHighlightedTool}
        tourIndex={tourIndex}
        onChangeTourIndex={setTourIndex}
      />

      {/* Enjaz (منجز) Two-Way Sync Modal */}
      <EnjazSyncModal
        open={enjazOpen}
        onClose={() => setEnjazOpen(false)}
        enjazUrl={state.settings.enjazUrl || DEFAULT_ENJAZ_URL}
        lastSyncAt={state.settings.enjazLastSyncAt}
        subjects={state.subjects}
        schedule={state.schedule}
        onSaveEnjazUrl={(url) => handleUpdateSettings({ enjazUrl: url })}
        onApplyImport={handleApplyEnjazImport}
      />

      {/* Toast Notification (top-left to avoid overlapping floating mascot) */}
      {toast && (
        <div
          role="status"
          className="no-print fixed top-20 left-5 z-50 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-xs font-medium text-[var(--text-primary)] shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
