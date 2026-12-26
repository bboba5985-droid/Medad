import { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Coffee,
  Link2,
  Plus,
  Printer,
  RefreshCw,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ScheduleItem, Subject } from '../types/study';
import {
  addDays,
  createId,
  getArabicDayName,
  getArabicShortDate,
  getTodayISO,
  getWeekDates,
} from '../utils/scheduler';

interface ScheduleViewProps {
  schedule: ScheduleItem[];
  subjects: Subject[];
  dailyAvailableMinutes: number;
  studentName: string;
  examLabel: string;
  onGenerateSchedule: () => void;
  onSmartReschedule: () => void;
  onInsertRestDay: (dateIso: string) => void;
  onToggleComplete: (id: string) => void;
  onAddManualTask: (item: ScheduleItem) => void;
  onDeleteTask: (id: string) => void;
  onOpenEnjazSync: () => void;
}

export function ScheduleView({
  schedule,
  subjects,
  dailyAvailableMinutes,
  studentName,
  examLabel,
  onGenerateSchedule,
  onSmartReschedule,
  onInsertRestDay,
  onToggleComplete,
  onAddManualTask,
  onDeleteTask,
  onOpenEnjazSync,
}: ScheduleViewProps) {
  const today = getTodayISO();
  const [weekStart, setWeekStart] = useState(today);
  const weekDates = getWeekDates(weekStart);
  const overdueItems = schedule.filter((s) => !s.completed && s.type !== 'rest' && s.date < today);
  const upcomingReviews = schedule
    .filter((s) => s.type === 'review' && !s.completed && s.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));

  const [manualTitle, setManualTitle] = useState('');
  const [manualDate, setManualDate] = useState(today);
  const [manualMinutes, setManualMinutes] = useState('45');
  const [manualSubjectId, setManualSubjectId] = useState(subjects[0]?.id || '');
  const [showAddForm, setShowAddForm] = useState(false);

  function handleAddManual(e: React.FormEvent) {
    e.preventDefault();
    if (!manualTitle.trim()) return;
    const sub = subjects.find((s) => s.id === manualSubjectId);
    onAddManualTask({
      id: createId('sch'),
      date: manualDate,
      subjectId: sub?.id,
      subjectName: sub?.name,
      title: manualTitle.trim(),
      durationMinutes: Number(manualMinutes) || 45,
      type: 'lesson',
      completed: false,
    });
    setManualTitle('');
    setShowAddForm(false);
  }

  return (
    <div className="view-enter space-y-6">
      {/* Header Controls (hidden on print) */}
      <div className="no-print flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            الجدول الأسبوعي الديناميكي
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            الطاقة اليومية المخصصة: {Math.round(dailyAvailableMinutes / 60)} ساعة · متاح تلقائياً للمراجعة المتباعدة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onGenerateSchedule}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>توليد جدول أسبوعي</span>
          </button>

          <button
            type="button"
            onClick={onSmartReschedule}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>إعادة جدولة الذكي ({overdueItems.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة مهمة</span>
          </button>

          <button
            type="button"
            onClick={onOpenEnjazSync}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--accent-primary)]/45 bg-[var(--accent-primary-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:opacity-90"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>سحب من إنجاز</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>تصدير الجدول PDF</span>
          </button>
        </div>
      </div>

      {/* Manual Task Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddManual}
          className="no-print grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 md:grid-cols-5"
        >
          <input
            type="text"
            value={manualTitle}
            onChange={(e) => setManualTitle(e.target.value)}
            placeholder="عنوان المهمة أو المراجعة..."
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] md:col-span-2"
            required
          />
          <select
            value={manualSubjectId}
            onChange={(e) => setManualSubjectId(e.target.value)}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="date"
              value={manualDate}
              onChange={(e) => setManualDate(e.target.value)}
              className="flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-2 text-xs text-[var(--text-primary)]"
            />
            <input
              type="number"
              min={10}
              max={240}
              value={manualMinutes}
              onChange={(e) => setManualMinutes(e.target.value)}
              className="w-16 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-2 text-xs text-[var(--text-primary)] tabular-nums"
              title="المدة بالدقائق"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white"
          >
            إضافة للجدول
          </button>
        </form>
      )}

      {/* Week Navigation */}
      <div className="no-print flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setWeekStart(addDays(weekStart, -7))}
          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          الأسبوع السابق
        </button>
        <button
          type="button"
          onClick={() => setWeekStart(today)}
          className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
        >
          العودة لهذا الأسبوع ({getArabicShortDate(weekDates[0])} — {getArabicShortDate(weekDates[6])})
        </button>
        <button
          type="button"
          onClick={() => setWeekStart(addDays(weekStart, 7))}
          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          الأسبوع التالي
        </button>
      </div>

      {/* Overdue Notice */}
      {overdueItems.length > 0 && (
        <div className="no-print rounded-xl border border-amber-500/40 bg-[var(--status-warning-soft)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                لديك {overdueItems.length} دروس متأخرة من أيام سابقة
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                لا تضغط على نفسك — اضغط "إعادة جدولة الذكي" لتوزيعها بالتوازن على الأيام القادمة.
              </p>
            </div>
            <button
              type="button"
              onClick={onSmartReschedule}
              className="whitespace-nowrap rounded-lg bg-[var(--status-warning)] px-3.5 py-2 text-xs font-semibold text-white"
            >
              توزيع المتراكم بذكاء
            </button>
          </div>
        </div>
      )}

      {/* Printable Header (visible only when printing PDF) */}
      <div className="print-only mb-4 border-b-2 border-slate-800 pb-3">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              مِداد — جدول المذاكرة الأسبوعي
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              الطالب: {studentName} · الهدف: {examLabel}
            </p>
          </div>
          <p className="text-sm font-medium text-slate-700">
            من {getArabicShortDate(weekDates[0])} إلى {getArabicShortDate(weekDates[6])}
          </p>
        </div>
      </div>

      {/* Interactive Weekly Grid */}
      <div className="print-sheet grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {weekDates.map((dateIso) => {
          const dayItems = schedule.filter((s) => s.date === dateIso);
          const totalMin = dayItems
            .filter((i) => i.type !== 'rest')
            .reduce((sum, i) => sum + i.durationMinutes, 0);
          const isToday = dateIso === today;
          const isRest = dayItems.some((i) => i.type === 'rest');

          return (
            <div
              key={dateIso}
              className={`print-card flex min-h-[210px] flex-col rounded-xl border bg-[var(--bg-surface)] p-4 ${
                isToday ? 'border-[var(--accent-primary)]' : 'border-[var(--border-hairline)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
                <div>
                  <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    {getArabicDayName(dateIso)}
                    {isToday ? ' (اليوم)' : ''}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] tabular-nums">
                    {getArabicShortDate(dateIso)} · {totalMin > 0 ? `${totalMin} دقيقة` : 'يوم هادئ'}
                  </p>
                </div>
                {!isRest && (
                  <button
                    type="button"
                    onClick={() => onInsertRestDay(dateIso)}
                    title="تحويل إلى يوم راحة"
                    className="no-print rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--status-success)]"
                  >
                    <Coffee className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="mt-3 flex-1 space-y-2">
                {dayItems.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                    يوم فارغ — وقت حر أو مراجعة خفيفة
                  </p>
                ) : (
                  dayItems.map((item) => {
                    if (item.type === 'rest') {
                      return (
                        <div
                          key={item.id}
                          className="rounded-lg bg-[var(--status-success-soft)] p-3 text-xs font-medium text-[var(--status-success)]"
                        >
                          {item.title}
                        </div>
                      );
                    }
                    return (
                      <div
                        key={item.id}
                        className="group flex items-start justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleComplete(item.id)}
                          className="flex min-w-0 flex-1 items-start gap-2 text-right"
                        >
                          {/* Empty print box for manual checkoff when exporting PDF */}
                          <span className="print-only mt-0.5 inline-block h-3.5 w-3.5 shrink-0 border border-slate-700" />
                          <span className="no-print mt-0.5 shrink-0">
                            {item.completed ? (
                              <CheckCircle2 className="h-4 w-4 text-[var(--status-success)]" />
                            ) : (
                              <Circle className="h-4 w-4 text-[var(--text-muted)]" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-xs font-medium leading-snug ${
                                item.completed
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {item.title}
                            </p>
                            <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                              {item.subjectName ? `${item.subjectName} · ` : ''}
                              {item.durationMinutes} د
                              {item.type === 'review' ? ' · مراجعة متباعدة' : ''}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(item.id)}
                          aria-label="حذف المهمة"
                          className="no-print rounded p-1 text-[var(--text-muted)] opacity-0 transition-opacity hover:text-[var(--status-danger)] group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Extra blank lines on print for handwritten notes */}
              <div className="print-only mt-4 space-y-3 border-t border-dashed border-slate-400 pt-2">
                <div className="flex items-center gap-2 text-[11px] text-slate-600">
                  <span className="inline-block h-3.5 w-3.5 border border-slate-600" />
                  <span className="flex-1 border-b border-slate-300" />
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-600">
                  <span className="inline-block h-3.5 w-3.5 border border-slate-600" />
                  <span className="flex-1 border-b border-slate-300" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Upcoming Spaced Repetition Queue */}
      <section className="no-print rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[var(--border-hairline)]">
          <Repeat className="h-4 w-4 text-[var(--accent-secondary)]" />
          <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
            قائمة المراجعة المتباعدة التلقائية (1 · 3 · 7 · 30 يوماً)
          </h3>
        </div>
        {upcomingReviews.length === 0 ? (
          <p className="py-4 text-sm text-[var(--text-muted)]">
            علّم أي درس في صفحة "المواد والكتب" كمكتمل ليُضاف تلقائياً إلى دورة المراجعة المتباعدة.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {upcomingReviews.slice(0, 9).map((rev) => (
              <div
                key={rev.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--text-primary)]">{rev.title}</p>
                  <p className="mt-0.5 text-[var(--text-muted)] tabular-nums">
                    {rev.subjectName} · {getArabicShortDate(rev.date)}
                  </p>
                </div>
                <span className="shrink-0 font-mono-num text-[11px] text-[var(--accent-secondary)]">
                  +{rev.reviewStage}d
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
