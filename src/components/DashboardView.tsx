import {
  AlertCircle,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Clock,
  HeartHandshake,
  Mic,
  RefreshCw,
  ScanLine,
} from 'lucide-react';
import { AppView, DailyStudyLog, ErrorBankItem, ScheduleItem, Subject } from '../types/study';
import { BurnoutAssessment, getArabicDayName, getTodayISO } from '../utils/scheduler';
import { CountdownBanner } from './CountdownBanner';
import { PomodoroWidget } from './PomodoroWidget';
import { AiAvatar } from './AiAvatar';

interface DashboardViewProps {
  subjects: Subject[];
  schedule: ScheduleItem[];
  errorBank: ErrorBankItem[];
  studyLogs: DailyStudyLog[];
  burnout: BurnoutAssessment;
  examDate: string;
  examLabel: string;
  crunchMode: boolean;
  onToggleScheduleComplete: (id: string) => void;
  onSmartReschedule: () => void;
  onInsertRestDay: () => void;
  onLogPomodoro: (minutes: number, taskTitle: string) => void;
  onNavigate: (view: AppView) => void;
  onOpenCompanion: () => void;
}

export function DashboardView({
  subjects,
  schedule,
  errorBank,
  studyLogs,
  burnout,
  examDate,
  examLabel,
  crunchMode,
  onToggleScheduleComplete,
  onSmartReschedule,
  onInsertRestDay,
  onLogPomodoro,
  onNavigate,
  onOpenCompanion,
}: DashboardViewProps) {
  const today = getTodayISO();
  const todayItems = schedule.filter((s) => s.date === today);
  const overdueItems = schedule.filter((s) => !s.completed && s.type !== 'rest' && s.date < today);
  const dueReviews = schedule.filter((s) => s.type === 'review' && !s.completed && s.date <= today);
  const unmasteredErrors = errorBank.filter((e) => !e.mastered);
  const todayLog = studyLogs.find((l) => l.date === today);
  const hasRestToday = todayItems.some((i) => i.type === 'rest');

  // Overall curriculum progress
  let totalLessons = 0;
  let completedLessons = 0;
  for (const s of subjects) {
    for (const u of s.units) {
      for (const l of u.lessons) {
        totalLessons++;
        if (l.completed) completedLessons++;
      }
    }
  }
  const overallPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return (
    <div className="view-enter space-y-6">
      <CountdownBanner
        examDate={examDate}
        examLabel={examLabel}
        crunchMode={crunchMode}
        overdueCount={overdueItems.length}
        onJumpToErrors={() => onNavigate('errors')}
        onJumpToSchedule={() => onNavigate('schedule')}
      />

      {/* Burnout Warning Banner (hidden in crunch mode unless critical, always clear when high) */}
      {burnout.level === 'high' && !hasRestToday && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-[var(--status-warning-soft)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-warning)]" />
            <div>
              <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                {burnout.label} · {burnout.hoursToday} ساعة اليوم
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{burnout.advice}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onInsertRestDay}
            className="whitespace-nowrap rounded-lg bg-[var(--status-warning)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            إضافة يوم راحة ذكي
          </button>
        </div>
      )}

      {/* Clean KPI strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">إنجاز المنهج</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[var(--text-primary)] tabular-nums">
            {overallPct}%
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
            {completedLessons} من {totalLessons} درس
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">ساعات اليوم</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[var(--text-primary)] tabular-nums">
            {burnout.hoursToday} س
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
            الحد الصحي {burnout.limitHours} س
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">مراجعات متباعدة مستحقة</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[var(--accent-secondary)] tabular-nums">
            {dueReviews.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">دورة 1 · 3 · 7 · 30 يوم</p>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">أسئلة في بنك الأخطاء</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[var(--status-danger)] tabular-nums">
            {unmasteredErrors.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">قيد المراجعة قبل الامتحان</p>
        </div>
      </div>

      {/* Main Split: Today Tasks + Pomodoro */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border-hairline)]">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                مهام اليوم ({getArabicDayName(today)})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {todayItems.filter((i) => i.completed).length} مكتمل · {todayItems.length} إجمالي
              </p>
            </div>
            <div className="flex items-center gap-2">
              {overdueItems.length > 0 && (
                <button
                  type="button"
                  onClick={onSmartReschedule}
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent-primary-soft)] px-3 py-1.5 text-xs font-medium text-[var(--accent-primary)] transition-colors hover:opacity-90"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>إعادة جدولة الذكي</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="whitespace-nowrap rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                عرض الأسبوع
              </button>
            </div>
          </div>

          <div className="mt-4 flex-1 space-y-2.5">
            {todayItems.length === 0 ? (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-lg bg-[var(--bg-subtle)] p-6 text-center">
                <CalendarPlus className="h-8 w-8 text-[var(--text-muted)]" />
                <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                  لا توجد مهام مجدولة اليوم
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  يمكنك توليد جدول أسبوعي تلقائي بناءً على موادك ووقتك المتاح.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('schedule')}
                  className="mt-4 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white"
                >
                  الانتقال للجدول الذكي
                </button>
              </div>
            ) : (
              todayItems.map((item) => {
                if (item.type === 'rest') {
                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-lg bg-[var(--status-success-soft)] px-4 py-3 text-sm text-[var(--status-success)]"
                    >
                      <HeartHandshake className="h-5 w-5 shrink-0" />
                      <span className="font-medium">{item.title}</span>
                    </div>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleScheduleComplete(item.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-right transition-colors ${
                      item.completed
                        ? 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] opacity-65'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {item.completed ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--status-success)]" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-[var(--text-muted)]" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium ${
                            item.completed ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {item.subjectName || 'مادة دراسية'} ·{' '}
                          {item.type === 'review' ? 'مراجعة متباعدة' : 'درس أساسي'}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 text-xs text-[var(--text-muted)] tabular-nums">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{item.durationMinutes} د</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <PomodoroWidget
            todayTasks={todayItems.filter((i) => i.type !== 'rest')}
            crunchMode={crunchMode}
            onSessionComplete={onLogPomodoro}
            sessionsToday={todayLog?.sessions || 0}
          />
        </div>
      </div>

      {/* Subject Progress + Quick AI Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="flex items-center justify-between pb-4">
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
              تقدم المواد والكتب الخارجية
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('curriculum')}
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              إدارة المنهج
            </button>
          </div>
          <div className="space-y-4">
            {subjects.map((sub) => {
              let tasksTotal = 0;
              let tasksDone = 0;
              for (const u of sub.units) {
                for (const l of u.lessons) {
                  tasksTotal += 1 + l.bookTasks.length;
                  tasksDone += (l.completed ? 1 : 0) + l.bookTasks.filter((t) => t.completed).length;
                }
              }
              const pct = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;
              return (
                <div key={sub.id}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-[var(--text-primary)]">{sub.name}</span>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {sub.books.length} كتب · {pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: crunchMode ? '#e11d48' : sub.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <div className="flex items-center gap-3.5">
            <AiAvatar size="lg" crunchMode={crunchMode} />
            <div>
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                أدوات الذكاء الاصطناعي السريعة
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {crunchMode
                  ? 'وضع الإنقاذ: اختصر الوقت بالخلاصة الفورية والتسميع الصارم.'
                  : 'اختر الأداة المناسبة لجلسة مذاكرتك الحالية مع مِداد.'}
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="flex w-full items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-right transition-colors hover:bg-[var(--bg-surface-hover)]"
            >
              <ScanLine className="h-5 w-5 shrink-0 text-[var(--accent-primary)]" />
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">تلخيص أو تصحيح صورة</p>
                <p className="text-xs text-[var(--text-muted)]">ارفع صفحة من كتاب أو كشكول حل</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('voice')}
              className="flex w-full items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-right transition-colors hover:bg-[var(--bg-surface-hover)]"
            >
              <Mic className="h-5 w-5 shrink-0 text-[var(--accent-secondary)]" />
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">التسميع الصوتي التفاعلي</p>
                <p className="text-xs text-[var(--text-muted)]">اشرح بصوتك ويختبرك الذكاء الاصطناعي</p>
              </div>
            </button>

            {!crunchMode && (
              <button
                type="button"
                onClick={onOpenCompanion}
                className="flex w-full items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-right transition-colors hover:bg-[var(--bg-surface-hover)]"
              >
                <BookOpen className="h-5 w-5 shrink-0 text-[var(--status-success)]" />
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">تحدث مع رفيقك الداعم</p>
                  <p className="text-xs text-[var(--text-muted)]">فضفضة وترتيب أفكار بدون ضغط نفسي</p>
                </div>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
