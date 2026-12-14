// Проверка демо-логики входа: имитируем вызовы api.auth.login для каждой роли.
// Логика повторяет api.ts (auth.login) — сверяем, что снимок даёт нужные роли.
import { readFileSync } from 'node:fs';

const M = JSON.parse(readFileSync(new URL('./src/lib/mock-data.json', import.meta.url), 'utf8'));

const roles = {
    student: 'Чебаевский Карим Александрович',
    parent: 'Майорова Людмила Леонидовна',
    teacher: 'Китунович Элеонора Станиславовна',
    admin: 'Админ',
};

let ok = 0, bad = 0;

for (const [role, fullName] of Object.entries(roles)) {
    // Ищем по имени так же, как в api.ts
    const entry = Object.entries(M.logins).find(([, l]) => l.fullName === fullName);
    const data = entry ? entry[1] : null;

    const pass = !!data && data.token && data.userId && data.role !== undefined;
    if (pass) ok++; else bad++;
    console.log(`${pass ? 'OK  ' : 'FAIL'} вход как ${role}: userId=${data?.userId} role=${data?.role} name=${data?.fullName}`);
}

// Проверим, что роли правильные
const expected = { student: 0, parent: 3, teacher: 1, admin: 2 };
for (const [role, exp] of Object.entries(expected)) {
    const entry = Object.entries(M.logins).find(([, l]) => l.fullName === roles[role]);
    const actual = entry?.[1]?.role;
    const pass = actual === exp;
    if (pass) ok++; else bad++;
    console.log(`${pass ? 'OK  ' : 'FAIL'} роль ${role}: ${actual} (ожидали ${exp})`);
}

console.log(`\nИТОГО: ${ok} OK, ${bad} FAIL`);
if (bad) process.exit(1);
