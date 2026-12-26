import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

// Reuse module-scope SDK clients to avoid per-request initialization overhead
let cachedAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;
let cachedKey = '';

function getClients(): { ai: GoogleGenAI; audioAi: GoogleGenAI } | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  if (!cachedAi || !cachedAudioAi || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    // TTS and transcription require apiVersion: "v1beta"
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return { ai: cachedAi, audioAi: cachedAudioAi };
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('403') || lower.includes('permission_denied')) {
    return {
      status: 403,
      message: 'تعذّر التحقق من صلاحية مفتاح Gemini API. يرجى مراجعة Settings > Secrets.',
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('api key not valid')) {
    return {
      status: 400,
      message: 'مفتاح Gemini API غير صالح. يرجى تحديثه في Settings > Secrets.',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'تم الوصول للحد الأقصى للطلبات حالياً. حاول مجدداً بعد لحظات.',
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      message: 'النموذج المطلوب غير متاح حالياً.',
    };
  }
  return {
    status: 500,
    message: 'حدث خطأ أثناء الاتصال بالمساعد الذكي. يرجى المحاولة مرة أخرى.',
  };
}

function ensureClients(res: express.Response): { ai: GoogleGenAI; audioAi: GoogleGenAI } | null {
  const clients = getClients();
  if (!clients) {
    res.status(503).json({
      error: 'مفتاح Gemini API غير مهيأ على الخادم. يرجى إضافته عبر Settings > Secrets.',
    });
    return null;
  }
  return clients;
}

const ALLOWED_VOICES = new Set(['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir']);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
});

// 1. Ultra-Fast Streaming Companion Chat (SSE) using gemini-3.5-flash-lite
app.post('/api/ai/chat-stream', async (req, res) => {
  const clients = ensureClients(res);
  if (!clients) return;

  try {
    const {
      messages,
      mode = 'companion',
      studyHoursToday = 0,
      dailyLimit = 6,
      daysToExam,
      overdueCount = 0,
      studentName = '',
      gradeLevel = '',
      curriculumSummary = '',
      language = 'ar-EG',
    } = req.body ?? {};

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'الرسائل مطلوبة.' });
      return;
    }

    const safeName = String(studentName || '').trim();
    const safeGrade = String(gradeLevel || '').trim();
    const priorTurns = messages.slice(0, -1).slice(-10);
    const latestTurn = messages[messages.length - 1];
    const hasAlreadyGreeted = priorTurns.some((m: { role?: string }) => m.role === 'assistant');

    const dialectNote =
      language === 'ar-EG'
        ? 'اتكلم بالعامية المصرية الطبيعية السلسة (أو لو الطالب كتب فصحى أو لغة تانية جاريه بنفس الأسلوب). كلامك يبقى قريب لكلام البشر الحقيقي، مش كأنك روبوت أو كتاب مدرسي.'
        : 'اتكلم بعربية طبيعية مرنة وقريبة من كلام البشر، مش جافة أو مصطنعة.';

    const curriculumContext = curriculumSummary
      ? `المواد والدروس اللي الطالب أضافها فعلياً:\n${String(curriculumSummary).slice(0, 1400)}`
      : 'الطالب لسه ما أضافش موادّه — متخترعش منهج من عندك.';

    const profileContext = [
      safeName ? `اسم الطالب (متكررهوش في كل رد): ${safeName}` : '',
      safeGrade ? `مرحلته: ${safeGrade}` : 'مرحلته غير محددة (متفترضش مرحلة أو امتحانات نصف العام).',
    ]
      .filter(Boolean)
      .join(' | ');

    const antiRepeatRule = hasAlreadyGreeted
      ? 'مهم جداً: المحادثة شغالة بالفعل — ممنوع منعاً باتاً تبدأ ردك بأي تحية (زي "أهلاً" أو "يا هلا" أو "مرحباً" أو "منوّر") وممنوع تنادي الطالب باسمه في بداية الرد. ادخل في كلامك وردك مباشرة!'
      : 'ممنوع تبدأ كل جملة باسم الطالب أو تبالغ في الترحيب — خليك طبيعي وبسيط.';

    const systemInstruction =
      mode === 'crunch'
        ? `أنت "مِداد"، مدرب مذاكرة حازم وذكي جداً في وضع الطوارئ (شخصية راجل واثق).
${profileContext}
متبقي للموعد المستهدف: ${daysToExam ?? 'غير محدد'} يوم، مهام متأخرة: ${overdueCount}.
${curriculumContext}
${antiRepeatRule}
${dialectNote}
رد فوراً في صلب الموضوع بخطوات تنفيذية مركزة وذكية بدون حشو أو مقدمات.`
        : `أنت "مِداد"، شاب ذكي وصاحب جدع وأخ أكبر فاهم يساعد الطالب في المذاكرة (شخصية ذكر طبيعية).
${profileContext}
ذاكر اليوم ${studyHoursToday}/${dailyLimit} ساعة، مهام متأخرة: ${overdueCount}.
${curriculumContext}
قواعد أساسية لأسلوبك:
- ${antiRepeatRule}
- ممنوع الكليشيهات المصطنعة أو تكرار نفس صيغة البداية في كل رد.
- ${dialectNote}
- فكّر بذكاء في كلام الطالب وافهم قصده الفعلي (لو بيسأل سؤال علمي اشرحه بمثال بسيط وذكي، لو متضايق أو تايه طمنه بعفوية واقترح خطوة صغيرة واقعية، لو بيتكلم عادي أو بيهزر رد عليه بخفة دم وذكاء بشري).
- خلي ردك مركز ومريح للقراءة (فقرة قصيرة أو نقط واضحة عند اللزوم فقط، بلا إطالة مالهاش لازمة).`;

    const historyBlock = priorTurns
      .map((m: { role?: string; text?: string }) => {
        const speaker = m.role === 'assistant' ? 'أنت (مِداد)' : 'الطالب';
        return `${speaker}: ${String(m.text ?? '').slice(0, 1000)}`;
      })
      .join('\n');

    const promptInput = historyBlock
      ? `سجل المحادثة السابقة (للسياق فقط — متكررش ردودك أو تحياتك السابقة):\n${historyBlock}\n\nآخر رسالة من الطالب الآن:\n${String(latestTurn?.text ?? '').slice(0, 2000)}\n\nرد الآن بشكل مباشر، طبيعي، وبشري:`
      : String(latestTurn?.text ?? '').slice(0, 2000);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const stream = await clients.ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: promptInput,
      generation_config: { thinking_level: 'low' },
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error('Error in /api/ai/chat-stream:', err);
    const mapped = mapGeminiError(err);
    if (!res.headersSent) {
      res.status(mapped.status).json({ error: mapped.message });
    } else {
      res.write(`data: ${JSON.stringify({ error: mapped.message })}\n\n`);
      res.end();
    }
  }
});

// Fallback unary fast chat route
app.post('/api/ai/chat', async (req, res) => {
  const clients = ensureClients(res);
  if (!clients) return;

  try {
    const {
      messages,
      mode = 'companion',
      studyHoursToday = 0,
      dailyLimit = 6,
      daysToExam,
      overdueCount = 0,
      studentName = '',
      gradeLevel = '',
      curriculumSummary = '',
    } = req.body ?? {};

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'الرسائل مطلوبة.' });
      return;
    }

    const curriculumContext = curriculumSummary
      ? `منهجه الفعلي:\n${String(curriculumSummary).slice(0, 1200)}`
      : '';

    const safeName = String(studentName || '').trim();
    const safeGrade = String(gradeLevel || '').trim();
    const priorTurns = messages.slice(0, -1).slice(-8);
    const latestTurn = messages[messages.length - 1];
    const hasAlreadyGreeted = priorTurns.some((m: { role?: string }) => m.role === 'assistant');

    const systemInstruction =
      mode === 'crunch'
        ? `أنت "مِداد"، مدرب مذاكرة ذكي وحازم (شخصية راجل). ${safeName ? `اسم الطالب (متكررهوش): ${safeName}.` : ''} ${safeGrade ? `مرحلته: ${safeGrade}.` : ''} متبقي ${daysToExam ?? 'غير محدد'} يوم، متأخر: ${overdueCount}. ${curriculumContext} ${hasAlreadyGreeted ? 'ممنوع تبدأ بتحية أو تنادي الطالب باسمه — ادخل في الموضوع فوراً.' : ''} أجب باختصار ذكي وطبيعي.`
        : `أنت "مِداد"، صديق مذاكرة شاطر وطبيعي يتكلم زي البشر (شخصية شاب ذكي). ${safeName ? `اسم الطالب (متكررهوش في كل رد): ${safeName}.` : ''} ${safeGrade ? `مرحلته: ${safeGrade}.` : ''} ذاكر ${studyHoursToday}/${dailyLimit} ساعة، متأخر: ${overdueCount}. ${curriculumContext} ${hasAlreadyGreeted ? 'ممنوع منعاً باتاً تبدأ بـ "أهلاً" أو "يا هلا" أو تنادي الطالب باسمه — رد عليه مباشرة!' : ''} اتكلم بعفوية وذكاء بدون كليشيهات أو أسلوب روبوتي.`;

    const historyBlock = priorTurns
      .map((m: { role?: string; text?: string }) => `${m.role === 'assistant' ? 'أنت (مِداد)' : 'الطالب'}: ${String(m.text ?? '').slice(0, 1000)}`)
      .join('\n');

    const interaction = await clients.ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: historyBlock
        ? `سجل المحادثة (للسياق فقط):\n${historyBlock}\n\nآخر رسالة من الطالب:\n${String(latestTurn?.text ?? '').slice(0, 2000)}`
        : String(latestTurn?.text ?? '').slice(0, 2000),
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    res.json({ reply: interaction.output_text?.trim() || 'لم يصل رد واضح.' });
  } catch (err) {
    console.error('Error in /api/ai/chat:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 2. Multimodal Image Analyzer & Answer Grader (faster with thinking_level: low)
app.post('/api/ai/analyze-image', async (req, res) => {
  const clients = ensureClients(res);
  if (!clients) return;

  try {
    const {
      imageBase64,
      mimeType = 'image/jpeg',
      task = 'grade',
      subject = '',
      lesson = '',
      crunchMode = false,
      extraNotes = '',
      studentName = '',
      gradeLevel = '',
    } = req.body ?? {};

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'يرجى رفع صورة واضحة أولاً.' });
      return;
    }

    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    const safeMime = allowedMimes.includes(mimeType) ? mimeType : 'image/jpeg';
    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

    const taskLabel =
      task === 'summarize'
        ? 'تلخيص الدرس الموجود في الصورة في نقاط مركزة'
        : task === 'questions'
          ? 'استخراج أهم الأسئلة المتوقعة مع إجاباتها المختصرة'
          : 'تصحيح حل الطالب بدقة وشرح سبب كل خطأ';

    const safeName = String(studentName || '').trim() || 'الطالب';
    const safeGrade = String(gradeLevel || '').trim();
    const gradeClause = safeGrade ? `مرحلة ${safeGrade}` : 'دراسته';
    const systemInstruction = crunchMode
      ? `أنت قائد عمليات حازم وخبير مناهج للطالب ${safeName} (${gradeClause}). حلّل الصورة بسرعة وقدم الخلاصة المركزة فقط بالعربية.`
      : `أنت معلم خبير وسريع البديهة تساعد الطالب ${safeName} في ${gradeClause}. حلّل الصورة الدراسية بدقة ووضوح بالعربية.`;

    const interaction = await clients.ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: [
        { type: 'image', mime_type: safeMime, data: cleanBase64 },
        {
          type: 'text',
          text: `المهمة: ${taskLabel}. ${subject ? `المادة: ${subject}.` : ''} ${lesson ? `الدرس: ${lesson}.` : ''} ${extraNotes ? `ملاحظة: ${extraNotes}` : ''}`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            overallFeedback: { type: 'string' },
            keyPoints: { type: 'array', items: { type: 'string' } },
            corrections: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  studentAnswer: { type: 'string' },
                  correctAnswer: { type: 'string' },
                  explanation: { type: 'string' },
                  severity: { type: 'string', enum: ['high', 'medium', 'low'] },
                },
                required: ['question', 'correctAnswer', 'explanation', 'severity'],
              },
            },
            studyAction: { type: 'string' },
          },
          required: ['title', 'overallFeedback', 'keyPoints', 'corrections', 'studyAction'],
        },
      },
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    res.json(JSON.parse(interaction.output_text?.trim() || '{}'));
  } catch (err) {
    console.error('Error in /api/ai/analyze-image:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 3. Ultra-Fast Voice Recitation Tutor (gemini-3.5-flash-lite, minimal thinking)
app.post('/api/ai/voice-tutor', async (req, res) => {
  const clients = ensureClients(res);
  if (!clients) return;

  try {
    const {
      topic = '',
      subject = '',
      transcript = '',
      history = [],
      crunchMode = false,
      dialect = 'ar-EG',
      studentName = '',
      gradeLevel = '',
      curriculumSummary = '',
    } = req.body ?? {};

    if (!transcript.trim()) {
      res.status(400).json({ error: 'لم يصل نص مسموع من الطالب.' });
      return;
    }

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-4)
          .map((h: { role?: string; text?: string }) => `${h.role === 'assistant' ? 'المعلم' : studentName}: ${h.text}`)
          .join('\n')
      : '';

    const styleNote =
      dialect === 'ar-EG'
        ? 'تحدث بالعامية المصرية الراقية المبسطة أو عربية قريبة وسلسة مناسبة للسمع.'
        : 'تحدث بالعربية السلسة الواضحة والطبيعية المناسبة للسمع.';

    const safeName = String(studentName || '').trim();
    const safeGrade = String(gradeLevel || '').trim();
    const hasAlreadyReplied = Array.isArray(history) && history.some((h: { role?: string }) => h.role === 'assistant');
    const gradeClause = safeGrade ? `مرحلته: ${safeGrade}` : 'مرحلته غير محددة';
    const antiRepeat = hasAlreadyReplied
      ? 'ممنوع منعاً باتاً تبدأ بتحية (أهلاً/يا هلا/مرحباً) أو تكرر اسم الطالب — علّق مباشرة على كلامه!'
      : 'ادخل في التعليق على شرح الطالب مباشرة بدون مقدمات محفوظة أو مبالغة في ذكر اسمه.';
    const systemInstruction = crunchMode
      ? `أنت ممتحن وموجه ذكي وحازم (شخصية رجل) في وضع الإنقاذ. ${safeName ? `اسم الطالب (لا تكرره): ${safeName}.` : ''} (${gradeClause}). ${curriculumSummary ? `منهجه: ${String(curriculumSummary).slice(0, 600)}.` : ''} ${styleNote} ${antiRepeat} رد بصوت طبيعي حازم (جملة ذكية قصيرة تقيّم الفكرة) ثم اسأل سؤال اختبار دقيق يختبر الفهم. بدون ماركداون أو إيموجي.`
      : `أنت معلم شاب ذكي وصديق طبيعي يتكلم زي البشر (شخصية رجل). ${safeName ? `اسم الطالب (لا تكرره): ${safeName}.` : ''} (${gradeClause}). ${curriculumSummary ? `منهجه: ${String(curriculumSummary).slice(0, 600)}.` : ''} ${styleNote} ${antiRepeat} علّق بعفوية وذكاء بشري حقيقي على كلام الطالب (لو صح وضح ليه صح أو زوّد لمسة ذكية، لو ناقص صحّحه بلطف)، وبعدها اسأل سؤال متابعة ذكي. بدون ماركداون أو إيموجي.`;

    const interaction = await clients.ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: `المادة: ${subject || 'عام'} | الدرس: ${topic || 'غير محدد'}
${recentHistory ? `سياق الكلام السابق:\n${recentHistory}\n\n` : ''}كلام الطالب الآن: ${transcript}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            spokenReply: { type: 'string' },
            followUpQuestion: { type: 'string' },
            masteryLevel: { type: 'string', enum: ['weak', 'developing', 'strong'] },
            masteryNote: { type: 'string' },
            hasGap: { type: 'boolean' },
            gapQuestion: { type: 'string' },
            gapAnswer: { type: 'string' },
          },
          required: ['spokenReply', 'followUpQuestion', 'masteryLevel', 'masteryNote', 'hasGap'],
        },
      },
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    res.json(JSON.parse(interaction.output_text?.trim() || '{}'));
  } catch (err) {
    console.error('Error in /api/ai/voice-tutor:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 4. Natural High-Quality Streaming TTS via Gemini 3.8 Flash Lite TTS (Raw 24kHz 16-bit LE PCM)
app.post('/api/ai/tts-stream', async (req, res) => {
  const clients = ensureClients(res);
  if (!clients) return;

  try {
    const {
      text = '',
      voice = 'Charon',
      crunchMode = false,
      language = 'ar-EG',
    } = req.body ?? {};

    const cleanText = String(text).replace(/[*#_`~>]/g, '').trim().slice(0, 1200);
    if (!cleanText) {
      res.status(400).json({ error: 'النص فارغ.' });
      return;
    }

    const safeVoice = ALLOWED_VOICES.has(voice) ? voice : crunchMode ? 'Fenrir' : 'Charon';
    const isMaleVoice = safeVoice === 'Charon' || safeVoice === 'Fenrir' || safeVoice === 'Puck';
    const style = crunchMode
      ? `Deep, firm, confident, clear ${isMaleVoice ? 'adult male ' : ''}Arabic coach speaking naturally at a brisk human pace`
      : isMaleVoice
        ? 'Speak in a deep, natural, relaxed adult male voice with everyday human pacing, subtle warmth, and authentic Arabic pronunciation like a smart friendly guy. Never sound high-pitched, feminine, or robotic.'
        : 'Warm, natural, expressive, human-like Arabic tutor speaking smoothly and clearly without robotic tone';

    const stream = await clients.audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: cleanText,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language,
            voice: safeVoice,
          },
        ],
      },
      stream: true,
      store: false,
    });

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-Audio-Sample-Rate', '24000');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'audio' && event.delta.data) {
        res.write(Buffer.from(event.delta.data, 'base64'));
      }
    }
    res.end();
  } catch (err) {
    console.error('Error in /api/ai/tts-stream:', err);
    const mapped = mapGeminiError(err);
    if (!res.headersSent) {
      res.status(mapped.status).json({ error: mapped.message });
    } else {
      res.end();
    }
  }
});

// 5. Fast Pomodoro Encouragement Message
app.post('/api/ai/pomodoro-message', async (req, res) => {
  const clients = ensureClients(res);
  if (!clients) return;

  try {
    const { phase = 'break', taskTitle = '', crunchMode = false, sessionsDone = 1 } = req.body ?? {};
    const prompt = crunchMode
      ? `أنهى الطالب جلسة (${phase}) على "${taskTitle || 'المذاكرة'}" (الجلسة ${sessionsDone}). أمر تنفيذي حازم في سطر واحد.`
      : `أنهى الطالب جلسة (${phase}) على "${taskTitle || 'المذاكرة'}" (الجلسة ${sessionsDone}). رسالة تشجيعية دافئة في سطر واحد.`;

    const interaction = await clients.ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    res.json({ message: interaction.output_text?.trim() || 'أحسنت! استمر بخطوات ثابتة.' });
  } catch (err) {
    console.error('Error in /api/ai/pomodoro-message:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Medad server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
