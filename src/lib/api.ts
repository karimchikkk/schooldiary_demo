// Демо-режим: бэкенда нет, все данные лежат в mock-data.json.
// Файл снят с настоящего сервера и зашит в бандл.
import mockData from './mock-data.json';

const MOCK = mockData as any;

// --- Перехват fetch для выгрузки CSV ---
// Страницы скачивают файл через обычный fetch(api.analytics.exportUrl()).
// В демо бэкенда нет, поэтому подменяем ответ на локально собранный CSV.
if (typeof window !== 'undefined' && !(window as any).__demoFetchPatched) {
    (window as any).__demoFetchPatched = true;

    const realFetch = window.fetch.bind(window);

    window.fetch = async (input: any, init?: any) => {
        const url = typeof input === 'string' ? input : input?.url ?? '';

        if (url.includes('/api/Analytics/export')) {
            const grades = MOCK.student?.grades ?? MOCK.parent?.grades25 ?? [];
            const lines = ['Дата;Предмет;Оценка;Пропуск;Комментарий'];

            for (const g of grades as any[]) {
                lines.push([
                    new Date(g.date).toLocaleDateString('ru-RU'),
                    g.subjectName ?? '',
                    g.isAbsent ? 'Н' : g.value,
                    g.isAbsent ? 'да' : '',
                    g.comment ?? '',
                ].join(';'));
            }

            const body = '\uFEFF' + lines.join('\n');
            return new Response(body, {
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

/**
 * Демо-«бэкенд»: повторяет те же пути и формы ответов, что и настоящий API,
 * но берёт данные из снимка. Запросы на изменение (POST/PUT/DELETE)
 * просто возвращают успех — демо никого не меняет.
 */
async function request<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    const method = (options.method || 'GET').toUpperCase();

    // Изменяющие запросы в демо ничего не делают
    if (method !== 'GET') {
        return null as T;
    }

    const [rawPath, query = ''] = path.split('?');
    const q = new URLSearchParams(query);

    const json = mockGet(rawPath, q);
    if (json === undefined) {
        console.warn('DEMO: нет данных для', path);
        return [] as unknown as T;
    }

    // Имитируем сетевую задержку, чтобы интерфейс выглядел живым
    await new Promise((r) => setTimeout(r, 60));

    return json as T;
}

/** Возвращает готовый ответ для пути из снимка. */
function mockGet(path: string, q: URLSearchParams): any {
    // --- Авторизация ---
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

    // --- Родители ---
    if (path === '/api/Parent/children') {
        return MOCK.parent?.children ?? MOCK.admin?.links ?? [];
    }
    if (path === '/api/Parent/all') {
        return MOCK.admin?.parents ?? [];
    }

    return undefined;
}

// --- Интерфейсы ---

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

/** Ребёнок, привязанный к родителю. */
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

// --- Учебный год и периоды ---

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

/** Ответ ИИ: готовый текст и служебные флаги. */
export interface AiText {
    content: string;
    /** Текст собран шаблоном, ключ OpenRouter не подключён. */
    isStub: boolean;
    /** Взят из кэша, модель не вызывалась. */
    fromCache: boolean;
    model?: string;
    aiEnabled: boolean;
}

/** Просадка по предмету от четверти к четверти. */
export interface SubjectDrop {
    subject: string;
    previousAverage: number;
    currentAverage: number;
    delta: number;
}

/** Ученик, которому нужно внимание. */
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
    /** 1 — критично, 2 — внимание, 3 — следить. */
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

/** Прогноз оценки за четверть по предмету. */
export interface GradeForecast {
    subject: string;
    currentAverage: number;
    gradeCount: number;
    forecastGrade: number;
    toNextGrade?: number;
    toNextHint?: string;
    trend?: number;
}

/** Сводные счётчики для панели администратора. */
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

// --- API Методы ---

export const api = {
    auth: {
        login: async (payload: LoginPayload) => {
            // В демо ищем вход по имени среди снимков; иначе — считаем это гостем
            const match = Object.entries(MOCK.logins ?? {}).find(
                ([, l]: [string, any]) => l.fullName === payload.fullName
            );

            const data: LoginResponse = match
                ? (match[1] as LoginResponse)
                : {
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
        // POST api/Homeworks (создаёт или обновляет)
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

    // --- Учебный год и периоды (четверти, каникулы) ---
    academicYears: {
        /** Текущий учебный год с четвертями и каникулами. */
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

        /** Полная замена периодов года — одной формой из админки. */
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

    // --- Учреждения ---
    institutions: {
        /** Публичный список — для выбора при входе. */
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
         * Разбор успеваемости. refresh=true — пересчитать, игнорируя кэш.
         * Учитель и админ могут указать userId; родитель и ученик — нет.
         */
        analysis: (refresh = false, userId?: number) => {
            const params = new URLSearchParams();
            if (refresh) params.set('refresh', 'true');
            if (userId) params.set('userId', String(userId));
            const qs = params.toString();
            return request<AiText>(`/api/Ai/analysis${qs ? `?${qs}` : ''}`);
        },

        /** Приветствие для главного экрана. */
        greeting: (refresh = false, userId?: number) => {
            const params = new URLSearchParams();
            if (refresh) params.set('refresh', 'true');
            if (userId) params.set('userId', String(userId));
            const qs = params.toString();
            return request<AiText>(`/api/Ai/greeting${qs ? `?${qs}` : ''}`);
        },

        status: () =>
            request<{ enabled: boolean; model: string; mode: string }>('/api/Ai/status'),

        /** Совет родителю по успеваемости ребёнка. */
        parentAdvice: (childId?: number, refresh = false) => {
            const params = new URLSearchParams();
            if (childId) params.set('childId', String(childId));
            if (refresh) params.set('refresh', 'true');
            const qs = params.toString();
            return request<AiText>(`/api/Ai/parent-advice${qs ? `?${qs}` : ''}`);
        },

        /** Короткая сводка родителю на главной. */
        parentGreeting: (childId?: number, refresh = false) => {
            const params = new URLSearchParams();
            if (childId) params.set('childId', String(childId));
            if (refresh) params.set('refresh', 'true');
            const qs = params.toString();
            return request<AiText>(`/api/Ai/parent-greeting${qs ? `?${qs}` : ''}`);
        },
    },

    analytics: {
        /** Отстающие ученики. classId — только по этому классу. */
        atRisk: (classId?: number) =>
            request<AtRiskStudent[]>(
                `/api/Analytics/at-risk${classId ? `?classId=${classId}` : ''}`
            ),
        /** Сводка по классу: цифры и текст. */
        classOverview: (classId: number, refresh = false) =>
            request<ClassOverview>(
                `/api/Analytics/class/${classId}${refresh ? '?refresh=true' : ''}`
            ),

        /** Прогноз четвертных оценок. */
        forecast: (userId?: number) =>
            request<GradeForecast[]>(
                `/api/Analytics/forecast${userId ? `?userId=${userId}` : ''}`
            ),

        /** Ссылка на выгрузку CSV. Скачиваем через fetch, чтобы ушёл токен. */
        exportUrl: (userId?: number) =>
            `/api/Analytics/export${userId ? `?userId=${userId}` : ''}`,

        /** Общие счётчики для панели администратора (только админ). */
        stats: () => request<AdminStats>('/api/Analytics/stats'),
    },

    parent: {
        /** Дети текущего родителя (для родителя) или все привязки (для админа). */
        children: () => request<Child[]>('/api/Parent/children'),

        /** Все родители учреждения (только админ). */
        all: () => request<{ id: number; fullName: string }[]>('/api/Parent/all'),

        /** Привязать ребёнка к родителю. Только администратор. */
        link: (parentId: number, studentId: number) =>
            request<void>('/api/Parent/link', {
                method: 'POST',
                body: JSON.stringify({ parentId, studentId }),
            }),

        /** Отвязать ребёнка от родителя. Только администратор. */
        unlink: (parentId: number, studentId: number) =>
            request<void>(`/api/Parent/link?parentId=${parentId}&studentId=${studentId}`, {
                method: 'DELETE',
            }),
    },
};