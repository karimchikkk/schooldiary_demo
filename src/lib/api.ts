// Демо-версия API: данные берутся из локального снимка mock-data.json,
// без обращения к бэкенду. Запросы не-GET (сохранение) в демо не работают.
import mockData from './mock-data.json';

const MOCK = mockData as any;

/** Небольшая задержка, чтобы интерфейс вёл себя как с настоящим сервером. */
const DEMO_DELAY_MS = 60;

/**
 * Отвечает на GET-запросы данными из снимка.
 * Возвращает null для логина (им обрабатывается отдельно) и undefined,
 * если такого пути в снимке нет.
 */
function mockGet(path: string, q: URLSearchParams): any {
    if (path === '/api/Auth/login' || path === '/api/Users/login') {
        return null; // обрабатывается отдельно в demoAuth
    }

    // --- Оценки ---
    if (path.startsWith('/api/Grades/user/')) {
        const id = Number(path.split('/').pop());
        return id === 25
            ? (MOCK.student?.grades ?? MOCK.parent?.grades25 ?? [])
            : [];
    }

    // --- Расписание ---
    if (path.startsWith('/api/Schedules/by-class/')) {
        return MOCK.student?.scheduleClass55 ?? [];
    }
    if (path.startsWith('/api/Schedules/by-teacher/')) {
        return MOCK.teacher?.schedule ?? [];
    }
    if (path.startsWith('/api/Schedules/')) {
        // by name — для админа
        return MOCK.student?.scheduleClass55 ?? [];
    }

    // --- Домашние задания ---
    if (path.startsWith('/api/Homeworks/by-class/')) {
        return MOCK.student?.homeworks55 ?? MOCK.parent?.homeworks55 ?? [];
    }

    // --- Справочники ---
    if (path === '/api/Subjects/all') return MOCK.subjects ?? [];
    if (path === '/api/Classes/all') return MOCK.classes ?? [];
    if (path === '/api/Users/students') return MOCK.students ?? [];
    if (path === '/api/Users/teachers') return MOCK.teachers ?? [];
    if (path === '/api/Institutions/public' || path === '/api/Institutions/all') {
        return MOCK.institutions ?? [];
    }

    // --- Учебный год ---
    if (path === '/api/AcademicYears/current') return MOCK.academicYear;
    if (path === '/api/AcademicYears/all') return MOCK.academicYear ? [MOCK.academicYear] : [];
    if (path.startsWith('/api/AcademicYears/')) return MOCK.academicYear;

    // --- Предметы учителя ---
    if (path.startsWith('/api/Teachers/') && path.endsWith('/subjects')) {
        return MOCK.teacher?.subjects ?? [];
    }

    // --- Журнал ---
    if (path.startsWith('/api/Journal/')) {
        // /api/Journal/class/{classId}/subject/{subjectId}
        const parts = path.split('/');
        const cls = parts[4];
        const sub = parts[6];
        return MOCK.teacher?.journal?.[`${cls}_${sub}`] ?? [];
    }

    // --- Итоговые оценки (четвертные/годовые) ---
    if (path.startsWith('/api/FinalGrades/user/')) {
        const id = Number(path.split('/').pop());
        if (id === 25) {
            return MOCK.student?.finalGrades
                ?? MOCK.parent?.finalGrades25
                ?? MOCK.parent?.finalGrades
                ?? [];
        }
        return [];
    }
    if (path.startsWith('/api/FinalGrades/board/class/')) {
        const parts = path.split('/');
        const cls = parts[5];
        const sub = parts[7];
        return MOCK.teacher?.finalsBoard?.[`${cls}_${sub}`] ?? [];
    }

    // --- Аналитика ---
    if (path === '/api/Analytics/at-risk') {
        return MOCK.student?.atRisk ?? MOCK.parent?.atRisk ?? MOCK.teacher?.atRisk ?? [];
    }
    if (path.startsWith('/api/Analytics/class/')) {
        return MOCK.teacher?.classOverview55 ?? MOCK.teacher?.classOverview55 ?? {};
    }
    if (path === '/api/Analytics/forecast') {
        return q.get('userId') ? (MOCK.parent?.forecast25 ?? []) : (MOCK.student?.forecast ?? []);
    }
    if (path === '/api/Analytics/stats') {
        return MOCK.admin?.stats ?? {
            totalGrades: 0, totalGradesWithoutAbsences: 0, absences: 0,
            totalStudents: 0, totalTeachers: 0, totalParents: 0,
            totalClasses: 0, totalSubjects: 0, averageGrade: 0,
        };
    }

    // --- ИИ ---
    if (path === '/api/Ai/analysis') {
        return MOCK.student?.aiAnalysis ?? { content: '', isStub: true, fromCache: false, aiEnabled: true };
    }
    if (path === '/api/Ai/greeting') {
        return MOCK.student?.aiGreeting ?? { content: '', isStub: true, fromCache: false, aiEnabled: true };
    }
    if (path === '/api/Ai/parent-advice') {
        return MOCK.parent?.aiAdvice ?? { content: '', isStub: true, fromCache: false, aiEnabled: true };
    }
    if (path === '/api/Ai/parent-greeting') {
        return MOCK.parent?.aiGreeting ?? { content: '', isStub: true, fromCache: false, aiEnabled: true };
    }
    if (path === '/api/Ai/status') {
        return { enabled: true, model: 'demo', mode: 'demo' };
    }

    // --- Родитель ---
    if (path === '/api/Parent/children') {
        return MOCK.parent?.children ?? MOCK.admin?.links ?? [];
    }
    if (path === '/api/Parent/all') {
        return MOCK.admin?.parents ?? [];
    }

    return undefined;
}

/**
 * Демо-перехват fetch: отдаёт CSV для экспорта (иначе это единственный
 * реальный запрос, который улетел бы на бэкенд).
 */
if (typeof window !== 'undefined' && !(window as any).__demoFetchPatched) {
    (window as any).__demoFetchPatched = true;
    const realFetch = window.fetch.bind(window);
    window.fetch = async (input: any, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : (input?.url ?? '');
        if (url.includes('/api/Analytics/export')) {
            const grades = MOCK.student?.grades ?? MOCK.parent?.grades25 ?? [];
            const rows = ['Дата;Предмет;Оценка;Пропуск;Комментарий'];
            for (const g of grades) {
                rows.push([
                    new Date(g.date).toLocaleDateString('ru-RU'),
                    g.subjectName ?? '',
                    g.isAbsent ? 'Н' : g.value,
                    g.isAbsent ? 'да' : '',
                    g.comment ?? '',
                ].join(';'));
            }
            const csv = '\uFEFF' + rows.join('\n');
            return new Response(csv, {
                status: 200,
                headers: {
                    'Content-Type': 'text/csv; charset=utf-8',
                    'Content-Disposition': 'attachment; filename="оценки.csv"',
                },
            });
        }
        return realFetch(input, init);
    };
}

async function request<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    // В демо «сохраняющие» запросы не поддерживаются — сразу отказ.
    if ((options.method || 'GET').toUpperCase() !== 'GET') {
        // Логин обрабатывается отдельно (см. api.auth.login), сюда не попадает.
        throw new Error('Демо-версия: сохранение недоступно');
    }

    const [cleanPath, query = ''] = path.split('?');
    const q = new URLSearchParams(query);
    const data = mockGet(cleanPath, q);

    if (data === undefined) {
        console.warn('DEMO: нет данных для', path);
        return [] as T;
    }

    await new Promise(resolve => setTimeout(resolve, DEMO_DELAY_MS));
    return data as T;
}

export interface LoginPayload {
    accessCode: string;
    fullName: string;
}

export interface LoginResponse {
    token?: string;
    userId?: number;
    id?: number;
    role?: number;       // 0 = student, 1 = teacher, 2 = admin, 3 = parent
    fullName?: string;
    name?: string;
    classId?: number;
    className?: string;
    institutionId?: number;
    expiresAt?: string;
}

/** Р В Р ВµР В±РЎвЂР Р…Р С•Р С”, Р С—РЎР‚Р С‘Р Р†РЎРЏР В·Р В°Р Р…Р Р…РЎвЂ№Р в„– Р С” РЎР‚Р С•Р Т‘Р С‘РЎвЂљР ВµР В»РЎР‹. */
export interface Child {
    studentId: number;
    fullName: string;
    classId?: number;
    className?: string;
}

export interface Grade {
    id: number;
    userId: number;
    subjectId: number;
    subjectName: string;
    value: number;
    comment?: string;
    isAbsent: boolean;
    date: string;
}

/** Р ВРЎвЂљР С•Р С–Р С•Р Р†Р В°РЎРЏ Р С•РЎвЂ Р ВµР Р…Р С”Р В°: РЎвЂЎР ВµРЎвЂљР Р†Р ВµРЎР‚РЎвЂљР Р…Р В°РЎРЏ (kind='Quarter', quarter=1..4) Р С‘Р В»Р С‘ Р С–Р С•Р Т‘Р С•Р Р†Р В°РЎРЏ (kind='Annual'). */
export interface FinalGrade {
    id: number;
    userId?: number;
    subjectId: number;
    subjectName?: string;
    kind: 'Quarter' | 'Annual';
    quarter: number;
    value: number;
    comment?: string;
}

/** Р ВРЎвЂљР С•Р С–Р С•Р Р†РЎвЂ№Р Вµ Р С•РЎвЂ Р ВµР Р…Р С”Р С‘ Р С•Р Т‘Р Р…Р С•Р С–Р С• РЎС“РЎвЂЎР ВµР Р…Р С‘Р С”Р В° Р С—Р С• Р С—РЎР‚Р ВµР Т‘Р СР ВµРЎвЂљРЎС“ (Р Т‘Р В»РЎРЏ Р В¶РЎС“РЎР‚Р Р…Р В°Р В»Р В° РЎС“РЎвЂЎР С‘РЎвЂљР ВµР В»РЎРЏ). */
export interface StudentFinals {
    studentId: number;
    studentName: string;
    finals: FinalGrade[];
}

export interface Schedule {
    id: number;
    className: string;
    classId?: number;
    dayOfWeek: number;
    lessonNumber: number;
    subjectName: string;
    teacherName?: string;
    startTime?: string;
    endTime?: string;
    homeWork?: string;
    teacherComment?: string;
}
export interface Homework {
    id: number;
    classId: number;
    subjectName: string;
    homeWork: string;
    teacherComment: string;
    description: string;
    date: string;        // ISO date string
}
export interface Subject {
    id: number;
    name: string;
}

export interface ClassItem {
    id: number;
    name: string;
}

export interface User {
    id: number;
    fullName: string;
    role: number;
    classId?: number;
    className?: string;
}

export interface JournalEntry {
    studentId: number;
    studentName: string;
    grades: Grade[];
}

// --- Р Р€РЎвЂЎР ВµР В±Р Р…РЎвЂ№Р в„– Р С–Р С•Р Т‘ Р С‘ Р С—Р ВµРЎР‚Р С‘Р С•Р Т‘РЎвЂ№ ---

export type PeriodKind = 'Quarter' | 'Holiday';

export interface AcademicPeriod {
    id: number;
    kind: PeriodKind;
    name: string;
    order: number;
    startDate: string;   // "2025-09-01"
    endDate: string;     // "2025-11-01"
}

export interface AcademicYear {
    id: number;
    startYear: number;
    endYear: number;
    displayName: string; // "2025/2026"
    startDate: string;
    endDate: string;
    isCurrent: boolean;
    periods: AcademicPeriod[];
}

export interface Institution {
    id: number;
    name: string;
    city?: string;
}

/** Р С›РЎвЂљР Р†Р ВµРЎвЂљ Р ВР В: Р С–Р С•РЎвЂљР С•Р Р†РЎвЂ№Р в„– РЎвЂљР ВµР С”РЎРѓРЎвЂљ Р С‘ РЎРѓР В»РЎС“Р В¶Р ВµР В±Р Р…РЎвЂ№Р Вµ РЎвЂћР В»Р В°Р С–Р С‘. */
export interface AiText {
    content: string;
    /** Р СћР ВµР С”РЎРѓРЎвЂљ РЎРѓР С•Р В±РЎР‚Р В°Р Р… РЎв‚¬Р В°Р В±Р В»Р С•Р Р…Р С•Р С, Р С”Р В»РЎР‹РЎвЂЎ OpenRouter Р Р…Р Вµ Р С—Р С•Р Т‘Р С”Р В»РЎР‹РЎвЂЎРЎвЂР Р…. */
    isStub: boolean;
    /** Р вЂ™Р В·РЎРЏРЎвЂљ Р С‘Р В· Р С”РЎРЊРЎв‚¬Р В°, Р СР С•Р Т‘Р ВµР В»РЎРЉ Р Р…Р Вµ Р Р†РЎвЂ№Р В·РЎвЂ№Р Р†Р В°Р В»Р В°РЎРѓРЎРЉ. */
    fromCache: boolean;
    model?: string;
    aiEnabled: boolean;
}

/** Р СџРЎР‚Р С•РЎРѓР В°Р Т‘Р С”Р В° Р С—Р С• Р С—РЎР‚Р ВµР Т‘Р СР ВµРЎвЂљРЎС“ Р С•РЎвЂљ РЎвЂЎР ВµРЎвЂљР Р†Р ВµРЎР‚РЎвЂљР С‘ Р С” РЎвЂЎР ВµРЎвЂљР Р†Р ВµРЎР‚РЎвЂљР С‘. */
export interface SubjectDrop {
    subject: string;
    previousAverage: number;
    currentAverage: number;
    delta: number;
}

/** Р Р€РЎвЂЎР ВµР Р…Р С‘Р С”, Р С”Р С•РЎвЂљР С•РЎР‚Р С•Р СРЎС“ Р Р…РЎС“Р В¶Р Р…Р С• Р Р†Р Р…Р С‘Р СР В°Р Р…Р С‘Р Вµ. */
export interface AtRiskStudent {
    userId: number;
    fullName: string;
    className?: string;
    average: number;
    gradeCount: number;
    absences: number;
    /** low_average | dropping | many_absences */
    reasons: string[];
    drops: SubjectDrop[];
    /** 1 РІР‚вЂќ Р С”РЎР‚Р С‘РЎвЂљР С‘РЎвЂЎР Р…Р С•, 2 РІР‚вЂќ Р Р†Р Р…Р С‘Р СР В°Р Р…Р С‘Р Вµ, 3 РІР‚вЂќ РЎРѓР В»Р ВµР Т‘Р С‘РЎвЂљРЎРЉ. */
    severity: number;
}

export interface ClassSubjectStat {
    name: string;
    average: number;
    count: number;
    absences: number;
}

export interface ClassOverview {
    classId: number;
    className: string;
    studentCount: number;
    average: number;
    totalGrades: number;
    absences: number;
    atRiskCount: number;
    subjects: ClassSubjectStat[];
    atRisk: AtRiskStudent[];
    summary: {
        content: string;
        isStub: boolean;
        fromCache: boolean;
        model?: string;
    };
}

/** Р СџРЎР‚Р С•Р С–Р Р…Р С•Р В· Р С•РЎвЂ Р ВµР Р…Р С”Р С‘ Р В·Р В° РЎвЂЎР ВµРЎвЂљР Р†Р ВµРЎР‚РЎвЂљРЎРЉ Р С—Р С• Р С—РЎР‚Р ВµР Т‘Р СР ВµРЎвЂљРЎС“. */
export interface GradeForecast {
    subject: string;
    currentAverage: number;
    gradeCount: number;
    forecastGrade: number;
    toNextGrade?: number;
    toNextHint?: string;
    trend?: number;
}

/** Р РЋР Р†Р С•Р Т‘Р Р…РЎвЂ№Р Вµ РЎРѓРЎвЂЎРЎвЂРЎвЂљРЎвЂЎР С‘Р С”Р С‘ Р Т‘Р В»РЎРЏ Р С—Р В°Р Р…Р ВµР В»Р С‘ Р В°Р Т‘Р СР С‘Р Р…Р С‘РЎРѓРЎвЂљРЎР‚Р В°РЎвЂљР С•РЎР‚Р В°. */
export interface AdminStats {
    totalGrades: number;
    totalGradesWithoutAbsences: number;
    absences: number;
    totalStudents: number;
    totalTeachers: number;
    totalParents: number;
    totalClasses: number;
    totalSubjects: number;
    averageGrade: number;
}

// --- API Р СљР ВµРЎвЂљР С•Р Т‘РЎвЂ№ ---

export const api = {
    auth: {
        /** Демо-вход: ищем пользователя по ФИО в снимке, пароль не проверяем. */
        login: async (payload: LoginPayload) => {
            const entry = Object.entries(MOCK.logins ?? {})
                .map(([, v]) => v as LoginResponse)
                .find(v => v.fullName === payload.fullName);

            const data: LoginResponse = entry ?? {
                token: 'demo-token',
                userId: 25,
                role: 0,
                fullName: payload.fullName,
                classId: 55,
                className: '11Б',
                institutionId: 1,
            };

            if (data.token) {
                localStorage.setItem('token', data.token);
            }

            localStorage.setItem(
                'auth_user',
                JSON.stringify({
                    userId: data.userId ?? data.id,
                    token: data.token,
                    fullName: data.fullName ?? data.name,
                    role: data.role,
                    classId: data.classId,
                    className: data.className,
                    institutionId: data.institutionId,
                })
            );

            return data;
        },
    },
    grades: {
        getByUser: (userId: number) =>
            request<Grade[]>('/api/Grades/user/' + userId),

        add: (payload: {
            userId: number;
            subjectId: number;
            value: number;
            comment?: string;
            isAbsent: boolean;
            date: string;
        }) =>
            request<Grade>('/api/Grades/add', {
                method: 'POST',
                body: JSON.stringify(payload),
            }),

        update: (gradeId: number, payload: {
            userId: number;
            subjectId: number;
            value: number;
            comment?: string;
            isAbsent: boolean;
            date: string;
        }) =>
            request<Grade>('/api/Grades/' + gradeId, {
                method: 'PUT',
                body: JSON.stringify({ ...payload, id: gradeId }),
            }),

        delete: (gradeId: number) =>
            request<void>('/api/Grades/' + gradeId, {
                method: 'DELETE'
            }),
    },

    /** Р ВРЎвЂљР С•Р С–Р С•Р Р†РЎвЂ№Р Вµ Р С•РЎвЂ Р ВµР Р…Р С”Р С‘: РЎвЂЎР ВµРЎвЂљР Р†Р ВµРЎР‚РЎвЂљР Р…РЎвЂ№Р Вµ Р С‘ Р С–Р С•Р Т‘Р С•Р Р†РЎвЂ№Р Вµ. */
    finalGrades: {
        /** Р вЂ™РЎРѓР Вµ Р С‘РЎвЂљР С•Р С–Р С•Р Р†РЎвЂ№Р Вµ РЎС“РЎвЂЎР ВµР Р…Р С‘Р С”Р В°. */
        getByUser: (userId: number) =>
            request<FinalGrade[]>('/api/FinalGrades/user/' + userId),

        /** Р ВРЎвЂљР С•Р С–Р С•Р Р†РЎвЂ№Р Вµ Р С”Р В»Р В°РЎРѓРЎРѓР В° Р С—Р С• Р С—РЎР‚Р ВµР Т‘Р СР ВµРЎвЂљРЎС“ (Р Т‘Р В»РЎРЏ Р В¶РЎС“РЎР‚Р Р…Р В°Р В»Р В° РЎС“РЎвЂЎР С‘РЎвЂљР ВµР В»РЎРЏ). */
        getBoard: (classId: number, subjectId: number) =>
            request<StudentFinals[]>(
                `/api/FinalGrades/board/class/${classId}/subject/${subjectId}`
            ),

        /** Р вЂ™РЎвЂ№РЎРѓРЎвЂљР В°Р Р†Р С‘РЎвЂљРЎРЉ/Р С‘Р В·Р СР ВµР Р…Р С‘РЎвЂљРЎРЉ Р С‘РЎвЂљР С•Р С–Р С•Р Р†РЎС“РЎР‹. */
        set: (payload: {
            userId: number;
            subjectId: number;
            kind: 'Quarter' | 'Annual';
            quarter: number;
            value: number;
            comment?: string;
        }) =>
            request<{ userId: number; subjectId: number; kind: string; quarter: number; value: number }>(
                '/api/FinalGrades/set',
                { method: 'POST', body: JSON.stringify(payload) }
            ),

        /** Р Р€Р Т‘Р В°Р В»Р С‘РЎвЂљРЎРЉ Р С‘РЎвЂљР С•Р С–Р С•Р Р†РЎС“РЎР‹. */
        remove: (userId: number, subjectId: number, kind: 'Quarter' | 'Annual', quarter: number) =>
            request<void>(
                `/api/FinalGrades/user/${userId}/subject/${subjectId}/kind/${kind}/quarter/${quarter}`,
                { method: 'DELETE' }
            ),
    },

    schedule: {
        getByClass: (classId: number) =>
            request<Schedule[]>('/api/Schedule/class/' + classId),
        upsert: (payload: Partial<Schedule>) =>
            request<Schedule>('/api/Schedule/upsert', {
                method: 'POST',
                body: JSON.stringify(payload),
            }),

        updateHomeWork: (scheduleId: number, homeWork: string, comment?: string) =>
            request<void>(`/api/Schedules/${scheduleId}/homework`, {
                method: 'PATCH',
                body: JSON.stringify({ homeWork, comment }),
            }),
    },
    homeworks: {
        // GET api/Homeworks/by-class/{classId}?start=...&end=...
        getByClassAndPeriod: async (classId: number, start: string, end: string) => {
            const qs = new URLSearchParams({ start, end });
            return request<Homework[]>(`/api/Homeworks/by-class/${classId}?${qs}`);
        },
        // POST api/Homeworks (РЎРѓР С•Р В·Р Т‘Р В°РЎвЂРЎвЂљ Р С‘Р В»Р С‘ Р С•Р В±Р Р…Р С•Р Р†Р В»РЎРЏР ВµРЎвЂљ)
        createOrUpdate: async (data: {
            classId: number;
            subjectName: string;
            date: string;
            homeWork: string;
            teacherComment?: string;
            description?: string;
        }) => {
            return request<Homework>('/api/Homeworks', {
                method: 'POST',
                body: JSON.stringify({ ...data, description: data.description || '' }),
            });
        },
    },
    subjects: {
        all: () => request<Subject[]>('/api/Subjects/all'),

        create: (name: string) =>
            request<Subject>('/api/Subjects/create', {
                method: 'POST',
                body: JSON.stringify({ name }),
            }),

        getById: (id: number) => request<Subject>(`/api/Subjects/${id}`),
    },

    classes: {
        all: () => request<ClassItem[]>('/api/Classes/all'),
        create: (name: string) =>
            request<ClassItem>('/api/Classes/create?name=' + encodeURIComponent(name), {
                method: 'POST',
            }),
    },

    users: {
        students: () => request<User[]>('/api/Users/students'),
        teachers: () => request<User[]>('/api/Users/teachers'),
        register: (params: {
            fullName: string;
            accessCode: string;
            role: number;
            classId?: number;
        }) => {
            const qs = new URLSearchParams({
                fullName: params.fullName,
                accessCode: params.accessCode,
                role: String(params.role),
                ...(params.classId !== undefined ? { classId: String(params.classId) } : {}),
            });
            return request<User>(`/api/Users/register?${qs}`, { method: 'POST' });
        },
    },

    journal: {
        get: (classId: number, subjectId: number) =>
            request<JournalEntry[]>('/api/Journal/class/' + classId + '/subject/' + subjectId),
    },

    teachers: {
        subjects: (teacherId: number) =>
            request<Subject[]>('/api/Teachers/' + teacherId + '/subjects'),

        assign: (teacherId: number, subjectId: number) =>
            request<void>(
                '/api/Teachers/assign?teacherId=' + teacherId + '&subjectId=' + subjectId,
                { method: 'POST' }
            ),
    },

    schedules: {
        getByClass: async (className: string) => {
            return request<Schedule[]>(`/api/Schedules/${encodeURIComponent(className)}`);
        },
        getByTeacher: async (teacherName: string) => {
            return request<Schedule[]>(`/api/Schedules/by-teacher/${encodeURIComponent(teacherName)}`);
        },
        getByClassId: async (classId: number) => {
            return request<Schedule[]>(`/api/Schedules/by-class/${classId}`);
        },
        create: async (data: Partial<Schedule>) => {
            return request<Schedule>('/api/Schedules', {
                method: 'POST',
                body: JSON.stringify(data)
            });
        },
        delete: async (id: number) => {
            return request(`/api/Schedules/${id}`, { method: 'DELETE' });
        }
    },

    // --- Р Р€РЎвЂЎР ВµР В±Р Р…РЎвЂ№Р в„– Р С–Р С•Р Т‘ Р С‘ Р С—Р ВµРЎР‚Р С‘Р С•Р Т‘РЎвЂ№ (РЎвЂЎР ВµРЎвЂљР Р†Р ВµРЎР‚РЎвЂљР С‘, Р С”Р В°Р Р…Р С‘Р С”РЎС“Р В»РЎвЂ№) ---
    academicYears: {
        /** Р СћР ВµР С”РЎС“РЎвЂ°Р С‘Р в„– РЎС“РЎвЂЎР ВµР В±Р Р…РЎвЂ№Р в„– Р С–Р С•Р Т‘ РЎРѓ РЎвЂЎР ВµРЎвЂљР Р†Р ВµРЎР‚РЎвЂљРЎРЏР СР С‘ Р С‘ Р С”Р В°Р Р…Р С‘Р С”РЎС“Р В»Р В°Р СР С‘. */
        current: () => request<AcademicYear>('/api/AcademicYears/current'),

        all: () => request<AcademicYear[]>('/api/AcademicYears/all'),

        byId: (id: number) => request<AcademicYear>(`/api/AcademicYears/${id}`),

        create: (payload: {
            startYear: number;
            endYear: number;
            startDate: string;
            endDate: string;
            makeCurrent?: boolean;
        }) => request<AcademicYear>('/api/AcademicYears/create', {
            method: 'POST',
            body: JSON.stringify(payload),
        }),

        setCurrent: (id: number) =>
            request<AcademicYear>(`/api/AcademicYears/${id}/set-current`, { method: 'POST' }),

        /** Р СџР С•Р В»Р Р…Р В°РЎРЏ Р В·Р В°Р СР ВµР Р…Р В° Р С—Р ВµРЎР‚Р С‘Р С•Р Т‘Р С•Р Р† Р С–Р С•Р Т‘Р В° РІР‚вЂќ Р С•Р Т‘Р Р…Р С•Р в„– РЎвЂћР С•РЎР‚Р СР С•Р в„– Р С‘Р В· Р В°Р Т‘Р СР С‘Р Р…Р С”Р С‘. */
        replacePeriods: (id: number, periods: Array<{
            kind: PeriodKind;
            name: string;
            order: number;
            startDate: string;
            endDate: string;
        }>) => request<AcademicYear>(`/api/AcademicYears/${id}/periods`, {
            method: 'PUT',
            body: JSON.stringify(periods),
        }),
    },

    // --- Р Р€РЎвЂЎРЎР‚Р ВµР В¶Р Т‘Р ВµР Р…Р С‘РЎРЏ ---
    institutions: {
        /** Р СџРЎС“Р В±Р В»Р С‘РЎвЂЎР Р…РЎвЂ№Р в„– РЎРѓР С—Р С‘РЎРѓР С•Р С” РІР‚вЂќ Р Т‘Р В»РЎРЏ Р Р†РЎвЂ№Р В±Р С•РЎР‚Р В° Р С—РЎР‚Р С‘ Р Р†РЎвЂ¦Р С•Р Т‘Р Вµ. */
        public: () => request<Institution[]>('/api/Institutions/public'),

        all: () => request<Institution[]>('/api/Institutions/all'),

        create: (payload: { name: string; fullName?: string; city?: string }) =>
            request<Institution>('/api/Institutions/create', {
                method: 'POST',
                body: JSON.stringify(payload),
            }),
    },

    ai: {
        /**
         * Р В Р В°Р В·Р В±Р С•РЎР‚ РЎС“РЎРѓР С—Р ВµР Р†Р В°Р ВµР СР С•РЎРѓРЎвЂљР С‘. refresh=true РІР‚вЂќ Р С—Р ВµРЎР‚Р ВµРЎРѓРЎвЂЎР С‘РЎвЂљР В°РЎвЂљРЎРЉ, Р С‘Р С–Р Р…Р С•РЎР‚Р С‘РЎР‚РЎС“РЎРЏ Р С”РЎРЊРЎв‚¬.
         * Р Р€РЎвЂЎР С‘РЎвЂљР ВµР В»РЎРЉ Р С‘ Р В°Р Т‘Р СР С‘Р Р… Р СР С•Р С–РЎС“РЎвЂљ РЎС“Р С”Р В°Р В·Р В°РЎвЂљРЎРЉ userId; РЎР‚Р С•Р Т‘Р С‘РЎвЂљР ВµР В»РЎРЉ Р С‘ РЎС“РЎвЂЎР ВµР Р…Р С‘Р С” РІР‚вЂќ Р Р…Р ВµРЎвЂљ.
         */
        analysis: (refresh = false, userId?: number) => {
            const params = new URLSearchParams();
            if (refresh) params.set('refresh', 'true');
            if (userId) params.set('userId', String(userId));
            const qs = params.toString();
            return request<AiText>(`/api/Ai/analysis${qs ? `?${qs}` : ''}`);
        },

        /** Р СџРЎР‚Р С‘Р Р†Р ВµРЎвЂљРЎРѓРЎвЂљР Р†Р С‘Р Вµ Р Т‘Р В»РЎРЏ Р С–Р В»Р В°Р Р†Р Р…Р С•Р С–Р С• РЎРЊР С”РЎР‚Р В°Р Р…Р В°. */
        greeting: (refresh = false, userId?: number) => {
            const params = new URLSearchParams();
            if (refresh) params.set('refresh', 'true');
            if (userId) params.set('userId', String(userId));
            const qs = params.toString();
            return request<AiText>(`/api/Ai/greeting${qs ? `?${qs}` : ''}`);
        },

        status: () =>
            request<{ enabled: boolean; model: string; mode: string }>('/api/Ai/status'),

        /** Р РЋР С•Р Р†Р ВµРЎвЂљ РЎР‚Р С•Р Т‘Р С‘РЎвЂљР ВµР В»РЎР‹ Р С—Р С• РЎС“РЎРѓР С—Р ВµР Р†Р В°Р ВµР СР С•РЎРѓРЎвЂљР С‘ РЎР‚Р ВµР В±РЎвЂР Р…Р С”Р В°. */
        parentAdvice: (childId?: number, refresh = false) => {
            const params = new URLSearchParams();
            if (childId) params.set('childId', String(childId));
            if (refresh) params.set('refresh', 'true');
            const qs = params.toString();
            return request<AiText>(`/api/Ai/parent-advice${qs ? `?${qs}` : ''}`);
        },

        /** Р С™Р С•РЎР‚Р С•РЎвЂљР С”Р В°РЎРЏ РЎРѓР Р†Р С•Р Т‘Р С”Р В° РЎР‚Р С•Р Т‘Р С‘РЎвЂљР ВµР В»РЎР‹ Р Р…Р В° Р С–Р В»Р В°Р Р†Р Р…Р С•Р в„–. */
        parentGreeting: (childId?: number, refresh = false) => {
            const params = new URLSearchParams();
            if (childId) params.set('childId', String(childId));
            if (refresh) params.set('refresh', 'true');
            const qs = params.toString();
            return request<AiText>(`/api/Ai/parent-greeting${qs ? `?${qs}` : ''}`);
        },
    },

    analytics: {
        /** Р С›РЎвЂљРЎРѓРЎвЂљР В°РЎР‹РЎвЂ°Р С‘Р Вµ РЎС“РЎвЂЎР ВµР Р…Р С‘Р С”Р С‘. classId РІР‚вЂќ РЎвЂљР С•Р В»РЎРЉР С”Р С• Р С—Р С• РЎРЊРЎвЂљР С•Р СРЎС“ Р С”Р В»Р В°РЎРѓРЎРѓРЎС“. */
        atRisk: (classId?: number) =>
            request<AtRiskStudent[]>(
                `/api/Analytics/at-risk${classId ? `?classId=${classId}` : ''}`
            ),
        /** Р РЋР Р†Р С•Р Т‘Р С”Р В° Р С—Р С• Р С”Р В»Р В°РЎРѓРЎРѓРЎС“: РЎвЂ Р С‘РЎвЂћРЎР‚РЎвЂ№ Р С‘ РЎвЂљР ВµР С”РЎРѓРЎвЂљ. */
        classOverview: (classId: number, refresh = false) =>
            request<ClassOverview>(
                `/api/Analytics/class/${classId}${refresh ? '?refresh=true' : ''}`
            ),

        /** Р СџРЎР‚Р С•Р С–Р Р…Р С•Р В· РЎвЂЎР ВµРЎвЂљР Р†Р ВµРЎР‚РЎвЂљР Р…РЎвЂ№РЎвЂ¦ Р С•РЎвЂ Р ВµР Р…Р С•Р С”. */
        forecast: (userId?: number) =>
            request<GradeForecast[]>(
                `/api/Analytics/forecast${userId ? `?userId=${userId}` : ''}`
            ),

        /** Р РЋРЎРѓРЎвЂ№Р В»Р С”Р В° Р Р…Р В° Р Р†РЎвЂ№Р С–РЎР‚РЎС“Р В·Р С”РЎС“ CSV. Р РЋР С”Р В°РЎвЂЎР С‘Р Р†Р В°Р ВµР С РЎвЂЎР ВµРЎР‚Р ВµР В· fetch, РЎвЂЎРЎвЂљР С•Р В±РЎвЂ№ РЎС“РЎв‚¬РЎвЂР В» РЎвЂљР С•Р С”Р ВµР Р…. */
        exportUrl: (userId?: number) =>
            `/api/Analytics/export${userId ? `?userId=${userId}` : ''}`,

        /** Р С›Р В±РЎвЂ°Р С‘Р Вµ РЎРѓРЎвЂЎРЎвЂРЎвЂљРЎвЂЎР С‘Р С”Р С‘ Р Т‘Р В»РЎРЏ Р С—Р В°Р Р…Р ВµР В»Р С‘ Р В°Р Т‘Р СР С‘Р Р…Р С‘РЎРѓРЎвЂљРЎР‚Р В°РЎвЂљР С•РЎР‚Р В° (РЎвЂљР С•Р В»РЎРЉР С”Р С• Р В°Р Т‘Р СР С‘Р Р…). */
        stats: () => request<AdminStats>('/api/Analytics/stats'),
    },

    parent: {
        /** Р вЂќР ВµРЎвЂљР С‘ РЎвЂљР ВµР С”РЎС“РЎвЂ°Р ВµР С–Р С• РЎР‚Р С•Р Т‘Р С‘РЎвЂљР ВµР В»РЎРЏ (Р Т‘Р В»РЎРЏ РЎР‚Р С•Р Т‘Р С‘РЎвЂљР ВµР В»РЎРЏ) Р С‘Р В»Р С‘ Р Р†РЎРѓР Вµ Р С—РЎР‚Р С‘Р Р†РЎРЏР В·Р С”Р С‘ (Р Т‘Р В»РЎРЏ Р В°Р Т‘Р СР С‘Р Р…Р В°). */
        children: () => request<Child[]>('/api/Parent/children'),

        /** Р вЂ™РЎРѓР Вµ РЎР‚Р С•Р Т‘Р С‘РЎвЂљР ВµР В»Р С‘ РЎС“РЎвЂЎРЎР‚Р ВµР В¶Р Т‘Р ВµР Р…Р С‘РЎРЏ (РЎвЂљР С•Р В»РЎРЉР С”Р С• Р В°Р Т‘Р СР С‘Р Р…). */
        all: () => request<{ id: number; fullName: string }[]>('/api/Parent/all'),

        /** Р СџРЎР‚Р С‘Р Р†РЎРЏР В·Р В°РЎвЂљРЎРЉ РЎР‚Р ВµР В±РЎвЂР Р…Р С”Р В° Р С” РЎР‚Р С•Р Т‘Р С‘РЎвЂљР ВµР В»РЎР‹. Р СћР С•Р В»РЎРЉР С”Р С• Р В°Р Т‘Р СР С‘Р Р…Р С‘РЎРѓРЎвЂљРЎР‚Р В°РЎвЂљР С•РЎР‚. */
        link: (parentId: number, studentId: number) =>
            request<void>('/api/Parent/link', {
                method: 'POST',
                body: JSON.stringify({ parentId, studentId }),
            }),

        /** Р С›РЎвЂљР Р†РЎРЏР В·Р В°РЎвЂљРЎРЉ РЎР‚Р ВµР В±РЎвЂР Р…Р С”Р В° Р С•РЎвЂљ РЎР‚Р С•Р Т‘Р С‘РЎвЂљР ВµР В»РЎРЏ. Р СћР С•Р В»РЎРЉР С”Р С• Р В°Р Т‘Р СР С‘Р Р…Р С‘РЎРѓРЎвЂљРЎР‚Р В°РЎвЂљР С•РЎР‚. */
        unlink: (parentId: number, studentId: number) =>
            request<void>(`/api/Parent/link?parentId=${parentId}&studentId=${studentId}`, {
                method: 'DELETE',
            }),
    },
};