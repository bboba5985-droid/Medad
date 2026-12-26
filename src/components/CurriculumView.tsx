import { useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  FolderPlus,
  Link2,
  Plus,
  Trash2,
} from 'lucide-react';
import { Subject } from '../types/study';
import { createId } from '../utils/scheduler';

interface CurriculumViewProps {
  subjects: Subject[];
  onAddSubject: (subject: Subject) => void;
  onDeleteSubject: (subjectId: string) => void;
  onAddBookToSubject: (subjectId: string, bookName: string) => void;
  onAddUnit: (subjectId: string, unitName: string) => void;
  onAddLesson: (subjectId: string, unitId: string, title: string, minutes: number) => void;
  onToggleLessonComplete: (subjectId: string, unitId: string, lessonId: string) => void;
  onAddBookTask: (subjectId: string, unitId: string, lessonId: string, bookName: string, label: string) => void;
  onToggleBookTask: (subjectId: string, unitId: string, lessonId: string, taskId: string) => void;
  onReplaceAllSubjects: (subjects: Subject[]) => void;
  onOpenEnjazSync: () => void;
}

const COLOR_OPTIONS = ['#2563EB', '#0D9488', '#16A34A', '#D97706', '#E11D48', '#7C3AED'];

export function CurriculumView({
  subjects,
  onAddSubject,
  onDeleteSubject,
  onAddBookToSubject,
  onAddUnit,
  onAddLesson,
  onToggleLessonComplete,
  onAddBookTask,
  onToggleBookTask,
  onReplaceAllSubjects,
  onOpenEnjazSync,
}: CurriculumViewProps) {
  const [expandedSubject, setExpandedSubject] = useState<string>(subjects[0]?.id || '');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState(COLOR_OPTIONS[0]);
  const [newSubjectWeight, setNewSubjectWeight] = useState<'high' | 'medium' | 'normal'>('high');
  const [showAddSubject, setShowAddSubject] = useState(false);

  // Quick syllabus paste importer state
  const [showImporter, setShowImporter] = useState(false);
  const [importSubjectName, setImportSubjectName] = useState('');
  const [importBooksText, setImportBooksText] = useState('كتاب المدرسة');
  const [importLines, setImportLines] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);

  const [bookInputs, setBookInputs] = useState<Record<string, string>>({});
  const [unitInputs, setUnitInputs] = useState<Record<string, string>>({});
  const [lessonInputs, setLessonInputs] = useState<Record<string, { title: string; minutes: string }>>({});
  const [bookTaskInputs, setBookTaskInputs] = useState<Record<string, { book: string; label: string }>>({});

  function handleImportSyllabus(e: React.FormEvent) {
    e.preventDefault();
    const sName = importSubjectName.trim();
    const rawLines = importLines
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!sName || rawLines.length === 0) return;

    const books = importBooksText
      .split(/[،,]/)
      .map((b) => b.trim())
      .filter(Boolean);
    const units: Subject['units'] = [];
    let currentUnit: Subject['units'][number] | null = null;

    for (const line of rawLines) {
      if (line.startsWith('#') || line.endsWith(':') || line.startsWith('الوحدة') || line.startsWith('الفصل') || line.startsWith('فرع')) {
        currentUnit = {
          id: createId('unit'),
          name: line.replace(/^#+\s*/, '').replace(/:$/, '').trim(),
          lessons: [],
        };
        units.push(currentUnit);
      } else {
        if (!currentUnit) {
          currentUnit = { id: createId('unit'), name: 'الدروس', lessons: [] };
          units.push(currentUnit);
        }
        currentUnit.lessons.push({
          id: createId('les'),
          title: line.replace(/^[-•*]\s*/, '').trim(),
          estimatedMinutes: 45,
          completed: false,
          bookTasks: [],
        });
      }
    }

    const newSubject: Subject = {
      id: createId('sub'),
      name: sName,
      color: COLOR_OPTIONS[subjects.length % COLOR_OPTIONS.length],
      examWeight: 'high',
      books: books.length > 0 ? books : ['كتاب المدرسة'],
      units,
    };

    if (replaceExisting) {
      onReplaceAllSubjects([newSubject]);
    } else {
      onAddSubject(newSubject);
    }
    setExpandedSubject(newSubject.id);
    setImportSubjectName('');
    setImportLines('');
    setShowImporter(false);
  }

  function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    const sub: Subject = {
      id: createId('sub'),
      name: newSubjectName.trim(),
      color: newSubjectColor,
      examWeight: newSubjectWeight,
      books: ['كتاب المدرسة'],
      units: [
        {
          id: createId('unit'),
          name: 'الوحدة الأولى',
          lessons: [],
        },
      ],
    };
    onAddSubject(sub);
    setExpandedSubject(sub.id);
    setNewSubjectName('');
    setShowAddSubject(false);
  }

  return (
    <div className="view-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            منهجك الفعلي — المواد والفروع والكتب
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            أضف أو الصق منهجك الدراسي الخاص بك هنا، وسيُبنى عليه الجدول والذكاء الاصطناعي بالكامل.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenEnjazSync}
            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--accent-primary)]/45 bg-[var(--accent-primary-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-primary)] transition-colors hover:opacity-90"
          >
            <Link2 className="h-4 w-4" />
            <span>ربط مع إنجاز</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowImporter((v) => !v);
              setShowAddSubject(false);
            }}
            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
          >
            <FolderPlus className="h-4 w-4" />
            <span>استيراد منهجك (لصق سريع)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddSubject((s) => !s);
              setShowImporter(false);
            }}
            className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة مادة جديدة</span>
          </button>
        </div>
      </div>

      {showImporter && (
        <form
          onSubmit={handleImportSyllabus}
          className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
        >
          <div>
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
              أدخل منهجك الفعلي دفعة واحدة
            </h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              اكتب اسم الوحدة منتهياً بنقطتين (مثل: الوحدة الأولى:) ثم اكتب كل درس في سطر منفصل.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input
              type="text"
              value={importSubjectName}
              onChange={(e) => setImportSubjectName(e.target.value)}
              placeholder="اسم المادة (مثال: الفيزياء، الرياضيات، اللغة العربية...)"
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
              required
            />
            <input
              type="text"
              value={importBooksText}
              onChange={(e) => setImportBooksText(e.target.value)}
              placeholder="الكتب مفصولة بفاصلة (مثال: كتاب المدرسة، الامتحان)"
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <textarea
            rows={6}
            value={importLines}
            onChange={(e) => setImportLines(e.target.value)}
            placeholder={`الوحدة الأولى:\nالدرس الأول\nالدرس الثاني\n\nالوحدة الثانية:\nالدرس الثالث`}
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            required
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              <span>حذف المواد التجريبية والبدء بهذه المادة فقط</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowImporter(false)}
                className="rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs text-[var(--text-secondary)]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white"
              >
                اعتماد المنهج
              </button>
            </div>
          </div>
        </form>
      )}

      {showAddSubject && (
        <form
          onSubmit={handleCreateSubject}
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                اسم المادة
              </label>
              <input
                type="text"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="مثال: الكيمياء، الأحياء، التاريخ..."
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                الأولوية في الامتحان
              </label>
              <select
                value={newSubjectWeight}
                onChange={(e) => setNewSubjectWeight(e.target.value as 'high' | 'medium' | 'normal')}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
              >
                <option value="high">أولوية عالية</option>
                <option value="medium">أولوية متوسطة</option>
                <option value="normal">عادية</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                لون التمييز
              </label>
              <div className="flex items-center gap-2 py-2">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewSubjectColor(c)}
                    className={`h-6 w-6 rounded-full transition-transform ${
                      newSubjectColor === c ? 'scale-110 ring-2 ring-white/80' : ''
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`اختيار اللون ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddSubject(false)}
              className="rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white"
            >
              حفظ المادة
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {subjects.map((sub) => {
          const isOpen = expandedSubject === sub.id;
          let totalCount = 0;
          let doneCount = 0;
          for (const u of sub.units) {
            for (const l of u.lessons) {
              totalCount += 1 + l.bookTasks.length;
              doneCount += (l.completed ? 1 : 0) + l.bookTasks.filter((t) => t.completed).length;
            }
          }
          const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

          return (
            <section
              key={sub.id}
              className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <button
                  type="button"
                  onClick={() => setExpandedSubject(isOpen ? '' : sub.id)}
                  className="flex flex-1 items-center gap-3 text-right"
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: sub.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                        {sub.name}
                      </h3>
                      <span className="text-xs text-[var(--text-muted)]">
                        {sub.units.length} فروع · {sub.books.length} كتب
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1.5 flex-1 max-w-xs overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: sub.color }}
                        />
                      </div>
                      <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                        {pct}% ({doneCount}/{totalCount})
                      </span>
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="h-5 w-5 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-[var(--text-muted)]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteSubject(sub.id)}
                  aria-label={`حذف مادة ${sub.name}`}
                  className="rounded-lg p-2 text-[var(--text-muted)] transition-colors hover:bg-[var(--status-danger-soft)] hover:text-[var(--status-danger)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {isOpen && (
                <div className="space-y-5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-5">
                  {/* External Books Management */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <BookMarked className="h-4 w-4 text-[var(--accent-primary)]" />
                      <span className="font-medium text-[var(--text-secondary)]">الكتب المضافة:</span>
                      <span className="text-[var(--text-primary)]">{sub.books.join(' · ')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={bookInputs[sub.id] || ''}
                        onChange={(e) => setBookInputs((p) => ({ ...p, [sub.id]: e.target.value }))}
                        placeholder="أضف كتاباً خارجياً..."
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = (bookInputs[sub.id] || '').trim();
                          if (!val) return;
                          onAddBookToSubject(sub.id, val);
                          setBookInputs((p) => ({ ...p, [sub.id]: '' }));
                        }}
                        className="whitespace-nowrap rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                      >
                        إضافة كتاب
                      </button>
                    </div>
                  </div>

                  {/* Units & Lessons */}
                  <div className="space-y-4">
                    {sub.units.map((unit) => {
                      const lessonForm = lessonInputs[unit.id] || { title: '', minutes: '45' };
                      return (
                        <div key={unit.id} className="space-y-3">
                          <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                            {unit.name}
                          </h4>

                          <div className="space-y-2.5">
                            {unit.lessons.map((lesson) => {
                              const taskForm = bookTaskInputs[lesson.id] || {
                                book: sub.books[0] || 'كتاب خارجي',
                                label: '',
                              };
                              return (
                                <div
                                  key={lesson.id}
                                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => onToggleLessonComplete(sub.id, unit.id, lesson.id)}
                                      className="flex items-center gap-2.5 text-right"
                                    >
                                      {lesson.completed ? (
                                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--status-success)]" />
                                      ) : (
                                        <Circle className="h-5 w-5 shrink-0 text-[var(--text-muted)]" />
                                      )}
                                      <span
                                        className={`text-sm font-semibold ${
                                          lesson.completed
                                            ? 'line-through text-[var(--text-muted)]'
                                            : 'text-[var(--text-primary)]'
                                        }`}
                                      >
                                        {lesson.title}
                                      </span>
                                    </button>
                                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                                      {lesson.estimatedMinutes} دقيقة
                                      {lesson.completed ? ' · مجدول للمراجعة المتباعدة' : ''}
                                    </span>
                                  </div>

                                  {/* Book Exercise Checkboxes */}
                                  <div className="mt-3 space-y-2 pr-7">
                                    {lesson.bookTasks.map((bt) => (
                                      <label
                                        key={bt.id}
                                        className="flex cursor-pointer items-center gap-2.5 text-xs text-[var(--text-secondary)]"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={bt.completed}
                                          onChange={() =>
                                            onToggleBookTask(sub.id, unit.id, lesson.id, bt.id)
                                          }
                                          className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-primary)]"
                                        />
                                        <span className={bt.completed ? 'line-through text-[var(--text-muted)]' : ''}>
                                          <strong className="font-medium text-[var(--text-primary)]">
                                            {bt.bookName}:
                                          </strong>{' '}
                                          {bt.label}
                                        </span>
                                      </label>
                                    ))}

                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                      <select
                                        value={taskForm.book}
                                        onChange={(e) =>
                                          setBookTaskInputs((p) => ({
                                            ...p,
                                            [lesson.id]: { ...taskForm, book: e.target.value },
                                          }))
                                        }
                                        className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-xs text-[var(--text-primary)]"
                                      >
                                        {sub.books.map((b) => (
                                          <option key={b} value={b}>
                                            {b}
                                          </option>
                                        ))}
                                      </select>
                                      <input
                                        type="text"
                                        value={taskForm.label}
                                        onChange={(e) =>
                                          setBookTaskInputs((p) => ({
                                            ...p,
                                            [lesson.id]: { ...taskForm, label: e.target.value },
                                          }))
                                        }
                                        placeholder="تمرين جديد (مثال: حل 20 سؤال)..."
                                        className="min-w-[160px] flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs text-[var(--text-primary)] focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (!taskForm.label.trim()) return;
                                          onAddBookTask(
                                            sub.id,
                                            unit.id,
                                            lesson.id,
                                            taskForm.book,
                                            taskForm.label.trim()
                                          );
                                          setBookTaskInputs((p) => ({
                                            ...p,
                                            [lesson.id]: { ...taskForm, label: '' },
                                          }));
                                        }}
                                        className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                                      >
                                        + تمرين
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Add Lesson to Unit */}
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={lessonForm.title}
                              onChange={(e) =>
                                setLessonInputs((p) => ({
                                  ...p,
                                  [unit.id]: { ...lessonForm, title: e.target.value },
                                }))
                              }
                              placeholder={`درس جديد في "${unit.name}"...`}
                              className="min-w-[200px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none"
                            />
                            <input
                              type="number"
                              min={15}
                              max={240}
                              value={lessonForm.minutes}
                              onChange={(e) =>
                                setLessonInputs((p) => ({
                                  ...p,
                                  [unit.id]: { ...lessonForm, minutes: e.target.value },
                                }))
                              }
                              className="w-20 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-[var(--text-primary)] tabular-nums"
                              title="المدة بالدقائق"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!lessonForm.title.trim()) return;
                                onAddLesson(
                                  sub.id,
                                  unit.id,
                                  lessonForm.title.trim(),
                                  Number(lessonForm.minutes) || 45
                                );
                                setLessonInputs((p) => ({
                                  ...p,
                                  [unit.id]: { title: '', minutes: '45' },
                                }));
                              }}
                              className="whitespace-nowrap rounded-lg bg-[var(--accent-primary-soft)] px-3 py-1.5 text-xs font-medium text-[var(--accent-primary)] hover:opacity-90"
                            >
                              + إضافة درس
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Unit/Branch */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-4">
                    <FolderPlus className="h-4 w-4 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={unitInputs[sub.id] || ''}
                      onChange={(e) => setUnitInputs((p) => ({ ...p, [sub.id]: e.target.value }))}
                      placeholder="إضافة وحدة أو فرع (مثال: كلمات، قواعد، مهارات، فصل ثالث)..."
                      className="min-w-[220px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = (unitInputs[sub.id] || '').trim();
                        if (!val) return;
                        onAddUnit(sub.id, val);
                        setUnitInputs((p) => ({ ...p, [sub.id]: '' }));
                      }}
                      className="whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                    >
                      إضافة فرع
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
