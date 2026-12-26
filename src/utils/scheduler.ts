import { DailyStudyLog, ScheduleItem, Subject } from '../types/study';

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return formatDateISO(dt);
}

export function getArabicDayName(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(dt);
}

export function getArabicShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short' }).format(dt);
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function getWeekDates(startIso?: string): string[] {
  const base = startIso || getTodayISO();
  return Array.from({ length: 7 }, (_, i) => addDays(base, i));
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// Spaced repetition intervals (1, 3, 7, 30 days)
export const SPACED_INTERVALS: Array<1 | 3 | 7 | 30> = [1, 3, 7, 30];

export function generateSpacedReviewsForLesson(
  subject: Subject,
  lessonId: string,
  lessonTitle: string,
  completionDateIso: string
): ScheduleItem[] {
  return SPACED_INTERVALS.map((days) => ({
    id: createId('rev'),
    date: addDays(completionDateIso, days),
    subjectId: subject.id,
    subjectName: subject.name,
    lessonId,
    title: `مراجعة (${days === 1 ? 'يوم واحد' : days === 3 ? '٣ أيام' : days === 7 ? '٧ أيام' : '٣٠ يوماً'}): ${lessonTitle}`,
    durationMinutes: days === 1 ? 15 : days === 3 ? 20 : days === 7 ? 25 : 30,
    type: 'review',
    reviewStage: days,
    completed: false,
  }));
}

// Generate balanced weekly schedule from uncompleted lessons
export function generateWeeklySchedule(
  subjects: Subject[],
  existingSchedule: ScheduleItem[],
  dailyAvailableMinutes: number,
  workDaysPerWeek: number[]
): ScheduleItem[] {
  const today = getTodayISO();
  // Preserve completed items & future spaced repetition reviews
  const kept = existingSchedule.filter(
    (item) => item.completed || (item.type === 'review' && item.date >= today) || item.type === 'rest'
  );
  const scheduledLessonIds = new Set(kept.filter((i) => i.lessonId).map((i) => i.lessonId));

  // Collect incomplete lessons prioritized by examWeight
  const weightOrder = { high: 0, medium: 1, normal: 2 };
  const pendingLessons: Array<{ subject: Subject; lessonId: string; title: string; minutes: number }> = [];

  const sortedSubjects = [...subjects].sort(
    (a, b) => weightOrder[a.examWeight] - weightOrder[b.examWeight]
  );

  for (const subject of sortedSubjects) {
    for (const unit of subject.units) {
      for (const lesson of unit.lessons) {
        if (!lesson.completed && !scheduledLessonIds.has(lesson.id)) {
          pendingLessons.push({
            subject,
            lessonId: lesson.id,
            title: `${unit.name}: ${lesson.title}`,
            minutes: Math.max(20, lesson.estimatedMinutes || 45),
          });
        }
      }
    }
  }

  // Round-robin interleave across subjects to prevent fatigue
  const dayCapacity = new Map<string, number>();
  const weekDates = Array.from({ length: 14 }, (_, i) => addDays(today, i));

  for (const d of weekDates) {
    const [y, m, day] = d.split('-').map(Number);
    const dow = new Date(y, m - 1, day).getDay();
    const hasRest = kept.some((k) => k.date === d && k.type === 'rest');
    if (hasRest || (workDaysPerWeek.length > 0 && !workDaysPerWeek.includes(dow))) {
      dayCapacity.set(d, 0);
      continue;
    }
    const used = kept
      .filter((k) => k.date === d && k.type !== 'rest' && !k.completed)
      .reduce((acc, k) => acc + k.durationMinutes, 0);
    dayCapacity.set(d, Math.max(0, dailyAvailableMinutes - used));
  }

  const created: ScheduleItem[] = [];
  for (const lesson of pendingLessons) {
    let placed = false;
    for (const d of weekDates) {
      const cap = dayCapacity.get(d) ?? 0;
      if (cap >= Math.min(lesson.minutes, 30)) {
        created.push({
          id: createId('sch'),
          date: d,
          subjectId: lesson.subject.id,
          subjectName: lesson.subject.name,
          lessonId: lesson.lessonId,
          title: lesson.title,
          durationMinutes: lesson.minutes,
          type: 'lesson',
          completed: false,
        });
        dayCapacity.set(d, Math.max(0, cap - lesson.minutes));
        placed = true;
        break;
      }
    }
    if (!placed) {
      // Fallback to last working day with lightest load
      const fallbackDay = addDays(today, 6);
      created.push({
        id: createId('sch'),
        date: fallbackDay,
        subjectId: lesson.subject.id,
        subjectName: lesson.subject.name,
        lessonId: lesson.lessonId,
        title: lesson.title,
        durationMinutes: lesson.minutes,
        type: 'lesson',
        completed: false,
      });
    }
  }

  return [...kept, ...created].sort((a, b) => a.date.localeCompare(b.date));
}

// Smart Reschedule: redistribute overdue tasks evenly across next 5 days without overwhelm
export function smartRescheduleOverdue(
  schedule: ScheduleItem[],
  dailyAvailableMinutes: number
): { schedule: ScheduleItem[]; movedCount: number } {
  const today = getTodayISO();
  const overdue = schedule.filter((item) => !item.completed && item.type !== 'rest' && item.date < today);
  if (overdue.length === 0) {
    return { schedule, movedCount: 0 };
  }

  const others = schedule.filter((item) => !( !item.completed && item.type !== 'rest' && item.date < today));
  const candidateDays = Array.from({ length: 7 }, (_, i) => addDays(today, i));

  const getDayMinutes = (iso: string) =>
    others
      .concat(movedItems)
      .filter((i) => i.date === iso && !i.completed && i.type !== 'rest')
      .reduce((sum, i) => sum + i.durationMinutes, 0);

  const isRestDay = (iso: string) => others.some((i) => i.date === iso && i.type === 'rest');
  const movedItems: ScheduleItem[] = [];

  for (const item of overdue) {
    // Pick the lightest upcoming day (skipping rest days when possible)
    let bestDay = today;
    let bestLoad = Infinity;

    for (const d of candidateDays) {
      if (isRestDay(d)) continue;
      const load = getDayMinutes(d);
      // Prefer days under dailyAvailableMinutes first
      const effectiveLoad = load + item.durationMinutes <= dailyAvailableMinutes ? load : load + 1000;
      if (effectiveLoad < bestLoad) {
        bestLoad = effectiveLoad;
        bestDay = d;
      }
    }

    movedItems.push({
      ...item,
      date: bestDay,
      rescheduledCount: (item.rescheduledCount || 0) + 1,
    });
  }

  return {
    schedule: [...others, ...movedItems].sort((a, b) => a.date.localeCompare(b.date)),
    movedCount: movedItems.length,
  };
}

// Insert a smart recovery rest day and shift that day's pending items lightly forward
export function insertSmartRestDay(schedule: ScheduleItem[], targetDate?: string): ScheduleItem[] {
  const restDate = targetDate || getTodayISO();
  const alreadyRest = schedule.some((s) => s.date === restDate && s.type === 'rest');
  if (alreadyRest) return schedule;

  const restEntry: ScheduleItem = {
    id: createId('rest'),
    date: restDate,
    title: 'يوم راحة وتعافي ذهني — شحن الطاقة وتقليل الإرهاق',
    durationMinutes: 0,
    type: 'rest',
    completed: false,
  };

  const shifted = schedule.map((item) => {
    if (item.date === restDate && !item.completed && item.type !== 'rest') {
      return { ...item, date: addDays(item.date, 1) };
    }
    return item;
  });

  return [...shifted, restEntry].sort((a, b) => a.date.localeCompare(b.date));
}

export interface BurnoutAssessment {
  level: 'low' | 'moderate' | 'high';
  hoursToday: number;
  avgDailyHours3d: number;
  limitHours: number;
  label: string;
  advice: string;
}

export function assessBurnout(studyLogs: DailyStudyLog[], dailyLimitHours: number): BurnoutAssessment {
  const today = getTodayISO();
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);

  const getHours = (iso: string) => {
    const entry = studyLogs.find((l) => l.date === iso);
    return entry ? Number((entry.minutes / 60).toFixed(1)) : 0;
  };

  const hoursToday = getHours(today);
  const avgDailyHours3d = Number(((hoursToday + getHours(yesterday) + getHours(twoDaysAgo)) / 3).toFixed(1));
  const safeLimit = Math.max(2, dailyLimitHours || 6);

  if (hoursToday >= safeLimit || avgDailyHours3d >= safeLimit * 0.92) {
    return {
      level: 'high',
      hoursToday,
      avgDailyHours3d,
      limitHours: safeLimit,
      label: 'مؤشر إرهاق مرتفع',
      advice: 'عدد ساعات مذاكرتك تجاوز أو اقترب بشدة من الحد الصحي. يُنصح بإدراج يوم راحة في الجدول لتجنب التشتت.',
    };
  }

  if (hoursToday >= safeLimit * 0.7 || avgDailyHours3d >= safeLimit * 0.72) {
    return {
      level: 'moderate',
      hoursToday,
      avgDailyHours3d,
      limitHours: safeLimit,
      label: 'مجهود مكثف — انتبه للراحة',
      advice: 'أداؤك ممتاز، لكن احرص على أخذ استراحات بومودورو كاملة وشرب الماء.',
    };
  }

  return {
    level: 'low',
    hoursToday,
    avgDailyHours3d,
    limitHours: safeLimit,
    label: 'توازن صحي ومريح',
    advice: 'وتيرة المذاكرة مستقرة ومتوازنة. حافظ على هذا الإيقاع الهادئ.',
  };
}
