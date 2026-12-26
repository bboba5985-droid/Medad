import { useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, Flame } from 'lucide-react';

interface CountdownBannerProps {
  examDate: string;
  examLabel: string;
  crunchMode: boolean;
  overdueCount: number;
  onJumpToErrors: () => void;
  onJumpToSchedule: () => void;
}

interface TimeParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function calcTimeRemaining(targetIso: string): TimeParts {
  const target = new Date(targetIso).getTime();
  if (Number.isNaN(target)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const diff = target - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, expired: false };
}

export function CountdownBanner({
  examDate,
  examLabel,
  crunchMode,
  overdueCount,
  onJumpToErrors,
  onJumpToSchedule,
}: CountdownBannerProps) {
  const [timeLeft, setTimeLeft] = useState<TimeParts>(() => calcTimeRemaining(examDate));

  useEffect(() => {
    setTimeLeft(calcTimeRemaining(examDate));
    const id = window.setInterval(() => {
      setTimeLeft(calcTimeRemaining(examDate));
    }, 1000);
    return () => window.clearInterval(id);
  }, [examDate]);

  const pad = (n: number) => String(n).padStart(2, '0');

  if (crunchMode) {
    return (
      <section
        className="rounded-xl border border-rose-500/60 bg-gradient-to-l from-[#240b12] to-[#17070c] p-6 md:p-8"
        aria-label="عداد الطوارئ التنازلي للاختبار"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-rose-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>وضع الإنقاذ السريع مفعل · التركيز على الخلاصة وأهم الأسئلة فقط</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-rose-50 md:text-3xl">
              {examLabel || 'العد التنازلي للموعد المستهدف'}
            </h2>
            <p className="text-sm text-rose-200/85">
              {overdueCount > 0
                ? `يوجد ${overdueCount} دروس متأخرة تتطلب الحسم الفوري الآن.`
                : 'لا توجد دروس متأخرة — ركّز على بنك الأخطاء والمراجعات الحرجة.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onJumpToSchedule}
                className="whitespace-nowrap rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-500"
              >
                فتح خطة الحسم
              </button>
              <button
                type="button"
                onClick={onJumpToErrors}
                className="whitespace-nowrap rounded-lg border border-amber-400/50 bg-amber-500/15 px-4 py-2 text-sm font-medium text-amber-200 transition-colors hover:bg-amber-500/25"
              >
                مراجعة بنك الأخطاء
              </button>
            </div>
          </div>

          <div
            className="grid grid-cols-4 gap-3 text-center sm:gap-4"
            dir="ltr"
            aria-live="polite"
          >
            {[
              { value: pad(timeLeft.days), label: 'يوم' },
              { value: pad(timeLeft.hours), label: 'ساعة' },
              { value: pad(timeLeft.minutes), label: 'دقيقة' },
              { value: pad(timeLeft.seconds), label: 'ثانية' },
            ].map((block) => (
              <div
                key={block.label}
                className="min-w-[68px] rounded-xl border border-rose-500/45 bg-[#290d15] px-3 py-4 sm:min-w-[92px] sm:px-5"
              >
                <div className="font-mono-num text-3xl font-bold tracking-tight text-rose-400 sm:text-5xl">
                  {block.value}
                </div>
                <div className="mt-1 text-xs font-medium text-rose-200/85" dir="rtl">
                  {block.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
          <CalendarClock className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">الموعد المستهدف</p>
          <p className="font-display text-base font-bold text-[var(--text-primary)]">
            {examLabel || 'الامتحان القادم'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {overdueCount > 0 && (
          <button
            type="button"
            onClick={onJumpToSchedule}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--status-warning-soft)] px-3 py-1.5 text-xs font-medium text-[var(--status-warning)] transition-colors hover:opacity-90"
          >
            <Flame className="h-3.5 w-3.5" />
            <span>{overdueCount} مهام متأخرة</span>
          </button>
        )}

        <div className="flex items-baseline gap-2 text-sm" dir="ltr">
          {examDate ? (
            <span className="font-mono-num text-xl font-bold text-[var(--text-primary)]">
              {pad(timeLeft.days)}:{pad(timeLeft.hours)}:{pad(timeLeft.minutes)}:{pad(timeLeft.seconds)}
            </span>
          ) : (
            <span className="text-xs font-medium text-[var(--text-muted)]" dir="rtl">
              لم يُحدد موعد بعد
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
