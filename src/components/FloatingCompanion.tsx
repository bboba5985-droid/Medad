import { useEffect } from 'react';
import { ArrowLeft, Compass, X } from 'lucide-react';
import { AppView } from '../types/study';
import { AiAvatar } from './AiAvatar';

interface FloatingCompanionProps {
  open: boolean;
  crunchMode: boolean;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
  onHighlightTool: (view: AppView | null) => void;
  tourIndex: number;
  onChangeTourIndex: (index: number) => void;
}

interface TourStep {
  view: AppView;
  title: string;
  message: string;
  cta: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    view: 'curriculum',
    title: '١. المواد والكتب (منهجك الفعلي)',
    message: 'من هنا تضيف أو تلصق موادك ودروسك الفعلية وتتابع كل كتاب خارجي بمربعات إنجاز.',
    cta: 'افتح المواد والكتب',
  },
  {
    view: 'schedule',
    title: '٢. الجدول الذكي والمراجعة المتباعدة',
    message: 'هنا أوزّع لك دروسك أسبوعياً وأعيد جدولة أي درس متأخر بهدوء، مع مراجعات تلقائية (1 · 3 · 7 · 30 يوماً).',
    cta: 'افتح الجدول الذكي',
  },
  {
    view: 'assistant',
    title: '٣. مصحح وملخّص الصور',
    message: 'صوّر أي صفحة كتاب أو كشكول حل، وسأصحح إجاباتك أو ألخصها فوراً وأحفظ أخطاءك في البنك.',
    cta: 'افتح مصحح الصور',
  },
  {
    view: 'voice',
    title: '٤. التسميع الصوتي التفاعلي',
    message: 'اشرح لي الدرس بصوتك، وسأرد عليك بصوت طبيعي وأسألك أسئلة ذكية تثبت فهمك.',
    cta: 'افتح التسميع الصوتي',
  },
  {
    view: 'errors',
    title: '٥. بنك الأخطاء الذكي',
    message: 'كل سؤال صعب أو خطأ تكتشفه يتجمع هنا لتختبر نفسك فيه قبل أي تقييم أو اختبار.',
    cta: 'افتح بنك الأخطاء',
  },
  {
    view: 'settings',
    title: '٦. الخصوصية والنسخ الاحتياطي',
    message: 'عدّل بياناتك الشخصية، فعّل قفل PIN، احفظ مذكراتك مشفرة بـ AES-GCM، أو صدّر نسخة JSON.',
    cta: 'افتح الخصوصية',
  },
];

export function FloatingCompanion({
  open,
  crunchMode,
  onClose,
  onNavigate,
  onHighlightTool,
  tourIndex,
  onChangeTourIndex,
}: FloatingCompanionProps) {
  const currentTourStep = TOUR_STEPS[tourIndex];

  useEffect(() => {
    if (open && currentTourStep) {
      onHighlightTool(currentTourStep.view);
    } else {
      onHighlightTool(null);
    }
    return () => onHighlightTool(null);
  }, [open, currentTourStep, onHighlightTool]);

  if (!open || !currentTourStep) return null;

  return (
    <div
      className="no-print fixed bottom-4 left-4 z-40 w-[300px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-2xl sm:bottom-5 sm:left-5 sm:w-[325px]"
      aria-label="جولة الأدوات التفاعلية"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <AiAvatar size="xs" crunchMode={crunchMode} />
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-primary)]">
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>{currentTourStep.title}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="إغلاق الجولة"
          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        {currentTourStep.message}
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigate(currentTourStep.view)}
          className="flex items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
        >
          <span>{currentTourStep.cta}</span>
        </button>

        {tourIndex < TOUR_STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => {
              const nextIdx = tourIndex + 1;
              onChangeTourIndex(nextIdx);
              onNavigate(TOUR_STEPS[nextIdx].view);
            }}
            className="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)]"
          >
            <span>التالي</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)]"
          >
            إنهاء الجولة
          </button>
        )}
      </div>
    </div>
  );
}
