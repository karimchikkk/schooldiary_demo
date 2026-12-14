// РџСЂРѕРІРµСЂСЏРµС‚, С‡С‚Рѕ РјРѕРє-API РѕС‚РІРµС‡Р°РµС‚ РґР°РЅРЅС‹РјРё РЅР° С‚Рµ Р¶Рµ РїСѓС‚Рё, РєРѕС‚РѕСЂС‹Рµ РґС‘СЂРіР°РµС‚ С„СЂРѕРЅС‚.
import { readFileSync } from 'node:fs';

const MOCK = JSON.parse(
    readFileSync(new URL('./src/lib/mock-data.json', import.meta.url), 'utf8')
);

// РљРѕРїРёСЏ Р»РѕРіРёРєРё mockGet РёР· api.ts (С‡С‚РѕР±С‹ РїСЂРѕРІРµСЂРёС‚СЊ СЃРѕРѕС‚РІРµС‚СЃС‚РІРёРµ РїСѓС‚РµР№)
function mockGet(path, q = new URLSearchParams()) {
    if (path === '/api/Auth/login' || path === '/api/Users/login') return null;
    if (path.startsWith('/api/Grades/user/')) return Number(path.split('/').pop()) === 25
        ? (MOCK.student?.grades ?? MOCK.parent?.grades25 ?? []) : [];
    if (path.startsWith('/api/Schedules/by-class/')) return MOCK.student?.scheduleClass55 ?? [];
    if (path.startsWith('/api/Schedules/by-teacher/')) return MOCK.teacher?.schedule ?? [];
    if (path.startsWith('/api/Schedules/')) return MOCK.student?.scheduleClass55 ?? [];
    if (path.startsWith('/api/Homeworks/by-class/')) return MOCK.student?.homeworks55 ?? MOCK.parent?.homeworks55 ?? [];
    if (path === '/api/Subjects/all') return MOCK.subjects ?? [];
    if (path === '/api/Classes/all') return MOCK.classes ?? [];
    if (path === '/api/Users/students') return MOCK.students ?? [];
    if (path === '/api/Users/teachers') return MOCK.teachers ?? [];
    if (path === '/api/Institutions/public' || path === '/api/Institutions/all') return MOCK.institutions ?? [];
    if (path === '/api/AcademicYears/current') return MOCK.academicYear;
    if (path === '/api/AcademicYears/all') return MOCK.academicYear ? [MOCK.academicYear] : [];
    if (path.startsWith('/api/AcademicYears/')) return MOCK.academicYear;
    if (path.startsWith('/api/Teachers/') && path.endsWith('/subjects')) return MOCK.teacher?.subjects ?? [];
    if (path.startsWith('/api/Journal/')) {
        const parts = path.split('/');
        return MOCK.teacher?.journal?.[`${parts[4]}_${parts[6]}`] ?? [];
    }
    if (path.startsWith('/api/FinalGrades/user/')) {
        return Number(path.split('/').pop()) === 25
            ? (MOCK.student?.finalGrades ?? MOCK.parent?.finalGrades25 ?? []) : [];
    }
    if (path.startsWith('/api/FinalGrades/board/class/')) {
        const parts = path.split('/');
        return MOCK.teacher?.finalsBoard?.[`${parts[5]}_${parts[7]}`] ?? [];
    }
    if (path === '/api/Analytics/at-risk') return MOCK.student?.atRisk ?? MOCK.parent?.atRisk ?? MOCK.teacher?.atRisk ?? [];
    if (path.startsWith('/api/Analytics/class/')) return MOCK.teacher?.classOverview55 ?? {};
    if (path === '/api/Analytics/forecast') return q.get('userId') ? (MOCK.parent?.forecast25 ?? []) : (MOCK.student?.forecast ?? []);
    if (path === '/api/Ai/analysis') return MOCK.student?.aiAnalysis ?? { content: '' };
    if (path === '/api/Ai/greeting') return MOCK.student?.aiGreeting ?? { content: '' };
    if (path === '/api/Ai/parent-advice') return MOCK.parent?.aiAdvice ?? { content: '' };
    if (path === '/api/Ai/parent-greeting') return MOCK.parent?.aiGreeting ?? { content: '' };
    if (path === '/api/Ai/status') return { enabled: true, model: 'demo', mode: 'demo' };
    if (path === '/api/Parent/children') return MOCK.parent?.children ?? MOCK.admin?.links ?? [];
    if (path === '/api/Parent/all') return MOCK.admin?.parents ?? [];
    return undefined;
}

const isArr = (v) => Array.isArray(v);
const has = (v) => v !== undefined && v !== null;

const cases = [
    ['/api/Grades/user/25', m => isArr(m) && m.length === 397],
    ['/api/Schedules/by-class/55', m => isArr(m) && m.length === 32],
    ['/api/Schedules/by-teacher/РљРёС‚СѓРЅРѕРІРёС‡', m => isArr(m) && m.length === 105],
    ['/api/Homeworks/by-class/55', m => isArr(m) && m.length === 23],
    ['/api/Subjects/all', m => isArr(m) && m.length === 21],
    ['/api/Classes/all', m => isArr(m) && m.length === 15],
    ['/api/Users/students', m => isArr(m) && m.length === 501],
    ['/api/Users/teachers', m => isArr(m) && m.length === 12],
    ['/api/AcademicYears/current', m => has(m) && isArr(m.periods)],
    ['/api/Teachers/26/subjects', m => isArr(m) && m.length === 1],
    ['/api/Journal/class/55/subject/1', m => isArr(m) && m.length > 0],
    ['/api/Analytics/at-risk', m => isArr(m) && m.length > 0],
    ['/api/Analytics/class/55', m => has(m) && has(m.summary)],
    ['/api/Analytics/forecast', m => isArr(m) && m.length === 13],
    ['/api/Ai/analysis', m => has(m) && m.content.length > 50],
    ['/api/Ai/greeting', m => has(m) && m.content.length > 10],
    ['/api/Ai/parent-advice', m => has(m) && m.content.length > 200],
    ['/api/Ai/parent-greeting', m => has(m) && m.content.length > 10],
    ['/api/Ai/status', m => has(m) && m.enabled === true],
    ['/api/Parent/children', m => isArr(m) && m.length === 1],
    ['/api/Parent/all', m => isArr(m) && m.length === 109],
    ['/api/FinalGrades/user/25', m => isArr(m) && m.length === 38],
    ['/api/FinalGrades/board/class/55/subject/1', m => isArr(m) && m.length === 30],
];

let ok = 0, bad = 0;
for (const [path, check] of cases) {
    const q = new URLSearchParams(path.includes('?') ? path.split('?')[1] : '');
    const clean = path.split('?')[0];
    const res = mockGet(clean, q);
    const pass = check(res);
    if (pass) ok++; else bad++;
    console.log(`${pass ? 'OK  ' : 'FAIL'} ${path}`);
}

// РѕС‚РґРµР»СЊРЅРѕ forecast СЃ userId
const f = mockGet('/api/Analytics/forecast', new URLSearchParams('userId=25'));
const fp = isArr(f) && f.length === 13;
console.log(`${fp ? 'OK  ' : 'FAIL'} /api/Analytics/forecast?userId=25`);
if (fp) ok++; else bad++;

console.log(`\nРРўРћР“Рћ: ${ok} OK, ${bad} FAIL`);
if (bad) process.exit(1);

