import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileJson,
  Link2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { ScheduleItem, Subject } from '../types/study';
import {
  DEFAULT_ENJAZ_URL,
  EnjazImportPreview,
  buildEnjazExportJson,
  parseEnjazBackupJson,
} from '../utils/enjazBridge';

interface EnjazSyncModalProps {
  open: boolean;
  onClose: () => void;
  enjazUrl: string;
  lastSyncAt?: string;
  subjects: Subject[];
  schedule: ScheduleItem[];
  onSaveEnjazUrl: (url: string) => void;
  onApplyImport: (options: {
    preview: EnjazImportPreview;
    mode: 'replace' | 'merge';
    scheduleStrategy: 'generate' | 'import' | 'none';
  }) => void;
}

export function EnjazSyncModal({
  open,
  onClose,
  enjazUrl,
  lastSyncAt,
  subjects,
  schedule,
  onSaveEnjazUrl,
  onApplyImport,
}: EnjazSyncModalProps) {
  const [urlDraft, setUrlDraft] = useState(enjazUrl || DEFAULT_ENJAZ_URL);
  const [rawJson, setRawJson] = useState('');
  const [preview, setPreview] = useState<EnjazImportPreview | null>(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'replace' | 'merge'>('replace');
  const [scheduleStrategy, setScheduleStrategy] = useState<'generate' | 'import' | 'none'>('generate');
  const [showPaste, setShowPaste] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const safeExternalUrl = urlDraft.trim().startsWith('http') ? urlDraft.trim() : DEFAULT_ENJAZ_URL;

  function handleParseText(text: string) {
    setError('');
    try {
      const parsed = parseEnjazBackupJson(text);
      setPreview(parsed);
      setScheduleStrategy(parsed.scheduleTaskCount > 0 ? 'generate' : 'generate');
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'تعذّر قراءة ملف إنجاز.');
    }
  }

  function handleFileChange(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawJson(text);
      handleParseText(text);
    };
    reader.readAsText(file, 'utf-8');
  }

  function handleExportToEnjaz() {
    const json = buildEnjazExportJson(subjects, schedule);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `enjaz-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      dir="rtl"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                الربط مع برنامج إنجاز (منجز)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                مزامنة المواد، الوحدات، الكتب الخارجية، نسب الإنجاز، والجداول بين التطبيقين.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            إغلاق
          </button>
        </div>

        {/* Linked App URL */}
        <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[var(--text-primary)]">
              رابط برنامج إنجاز الخاص بك
            </label>
            {lastSyncAt && (
              <span className="flex items-center gap-1 text-[11px] font-medium text-[var(--status-success)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                آخر مزامنة: {new Date(lastSyncAt).toLocaleString('ar-EG')}
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              type="url"
              dir="ltr"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              onBlur={() => onSaveEnjazUrl(urlDraft.trim() || DEFAULT_ENJAZ_URL)}
              className="min-w-[200px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
            <a
              href={safeExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <span>افتح إنجاز</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
            لأن برنامج إنجاز يحفظ بياناتك محلياً داخل متصفحه، افتحه من الزر بالأعلى واضغط <strong>تصدير نسخة احتياطية (JSON)</strong>، ثم ارفع الملف هنا بالأسفل ليُربط كل شيء تلقائياً.
          </p>
        </div>

        {/* Import from Enjaz */}
        <div className="mt-4 space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              ١. استيراد بياناتك من إنجاز وبناء الجدول هنا
            </h3>
            <button
              type="button"
              onClick={() => setShowPaste((v) => !v)}
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              {showPaste ? 'إخفاء اللصق اليدوي' : 'أو الصق محتوى JSON يدوياً'}
            </button>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              handleFileChange(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
          >
            <Upload className="h-5 w-5" />
            <span>اختر ملف enjaz-backup-*.json من جهازك</span>
          </button>

          {showPaste && (
            <div className="space-y-2">
              <textarea
                dir="ltr"
                rows={4}
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
                placeholder='{"version": 2, "subjects": [...], "schedules": [...]}'
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 font-mono text-xs text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => handleParseText(rawJson)}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--accent-secondary)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                <FileJson className="h-3.5 w-3.5" />
                <span>قراءة ومعاينة البيانات</span>
              </button>
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-400">
              {error}
            </p>
          )}

          {preview && (
            <div className="space-y-3 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] p-4">
              <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                <div className="rounded-lg bg-[var(--bg-subtle)] p-2.5">
                  <p className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
                    {preview.subjectCount}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">مواد</p>
                </div>
                <div className="rounded-lg bg-[var(--bg-subtle)] p-2.5">
                  <p className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
                    {preview.lessonCount}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">دروس</p>
                </div>
                <div className="rounded-lg bg-[var(--bg-subtle)] p-2.5">
                  <p className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
                    {preview.bookCount}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">كتب خارجية</p>
                </div>
                <div className="rounded-lg bg-[var(--bg-subtle)] p-2.5">
                  <p className="font-mono-num text-lg font-bold text-[var(--status-success)]">
                    {preview.completedLessonsCount}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">مكتملة</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                    طريقة ربط المواد
                  </label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as 'replace' | 'merge')}
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    <option value="replace">استبدال كامل ببيانات إنجاز</option>
                    <option value="merge">دمج ذكي مع موادي الحالية</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                    الجدول الدراسي
                  </label>
                  <select
                    value={scheduleStrategy}
                    onChange={(e) =>
                      setScheduleStrategy(e.target.value as 'generate' | 'import' | 'none')
                    }
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    <option value="generate">توليد جدول ذكي جديد من الدروس المتبقية</option>
                    {preview.scheduleTaskCount > 0 && (
                      <option value="import">
                        استيراد جدول إنجاز ({preview.scheduleTaskCount} مهمة)
                      </option>
                    )}
                    <option value="none">المواد فقط بدون تعديل الجدول</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onSaveEnjazUrl(urlDraft.trim() || DEFAULT_ENJAZ_URL);
                  onApplyImport({ preview, mode, scheduleStrategy });
                  setPreview(null);
                  setRawJson('');
                  onClose();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--accent-primary-hover)]"
              >
                <RefreshCw className="h-4 w-4" />
                <span>اعتماد الربط وتحديث التطبيق الآن</span>
              </button>
            </div>
          )}
        </div>

        {/* Export back to Enjaz */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              ٢. إرسال التحديثات والجدول إلى إنجاز
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              حمّل ملفاً متوافقاً 100% مع برنامج إنجاز لاستيراده هناك في أي وقت.
            </p>
          </div>
          <button
            type="button"
            disabled={subjects.length === 0}
            onClick={handleExportToEnjaz}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>تصدير بصيغة إنجاز</span>
          </button>
        </div>
      </div>
    </div>
  );
}
