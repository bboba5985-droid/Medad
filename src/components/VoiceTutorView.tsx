import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Loader2,
  Mic,
  MicOff,
  Play,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ErrorBankItem, Subject } from '../types/study';
import { createId, getTodayISO } from '../utils/scheduler';
import { StudioVoice, VOICE_OPTIONS, voicePlayer } from '../utils/audioPlayer';
import { AiAvatar } from './AiAvatar';

interface VoiceTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  followUpQuestion?: string;
  masteryLevel?: 'weak' | 'developing' | 'strong';
  masteryNote?: string;
  gapQuestion?: string;
  gapAnswer?: string;
}

interface VoiceTutorViewProps {
  subjects: Subject[];
  preferredLang: 'ar-EG' | 'ar-SA' | 'ar-AE';
  preferredVoice: StudioVoice;
  onChangeVoice: (voice: StudioVoice) => void;
  crunchMode: boolean;
  studentName: string;
  gradeLevel: string;
  curriculumSummary: string;
  onAddErrorItem: (item: ErrorBankItem) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function VoiceTutorView({
  subjects,
  preferredLang,
  preferredVoice,
  onChangeVoice,
  crunchMode,
  studentName,
  gradeLevel,
  curriculumSummary,
  onAddErrorItem,
}: VoiceTutorViewProps) {
  const [subject, setSubject] = useState(subjects[0]?.name || '');
  const [topic, setTopic] = useState('');
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [playingTurnId, setPlayingTurnId] = useState<string | null>(null);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      voicePlayer.stop();
    };
  }, []);

  function stopAudio() {
    voicePlayer.stop();
    setPlayingTurnId(null);
    setVoiceLoading(false);
  }

  function speakWithNaturalVoice(text: string, turnId: string) {
    if (!ttsEnabled && turnId !== 'preview') return;
    if (!text.trim()) return;
    setError('');
    setVoiceLoading(true);
    setPlayingTurnId(turnId);

    void voicePlayer.playStream({
      text,
      voice: crunchMode ? 'Fenrir' : preferredVoice,
      language: preferredLang,
      crunchMode,
      onStart: () => setVoiceLoading(false),
      onEnd: () => {
        setVoiceLoading(false);
        setPlayingTurnId(null);
      },
      onError: (msg) => {
        setError(msg);
        setVoiceLoading(false);
        setPlayingTurnId(null);
      },
    });
  }

  function startListening() {
    stopAudio();
    setError('');
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('متصفحك الحالي لا يدعم التعرف على الصوت. يمكنك كتابة شرحك في المربع أدناه.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = preferredLang;
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event) => {
      let full = '';
      for (let i = 0; i < event.results.length; i++) {
        full += event.results[i][0].transcript + ' ';
      }
      setDraftText(full.trim());
    };

    rec.onerror = (e) => {
      setListening(false);
      if (e.error === 'not-allowed') {
        setError('يرجى السماح بصلاحية الميكروفون في المتصفح للتسميع الصوتي.');
      } else {
        setError('توقف التسجيل الصوتي — يمكنك المحاولة مجدداً أو الكتابة.');
      }
    };

    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setError('تعذّر تشغيل الميكروفون.');
    }
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
  }

  async function submitExplanation(customText?: string) {
    const content = (customText ?? draftText).trim();
    if (!content) return;
    if (listening) stopListening();
    stopAudio();

    const userTurn: VoiceTurn = {
      id: createId('vt'),
      role: 'user',
      text: content,
    };
    setTurns((prev) => [...prev, userTurn]);
    setDraftText('');
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/ai/voice-tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          topic: topic || 'الدرس الحالي',
          transcript: content,
          history: turns.slice(-4).map((t) => ({ role: t.role, text: t.text })),
          crunchMode,
          dialect: preferredLang,
          studentName,
          gradeLevel,
          curriculumSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'حدث خطأ أثناء تقييم الشرح.');
        return;
      }

      const aiTurnId = createId('vt');
      const aiTurn: VoiceTurn = {
        id: aiTurnId,
        role: 'assistant',
        text: data.spokenReply || '',
        followUpQuestion: data.followUpQuestion,
        masteryLevel: data.masteryLevel,
        masteryNote: data.masteryNote,
        gapQuestion: data.hasGap ? data.gapQuestion : undefined,
        gapAnswer: data.hasGap ? data.gapAnswer : undefined,
      };
      setTurns((prev) => [...prev, aiTurn]);
      setLoading(false);

      if (ttsEnabled) {
        const spokenCombined = `${data.spokenReply || ''} ${data.followUpQuestion || ''}`.trim();
        speakWithNaturalVoice(spokenCombined, aiTurnId);
      }
    } catch {
      setError('تعذّر الاتصال بالمدرب الصوتي. حاول مرة أخرى.');
      setLoading(false);
    }
  }

  const masteryLabel = (lvl?: 'weak' | 'developing' | 'strong') =>
    lvl === 'strong' ? 'إتقان قوي' : lvl === 'developing' ? 'فهم جيد' : 'يحتاج مراجعة';

  return (
    <div className="view-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            المذاكرة والتسميع بالصوت الطبيعي
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            تم الترقية إلى صوت بشري طبيعي متدفق واستجابة فورية فائقة السرعة بدون صوت المتصفح الآلي.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {playingTurnId && (
            <button
              type="button"
              onClick={stopAudio}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--status-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>إيقاف الصوت</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (ttsEnabled) stopAudio();
              setTtsEnabled((v) => !v);
            }}
            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            {ttsEnabled ? (
              <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
            )}
            <span>{ttsEnabled ? 'الرد الصوتي مفعّل' : 'الرد الصوتي مكتوم'}</span>
          </button>
        </div>
      </div>

      {/* Topic & Natural Studio Voice Selector */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 md:grid-cols-12">
        <div className="md:col-span-3">
          <label className="mb-1 block text-xs text-[var(--text-muted)]">المادة</label>
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4">
          <label className="mb-1 block text-xs text-[var(--text-muted)]">عنوان الدرس</label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="مثال: قانونا كيرشوف، أسلوب الشرط..."
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="md:col-span-5">
          <label className="mb-1 block text-xs text-[var(--text-muted)]">نبرة صوت الذكاء الاصطناعي</label>
          <div className="flex items-center gap-2">
            <select
              value={preferredVoice}
              onChange={(e) => onChangeVoice(e.target.value as StudioVoice)}
              className="flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.desc}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                speakWithNaturalVoice(
                  crunchMode
                    ? 'جاهز يا بطل، اشرح الدرس بسرعة وبدون تردد.'
                    : 'أهلاً بك! أنا جاهز أسمع شرحك للدرس بصوت واضح وطبيعي. تفضل ابدأ.',
                  'preview'
                )
              }
              title="تجربة الصوت"
              className="flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent-primary-soft)] px-3 text-xs font-medium text-[var(--accent-primary)] hover:opacity-90"
            >
              {playingTurnId === 'preview' && voiceLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>تجربة</span>
            </button>
          </div>
        </div>
      </div>

      {/* Conversation History */}
      <div className="min-h-[260px] space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        {turns.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <AiAvatar
              size="card"
              active={loading || Boolean(playingTurnId)}
              crunchMode={crunchMode}
            />
            <p className="mt-4 font-display text-base font-bold text-[var(--text-primary)]">
              جاهز للاستماع إلى شرحك والرد فوراً
            </p>
            <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
              اضغط "ابدأ التحدث" أو اكتب شرحك، وسيُجيبك المدرب بسرعة فائقة وبصوت بشري طبيعي متدفق.
            </p>
            {!speechSupported && (
              <p className="mt-2 text-xs text-[var(--status-warning)]">
                ملاحظة: متصفحك يدعم الكتابة فقط — التعرف الصوتي يعمل بأفضل صورة على Chrome أو Edge.
              </p>
            )}
          </div>
        ) : (
          turns.map((turn) => {
            const isPlayingThis = playingTurnId === turn.id;
            return (
              <div
                key={turn.id}
                className={`rounded-xl p-4 text-sm leading-relaxed ${
                  turn.role === 'user'
                    ? 'mr-auto max-w-[85%] bg-[var(--accent-primary-soft)] text-[var(--text-primary)]'
                    : 'ml-auto max-w-[90%] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {turn.role === 'assistant' && (
                      <AiAvatar size="xs" active={isPlayingThis} crunchMode={crunchMode} />
                    )}
                    <p className="text-xs font-semibold text-[var(--text-muted)]">
                      {turn.role === 'user' ? 'شرحك' : crunchMode ? 'الممتحن الصارم' : 'مِداد'}
                      {turn.masteryLevel ? ` · ${masteryLabel(turn.masteryLevel)}` : ''}
                    </p>
                  </div>
                  {turn.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isPlayingThis) {
                          stopAudio();
                        } else {
                          speakWithNaturalVoice(
                            `${turn.text} ${turn.followUpQuestion || ''}`.trim(),
                            turn.id
                          );
                        }
                      }}
                      className="flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-surface)]"
                    >
                      {isPlayingThis ? (
                        voiceLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Square className="h-3 w-3 fill-current" />
                        )
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                      <span>{isPlayingThis ? 'إيقاف' : 'استماع'}</span>
                    </button>
                  )}
                </div>

                <p>{turn.text}</p>
                {turn.followUpQuestion && (
                  <p className="mt-2.5 rounded-lg bg-[var(--bg-surface)] px-3 py-2 font-medium text-[var(--accent-primary)]">
                    سؤال المتابعة: {turn.followUpQuestion}
                  </p>
                )}
                {turn.masteryNote && (
                  <p className="mt-2 text-xs text-[var(--text-muted)]">{turn.masteryNote}</p>
                )}
                {turn.gapQuestion && turn.gapAnswer && (
                  <button
                    type="button"
                    onClick={() =>
                      onAddErrorItem({
                        id: createId('err'),
                        subjectName: subject,
                        lessonTitle: topic,
                        question: turn.gapQuestion!,
                        correctAnswer: turn.gapAnswer!,
                        explanation: turn.masteryNote || 'نقطة تحتاج مراجعة من جلسة التسميع الصوتي.',
                        severity: 'high',
                        mastered: false,
                        createdAt: getTodayISO(),
                        source: 'voice',
                      })
                    }
                    className="mt-3 flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-surface-hover)]"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>حفظ الفجوة في بنك الأخطاء</span>
                  </button>
                )}
              </div>
            );
          })
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>جاري الرد السريع...</span>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            className={`flex items-center justify-center gap-2 whitespace-nowrap rounded-lg px-5 py-3 text-sm font-semibold text-white transition-colors ${
              listening ? 'bg-rose-600 hover:bg-rose-500' : 'bg-[var(--accent-secondary)] hover:opacity-90'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            <span>{listening ? 'إيقاف التسجيل' : 'ابدأ التحدث'}</span>
          </button>

          <input
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void submitExplanation();
              }
            }}
            placeholder={
              listening ? 'جاري تحويل صوتك لنص...' : 'النص المسموع يظهر هنا — أو اكتب شرحك مباشرة...'
            }
            className="flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />

          <button
            type="button"
            disabled={loading || !draftText.trim()}
            onClick={() => void submitExplanation()}
            className="flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>إرسال</span>
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-xs text-[var(--status-danger)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  );
}
