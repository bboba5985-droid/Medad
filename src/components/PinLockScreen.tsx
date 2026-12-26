import { useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { hashPin } from '../utils/crypto';

interface PinLockScreenProps {
  pinHash: string;
  studentName: string;
  onUnlock: () => void;
}

export function PinLockScreen({ pinHash, studentName, onUnlock }: PinLockScreenProps) {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState('');

  async function tryUnlock(code: string) {
    const h = await hashPin(code);
    if (h === pinHash) {
      setError('');
      setEntered('');
      onUnlock();
    } else {
      setError('الرقم السري غير صحيح، حاول مرة أخرى.');
      setEntered('');
    }
  }

  function pressDigit(digit: string) {
    if (entered.length >= 6) return;
    const next = entered + digit;
    setEntered(next);
    setError('');
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--bg-canvas)] p-6">
      <div className="w-full max-w-xs rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-[var(--text-primary)]">
          مِداد مقفل للخصوصية
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          مرحباً {studentName} — أدخل الرقم السري لفتح مساحة مذاكرتك
        </p>

        <div className="my-5 flex h-10 items-center justify-center gap-2.5" dir="ltr">
          {Array.from({ length: Math.max(4, entered.length) }).map((_, i) => (
            <span
              key={i}
              className={`h-3.5 w-3.5 rounded-full transition-colors ${
                i < entered.length ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-strong)]'
              }`}
            />
          ))}
        </div>

        {error && <p className="mb-3 text-xs text-[var(--status-danger)]">{error}</p>}

        <div className="grid grid-cols-3 gap-2.5" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => pressDigit(d)}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-3 font-mono-num text-lg font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setEntered((p) => p.slice(0, -1))}
            aria-label="مسح رقم"
            className="flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-3 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <Delete className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => pressDigit('0')}
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-3 font-mono-num text-lg font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            0
          </button>
          <button
            type="button"
            disabled={entered.length < 4}
            onClick={() => void tryUnlock(entered)}
            className="rounded-xl bg-[var(--accent-primary)] py-3 text-xs font-bold text-white disabled:opacity-40"
          >
            دخول
          </button>
        </div>
      </div>
    </div>
  );
}
