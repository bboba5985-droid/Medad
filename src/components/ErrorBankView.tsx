import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ErrorBankItem, Subject } from '../types/study';
import { createId, getTodayISO } from '../utils/scheduler';

interface ErrorBankViewProps {
  items: ErrorBankItem[];
  subjects: Subject[];
  onAddItem: (item: ErrorBankItem) => void;
  onToggleMastered: (id: string) => void;
  onDeleteItem: (id: string) => void;
}

export function ErrorBankView({
  items,
  subjects,
  onAddItem,
  onToggleMastered,
  onDeleteItem,
}: ErrorBankViewProps) {
  const [filterSubject, setFilterSubject] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'mastered'>('all');
  const [search, setSearch] = useState('');
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [showAdd, setShowAdd] = useState(false);

  const [subjectName, setSubjectName] = useState(subjects[0]?.name || 'عام');
  const [lessonTitle, setLessonTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [studentAttempt, setStudentAttempt] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [explanation, setExplanation] = useState('');
  const [severity, setSeverity] = useState<'high' | 'medium' | 'low'>('high');

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filterSubject !== 'all' && item.subjectName !== filterSubject) return false;
      if (filterStatus === 'pending' && item.mastered) return false;
      if (filterStatus === 'mastered' && !item.mastered) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          item.question.toLowerCase().includes(q) ||
          item.subjectName.toLowerCase().includes(q) ||
          item.correctAnswer.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, filterSubject, filterStatus, search]);

  function toggleReveal(id: string) {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || !correctAnswer.trim()) return;
    onAddItem({
      id: createId('err'),
      subjectName,
      lessonTitle: lessonTitle.trim(),
      question: question.trim(),
      studentAttempt: studentAttempt.trim() || undefined,
      correctAnswer: correctAnswer.trim(),
      explanation: explanation.trim() || 'راجع فكرة السؤال قبل الامتحان.',
      severity,
      mastered: false,
      createdAt: getTodayISO(),
      source: 'manual',
    });
    setQuestion('');
    setStudentAttempt('');
    setCorrectAnswer('');
    setExplanation('');
    setLessonTitle('');
    setShowAdd(false);
  }

  const severityLabel = (s: ErrorBankItem['severity']) =>
    s === 'high' ? 'أولوية عالية' : s === 'medium' ? 'متوسط' : 'خفيف';

  return (
    <div className="view-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            بنك الأخطاء والأسئلة الصعبة
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            اختبر نفسك بإخفاء الإجابة، وراجع أخطاء الصور والتسميع الصوتي قبل دخول الامتحان.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          <span>تسجيل خطأ جديد</span>
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <select
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
              <option value="عام">عام</option>
            </select>
            <input
              type="text"
              value={lessonTitle}
              onChange={(e) => setLessonTitle(e.target.value)}
              placeholder="اسم الدرس (اختياري)"
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as 'high' | 'medium' | 'low')}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="high">خطأ شائع / أولوية عالية</option>
              <option value="medium">أولوية متوسطة</option>
              <option value="low">ملاحظة خفيفة</option>
            </select>
          </div>
          <textarea
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="نص السؤال أو الفكرة الصعبة..."
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            required
          />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input
              type="text"
              value={studentAttempt}
              onChange={(e) => setStudentAttempt(e.target.value)}
              placeholder="إجابتك الخاطئة (اختياري)"
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={correctAnswer}
              onChange={(e) => setCorrectAnswer(e.target.value)}
              placeholder="الإجابة الصحيحة..."
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
              required
            />
          </div>
          <textarea
            rows={2}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="سبب الخطأ أو القاعدة التي يجب تذكرها..."
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs text-[var(--text-secondary)]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white"
            >
              حفظ في البنك
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث داخل بنك الأخطاء..."
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pr-9 pl-3 text-sm text-[var(--text-primary)] focus:outline-none"
          />
        </div>

        <select
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
        >
          <option value="all">كل المواد</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>

        <div className="flex rounded-lg bg-[var(--bg-subtle)] p-1">
          {[
            { id: 'all' as const, label: 'الكل' },
            { id: 'pending' as const, label: 'قيد المراجعة' },
            { id: 'mastered' as const, label: 'أتقنتها' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                filterStatus === tab.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
            لا توجد عناصر مطابقة للبحث أو التصفية الحالية.
          </div>
        ) : (
          filtered.map((item) => {
            const revealed = revealedIds.has(item.id);
            return (
              <article
                key={item.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span>{item.subjectName}</span>
                      {item.lessonTitle && (
                        <>
                          <span>·</span>
                          <span>{item.lessonTitle}</span>
                        </>
                      )}
                      <span>·</span>
                      <span
                        className={
                          item.severity === 'high' ? 'text-[var(--status-danger)] font-medium' : ''
                        }
                      >
                        {severityLabel(item.severity)}
                      </span>
                      <span>·</span>
                      <span>
                        {item.source === 'image'
                          ? 'من مصحح الصور'
                          : item.source === 'voice'
                            ? 'من التسميع الصوتي'
                            : 'يدوي'}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                      {item.question}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleReveal(item.id)}
                      className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                    >
                      {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{revealed ? 'إخفاء الحل' : 'إظهار الحل'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleMastered(item.id)}
                      title={item.mastered ? 'إعادة للمراجعة' : 'تعليم كمتقَن'}
                      className="rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-subtle)]"
                    >
                      {item.mastered ? (
                        <CheckCircle2 className="h-5 w-5 text-[var(--status-success)]" />
                      ) : (
                        <Circle className="h-5 w-5 text-[var(--text-muted)]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label="حذف الخطأ"
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--status-danger-soft)] hover:text-[var(--status-danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {revealed && (
                  <div className="mt-4 space-y-2 rounded-lg bg-[var(--bg-subtle)] p-4 text-sm">
                    {item.studentAttempt && (
                      <p className="text-[var(--text-muted)]">
                        <strong className="text-[var(--status-danger)]">الخطأ الشائع:</strong>{' '}
                        {item.studentAttempt}
                      </p>
                    )}
                    <p className="text-[var(--text-primary)]">
                      <strong className="text-[var(--status-success)]">الإجابة الصحيحة:</strong>{' '}
                      {item.correctAnswer}
                    </p>
                    <p className="leading-relaxed text-[var(--text-secondary)]">
                      <strong>السبب والقاعدة:</strong> {item.explanation}
                    </p>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
