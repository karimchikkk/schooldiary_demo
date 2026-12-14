// Нормализует снимок: PowerShell 5.1 превращает массивы в {value:[...], Count:N}.
// Здесь чистим обёртки и пишем чистый JSON.
import { readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2] ?? './src/lib/mock-data.json';
const raw = readFileSync(file, 'utf8');
const data = JSON.parse(raw);

let unwrapped = 0;

function clean(v) {
    if (Array.isArray(v)) return v.map(clean);

    if (v && typeof v === 'object') {
        const keys = Object.keys(v);
        // Признак обёртки PowerShell
        if (keys.length === 2 && keys.includes('value') && keys.includes('Count')) {
            unwrapped++;
            return clean(v.value);
        }

        const out = {};
        for (const k of keys) out[k] = clean(v[k]);
        return out;
    }

    return v;
}

const cleaned = clean(data);
writeFileSync(file, JSON.stringify(cleaned), 'utf8');

console.log(`Обёрток снято: ${unwrapped}`);
console.log(`array? grades: ${Array.isArray(cleaned.student?.grades)}`);
console.log(`array? children: ${Array.isArray(cleaned.parent?.children)}`);
console.log(`array? subjects: ${Array.isArray(cleaned.subjects)}`);
console.log(`grades: ${cleaned.student?.grades?.length}`);
