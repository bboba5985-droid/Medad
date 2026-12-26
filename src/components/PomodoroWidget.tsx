import { useEffect, useMemo, useRef, useState } from 'react';
import { Coffee, Pause, Play, RotateCcw, Sparkles, Timer } from 'lucide-react';
import { ScheduleItem } from '../types/study';

interface PomodoroWidgetProps {
  todayTasks: ScheduleItem[];
  crunchMode: boolean;
  onSessionComplete: (minutes: number, taskTitle: string) => void;
  sessionsToday: number;
}

type Phase = 'focus' | 'shortBreak' | 'longBreak';

const PHASE_DURATIONS: Record<Phase, number> = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.7);
  } catch {
    // Ignore Web Audio errors when autoplay is blocked
  }
}

export function PomodoroWidget({
  todayTasks,
  crunchMode,
  onSessionComplete,
  sessionsToday,
}: PomodoroWidgetProps) {
  const [phase, setPhase] = useState<Phase>('focus');
  const [secondsLeft, setSecondsLeft] = useState(PHASE_DURATIONS.focus);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(todayTasks[0]?.id || '');
  const [companionNote, setCompanionNote] = useState<string>('');
  const [loadingNote, setLoadingNote] = useState(false);
  const completedRef = useRef(false);

  const activeTask = useMemo(
    () => todayTasks.find((t) => t.id === selectedTaskId) || todayTasks[0],
    [todayTasks, selectedTaskId]
  );

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (secondsLeft === 0 && running && !completedRef.current) {
      completedRef.current = true;
      setRunning(false);
      playChime();

      if (phase === 'focus') {
        onSessionComplete(25, activeTask?.title || 'جلسة تركيز عامة');
      }

      void fetchCompanionMessage(phase === 'focus' ? 'استراحة قصيرة' : 'العودة للتركيز');
    } else if (secondsLeft > 0) {
      completedRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, running]);

  async function fetchCompanionMessage(nextPhaseLabel: string) {
    setLoadingNote(true);
    try {
      const res = await fetch('/api/ai/pomodoro-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phase: nextPhaseLabel,
          taskTitle: activeTask?.title || '',
          crunchMode,
          sessionsDone: sessionsToday + (phase === 'focus' ? 1 : 0),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCompanionNote(data.message || '');
      }
    } catch {
      // Quietly omit AI nudge if offline
    } finally {
      setLoadingNote(false);
    }
  }

  function switchPhase(next: Phase) {
    setRunning(false);
    setPhase(next);
    setSecondsLeft(PHASE_DURATIONS[next]);
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const progress = 1 - secondsLeft / PHASE_DURATIONS[phase];

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {phase === 'focus' ? (
              <Timer className="h-4 w-4 text-[var(--accent-primary)]" />
            ) : (
              <Coffee className="h-4 w-4 text-[var(--status-success)]" />
            )}
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
              مؤقت التركيز (بومودورو)
            </h3>
          </div>
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            {sessionsToday} جلسات اليوم
          </span>
        </div>

        {/* Phase switcher */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-[var(--bg-subtle)] p-1">
          {[
            { id: 'focus' as const, label: 'تركيز 25 د' },
            { id: 'shortBreak' as const, label: 'راحة 5 د' },
            { id: 'longBreak' as const, label: 'استراحة 15 د' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchPhase(item.id)}
              className={`whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                phase === item.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Linked Task */}
        {todayTasks.length > 0 && (
          <div className="mt-3">
            <label htmlFor="pomo-task" className="mb-1 block text-xs text-[var(--text-muted)]">
              مرتبط بمهمة:
            </label>
            <select
              id="pomo-task"
              value={activeTask?.id || ''}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              {todayTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.subjectName ? `${t.subjectName} — ` : ''}
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Clock */}
        <div className="my-5 text-center">
          <div className="font-mono-num text-5xl font-bold tracking-tight text-[var(--text-primary)]">
            {mm}:{ss}
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(2, progress * 100)}%`,
                backgroundColor: phase === 'focus' ? 'var(--accent-primary)' : 'var(--status-success)',
              }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{running ? 'إيقاف مؤقت' : 'ابدأ الجلسة'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(PHASE_DURATIONS[phase]);
            }}
            aria-label="إعادة ضبط المؤقت"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (phase === 'focus') {
                onSessionComplete(25, activeTask?.title || 'جلسة مكتملة');
                void fetchCompanionMessage('استراحة قصيرة');
              }
              switchPhase(phase === 'focus' ? 'shortBreak' : 'focus');
            }}
            title="تسجيل الجلسة كمكتملة"
            className="whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            إنهاء
          </button>
        </div>

        {(companionNote || loadingNote) && (
          <div className="flex items-start gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
            <span>{loadingNote ? 'جاري تحضير رسالة من رفيقك...' : companionNote}</span>
          </div>
        )}
      </div>
    </div>
  );
}
