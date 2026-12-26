import { useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Loader2,
  ScanLine,
  Upload,
  X,
} from 'lucide-react';
import { ErrorBankItem, Subject } from '../types/study';
import { createId, getTodayISO } from '../utils/scheduler';
import { AiAvatar } from './AiAvatar';

interface AnalysisCorrection {
  question: string;
  studentAnswer?: string;
  correctAnswer: string;
  explanation: string;
  severity: 'high' | 'medium' | 'low';
}

interface AnalysisResult {
  title: string;
  overallFeedback: string;
  keyPoints: string[];
  corrections: AnalysisCorrection[];
  studyAction: string;
}

interface ImageAssistantViewProps {
  subjects: Subject[];
  crunchMode: boolean;
  studentName: string;
  gradeLevel: string;
  onAddErrorItem: (item: ErrorBankItem) => void;
}

export function ImageAssistantView({
  subjects,
  crunchMode,
  studentName,
  gradeLevel,
  onAddErrorItem,
}: ImageAssistantViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [imageMime, setImageMime] = useState<string>('image/jpeg');
  const [task, setTask] = useState<'grade' | 'summarize' | 'questions'>('grade');
  const [subject, setSubject] = useState(subjects[0]?.name || '');
  const [lesson, setLesson] = useState('');
  const [extraNotes, setExtraNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [savedIndices, setSavedIndices] = useState<Set<number>>(new Set());

  function handleFileChange(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('يرجى اختيار ملف صورة صالح (JPG, PNG, WEBP).');
      return;
    }
    setError('');
    setResult(null);
    setSavedIndices(new Set());
    setImageMime(file.type || 'image/jpeg');

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleAnalyze() {
    if (!imagePreview) {
      setError('ارفع صورة لصفحة الكتاب أو كشكول الحل أولاً.');
      return;
    }
    setLoading(true);
    setError('');
    setSavedIndices(new Set());

    try {
      const res = await fetch('/api/ai/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imagePreview,
          mimeType: imageMime,
          task,
          subject,
          lesson,
          crunchMode,
          extraNotes,
          studentName,
          gradeLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'تعذّر تحليل الصورة.');
        return;
      }
      setResult(data);
    } catch {
      setError('حدث خطأ في الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  }

  function handleSaveMistake(corr: AnalysisCorrection, idx: number) {
    onAddErrorItem({
      id: createId('err'),
      subjectName: subject || 'عام',
      lessonTitle: lesson || result?.title || '',
      question: corr.question,
      studentAttempt: corr.studentAnswer,
      correctAnswer: corr.correctAnswer,
      explanation: corr.explanation,
      severity: corr.severity || 'medium',
      mastered: false,
      createdAt: getTodayISO(),
      source: 'image',
    });
    setSavedIndices((prev) => new Set(prev).add(idx));
  }

  return (
    <div className="view-enter space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          المساعد الدراسي ومصحح الصور
        </h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          ارفع صورة لصفحة كتاب أو كشكول حل، ليقوم الذكاء الاصطناعي بتلخيص الدرس أو تصحيح الإجابات وشرح الأخطاء وإضافتها لبنك الأخطاء.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Upload & Options */}
        <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <div>
            <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
              نوع التحليل المطلوب
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--bg-subtle)] p-1">
              {[
                { id: 'grade' as const, label: 'تصحيح الحل' },
                { id: 'summarize' as const, label: 'تلخيص الدرس' },
                { id: 'questions' as const, label: 'أهم الأسئلة' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTask(opt.id)}
                  className={`whitespace-nowrap rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                    task === opt.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">المادة</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
                <option value="أخرى">مادة أخرى</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">الدرس (اختياري)</label>
              <input
                type="text"
                value={lesson}
                onChange={(e) => setLesson(e.target.value)}
                placeholder="مثال: قانونا كيرشوف"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
              />
            </div>
          </div>

          {/* Drop zone */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />

          {imagePreview ? (
            <div className="relative overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
              <img
                src={imagePreview}
                alt="معاينة الصورة المرفوعة"
                className="max-h-72 w-full object-contain"
              />
              <button
                type="button"
                onClick={() => {
                  setImagePreview('');
                  setResult(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                aria-label="إزالة الصورة"
                className="absolute left-2 top-2 rounded-full bg-slate-900/80 p-1.5 text-white hover:bg-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileChange(e.dataTransfer.files?.[0]);
              }}
              className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-12 text-center transition-colors hover:border-[var(--accent-primary)]"
            >
              <Upload className="h-8 w-8 text-[var(--accent-primary)]" />
              <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                اضغط لرفع صورة أو اسحبها هنا
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                يدعم تصوير الكاميرا مباشرة أو صور JPG / PNG / WEBP
              </p>
            </button>
          )}

          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              ملاحظة أو سؤال محدد (اختياري)
            </label>
            <textarea
              rows={2}
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder="مثال: ركّز على تصحيح السؤال رقم 3 فقط..."
              className="w-full resize-none rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
          </div>

          <button
            type="button"
            disabled={loading || !imagePreview}
            onClick={handleAnalyze}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
            <span>{loading ? 'جاري التحليل بالذكاء الاصطناعي...' : 'ابدأ التحليل الآن'}</span>
          </button>

          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-[var(--status-danger-soft)] p-3 text-xs text-[var(--status-danger)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Results Panel */}
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          {!result && !loading && (
            <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center">
              <AiAvatar size="card" crunchMode={crunchMode} />
              <p className="mt-4 font-display text-base font-bold text-[var(--text-primary)]">
                ستظهر نتيجة التحليل والتصحيح هنا
              </p>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">
                ارفع صفحة من كتابك أو كشكول الحل، وسيساعدك مِداد في التلخيص أو التصحيح وحفظ الأخطاء.
              </p>
            </div>
          )}

          {loading && (
            <div className="space-y-4 py-6">
              <div className="h-6 w-1/2 animate-pulse rounded bg-[var(--bg-subtle)]" />
              <div className="h-16 w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
              <div className="h-28 w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
            </div>
          )}

          {result && !loading && (
            <div className="space-y-5">
              <div className="border-b border-[var(--border-hairline)] pb-4">
                <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  {result.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {result.overallFeedback}
                </p>
              </div>

              {result.keyPoints?.length > 0 && (
                <div>
                  <h4 className="mb-2.5 font-display text-sm font-bold text-[var(--text-primary)]">
                    النقاط المركزة
                  </h4>
                  <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                    {result.keyPoints.map((pt, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 rounded-lg bg-[var(--bg-subtle)] px-3.5 py-2.5"
                      >
                        <span className="mt-0.5 font-mono-num text-xs font-bold text-[var(--accent-primary)]">
                          {i + 1}.
                        </span>
                        <span className="leading-relaxed">{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.corrections?.length > 0 && (
                <div>
                  <h4 className="mb-2.5 font-display text-sm font-bold text-[var(--text-primary)]">
                    التصحيحات والأسئلة المهمة
                  </h4>
                  <div className="space-y-3">
                    {result.corrections.map((c, idx) => {
                      const saved = savedIndices.has(idx);
                      return (
                        <div
                          key={idx}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                              {c.question}
                            </p>
                            <button
                              type="button"
                              disabled={saved}
                              onClick={() => handleSaveMistake(c, idx)}
                              className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                saved
                                  ? 'bg-[var(--status-success-soft)] text-[var(--status-success)]'
                                  : 'bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--border-hairline)] hover:bg-[var(--bg-surface-hover)]'
                              }`}
                            >
                              {saved ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>أُضيف لبنك الأخطاء</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="h-3.5 w-3.5" />
                                  <span>إضافة لبنك الأخطاء</span>
                                </>
                              )}
                            </button>
                          </div>

                          {c.studentAnswer && (
                            <p className="mt-2 text-[var(--text-muted)]">
                              <strong className="text-[var(--status-danger)]">إجابتك:</strong>{' '}
                              {c.studentAnswer}
                            </p>
                          )}
                          <p className="mt-1.5 text-[var(--text-primary)]">
                            <strong className="text-[var(--status-success)]">الإجابة الصحيحة:</strong>{' '}
                            {c.correctAnswer}
                          </p>
                          <p className="mt-1.5 leading-relaxed text-[var(--text-secondary)]">
                            <strong>الشرح:</strong> {c.explanation}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {result.studyAction && (
                <div className="rounded-lg bg-[var(--accent-primary-soft)] px-4 py-3 text-sm text-[var(--text-primary)]">
                  <strong>الخطوة التالية:</strong> {result.studyAction}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
