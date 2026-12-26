import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Coffee,
  EyeOff,
  Loader2,
  Mic,
  MicOff,
  ScanLine,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { AppView, ChatMessage } from '../types/study';
import { BurnoutAssessment } from '../utils/scheduler';
import { StudioVoice, voicePlayer } from '../utils/audioPlayer';
import { AiAvatar } from './AiAvatar';

interface CompanionDrawerProps {
  open: boolean;
  onClose: () => void;
  onPanicHide: () => void;
  onNavigate: (view: AppView) => void;
  messages: ChatMessage[];
  onSendMessage: (text: string) => Promise<void>;
  onClearChat: () => void;
  loading: boolean;
  error: string;
  crunchMode: boolean;
  burnout: BurnoutAssessment;
  onInsertRestDay: () => void;
  preferredVoice: StudioVoice;
  preferredLang: string;
  studentName: string;
  gradeLevel: string;
  overdueCount: number;
}

interface SpeechRecInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

const TOOL_SHORTCUTS: Array<{ id: AppView; label: string; desc: string; icon: typeof BookOpen }> = [
  { id: 'curriculum', label: 'المواد والكتب', desc: 'إدارة منهجك الفعلي', icon: BookOpen },
  { id: 'schedule', label: 'الجدول الذكي', desc: 'توزيع الدروس والمراجعات', icon: CalendarDays },
  { id: 'assistant', label: 'مصحح الصور', desc: 'تصحيح أو تلخيص صفحة', icon: ScanLine },
  { id: 'voice', label: 'التسميع الصوتي', desc: 'اشرح بصوتك وأختبرك', icon: Mic },
  { id: 'errors', label: 'بنك الأخطاء', desc: 'الأسئلة الصعبة للمراجعة', icon: AlertTriangle },
];

export function CompanionDrawer({
  open,
  onClose,
  onPanicHide,
  onNavigate,
  messages,
  onSendMessage,
  onClearChat,
  loading,
  error,
  crunchMode,
  burnout,
  onInsertRestDay,
  preferredVoice,
  preferredLang,
  studentName,
  gradeLevel,
  overdueCount,
}: CompanionDrawerProps) {
  const [input, setInput] = useState('');
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecInstance | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, loading]);

  useEffect(() => {
    if (!open) {
      voicePlayer.stop();
      setPlayingMsgId(null);
      recognitionRef.current?.stop();
      setListening(false);
    }
  }, [open]);

  if (!open) return null;

  const quickPrompts = crunchMode
    ? [
        'اديني خطة حسم سريعة لليوم بناءً على منهجي',
        'اختبرني في 3 أسئلة صعبة من دروسي فوراً',
        'عندي دروس متأخرة — أنجز أنهي الأول؟',
        'لخّص لي أهم أولوية لازم أخلصها دلوقتي',
      ]
    : [
        'رتّب لي خطة هادئة لليوم من منهجي الفعلي',
        'حاسس بضغط شوية، ساعدني أبدأ خطوة صغيرة',
        'اسألني سؤال سريع يختبر فهمي لآخر درس',
        gradeLevel ? `اقترح عليّ إزاي أقسم مراجعات ${gradeLevel}` : 'اقترح عليّ إزاي أقسم مراجعاتي الأسبوعية',
      ];

  function handleSpeakMsg(msg: ChatMessage) {
    if (playingMsgId === msg.id) {
      voicePlayer.stop();
      setPlayingMsgId(null);
      return;
    }
    setPlayingMsgId(msg.id);
    void voicePlayer.playStream({
      text: msg.text,
      voice: crunchMode ? 'Fenrir' : preferredVoice,
      language: preferredLang,
      crunchMode,
      onEnd: () => setPlayingMsgId(null),
      onError: () => setPlayingMsgId(null),
    });
  }

  function toggleMic() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecInstance }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecInstance })
        .webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = preferredLang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let full = '';
      for (let i = 0; i < event.results.length; i++) {
        full += event.results[i][0].transcript + ' ';
      }
      setInput(full.trim());
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const val = input.trim();
    if (!val || loading) return;
    setInput('');
    await onSendMessage(val);
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]"
      role="dialog"
      aria-modal="true"
      aria-label="محادثة كاملة مع مِداد"
    >
      {/* Full-Screen Top Bar */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>رجوع للموقع</span>
          </button>

          <div className="flex items-center gap-2.5">
            <AiAvatar
              size="sm"
              active={loading || Boolean(playingMsgId)}
              crunchMode={crunchMode}
            />
            <div>
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                {crunchMode ? 'قائد العمليات — وضع الإنقاذ' : 'مِداد — رفيقك الشخصي'}
              </h2>
              <p className="hidden text-[11px] text-[var(--text-muted)] sm:block">
                {studentName} · {gradeLevel}
                {overdueCount > 0 ? ` · ${overdueCount} مهام متأخرة` : ''}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPanicHide}
            title="إخفاء سريع (أو ESC مرتين)"
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--status-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--status-danger)] hover:opacity-90"
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">إخفاء سريع</span>
          </button>
          <button
            type="button"
            onClick={onClearChat}
            title="مسح المحادثة"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Full-Screen Split Layout */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Right Presence & Interactive Tool Pointer Panel (Desktop) */}
        <aside className="hidden w-80 shrink-0 flex-col justify-between gap-4 overflow-y-auto border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:flex">
          <div className="space-y-4">
            <div className="flex flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-center">
              <AiAvatar
                size="card"
                active={loading || Boolean(playingMsgId) || listening}
                crunchMode={crunchMode}
              />
              <h3 className="mt-3 font-display text-base font-bold text-[var(--text-primary)]">
                {loading
                  ? 'أفكّر لك بسرعة...'
                  : playingMsgId
                    ? 'أتحدث معك الآن'
                    : listening
                      ? studentName
                        ? `أسمعك يا ${studentName}...`
                        : 'أسمعك الآن...'
                      : crunchMode
                        ? 'وضع الحسم والتركيز'
                        : studentName
                          ? `معاك يا ${studentName}`
                          : 'معاك في مذاكرتك'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                {crunchMode
                  ? 'لا وقت للتشتت — أخبرني بالدرس الحرج لنغلقه فوراً.'
                  : gradeLevel
                    ? `منظّم على منهجك في ${gradeLevel} وجاهز أساعدك أو أوجّهك لأي أداة.`
                    : 'منظّم على منهجك الفعلي وجاهز أساعدك أو أوجّهك لأي أداة.'}
              </p>
            </div>

            {burnout.level === 'high' && (
              <div className="rounded-xl border border-amber-500/40 bg-[var(--status-warning-soft)] p-3.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                  <Coffee className="h-4 w-4 shrink-0 text-[var(--status-warning)]" />
                  <span>مؤشر إرهاق مرتفع ({burnout.hoursToday} س اليوم)</span>
                </div>
                <button
                  type="button"
                  onClick={onInsertRestDay}
                  className="mt-2.5 w-full rounded-lg bg-[var(--status-warning)] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  أضف يوم راحة في الجدول
                </button>
              </div>
            )}

            {/* Quick Tool Jumpers */}
            <div className="space-y-1.5">
              <p className="px-1 text-xs font-semibold text-[var(--text-muted)]">
                أدوات أنصحك بها الآن
              </p>
              {TOOL_SHORTCUTS.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      onNavigate(tool.id);
                      onClose();
                    }}
                    className="flex w-full items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2.5 text-right transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-surface-hover)]"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--text-primary)]">{tool.label}</p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">{tool.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-center text-[11px] text-[var(--text-muted)]">
            اختصار الإخفاء السريع: ESC مرتين
          </p>
        </aside>

        {/* Full-Height Streaming Chat Area */}
        <section className="flex min-w-0 flex-1 flex-col">
          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
            <div className="mx-auto max-w-3xl space-y-4">
              {/* Mobile mascot header */}
              <div className="flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 lg:hidden">
                <AiAvatar
                  size="md"
                  active={loading || Boolean(playingMsgId) || listening}
                  crunchMode={crunchMode}
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                    {loading ? 'أجيبك فوراً...' : `أهلاً يا ${studentName}`}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {gradeLevel} · محادثة شاشة كاملة
                  </p>
                </div>
              </div>

              {messages.map((msg) => {
                const isPlaying = playingMsgId === msg.id;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-2xl px-5 py-4 text-[15px] leading-relaxed ${
                      msg.role === 'user'
                        ? 'mr-auto max-w-[85%] bg-[var(--accent-primary)] text-white'
                        : 'ml-auto max-w-[92%] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    }`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                          <AiAvatar size="xs" active={isPlaying} crunchMode={crunchMode} />
                          {msg.mode === 'crunch' && (
                            <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                          )}
                          <span className={msg.mode === 'crunch' ? 'text-rose-400' : ''}>
                            {msg.mode === 'crunch' ? 'توجيه عمليات' : 'مِداد'}
                          </span>
                        </div>
                        {msg.text.trim() && (
                          <button
                            type="button"
                            onClick={() => handleSpeakMsg(msg)}
                            className="flex items-center gap-1 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-surface-hover)]"
                          >
                            {isPlaying ? (
                              <>
                                <Square className="h-3 w-3 fill-current" />
                                <span>إيقاف</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3.5 w-3.5" />
                                <span>استماع</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{msg.text || (loading ? '...' : '')}</p>
                  </div>
                );
              })}

              {loading && messages[messages.length - 1]?.role !== 'assistant' && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>يكتب لك فوراً...</span>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-xl bg-[var(--status-danger-soft)] p-3.5 text-xs text-[var(--status-danger)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div ref={endRef} />
            </div>
          </div>

          {/* Quick Interactive Prompt Bar + Full-Width Input */}
          <div className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-4 sm:px-8">
            <div className="mx-auto max-w-3xl space-y-3">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={loading}
                    onClick={() => void onSendMessage(prompt)}
                    className="whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={toggleMic}
                  title={listening ? 'إيقاف الاستماع' : 'تحدث بالصوت'}
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    listening
                      ? 'bg-rose-600 text-white'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent-primary)]'
                  }`}
                >
                  {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </button>

                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    listening
                      ? 'أتحدث أو اكتب ما يدور في بالك...'
                      : crunchMode
                        ? 'اذكر الدرس الحرج أو السؤال الذي تريد حسمه فوراً...'
                        : `اكتب أو احكي لي أي شيء يا ${studentName}...`
                  }
                  className="h-12 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--accent-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">إرسال</span>
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
