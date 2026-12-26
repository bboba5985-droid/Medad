import { BookTask, Lesson, ScheduleItem, Subject, UnitBranch } from '../types/study';
import { addDays, createId, getTodayISO } from './scheduler';

export const DEFAULT_ENJAZ_URL = 'https://moaz-11111111.ai.studio';

const ENJAZ_COLOR_TO_HEX: Record<string, string> = {
  sky: '#3B82F6',
  violet: '#8B5CF6',
  emerald: '#22C55E',
  amber: '#F59E0B',
  rose: '#F43F5E',
  cyan: '#06B6D4',
};

const HEX_TO_ENJAZ_COLOR: Array<{ hex: string; name: string }> = [
  { hex: '#3B82F6', name: 'sky' },
  { hex: '#8B5CF6', name: 'violet' },
  { hex: '#22C55E', name: 'emerald' },
  { hex: '#14B8A6', name: 'cyan' },
  { hex: '#06B6D4', name: 'cyan' },
  { hex: '#F59E0B', name: 'amber' },
  { hex: '#F43F5E', name: 'rose' },
];

export interface EnjazImportPreview {
  subjects: Subject[];
  schedules: ScheduleItem[];
  subjectCount: number;
  unitCount: number;
  lessonCount: number;
  completedLessonsCount: number;
  bookCount: number;
  scheduleTaskCount: number;
  updatedAt?: string;
}

function mapEnjazColorToHex(color: unknown, index: number): string {
  if (typeof color === 'string' && ENJAZ_COLOR_TO_HEX[color]) {
    return ENJAZ_COLOR_TO_HEX[color];
  }
  const palette = ['#3B82F6', '#14B8A6', '#22C55E', '#F59E0B', '#F43F5E', '#8B5CF6'];
  return palette[index % palette.length];
}

function mapHexToEnjazColor(hex: string): string {
  const upper = hex.trim().toUpperCase();
  const match = HEX_TO_ENJAZ_COLOR.find((c) => c.hex.toUpperCase() === upper);
  return match ? match.name : 'sky';
}

function guessEnjazIcon(subjectName: string): string {
  const s = subjectName.toLowerCase();
  if (s.includes('فيزيا')) return 'atom';
  if (s.includes('رياض') || s.includes('تفاضل') || s.includes('جبر') || s.includes('هندس')) return 'calculator';
  if (s.includes('كيميا')) return 'flask';
  if (s.includes('أحياء') || s.includes('احياء') || s.includes('جيولوج')) return 'dna';
  if (s.includes('إنجليز') || s.includes('انجليز') || s.includes('فرنس') || s.includes('ألمان') || s.includes('لغ')) return 'languages';
  if (s.includes('تاريخ') || s.includes('فلسف') || s.includes('علم نفس')) return 'scale';
  if (s.includes('جغراف')) return 'compass';
  if (s.includes('حاسوب') || s.includes('برمج')) return 'cpu';
  if (s.includes('عرب') || s.includes('أدب') || s.includes('نحو')) return 'pen';
  return 'book';
}

/**
 * Parses an Enjaz backup JSON (version 2 `{ version, updatedAt, subjects, schedules }`)
 * or a raw Enjaz `subjects` array into Medad's strongly-typed data structures.
 */
export function parseEnjazBackupJson(rawText: string): EnjazImportPreview {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('الملف أو النص فارغ. يرجى رفع ملف نسخة احتياطية من برنامج إنجاز.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('صيغة JSON غير صالحة. تأكد من رفع ملف enjaz-backup-*.json مباشرة دون تعديل.');
  }

  const root = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  const rawSubjects = Array.isArray(parsed)
    ? parsed
    : root && Array.isArray(root.subjects)
      ? root.subjects
      : null;

  if (!rawSubjects) {
    throw new Error('لم يتم العثور على قائمة المواد (subjects) داخل الملف. تأكد أنه صادر من برنامج إنجاز.');
  }

  const subjects: Subject[] = [];
  let unitCount = 0;
  let lessonCount = 0;
  let completedLessonsCount = 0;
  const uniqueBooks = new Set<string>();

  for (let sIdx = 0; sIdx < rawSubjects.length; sIdx++) {
    const entry = rawSubjects[sIdx];
    if (!entry || typeof entry !== 'object') continue;
    const rawSub = entry as Record<string, unknown>;
    const name = typeof rawSub.name === 'string' ? rawSub.name.trim() : '';
    if (!name) continue;

    const booksList: Array<{ id: string; name: string }> = [];
    if (Array.isArray(rawSub.books)) {
      for (const b of rawSub.books) {
        if (!b || typeof b !== 'object') continue;
        const rawBook = b as Record<string, unknown>;
        const bId = typeof rawBook.id === 'string' && rawBook.id.trim() ? rawBook.id.trim() : createId('book');
        const bName = typeof rawBook.name === 'string' && rawBook.name.trim() ? rawBook.name.trim() : '';
        if (bName) {
          booksList.push({ id: bId, name: bName });
          uniqueBooks.add(bName);
        }
      }
    }

    const units: UnitBranch[] = [];
    if (Array.isArray(rawSub.units)) {
      for (const u of rawSub.units) {
        if (!u || typeof u !== 'object') continue;
        const rawUnit = u as Record<string, unknown>;
        const unitTitle =
          typeof rawUnit.title === 'string' && rawUnit.title.trim()
            ? rawUnit.title.trim()
            : typeof rawUnit.name === 'string' && rawUnit.name.trim()
              ? rawUnit.name.trim()
              : 'وحدة بدون عنوان';

        const lessons: Lesson[] = [];
        if (Array.isArray(rawUnit.lessons)) {
          for (const l of rawUnit.lessons) {
            if (!l || typeof l !== 'object') continue;
            const rawLesson = l as Record<string, unknown>;
            const lessonTitle =
              typeof rawLesson.title === 'string' && rawLesson.title.trim()
                ? rawLesson.title.trim()
                : 'درس بدون عنوان';

            const completedMap =
              rawLesson.completed && typeof rawLesson.completed === 'object'
                ? (rawLesson.completed as Record<string, unknown>)
                : {};

            const bookTasks: BookTask[] = booksList.map((book) => ({
              id: createId('bt'),
              bookName: book.name,
              label: `حل تمارين ${book.name}`,
              completed: Boolean(completedMap[book.id]),
            }));

            const lessonDone =
              bookTasks.length > 0
                ? bookTasks.every((bt) => bt.completed)
                : rawLesson.completed === true;

            lessons.push({
              id: typeof rawLesson.id === 'string' && rawLesson.id.trim() ? rawLesson.id.trim() : createId('lsn'),
              title: lessonTitle,
              estimatedMinutes: 45,
              completed: lessonDone,
              completedAt: lessonDone ? getTodayISO() : undefined,
              bookTasks,
            });
            lessonCount += 1;
            if (lessonDone) completedLessonsCount += 1;
          }
        }

        units.push({
          id: typeof rawUnit.id === 'string' && rawUnit.id.trim() ? rawUnit.id.trim() : createId('unit'),
          name: unitTitle,
          lessons,
        });
        unitCount += 1;
      }
    }

    subjects.push({
      id: typeof rawSub.id === 'string' && rawSub.id.trim() ? rawSub.id.trim() : createId('sub'),
      name,
      color: mapEnjazColorToHex(rawSub.color, sIdx),
      examWeight: 'medium',
      books: booksList.map((b) => b.name),
      units,
    });
  }

  // Convert Enjaz schedules (if present) into dated Medad schedule items starting today
  const scheduleItems: ScheduleItem[] = [];
  const rawSchedules = root && Array.isArray(root.schedules) ? root.schedules : [];
  const today = getTodayISO();
  const subjectByName = new Map(subjects.map((s) => [s.name.trim(), s]));

  for (const sched of rawSchedules) {
    if (!sched || typeof sched !== 'object') continue;
    const rawSched = sched as Record<string, unknown>;
    const days = Array.isArray(rawSched.days) ? rawSched.days : [];
    for (let dayOffset = 0; dayOffset < days.length; dayOffset++) {
      const day = days[dayOffset];
      if (!day || typeof day !== 'object') continue;
      const rawDay = day as Record<string, unknown>;
      const tasks = Array.isArray(rawDay.tasks) ? rawDay.tasks : [];
      const targetDate = addDays(today, dayOffset);

      for (const t of tasks) {
        if (!t || typeof t !== 'object') continue;
        const rawTask = t as Record<string, unknown>;
        const taskTitle = typeof rawTask.task === 'string' && rawTask.task.trim() ? rawTask.task.trim() : '';
        if (!taskTitle) continue;
        const subjName =
          typeof rawTask.subjectName === 'string' && rawTask.subjectName.trim()
            ? rawTask.subjectName.trim()
            : undefined;
        const bookName =
          typeof rawTask.bookName === 'string' && rawTask.bookName.trim()
            ? rawTask.bookName.trim()
            : undefined;
        const duration =
          typeof rawTask.durationMinutes === 'number' && Number.isFinite(rawTask.durationMinutes)
            ? Math.max(10, Math.min(360, Math.round(rawTask.durationMinutes)))
            : 45;

        scheduleItems.push({
          id: createId('sch'),
          date: targetDate,
          subjectId: subjName ? subjectByName.get(subjName)?.id : undefined,
          subjectName: subjName,
          title: bookName ? `${taskTitle} (${bookName})` : taskTitle,
          durationMinutes: duration,
          type: 'lesson',
          completed: Boolean(rawTask.completed),
        });
      }
    }
  }

  return {
    subjects,
    schedules: scheduleItems,
    subjectCount: subjects.length,
    unitCount,
    lessonCount,
    completedLessonsCount,
    bookCount: uniqueBooks.size,
    scheduleTaskCount: scheduleItems.length,
    updatedAt: typeof root?.updatedAt === 'string' ? root.updatedAt : undefined,
  };
}

/**
 * Merges imported Enjaz subjects into existing Medad subjects by name without wiping unrelated subjects.
 */
export function mergeEnjazSubjects(existing: Subject[], incoming: Subject[]): Subject[] {
  const byName = new Map(existing.map((s) => [s.name.trim(), s]));
  const result: Subject[] = [...existing];

  for (const inc of incoming) {
    const key = inc.name.trim();
    const match = byName.get(key);
    if (!match) {
      result.push(inc);
      byName.set(key, inc);
      continue;
    }

    const mergedBooks = Array.from(new Set([...match.books, ...inc.books]));
    const existingUnitNames = new Map(match.units.map((u) => [u.name.trim(), u]));
    const updatedUnits = [...match.units];

    for (const incUnit of inc.units) {
      const uMatch = existingUnitNames.get(incUnit.name.trim());
      if (!uMatch) {
        updatedUnits.push(incUnit);
        continue;
      }
      const existingLessonTitles = new Set(uMatch.lessons.map((l) => l.title.trim()));
      const newLessons = incUnit.lessons.filter((l) => !existingLessonTitles.has(l.title.trim()));
      const uIdx = updatedUnits.findIndex((u) => u.id === uMatch.id);
      if (uIdx !== -1) {
        updatedUnits[uIdx] = {
          ...uMatch,
          lessons: [...uMatch.lessons, ...newLessons],
        };
      }
    }

    const rIdx = result.findIndex((s) => s.id === match.id);
    if (rIdx !== -1) {
      result[rIdx] = {
        ...match,
        books: mergedBooks,
        units: updatedUnits,
      };
    }
  }

  return result;
}

/**
 * Builds an Enjaz v2-compatible JSON backup so the user can import Medad's updated progress & schedule back into Enjaz.
 */
export function buildEnjazExportJson(subjects: Subject[], schedule: ScheduleItem[]): string {
  const enjazSubjects = subjects.map((sub) => {
    const books = sub.books.map((bookName, idx) => ({
      id: `medad-${sub.id}-b${idx + 1}`,
      name: bookName,
    }));
    const bookIdByName = new Map(books.map((b) => [b.name, b.id]));

    const units = sub.units.map((unit) => ({
      id: unit.id,
      title: unit.name,
      isCollapsed: false,
      lessons: unit.lessons.map((lesson) => {
        const completed: Record<string, boolean> = {};
        for (const bt of lesson.bookTasks) {
          const bId = bookIdByName.get(bt.bookName);
          if (bId) completed[bId] = bt.completed;
        }
        return {
          id: lesson.id,
          title: lesson.title,
          completed,
        };
      }),
    }));

    return {
      id: sub.id,
      name: sub.name,
      color: mapHexToEnjazColor(sub.color),
      icon: guessEnjazIcon(sub.name),
      books,
      units,
    };
  });

  // Group dated Medad schedule items into Enjaz days
  const itemsByDate = new Map<string, ScheduleItem[]>();
  for (const item of schedule) {
    if (item.type === 'rest') continue;
    const list = itemsByDate.get(item.date) || [];
    list.push(item);
    itemsByDate.set(item.date, list);
  }

  const sortedDates = Array.from(itemsByDate.keys()).sort();
  const days = sortedDates.map((date, idx) => ({
    id: `day-${date}-${idx}`,
    dayLabel: date,
    tasks: (itemsByDate.get(date) || []).map((t) => ({
      id: t.id,
      subjectName: t.subjectName || 'مادة عامة',
      task: t.title,
      durationMinutes: t.durationMinutes,
      completed: t.completed,
    })),
  }));

  const payload = {
    version: 2,
    updatedAt: new Date().toISOString(),
    subjects: enjazSubjects,
    schedules:
      days.length > 0
        ? [
            {
              id: `sched-medad-${getTodayISO()}`,
              title: 'خطة مِداد الذكية',
              createdAt: new Date().toISOString(),
              days,
            },
          ]
        : [],
  };

  return JSON.stringify(payload, null, 2);
}
