import { useEffect, useMemo, useState } from 'react';
import { Award, RefreshCw } from 'lucide-react';
import { api, FinalGrade, AcademicPeriod } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';

/**
 * «Итоговые» — таблица итоговых оценок ученика в стиле журнала учителя:
 * слева предметы, сверху четверти, год и экзамен.
 *
 * Источник данных: /api/FinalGrades/user/{id} (kind='Quarter' → четвертная,
 * kind='Annual' → годовая). Четверти и их названия берём из текущего
 * учебного года (AcademicYears/current → periods). Экзамена пока нет
 * в модели (FinalGradeKind их не содержит), колонка рисуется пустой —
 * оценки в неё попадут, когда тип появится на бэкенде.
 */
export default function FinalsPage() {
    const { user } = useAuth();
    const currentId = user?.userId || (user as any)?.id;

    const [finals, setFinals] = useState<FinalGrade[]>([]);
    const [periods, setPeriods] = useState<AcademicPeriod[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = async () => {
        if (!currentId) return;
        setLoading(true);
        setError(null);
        try {
            const [finalsData, yearData] = await Promise.all([
                api.finalGrades.getByUser(currentId).catch(() => []),
                api.academicYears.current().catch(() => null),
            ]);
            setFinals(Array.isArray(finalsData) ? finalsData : []);
            const quarterPeriods = (yearData?.periods || [])
                .filter(p => String(p.kind).toLowerCase() === 'quarter')
                .sort((a, b) => a.order - b.order);
            setPeriods(quarterPeriods);
        } catch (e: any) {
            setError(e?.message || 'Не удалось загрузить итоговые оценки');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentId]);

    // Строки: предметы, по которым есть хоть какая-то итоговая
    const rows = useMemo(() => {
        const map = new Map<number, {
            subjectId: number;
            subjectName: string;
            quarters: Record<number, number>;
            annual?: number;
        }>();

        finals.forEach(f => {
            if (!map.has(f.subjectId)) {
                map.set(f.subjectId, {
                    subjectId: f.subjectId,
                    subjectName: f.subjectName || `Предмет ${f.subjectId}`,
                    quarters: {},
                });
            }
            const row = map.get(f.subjectId)!;
            const isAnnual = String(f.kind).toLowerCase().startsWith('annual');
            if (isAnnual) {
                row.annual = f.value;
            } else if (f.quarter >= 1) {
                row.quarters[f.quarter] = f.value;
            }
        });

        return Array.from(map.values()).sort((a, b) =>
            a.subjectName.localeCompare(b.subjectName, 'ru')
        );
    }, [finals]);

    const quarterNumbers = useMemo(() => {
        const fromPeriods = periods.map((_, i) => i + 1);
        const fromData = Array.from(
            new Set(
                finals
                    .filter(f => !String(f.kind).toLowerCase().startsWith('annual') && f.quarter >= 1)
                    .map(f => f.quarter)
            )
        ).sort((a, b) => a - b);
        const all = new Set([...fromPeriods, ...fromData]);
        return Array.from(all).sort((a, b) => a - b);
    }, [periods, finals]);

    const quarterLabel = (n: number) => {
        const p = periods[n - 1];
        return p?.name || `${n} четв.`;
    };

    const gradeBadge = (value: number | undefined, variant: 'quarter' | 'annual') => {
        if (value === undefined || value === null) {
            return <span className="text-slate-300 font-black text-lg">—</span>;
        }
        const cls = variant === 'annual'
            ? 'bg-violet-100 text-violet-700 border-violet-300'
            : 'bg-amber-100 text-amber-700 border-amber-300';
        return (
            <span className={`inline-flex items-center justify-center w-9 h-9 rounded-xl font-black text-base border-2 ${cls}`}>
                {value}
            </span>
        );
    };

    return (
        <div className="space-y-5 sm:space-y-6">
            {/* Заголовок */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-100 flex items-center justify-center shrink-0">
                        <Award className="w-6 h-6 text-amber-600" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-tight text-slate-800">
                            Итоговые оценки
                        </h1>
                        <p className="text-sm sm:text-base text-slate-400 font-medium">
                            Четвертные, годовые и экзаменационные — одной таблицей
                        </p>
                    </div>
                </div>
                <button
                    onClick={load}
                    className="sm:ml-auto shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-700 hover:bg-slate-50 font-bold text-sm transition"
                >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    Обновить
                </button>
            </div>

            {error && (
                <div className="bg-white rounded-2xl border border-rose-100 p-4 text-rose-600 font-bold text-sm">
                    {error}
                </div>
            )}

            {loading && rows.length === 0 && (
                <div className="bg-white rounded-[2.5rem] border border-slate-100 p-12 text-center text-slate-400 font-bold">
                    Загружаем итоговые...
                </div>
            )}

            {!loading && rows.length === 0 && !error && (
                <div className="bg-white rounded-[2.5rem] border-2 border-dashed border-slate-100 p-16 text-center">
                    <Award className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                    <p className="text-slate-400 font-black uppercase tracking-widest">
                        Итоговых оценок пока нет
                    </p>
                </div>
            )}

            {rows.length > 0 && (
                <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full border-separate border-spacing-0">
                            <thead>
                                <tr>
                                    <th className="sticky left-0 z-20 bg-white border-b border-r border-slate-300 shadow-[2px_0_0_0_rgba(148,163,184,0.6)] px-4 py-3 text-left text-sm font-black text-slate-600 uppercase tracking-wider w-16 min-w-[4rem]">
                                        №
                                    </th>
                                    <th className="bg-white border-b border-r border-slate-200 px-4 py-3 text-left text-sm font-black text-slate-600 uppercase tracking-wider min-w-[12rem]">
                                        Предмет
                                    </th>
                                    {quarterNumbers.map(n => (
                                        <th
                                            key={n}
                                            className="bg-white border-b border-r border-slate-200 px-4 py-3 text-center text-sm font-black text-amber-600 uppercase tracking-wider min-w-[6.5rem]"
                                        >
                                            {quarterLabel(n)}
                                        </th>
                                    ))}
                                    <th className="bg-white border-b border-l-2 border-l-slate-300 border-r border-slate-200 px-4 py-3 text-center text-sm font-black text-violet-600 uppercase tracking-wider min-w-[6.5rem]">
                                        Год
                                    </th>
                                    <th className="bg-white border-b border-r border-slate-200 px-4 py-3 text-center text-sm font-black text-sky-600 uppercase tracking-wider min-w-[6.5rem]">
                                        Экзамен
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row, idx) => (
                                    <tr key={row.subjectId} className="group hover:bg-amber-50/30 transition-colors">
                                        <td className="sticky left-0 z-10 bg-white group-hover:bg-amber-50 border-b border-r border-slate-300 shadow-[2px_0_0_0_rgba(148,163,184,0.6)] px-4 py-3 text-center text-sm font-bold text-slate-500 w-16 min-w-[4rem]">
                                            {idx + 1}
                                        </td>
                                        <td className="bg-white group-hover:bg-amber-50 border-b border-r border-slate-200 px-4 py-3 text-sm font-bold text-slate-800">
                                            {row.subjectName}
                                        </td>
                                        {quarterNumbers.map(n => (
                                            <td
                                                key={n}
                                                className="border-b border-r border-slate-200 px-2 py-2 text-center"
                                            >
                                                {gradeBadge(row.quarters[n], 'quarter')}
                                            </td>
                                        ))}
                                        <td className="border-b border-l-2 border-l-slate-300 border-r border-slate-200 px-2 py-2 text-center">
                                            {gradeBadge(row.annual, 'annual')}
                                        </td>
                                        <td className="border-b border-r border-slate-200 px-2 py-2 text-center">
                                            <span className="text-slate-300 font-black text-lg">—</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
