import { useEffect, useMemo, useState } from 'react';
import {
    AlertTriangle,
    ArrowDownRight,
    CalendarX,
    ChevronDown,
    RefreshCw,
    Sparkles,
    TrendingDown,
    Users,
} from 'lucide-react';
import { api, AtRiskStudent, ClassItem, ClassOverview } from '../../lib/api';
import Select from '../../components/Select';

/** Причины попадания в список — человеческим языком. */
const REASON_LABEL: Record<string, string> = {
    low_average: 'низкий средний балл',
    dropping: 'падение по предметам',
    many_absences: 'много пропусков',
};

function severityStyle(severity: number) {
    if (severity === 1)
        return {
            bg: 'bg-rose-50',
            border: 'border-rose-100',
            text: 'text-rose-600',
            dot: 'bg-rose-500',
        };
    if (severity === 2)
        return {
            bg: 'bg-amber-50',
            border: 'border-amber-100',
            text: 'text-amber-600',
            dot: 'bg-amber-500',
        };
    return {
        bg: 'bg-slate-50',
        border: 'border-slate-100',
        text: 'text-slate-500',
        dot: 'bg-slate-400',
    };
}

/**
 * Страница учителя: кто отстаёт и где провал по классу.
 * Сводка генерируется ИИ, остальные цифры считает сервер.
 */
export default function AtRiskPage() {
    const [classes, setClasses] = useState<ClassItem[]>([]);
    const [classId, setClassId] = useState<string>('');
    const [overview, setOverview] = useState<ClassOverview | null>(null);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [summaryOpen, setSummaryOpen] = useState(true);

    // Список классов
    useEffect(() => {
        api.classes
            .all()
            .then((list) => {
                setClasses(list);
                if (list.length > 0) setClassId(String(list[0].id));
            })
            .catch(() => setClasses([]));
    }, []);

    // Сводка по выбранному классу
    useEffect(() => {
        if (!classId) return;
        let cancelled = false;

        setLoading(true);
        api.analytics
            .classOverview(Number(classId))
            .then((data) => {
                if (!cancelled) setOverview(data);
            })
            .catch(() => {
                if (!cancelled) setOverview(null);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [classId]);

    const refresh = async () => {
        if (!classId) return;
        setRefreshing(true);
        try {
            const data = await api.analytics.classOverview(Number(classId), true);
            setOverview(data);
        } catch {
            /* оставляем старые данные */
        } finally {
            setRefreshing(false);
        }
    };

    const classOptions = useMemo(
        () => classes.map((c) => ({ value: String(c.id), label: c.name })),
        [classes]
    );

    const worstSubjects = useMemo(
        () => (overview?.subjects ?? []).slice(0, 3),
        [overview]
    );

    return (
        <div className="space-y-5">
            {/* Заголовок */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1">
                    <h1 className="text-xl sm:text-2xl font-black leading-tight text-slate-800 flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-amber-500" />
                        Кто отстаёт
                    </h1>
                    <p className="text-sm text-slate-400 mt-0.5">
                        Ученики, которым нужно внимание
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <div className="w-32">
                        <Select
                            value={classId}
                            onChange={setClassId}
                            options={classOptions}
                            placeholder="Класс"
                            size="sm"
                            icon={<Users className="w-4 h-4" />}
                        />
                    </div>

                    <button
                        onClick={refresh}
                        disabled={!classId || refreshing}
                        className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                    >
                        <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                        <span className="hidden sm:inline">Обновить</span>
                    </button>
                </div>
            </div>

            {loading && !overview && (
                <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center">
                    <p className="text-sm text-slate-400">Загрузка...</p>
                </div>
            )}

            {overview && (
                <>
                    {/* Цифры класса */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="bg-white rounded-2xl border border-slate-100 p-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Средний балл
                            </p>
                            <p className="text-2xl font-black text-slate-800 mt-1">
                                {overview.average.toFixed(2)}
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-100 p-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Учеников
                            </p>
                            <p className="text-2xl font-black text-slate-800 mt-1">
                                {overview.studentCount}
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-100 p-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                В зоне риска
                            </p>
                            <p
                                className={`text-2xl font-black mt-1 ${
                                    overview.atRiskCount > 0 ? 'text-amber-600' : 'text-emerald-600'
                                }`}
                            >
                                {overview.atRiskCount}
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-100 p-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Пропусков
                            </p>
                            <p className="text-2xl font-black text-slate-800 mt-1">
                                {overview.absences}
                            </p>
                        </div>
                    </div>

                    {/* Слабые предметы */}
                    {worstSubjects.length > 0 && (
                        <div className="bg-white rounded-2xl border border-slate-100 p-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                                Слабые предметы
                            </p>
                            <div className="space-y-2">
                                {worstSubjects.map((s) => (
                                    <div key={s.name} className="flex items-center gap-3">
                                        <span className="text-sm text-slate-600 flex-1 truncate">
                                            {s.name}
                                        </span>
                                        <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-amber-400 rounded-full"
                                                style={{ width: `${(s.average / 10) * 100}%` }}
                                            />
                                        </div>
                                        <span className="text-sm font-bold text-slate-700 tabular-nums w-10 text-right">
                                            {s.average.toFixed(1)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Сводка от ИИ */}
                    <div className="bg-gradient-to-br from-indigo-50 to-violet-50 rounded-2xl border border-indigo-100 overflow-hidden">
                        <button
                            onClick={() => setSummaryOpen((v) => !v)}
                            className="w-full flex items-center gap-2.5 px-5 pt-4 pb-3 text-left"
                        >
                            <div className="w-8 h-8 rounded-lg bg-white/80 flex items-center justify-center">
                                <Sparkles className="w-4 h-4 text-indigo-600" />
                            </div>
                            <div className="flex-1">
                                <h2 className="font-bold text-slate-800 text-sm sm:text-base">
                                    Разбор для учителя
                                </h2>
                                <p className="text-[11px] text-slate-500">
                                    {overview.summary.isStub
                                        ? 'автоматическая сводка'
                                        : overview.summary.fromCache
                                          ? 'из кэша'
                                          : 'сформировано ИИ'}
                                </p>
                            </div>
                            <ChevronDown
                                className={`w-4 h-4 text-slate-400 transition-transform ${
                                    summaryOpen ? '' : '-rotate-90'
                                }`}
                            />
                        </button>

                        {summaryOpen && (
                            <div className="px-5 pb-5 space-y-3">
                                {overview.summary.content
                                    .split(/\n{2,}/)
                                    .filter((p) => p.trim())
                                    .map((paragraph, i) => (
                                        <p
                                            key={i}
                                            className="text-[13px] sm:text-sm text-slate-700 leading-relaxed"
                                        >
                                            {paragraph.trim()}
                                        </p>
                                    ))}
                            </div>
                        )}
                    </div>

                    {/* Список отстающих */}
                    <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                        <div className="px-5 pt-4 pb-3">
                            <h2 className="font-bold text-slate-800 text-sm sm:text-base">
                                Требуют внимания
                            </h2>
                            <p className="text-[11px] text-slate-400">
                                {overview.atRisk.length === 0
                                    ? 'в этом классе отстающих нет'
                                    : `${overview.atRisk.length} учеников`}
                            </p>
                        </div>

                        <div className="divide-y divide-slate-50">
                            {overview.atRisk.map((student) => (
                                <StudentRow key={student.userId} student={student} />
                            ))}
                        </div>

                        {overview.atRisk.length === 0 && (
                            <div className="px-5 pb-6 text-center">
                                <p className="text-sm text-emerald-600 font-semibold">
                                    Все ученики справляются
                                </p>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

function StudentRow({ student }: { student: AtRiskStudent }) {
    const style = severityStyle(student.severity);

    return (
        <div className="px-5 py-3 hover:bg-slate-50/60 transition-colors">
            <div className="flex items-center gap-3">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />

                <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-700 truncate">
                        {student.fullName}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                        {student.reasons.map((r) => REASON_LABEL[r] ?? r).join(' · ')}
                    </p>
                </div>

                {student.absences > 0 && (
                    <span className="hidden sm:flex items-center gap-1 text-[11px] text-slate-400">
                        <CalendarX className="w-3 h-3" />
                        {student.absences}
                    </span>
                )}

                <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-black tabular-nums ${style.bg} ${style.text}`}
                >
                    {student.average.toFixed(2)}
                </span>
            </div>

            {/* Просадки по предметам */}
            {student.drops.length > 0 && (
                <div className="mt-1.5 ml-4 flex flex-wrap gap-1.5">
                    {student.drops.slice(0, 4).map((d) => (
                        <span
                            key={d.subject}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 rounded-md text-[11px] text-rose-600 font-medium"
                        >
                            <TrendingDown className="w-2.5 h-2.5" />
                            {d.subject}: {d.previousAverage.toFixed(1)}
                            <ArrowDownRight className="w-2.5 h-2.5" />
                            {d.currentAverage.toFixed(1)}
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}
