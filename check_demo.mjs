// Проверка демо-мока: эмулируем те же вызовы, что делает фронт,
// и смотрим, что данные из снимка приходят для каждой роли.
// Запуск: node check_demo.mjs (из папки demo)

import { readFileSync } from 'node:fs';

const raw = JSON.parse(readFileSync(new URL('./src/lib/mock-data.json', import.meta.url), 'utf8'));
const M = raw;

const results = [];
const check = (name, value) => {
    const ok = value !== undefined && value !== null && (!Array.isArray(value) || value.length > 0);
    results.push(`${ok ? 'OK ' : 'FAIL'} ${name}${Array.isArray(value) ? ` (${value.length})` : ''}`);
    return ok;
};

// --- Ученик ---
check('student.grades', M.student?.grades);
check('student.scheduleClass55', M.student?.scheduleClass55);
check('student.atRisk', M.student?.atRisk);
check('student.forecast', M.student?.forecast);
check('student.aiAnalysis', M.student?.aiAnalysis);
check('student.aiGreeting', M.student?.aiGreeting);
check('student.homeworks55', M.student?.homeworks55);

// --- Родитель ---
check('parent.children', M.parent?.children);
check('parent.grades25', M.parent?.grades25);
check('parent.atRisk', M.parent?.atRisk);
check('parent.aiAdvice', M.parent?.aiAdvice);
check('parent.aiGreeting', M.parent?.aiGreeting);
check('parent.forecast25', M.parent?.forecast25);

// --- Учитель ---
check('teacher.subjects', M.teacher?.subjects);
check('teacher.schedule', M.teacher?.schedule);
check('teacher.atRisk', M.teacher?.atRisk);
check('teacher.classOverview55', M.teacher?.classOverview55);
check('teacher.journal', M.teacher?.journal);

// --- Админ и справочники ---
check('admin.parents', M.admin?.parents);
check('admin.links', M.admin?.links);
check('subjects', M.subjects);
check('classes', M.classes);
check('students', M.students);
check('teachers', M.teachers);
check('academicYear', M.academicYear);
check('institutions', M.institutions);

// --- Входы ---
for (const role of ['student', 'parent', 'teacher', 'admin']) {
    check(`login.${role}`, M.logins?.[role]);
}

console.log(results.join('\n'));
const failed = results.filter((r) => r.startsWith('FAIL'));
console.log(`\nИТОГО: ${results.length - failed.length} OK, ${failed.length} FAIL`);
if (failed.length) process.exit(1);

// Дополнительно: проверим, что в оценках Карима реальные данные
const g = M.student?.grades ?? [];
console.log(`\nОценок у Карима: ${g.length}`);
console.log('Пример оценки:', JSON.stringify(g[0]));
const cn = M.parent?.children ?? [];
console.log('Дети родителя:', cn.map((c) => `${c.fullName} (${c.className})`).join(', '));
console.log('ИИ-совет (первые 120 символов):', (M.parent?.aiAdvice?.content ?? '').slice(0, 120));
