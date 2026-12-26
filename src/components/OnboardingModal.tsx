import { FormEvent, useState } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { AiAvatar } from './AiAvatar';

interface OnboardingModalProps {
  onComplete: (profile: {
    studentName: string;
    gradeLevel: string;
    examLabel: string;
    examDate: string;
  }) => void;
}

export function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [studentName, setStudentName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [examLabel, setExamLabel] = useState('');
  const [examDate, setExamDate] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanName = studentName.trim();
    if (!cleanName) {
      setError('من فضلك اكتب اسمك الأول لنبدأ.');
      return;
    }
    setError('');
    onComplete({
      studentName: cleanName,
      gradeLevel: gradeLevel.trim(),
      examLabel: examLabel.trim(),
      examDate: examDate.trim(),
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-canvas)] p-4 sm:p-6"
      dir="rtl"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-2xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          <AiAvatar size="lg" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[var(--text-primary)]">
            أهلاً بك في مِداد
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
            قبل ما نبدأ، عرّفني بنفسك عشان أنظم لك التطبيق بالكامل على بياناتك ومنهجك الفعلي فقط بدون أي افتراضات.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="onboard-name"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
            >
              ما اسمك؟ <span className="text-rose-500">*</span>
            </label>
            <input
              id="onboard-name"
              type="text"
              autoFocus
              value={studentName}
              onChange={(e) => {
                setStudentName(e.target.value);
                if (error) setError('');
              }}
              placeholder="اكتب اسمك هنا..."
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            {error && <p className="mt-1.5 text-xs font-medium text-rose-500">{error}</p>}
          </div>

          <div>
            <label
              htmlFor="onboard-grade"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
            >
              المرحلة الدراسية <span className="font-normal text-[var(--text-muted)]">(اختياري)</span>
            </label>
            <input
              id="onboard-grade"
              type="text"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              placeholder="مثال: الصف الثاني الثانوي، الجامعة..."
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="onboard-exam-label"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
              >
                أقرب هدف أو اختبار <span className="font-normal text-[var(--text-muted)]">(اختياري)</span>
              </label>
              <input
                id="onboard-exam-label"
                type="text"
                value={examLabel}
                onChange={(e) => setExamLabel(e.target.value)}
                placeholder="مثال: اختبارات الشهر..."
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="onboard-exam-date"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
              >
                موعده <span className="font-normal text-[var(--text-muted)]">(اختياري)</span>
              </label>
              <input
                id="onboard-exam-date"
                type="datetime-local"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <span>ابدأ رحلتي الآن</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
          <span>كل بياناتك وموادك تُحفظ على جهازك فقط ويمكنك تعديلها لاحقاً في أي وقت.</span>
        </div>
      </div>
    </div>
  );
}
