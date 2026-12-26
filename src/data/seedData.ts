import { AppState } from '../types/study';
import { addDays, getTodayISO } from '../utils/scheduler';

export function buildEmptyState(): AppState {
  return {
    theme: 'dark',
    crunchMode: false,
    onboardingCompleted: false,
    settings: {
      studentName: '',
      gradeLevel: '',
      examDate: '',
      examLabel: '',
      dailyAvailableMinutes: 180,
      dailyBurnoutLimitHours: 5.5,
      workDaysPerWeek: [0, 1, 2, 3, 4, 6], // Friday off by default
      pinEnabled: false,
      preferredVoiceLang: 'ar-EG',
      preferredVoiceName: 'Charon',
    },
    subjects: [],
    schedule: [],
    errorBank: [],
    chatMessages: [],
    studyLogs: [],
    privateNotes: [],
  };
}

export function buildWelcomeMessage(studentName: string, gradeLevel?: string) {
  const cleanName = studentName.trim();
  const cleanGrade = gradeLevel?.trim();
  const gradeText = cleanGrade ? ` (${cleanGrade})` : '';
  return {
    id: 'msg_welcome',
    role: 'assistant' as const,
    text: `منوّر يا ${cleanName}${gradeText}. أنا مِداد — قول لي عادي إيه اللي شاغلك في المذاكرة أو عايز نبدأ بإيه النهارده، ولو ضفت موادك في "المواد والكتب" هظبطلك كل خططك وأسئلتك عليها مباشرة.`,
    timestamp: new Date().toISOString(),
    mode: 'companion' as const,
  };
}

export function buildSeedState(): AppState {
  const today = getTodayISO();
  const examDateObj = new Date();
  examDateObj.setDate(examDateObj.getDate() + 18);
  examDateObj.setHours(9, 0, 0, 0);
  const examDateIso = `${examDateObj.getFullYear()}-${String(examDateObj.getMonth() + 1).padStart(2, '0')}-${String(examDateObj.getDate()).padStart(2, '0')}T09:00`;

  return {
    theme: 'dark',
    crunchMode: false,
    onboardingCompleted: true,
    settings: {
      studentName: '',
      gradeLevel: '',
      examDate: examDateIso,
      examLabel: '',
      dailyAvailableMinutes: 240,
      dailyBurnoutLimitHours: 5.5,
      workDaysPerWeek: [0, 1, 2, 3, 4, 6], // Friday off by default
      pinEnabled: false,
      preferredVoiceLang: 'ar-EG',
      preferredVoiceName: 'Charon',
    },
    subjects: [
      {
        id: 'sub_en',
        name: 'اللغة الإنجليزية',
        color: '#3B82F6',
        examWeight: 'high',
        books: ['المعاصر', 'جيم (Gem)', 'كتاب المدرسة'],
        units: [
          {
            id: 'u_en_1',
            name: 'كلمات ومفردات',
            lessons: [
              {
                id: 'l_en_1',
                title: 'Unit 3: Beyond Imagination',
                estimatedMinutes: 45,
                completed: true,
                completedAt: addDays(today, -3),
                bookTasks: [
                  { id: 'bt_1', bookName: 'المعاصر', label: 'حل تمارين المفردات ص 112–118', completed: true },
                  { id: 'bt_2', bookName: 'جيم (Gem)', label: 'تدريب المترادفات والتعبيرات', completed: true },
                ],
              },
              {
                id: 'l_en_2',
                title: 'Unit 4: Taking Care of Ourselves',
                estimatedMinutes: 45,
                completed: false,
                bookTasks: [
                  { id: 'bt_3', bookName: 'المعاصر', label: 'حفظ كلمات الدرس ١ و ٢', completed: true },
                  { id: 'bt_4', bookName: 'جيم (Gem)', label: 'حل اختيار من متعدد', completed: false },
                  { id: 'bt_5', bookName: 'كتاب المدرسة', label: 'قراءة نص الاستماع', completed: false },
                ],
              },
            ],
          },
          {
            id: 'u_en_2',
            name: 'قواعد (Grammar)',
            lessons: [
              {
                id: 'l_en_3',
                title: 'أزمنة المستقبل (Future Forms)',
                estimatedMinutes: 50,
                completed: false,
                bookTasks: [
                  { id: 'bt_6', bookName: 'المعاصر', label: 'فهم القاعدة + 40 سؤال', completed: false },
                  { id: 'bt_7', bookName: 'كتاب المدرسة', label: 'مراجعة أمثلة الوحدة', completed: false },
                ],
              },
            ],
          },
          {
            id: 'u_en_3',
            name: 'مهارات (Skills)',
            lessons: [
              {
                id: 'l_en_4',
                title: 'كتابة المقال والترجمة (Essay & Translation)',
                estimatedMinutes: 40,
                completed: false,
                bookTasks: [
                  { id: 'bt_8', bookName: 'المعاصر', label: 'كتابة مقال تجريبي (180 كلمة)', completed: false },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'sub_phys',
        name: 'الفيزياء',
        color: '#14B8A6',
        examWeight: 'high',
        books: ['الامتحان', 'الوافي', 'كتاب المدرسة'],
        units: [
          {
            id: 'u_ph_1',
            name: 'الفصل الأول: التيار الكهربي',
            lessons: [
              {
                id: 'l_ph_1',
                title: 'قانون أوم وتوصيل المقاومات',
                estimatedMinutes: 60,
                completed: true,
                completedAt: addDays(today, -1),
                bookTasks: [
                  { id: 'bt_9', bookName: 'الامتحان', label: 'مسائل التوالي والتوازي (1–30)', completed: true },
                  { id: 'bt_10', bookName: 'الوافي', label: 'أسئلة التفكير العليا', completed: false },
                ],
              },
              {
                id: 'l_ph_2',
                title: 'قانونا كيرشوف (Kirchhoff)',
                estimatedMinutes: 65,
                completed: false,
                bookTasks: [
                  { id: 'bt_11', bookName: 'الامتحان', label: 'حل 15 مسألة شاملة', completed: false },
                  { id: 'bt_12', bookName: 'كتاب المدرسة', label: 'تطبيقات الأمثلة المحلولة', completed: false },
                ],
              },
            ],
          },
          {
            id: 'u_ph_2',
            name: 'الفصل الثاني: التأثير المغناطيسي',
            lessons: [
              {
                id: 'l_ph_3',
                title: 'كثافة الفيض لسلك مستقيم وملف دائري',
                estimatedMinutes: 55,
                completed: false,
                bookTasks: [
                  { id: 'bt_13', bookName: 'الامتحان', label: 'تمارين الرسم البياني', completed: false },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'sub_math',
        name: 'الرياضيات',
        color: '#22C55E',
        examWeight: 'high',
        books: ['المعاصر', 'بنك أسئلة الوزارة'],
        units: [
          {
            id: 'u_ma_1',
            name: 'التفاضل والتكامل',
            lessons: [
              {
                id: 'l_ma_1',
                title: 'مشتقات الدوال المثلثية والمعدل الزمني',
                estimatedMinutes: 60,
                completed: false,
                bookTasks: [
                  { id: 'bt_14', bookName: 'المعاصر', label: 'حل 25 مسألة معدلات زمنية', completed: false },
                  { id: 'bt_15', bookName: 'بنك أسئلة الوزارة', label: 'مراجعة نماذج العام الماضي', completed: false },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'sub_ar',
        name: 'اللغة العربية',
        color: '#F59E0B',
        examWeight: 'medium',
        books: ['الامتحان', 'الأضواء'],
        units: [
          {
            id: 'u_ar_1',
            name: 'النحو والبلاغة',
            lessons: [
              {
                id: 'l_ar_1',
                title: 'أسلوب الشرط واقتران جواب الشرط بالفاء',
                estimatedMinutes: 40,
                completed: true,
                completedAt: addDays(today, -7),
                bookTasks: [
                  { id: 'bt_16', bookName: 'الامتحان', label: 'تدريبات الوحدة كاملة', completed: true },
                  { id: 'bt_17', bookName: 'الأضواء', label: 'إعراب القطعة الشاملة', completed: true },
                ],
              },
              {
                id: 'l_ar_2',
                title: 'المصادر الصريحة والمؤول والميمي',
                estimatedMinutes: 45,
                completed: false,
                bookTasks: [
                  { id: 'bt_18', bookName: 'الامتحان', label: 'تطبيقات التمييز بين المصادر', completed: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    schedule: [
      {
        id: 'sch_over_1',
        date: addDays(today, -1),
        subjectId: 'sub_phys',
        subjectName: 'الفيزياء',
        lessonId: 'l_ph_2',
        title: 'الفصل الأول: قانونا كيرشوف (Kirchhoff)',
        durationMinutes: 65,
        type: 'lesson',
        completed: false,
      },
      {
        id: 'sch_1',
        date: today,
        subjectId: 'sub_en',
        subjectName: 'اللغة الإنجليزية',
        lessonId: 'l_en_1',
        title: 'مراجعة (٣ أيام): Unit 3: Beyond Imagination',
        durationMinutes: 20,
        type: 'review',
        reviewStage: 3,
        completed: false,
      },
      {
        id: 'sch_2',
        date: today,
        subjectId: 'sub_phys',
        subjectName: 'الفيزياء',
        lessonId: 'l_ph_1',
        title: 'مراجعة (يوم واحد): قانون أوم وتوصيل المقاومات',
        durationMinutes: 15,
        type: 'review',
        reviewStage: 1,
        completed: false,
      },
      {
        id: 'sch_3',
        date: today,
        subjectId: 'sub_en',
        subjectName: 'اللغة الإنجليزية',
        lessonId: 'l_en_2',
        title: 'كلمات ومفردات: Unit 4: Taking Care of Ourselves',
        durationMinutes: 45,
        type: 'lesson',
        completed: false,
      },
      {
        id: 'sch_4',
        date: today,
        subjectId: 'sub_ar',
        subjectName: 'اللغة العربية',
        lessonId: 'l_ar_1',
        title: 'مراجعة (٧ أيام): أسلوب الشرط واقتران جواب الشرط بالفاء',
        durationMinutes: 25,
        type: 'review',
        reviewStage: 7,
        completed: false,
      },
      {
        id: 'sch_5',
        date: addDays(today, 1),
        subjectId: 'sub_en',
        subjectName: 'اللغة الإنجليزية',
        lessonId: 'l_en_3',
        title: 'قواعد (Grammar): أزمنة المستقبل (Future Forms)',
        durationMinutes: 50,
        type: 'lesson',
        completed: false,
      },
      {
        id: 'sch_6',
        date: addDays(today, 1),
        subjectId: 'sub_math',
        subjectName: 'الرياضيات',
        lessonId: 'l_ma_1',
        title: 'التفاضل والتكامل: مشتقات الدوال المثلثية والمعدل الزمني',
        durationMinutes: 60,
        type: 'lesson',
        completed: false,
      },
      {
        id: 'sch_7',
        date: addDays(today, 2),
        subjectId: 'sub_phys',
        subjectName: 'الفيزياء',
        lessonId: 'l_ph_3',
        title: 'الفصل الثاني: كثافة الفيض لسلك مستقيم وملف دائري',
        durationMinutes: 55,
        type: 'lesson',
        completed: false,
      },
      {
        id: 'sch_8',
        date: addDays(today, 3),
        subjectId: 'sub_ar',
        subjectName: 'اللغة العربية',
        lessonId: 'l_ar_2',
        title: 'النحو والبلاغة: المصادر الصريحة والمؤول والميمي',
        durationMinutes: 45,
        type: 'lesson',
        completed: false,
      },
    ],
    errorBank: [
      {
        id: 'err_1',
        subjectName: 'الفيزياء',
        lessonTitle: 'قانون أوم وتوصيل المقاومات',
        question: 'عند غلق المفتاح في دائرة بها مقاومة مهملة متصلة على التوازي مع مصباح، ماذا يحدث لإضاءة المصباح؟',
        studentAttempt: 'تقل الإضاءة للنصف',
        correctAnswer: 'تنعدم الإضاءة (ينطفئ المصباح) لأن السلك عديم المقاومة يلغي المقاومة المتصلة معه على التوازي.',
        explanation: 'التيار يمر بالكامل عبر المسار ذي المقاومة الصفرية (Short Circuit)، فلا يمر تيار في المصباح.',
        severity: 'high',
        mastered: false,
        createdAt: addDays(today, -2),
        source: 'manual',
      },
      {
        id: 'err_2',
        subjectName: 'اللغة الإنجليزية',
        lessonTitle: 'Future Forms',
        question: 'الفرق بين (will) و (be going to) عند وجود دليل حالي ملموس مثل السحب الداكنة؟',
        studentAttempt: 'It will rain',
        correctAnswer: 'It is going to rain',
        explanation: 'نستخدم going to للتنبؤ المبني على دليل مرئي حاضر، بينما نستخدم will للقرارات السريعة والتنبؤ بدون دليل.',
        severity: 'medium',
        mastered: false,
        createdAt: addDays(today, -1),
        source: 'manual',
      },
      {
        id: 'err_3',
        subjectName: 'اللغة العربية',
        lessonTitle: 'أسلوب الشرط',
        question: 'متى يجب اقتران جواب الشرط بالفاء في الجملة الطلبية أو المسبوقة بـ (سين / سوف)؟',
        studentAttempt: 'كتابة الجواب بدون فاء وجزم الفعل بعد سوف',
        correctAnswer: 'يقترن بالفاء ويُعرب الفعل بعدها حسب موقعه (مرفوع غالباً بعد سوف) والجملة كلها في محل جزم.',
        explanation: 'البيت الجامع: اسمية طلبية وبجامد وبما ولن وقد وبالتسويف.',
        severity: 'medium',
        mastered: true,
        createdAt: addDays(today, -4),
        source: 'manual',
      },
    ],
    chatMessages: [
      {
        id: 'msg_welcome',
        role: 'assistant',
        text: 'أهلاً بك. أنا مِداد، رفيقك الشخصي للمذاكرة. أضف أو الصق منهجك الفعلي في صفحة "المواد والكتب"، وسأبني كل المراجعات والأسئلة والشرح عليه مباشرة.',
        timestamp: new Date().toISOString(),
        mode: 'companion',
      },
    ],
    studyLogs: [
      { date: addDays(today, -4), minutes: 210, sessions: 7 },
      { date: addDays(today, -3), minutes: 255, sessions: 8 },
      { date: addDays(today, -2), minutes: 180, sessions: 6 },
      { date: addDays(today, -1), minutes: 290, sessions: 9 },
      { date: today, minutes: 95, sessions: 3 },
    ],
    privateNotes: [],
  };
}
