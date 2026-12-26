import { useRef, useState } from 'react';
import {
  Download,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { AppSettings, AppState, PrivateNote } from '../types/study';
import { decryptText, encryptText, hashPin } from '../utils/crypto';
import { createId, getTodayISO } from '../utils/scheduler';

interface SettingsPrivacyViewProps {
  state: AppState;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddPrivateNote: (note: PrivateNote) => void;
  onDeletePrivateNote: (id: string) => void;
  onImportBackup: (data: AppState) => void;
  onResetAll: () => void;
  onLockNow: () => void;
}

const WEEK_DAYS = [
  { id: 6, label: 'السبت' },
  { id: 0, label: 'الأحد' },
  { id: 1, label: 'الاثنين' },
  { id: 2, label: 'الثلاثاء' },
  { id: 3, label: 'الأربعاء' },
  { id: 4, label: 'الخميس' },
  { id: 5, label: 'الجمعة' },
];

export function SettingsPrivacyView({
  state,
  onUpdateSettings,
  onAddPrivateNote,
  onDeletePrivateNote,
  onImportBackup,
  onResetAll,
  onLockNow,
}: SettingsPrivacyViewProps) {
  const { settings, privateNotes } = state;
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [pinInput, setPinInput] = useState('');
  const [pinMessage, setPinMessage] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const [backupMessage, setBackupMessage] = useState('');

  async function handleEnablePin(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(pinInput.trim())) {
      setPinMessage('أدخل رقماً سرياً من 4 إلى 6 أرقام.');
      return;
    }
    const hashed = await hashPin(pinInput.trim());
    onUpdateSettings({ pinEnabled: true, pinHash: hashed });
    setPinInput('');
    setPinMessage('تم تفعيل قفل التطبيق برقم سري محلياً.');
  }

  function handleDisablePin() {
    onUpdateSettings({ pinEnabled: false, pinHash: undefined });
    setPinMessage('تم إلغاء القفل برقم سري.');
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) return;
    const encrypted = await encryptText(noteBody.trim());
    onAddPrivateNote({
      id: createId('note'),
      title: noteTitle.trim(),
      updatedAt: getTodayISO(),
      encryptedContent: encrypted,
    });
    setNoteTitle('');
    setNoteBody('');
  }

  async function handleToggleDecrypt(note: PrivateNote) {
    if (decryptedMap[note.id]) {
      setDecryptedMap((prev) => {
        const next = { ...prev };
        delete next[note.id];
        return next;
      });
      return;
    }
    const plain = await decryptText(note.encryptedContent);
    setDecryptedMap((prev) => ({ ...prev, [note.id]: plain }));
  }

  function handleExportJSON() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medad-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage('تم تحميل النسخة الاحتياطية بنجاح.');
  }

  function handleImportJSON(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.subjects) || !Array.isArray(parsed.schedule)) {
          setBackupMessage('ملف النسخة الاحتياطية غير صالح.');
          return;
        }
        onImportBackup(parsed as AppState);
        setBackupMessage('تم استعادة بياناتك بنجاح.');
      } catch {
        setBackupMessage('تعذّر قراءة ملف JSON.');
      }
    };
    reader.readAsText(file);
  }

  function toggleWorkDay(dayId: number) {
    const current = settings.workDaysPerWeek;
    const next = current.includes(dayId)
      ? current.filter((d) => d !== dayId)
      : [...current, dayId];
    onUpdateSettings({ workDaysPerWeek: next });
  }

  return (
    <div className="view-enter space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          الإعدادات، الخصوصية، والنسخ الاحتياطي
        </h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          جميع بياناتك ومذكراتك تُحفظ محلياً على جهازك مع تشفير AES-GCM، وميزات الذكاء الاصطناعي تعمل عبر اتصال خادم آمن تلقائياً.
        </p>
      </div>

      {/* Study & Exam Preferences */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
          إعدادات المذاكرة والامتحان
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">اسم الطالب</label>
            <input
              type="text"
              value={settings.studentName}
              onChange={(e) => onUpdateSettings({ studentName: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">المرحلة الدراسية</label>
            <input
              type="text"
              value={settings.gradeLevel || ''}
              onChange={(e) => onUpdateSettings({ gradeLevel: e.target.value })}
              placeholder="مثال: الصف الثاني الثانوي، الجامعة..."
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">الموعد أو التقييم القادم</label>
            <input
              type="text"
              value={settings.examLabel}
              onChange={(e) => onUpdateSettings({ examLabel: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              تاريخ ووقت الامتحان (لعداد وضع الإنقاذ)
            </label>
            <input
              type="datetime-local"
              value={settings.examDate}
              onChange={(e) => onUpdateSettings({ examDate: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              الدقائق المتاحة يومياً للجدول الذكي
            </label>
            <input
              type="number"
              min={60}
              max={720}
              step={30}
              value={settings.dailyAvailableMinutes}
              onChange={(e) =>
                onUpdateSettings({ dailyAvailableMinutes: Number(e.target.value) || 240 })
              }
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              حد ساعات الإرهاق اليومي (تنبيه الراحة)
            </label>
            <input
              type="number"
              min={2}
              max={14}
              step={0.5}
              value={settings.dailyBurnoutLimitHours}
              onChange={(e) =>
                onUpdateSettings({ dailyBurnoutLimitHours: Number(e.target.value) || 5.5 })
              }
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">لهجة التسميع الصوتي</label>
            <select
              value={settings.preferredVoiceLang}
              onChange={(e) =>
                onUpdateSettings({
                  preferredVoiceLang: e.target.value as AppSettings['preferredVoiceLang'],
                })
              }
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="ar-EG">العربية (مصر)</option>
              <option value="ar-SA">العربية (السعودية)</option>
              <option value="ar-AE">العربية (الإمارات)</option>
            </select>
          </div>
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs text-[var(--text-muted)]">أيام المذاكرة الأسبوعية:</p>
          <div className="flex flex-wrap gap-2">
            {WEEK_DAYS.map((d) => {
              const active = settings.workDaysPerWeek.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleWorkDay(d.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* PIN Lock */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                قفل التطبيق برقم سري (PIN Lock)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                الحالة: {settings.pinEnabled ? 'مفعّل — يُطلب عند فتح التطبيق' : 'غير مفعّل'}
              </p>
            </div>
          </div>

          {settings.pinEnabled && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onLockNow}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary-soft)] px-3 py-1.5 text-xs font-medium text-[var(--accent-primary)]"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>قفل الآن</span>
              </button>
              <button
                type="button"
                onClick={handleDisablePin}
                className="rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-xs text-[var(--status-danger)]"
              >
                إلغاء القفل
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleEnablePin} className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
            placeholder={settings.pinEnabled ? 'رقم سري جديد (4-6 أرقام)' : 'اختر رقم سري (4-6 أرقام)'}
            className="w-56 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
          />
          <button
            type="submit"
            className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white"
          >
            {settings.pinEnabled ? 'تحديث الرقم السري' : 'تفعيل القفل'}
          </button>
          {pinMessage && <span className="text-xs text-[var(--text-secondary)]">{pinMessage}</span>}
        </form>
      </section>

      {/* AES-GCM Encrypted Private Notes */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
          خزنة المذكرات الخاصة (تشفير AES-GCM محلي)
        </h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          يتم تشفير محتوى كل مذكرة داخل المتصفح قبل حفظه في localStorage، ولا يغادر جهازك أبداً.
        </p>

        <form onSubmit={handleSaveNote} className="mt-4 space-y-3">
          <input
            type="text"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            placeholder="عنوان المذكرة أو السر..."
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
          <textarea
            rows={2}
            value={noteBody}
            onChange={(e) => setNoteBody(e.target.value)}
            placeholder="اكتب مذكرتك الخاصة — ستُحفظ مشفرة بالكامل..."
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
          <button
            type="submit"
            className="rounded-lg bg-[var(--accent-secondary)] px-4 py-2 text-xs font-semibold text-white"
          >
            تشفير وحفظ المذكرة
          </button>
        </form>

        {privateNotes.length > 0 && (
          <div className="mt-4 space-y-2.5">
            {privateNotes.map((n) => {
              const plain = decryptedMap[n.id];
              return (
                <div
                  key={n.id}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{n.title}</p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleDecrypt(n)}
                        className="flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
                      >
                        {plain ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                        <span>{plain ? 'إخفاء' : 'فك التشفير وعرض'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePrivateNote(n.id)}
                        aria-label="حذف المذكرة"
                        className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-xs text-[var(--text-secondary)]">
                    {plain || 'محتوى مشفر ومحمي داخل المتصفح (AES-GCM).'}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* JSON Backup & Restore */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
          النسخ الاحتياطي والاستعادة (JSON)
        </h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          احتفظ بنسخة من جدولك وموادك وبنك الأخطاء في ملف واحد على جهازك لضمان عدم ضياعها أبداً.
        </p>

        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => handleImportJSON(e.target.files?.[0])}
        />

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white"
          >
            <Download className="h-4 w-4" />
            <span>تصدير البيانات JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            <Upload className="h-4 w-4" />
            <span>استيراد نسخة احتياطية</span>
          </button>

          <button
            type="button"
            onClick={onResetAll}
            className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>إعادة ضبط البيانات التجريبية</span>
          </button>
        </div>
        {backupMessage && (
          <p className="mt-3 text-xs font-medium text-[var(--accent-primary)]">{backupMessage}</p>
        )}
      </section>
    </div>
  );
}
