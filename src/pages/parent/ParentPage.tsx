import { useEffect, useMemo, useState } from 'react';
import {
    Award, BookOpen, Clock, Loader2,
    Star, TrendingUp, Users, AlertTriangle, ChevronRight, Sparkles,
} from 'lucide-react';
import { api, Child, Grade, AtRiskStudent, FinalGrade } from '../../lib/api';
import { useChild } from '../../contexts/ChildContext';
import ParentAdviceCard from '../../components/ParentAdviceCard';

interface SubjectGroup {
    subjectId: number;
    subject: string;
    grades: Grade[];
    average: number;
    trend: 'up' | 'down' | 'stable';
    lastUpdate: string | null;
}

const gradeColor = (value: number): string => {
    const v = Number(value);
    if (v >= 9) return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    if (v >= 7) return 'bg-blue-100 text-blue-700 border-blue-200';
    if (v >= 5) return 'bg-amber-100 text-amber-700 border-amber-200';
    if (v >= 3) return 'bg-orange-100 text-orange-700 border-orange-200';
    return 'bg-red-100 text-red-700 border-red-200';
};

const avgGradient = (avg: number): string => {
    if (avg === 0) return 'from-slate-400 to-slate-500';
    if (avg >= 8.5) return 'from-emerald-500 to-green-600';
    if (avg >= 6.5) return 'from-blue-500 to-indigo-600';
    if (avg >= 4.5) return 'from-amber-500 to-orange-500';
    return 'from-red-500 to-red-600';
};

const StatCard = ({ title, value, icon: Icon, gradient, subValue }: any) => (
    <div className="bg-white p-4 sm:p-6 rounded-2xl border-2 border-slate-100 shadow-sm flex items-center gap-4">
        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white shadow-lg shrink-0`}>
            <Icon className="w-6 h-6" />
        </div>
        <div className="min-w-0 flex-1">
            <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest truncate">{title}</p>
            <div className="flex items-baseline gap-2 min-w-0">
                <p className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight truncate">{value}</p>
                {subValue && <span className="text-xs font-bold text-slate-400 shrink-0">{subValue}</span>}
            </div>
        </div>
    </div>
);

/**
 * Приветствие родителю: короткая ИИ-сводка по ребёнку.
 */
function ParentGreeting({ childId }: { childId: number }) {
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let alive = true;
        setLoading(true);
        setText('');

        api.ai.parentGreeting(childId)
            .then((r) => { if (alive) setText(r.content); })
            .catch(() => { /* приветствие не критично */ })
            .finally(() => { if (alive) setLoading(false); });

        return () => { alive = false; };
    }, [childId]);

    if (loading) {
        return (
            <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 sm:px-6 py-4 sm:py-5 animate-pulse">
                <div className="h-4 bg-white/20 rounded w-2/3" />
            </div>
        );
    }

    if (!text) return null;

    return (
        <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 sm:px-6 py-4 sm:py-5 shadow-lg shadow-blue-200/50">
            <div className="flex items-start gap-2.5 sm:gap-3">
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-white/80 mt-0.5 shrink-0" />
                <p className="text-white text-xs sm:text-sm font-medium leading-relaxed">
                    {text}
                </p>
            </div>
        </div>
    );
}

/**
 * Главная страница родителя: успеваемость выбранного ребёнка.
 * Родитель видит только детей из списка привязки; сервер это проверяет.
 */
export default function ParentPage() {
    const { children, loading: childrenLoading, selectedChildId, selectChild, selectedChild, error: childrenError } = useChild();

    const [groups, setGroups] = useState<SubjectGroup[]>([]);
    const [finals, setFinals] = useState<FinalGrade[]>([]);
    const [risk, setRisk] = useState<AtRiskStudent | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const childId = selectedChildId;

    useEffect(() => {
        if (!childId) return;
        let cancelled = false;

        setLoading(true);
        setError('');

        Promise.all([
            api.grades.getByUser(childId).catch(() => []),
            api.analytics.atRisk().catch(() => []),
            api.finalGrades.getByUser(childId).catch(() => []),
        ])
            .then(([gradesData, riskData, finalsData]) => {
                if (cancelled) return;

                setFinals(Array.isArray(finalsData) ? finalsData : []);

                const map = new Map<string, SubjectGroup>();
                (gradesData as any[]).forEach((g, index) => {
                    const name = g.subjectName || g.SubjectName || 'Неизвестный предмет';
                    if (!map.has(name)) {
                        map.set(name, {
                            subjectId: g.subjectId ?? index + 5000,
                            subject: String(name),
                            grades: [],
                            average: 0,
                            trend: 'stable',
                            lastUpdate: null,
                        });
                    }
                    map.get(name)!.grades.push(g);
                });

                const processed = Array.from(map.values()).map((group) => {
                    const sorted = [...group.grades].sort(
                        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
                    );
                    const valid = sorted.filter((g) => !isNaN(Number(g.value)));
                    const avg = valid.length
                        ? valid.reduce((s, g) => s + Number(g.value), 0) / valid.length
                        : 0;

                    const trend: SubjectGroup['trend'] =
                        valid.length < 2
                            ? 'stable'
                            : Number(valid[0].value) > Number(valid[1].value)
                                ? 'up'
                                : Number(valid[0].value) < Number(valid[1].value)
                                    ? 'down'
                                    : 'stable';

                    return {
                        ...group,
                        grades: sorted,
                        average: Number(avg.toFixed(2)),
                        trend,
                        lastUpdate: sorted.length ? sorted[0].date : null,
                    };
                });

                setGroups(processed.sort((a, b) => a.subject.localeCompare(b.subject, 'ru')));

                const own = (riskData as AtRiskStudent[]).find((r) => r.userId === childId);
                setRisk(own ?? null);
            })
            .catch(() => {
                if (!cancelled) setError('Не удалось загрузить успеваемость');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [childId]);

    const stats = useMemo(() => {
        const withGrades = groups.filter((g) => g.grades.length > 0);
        if (!withGrades.length) {
            return { total: 0, best: '—', worst: '—', avg: 0 };
        }
        const sorted = [...withGrades].sort((a, b) => b.average - a.average);
        return {
            total: withGrades.reduce((s, g) => s + g.grades.length, 0),
            best: sorted[0].subject,
            worst: sorted[sorted.length - 1].subject,
            avg: withGrades.reduce((s, g) => s + g.average, 0) / withGrades.length,
        };
    }, [groups]);

    // Нет привязанных детей — объясняем, что делать
    if (!childrenLoading && !children.length) {
        return (
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
                    <Users className="w-8 h-8 text-slate-400" />
                </div>
                <h2 className="text-xl font-black text-slate-800 mb-2">Дети не привязаны</h2>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                    Обратитесь к администратору школы: он добавит вашего ребёнка в личный кабинет.
                    После привязки здесь появится его успеваемость.
                </p>
                {childrenError && (
                    <p className="text-xs text-red-500 mt-4">{childrenError}</p>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Выбор ребёнка */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-3">
                    <Users className="w-4 h-4 text-slate-400" />
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                        Мои дети
                    </span>
                </div>
                <div className="flex flex-wrap gap-2">
                    {children.map((kid: Child) => {
                        const active = kid.studentId === childId;
                        return (
                            <button
                                key={kid.studentId}
                                onClick={() => selectChild(kid.studentId)}
                                className={`px-4 py-2.5 rounded-xl border-2 font-bold text-sm transition-all ${active
                                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                                    : 'border-slate-100 bg-white text-slate-500 hover:border-slate-300'
                                    }`}
                            >
                                {kid.fullName}
                                {kid.className && <span className="text-xs font-medium opacity-60"> • {kid.className}</span>}
                            </button>
                        );
                    })}
                </div>
            </div>

            {loading && (
                <div className="bg-white rounded-2xl border border-slate-100 p-8 flex items-center justify-center gap-3 text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Загрузка успеваемости...
                </div>
            )}

            {!loading && error && (
                <div className="bg-red-50 border border-red-100 rounded-2xl p-4 text-red-600 text-sm">
                    {error}
                </div>
            )}

            {!loading && !error && selectedChild && (
                <>
                    {/* Заголовок */}
                    <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-100 shadow-sm">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-2xl bg-slate-900 flex items-center justify-center shadow-xl rotate-2 shrink-0">
                                <Award className="w-7 h-7 text-yellow-400" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-xl sm:text-2xl font-black leading-tight text-slate-800 truncate">
                                    {selectedChild.fullName}
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-400 font-bold flex items-center gap-2 truncate">
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                    {selectedChild.className && <span>{selectedChild.className}</span>}
                                    <span className="text-slate-300">• успеваемость</span>
                                </p>
                            </div>
                        </div>

                    </header>

                    {/* Приветствие родителю */}
                    <ParentGreeting childId={selectedChild.studentId} />

                    {/* Тревожный баннер */}
                    {risk && (
                        <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-4">
                            <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                            <div>
                                <p className="font-black text-amber-800 text-sm">
                                    Ребёнок в зоне риска
                                </p>
                                <p className="text-xs text-amber-700 mt-1">
                                    {risk.reasons?.map((r: string) =>
                                        r === 'low_average' ? 'низкий средний балл'
                                            : r === 'dropping' ? 'падение по предметам'
                                                : r === 'many_absences' ? 'многие пропуски'
                                                    : r
                                    ).join(' • ') || 'есть тревожные признаки'}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Статистика */}
                    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard
                            title="Средний балл"
                            value={stats.avg.toFixed(2)}
                            icon={Star}
                            gradient={avgGradient(stats.avg)}
                            subValue="/ 10.0"
                        />
                        <StatCard
                            title="Предметов"
                            value={groups.length}
                            icon={BookOpen}
                            gradient="from-blue-500 to-indigo-600"
                        />
                        <StatCard
                            title="Всего оценок"
                            value={stats.total}
                            icon={TrendingUp}
                            gradient="from-violet-500 to-purple-600"
                        />
                        <StatCard
                            title="Сильный предмет"
                            value={stats.best.split(' ')[0] || '—'}
                            icon={Award}
                            gradient="from-emerald-500 to-teal-600"
                        />
                    </section>

                    {/* Совет родителю от ИИ */}
                    <ParentAdviceCard childId={selectedChild.studentId} childName={selectedChild.fullName} />

                    {/* Итоговые оценки */}
                    {finals.length > 0 && (
                        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                                <Award className="w-4 h-4 text-amber-500" />
                                <h2 className="font-black text-slate-800 text-sm">Итоговые оценки</h2>
                            </div>
                            <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                                {[...finals]
                                    .sort((a, b) =>
                                        (a.subjectName || '').localeCompare(b.subjectName || '', 'ru')
                                        || a.kind.localeCompare(b.kind)
                                        || a.quarter - b.quarter
                                    )
                                    .map(f => (
                                        <div
                                            key={`${f.subjectId}-${f.kind}-${f.quarter}`}
                                            className={`rounded-xl border-2 p-2.5 flex items-center justify-between gap-2 ${
                                                f.kind === 'Annual'
                                                    ? 'border-violet-200 bg-violet-50/40'
                                                    : 'border-amber-200 bg-amber-50/30'
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <div className="text-[10px] font-bold text-slate-400 uppercase truncate">
                                                    {f.kind === 'Annual' ? 'Год' : `${f.quarter} четв.`}
                                                </div>
                                                <div className="text-xs font-bold text-slate-700 truncate">
                                                    {f.subjectName}
                                                </div>
                                            </div>
                                            <div className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm ${
                                                f.kind === 'Annual'
                                                    ? 'bg-violet-100 text-violet-700'
                                                    : 'bg-amber-100 text-amber-700'
                                            }`}>
                                                {f.value}
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        </section>
                    )}

                    {/* Предметы */}
                    <section className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-slate-400" />
                            <h2 className="font-black text-slate-800 text-sm">Оценки по предметам</h2>
                        </div>

                        <div className="divide-y divide-slate-50">
                            {groups.length === 0 && (
                                <div className="p-6 text-center text-sm text-slate-400">
                                    Оценок ещё нет
                                </div>
                            )}
                            {groups.map((g) => (
                                <div key={g.subject} className="px-5 py-4 flex items-center gap-4 hover:bg-slate-50 transition-colors">
                                    <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold text-slate-700 text-sm truncate">{g.subject}</p>
                                        <p className="text-[11px] text-slate-400">
                                            {g.grades.length} оценок{g.lastUpdate ? ` • последняя ${new Date(g.lastUpdate).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}` : ''}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                        {[...g.grades].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 4).map((gr, i) => (
                                            <span
                                                key={i}
                                                className={`w-7 h-7 rounded-lg border flex items-center justify-center text-xs font-black ${gradeColor(gr.value)}`}
                                            >
                                                {gr.value}
                                            </span>
                                        ))}
                                    </div>

                                    <span className={`px-3 py-1 rounded-xl font-black text-sm ${g.average >= 8 ? 'text-emerald-600' : g.average >= 5 ? 'text-amber-600' : 'text-red-600'}`}>
                                        {g.average.toFixed(2)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
