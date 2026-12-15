import { useEffect, useState, useMemo } from 'react';
import {
    TrendingUp, BookOpen, AlertCircle, RefreshCw, Star, MinusCircle,
    LayoutGrid, Zap, Search, ChevronRight, // Незначительные ошибки
    Award, Clock, ArrowUpRight, ArrowDownRight, X, Info, CheckCircle2
} from 'lucide-react';
import { api, Grade, FinalGrade } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import GreetingBanner from '../../components/GreetingBanner';
import AnalysisCard from '../../components/AnalysisCard';
import HomeworkToday from '../../components/HomeworkToday';
import ForecastCard from '../../components/ForecastCard';

// =========================================
// TYPES & INTERFACES
// =========================================
interface SubjectGroup {
    subjectId: number;
    subject: string;
    grades: Grade[];
    average: number;
    trend: 'up' | 'down' | 'stable';
    lastUpdate: string | null;
}

interface PageStats {
    totalGrades: number;
    bestSubject: string;
    worstSubject: string;
    median: number;
}

// =========================================
// UTILS & COLOR LOGIC (10-POINT SYSTEM)
// =========================================
const gradeUtils = {
    getColor: (value: number): string => {
        const v = Number(value);
        if (v >= 9) return 'bg-emerald-100 text-emerald-700 border-emerald-200 ring-emerald-500/20';
        if (v >= 7) return 'bg-blue-100 text-blue-700 border-blue-200 ring-blue-500/20';
        if (v >= 5) return 'bg-amber-100 text-amber-700 border-amber-200 ring-amber-500/20';
        if (v >= 3) return 'bg-orange-100 text-orange-700 border-orange-200 ring-orange-500/20';
        return 'bg-red-100 text-red-700 border-red-200 ring-red-500/20';
    },

    getAvgTextColor: (avg: number): string => {
        if (avg === 0) return 'text-slate-400';
        if (avg >= 8.5) return 'text-emerald-600';
        if (avg >= 6.5) return 'text-blue-600';
        if (avg >= 4.5) return 'text-amber-600';
        return 'text-red-600';
    },

    getAvgGradient: (avg: number): string => {
        if (avg === 0) return 'from-slate-400 to-slate-500';
        if (avg >= 8.5) return 'from-emerald-500 to-green-600 shadow-emerald-200';
        if (avg >= 6.5) return 'from-blue-500 to-indigo-600 shadow-blue-200';
        if (avg >= 4.5) return 'from-amber-500 to-orange-500 shadow-amber-200';
        return 'from-red-500 to-red-600 shadow-red-200';
    },

    calculateTrend: (grades: Grade[]): 'up' | 'down' | 'stable' => {
        if (grades.length < 2) return 'stable';
        const recent = Number(grades[0].value);
        const previous = Number(grades[1].value);
        if (recent > previous) return 'up';
        if (recent < previous) return 'down';
        return 'stable';
    }
};

// =========================================
// SUB-COMPONENTS
// =========================================
const StatCard = ({ title, value, icon: Icon, gradient, subValue }: any) => (
    <div className="bg-white p-3 sm:p-6 rounded-2xl sm:rounded-[2.5rem] border-2 border-slate-100 shadow-sm hover:shadow-md transition-all flex items-center gap-3 sm:gap-5 group">
        <div className={`w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform duration-500 shrink-0`}>
            <Icon className="w-5 h-5 sm:w-7 sm:h-7" />
        </div>
        <div className="min-w-0 flex-1">
            <p className="text-slate-400 font-bold text-[8px] sm:text-[10px] uppercase tracking-[0.15em] sm:tracking-[0.2em] truncate">{title}</p>
            <div className="flex items-baseline gap-1 sm:gap-2 min-w-0">
                <p className="text-xl sm:text-3xl font-black text-slate-800 tracking-tight truncate">{value}</p>
                {subValue && <span className="text-[10px] sm:text-xs font-bold text-slate-400 shrink-0">{subValue}</span>}
            </div>
        </div>
    </div>
);

const SubjectModal = ({ group, onClose }: { group: SubjectGroup, onClose: () => void }) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
        <div className="bg-white w-full max-w-md sm:max-w-2xl rounded-2xl sm:rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className={`p-4 sm:p-6 lg:p-8 bg-gradient-to-r ${gradeUtils.getAvgGradient(group.average)} text-white flex justify-between items-start`}>
                <div>
                    <h4 className="text-xl sm:text-2xl lg:text-3xl font-black mb-1 truncate">{group.subject}</h4>
                    <p className="opacity-80 font-medium text-xs sm:text-sm">Полная история успеваемости</p>
                </div>
                <button onClick={onClose} className="p-1.5 sm:p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors">
                    <X className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
            </div>
            <div className="p-4 sm:p-6 lg:p-8 max-h-[60vh] overflow-y-auto">
                <div className="space-y-3 sm:space-y-4">
                    {group.grades.map((grade, i) => (
                        <div key={i} className="flex items-center justify-between p-3 sm:p-4 bg-slate-50 rounded-xl sm:rounded-2xl border border-slate-100 hover:border-blue-200 transition-colors">
                            <div className="flex items-center gap-3 sm:gap-4">
                                <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl flex items-center justify-center font-black text-lg sm:text-xl border-2 ${gradeUtils.getColor(grade.value)}`}>
                                    {grade.value}
                                </div>
                                <div className="min-w-0">
                                    <p className="font-bold text-slate-700 text-sm sm:text-base truncate">Оценка за занятие</p>
                                    <p className="text-[10px] sm:text-xs text-slate-400 font-medium">{new Date(grade.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <span className="px-2 sm:px-3 py-0.5 sm:py-1 bg-white border rounded-full text-[8px] sm:text-[10px] font-black text-slate-400 uppercase tracking-tighter">Выставлена</span>
                            </div>
                            {grade.comment && (
                                <p className="text-[10px] sm:text-xs text-slate-500 mt-1 italic truncate">💬 {grade.comment}</p>
                            )}
                        </div>
                    ))}
                </div>
            </div>
            <div className="p-4 sm:p-6 bg-slate-50 border-t flex justify-center">
                <button onClick={onClose} className="px-6 sm:px-8 py-2 sm:py-3 bg-slate-800 text-white rounded-xl sm:rounded-2xl font-bold hover:bg-slate-700 transition-all active:scale-95 text-xs sm:text-sm">
                    Закрыть отчет
                </button>
            </div>
        </div>
    </div>
);

// =========================================
// MAIN PAGE COMPONENT
// =========================================
export default function GradesPage() {
    const { user } = useAuth();
    const [groups, setGroups] = useState<SubjectGroup[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [filterType, setFilterType] = useState<'all' | 'high' | 'low'>('all');
    const [selectedGroup, setSelectedGroup] = useState<SubjectGroup | null>(null);
    const [finals, setFinals] = useState<FinalGrade[]>([]);
    const [, setClassName] = useState('');

    const loadData = async () => {
        const currentId = user?.userId || (user as any)?.id;
        if (!currentId) {
            // Пользователь ещё не поднялся — не остаёмся на вечной загрузке.
            setLoading(false);
            return;
        }

        setLoading(true);
        setError('');

        try {
            const [subjectsData, gradesData, classesData, finalsData] = await Promise.all([
                api.subjects.all().catch(() => []),
                api.grades.getByUser(currentId).catch(() => []),
                api.classes.all().catch(() => []),
                api.finalGrades.getByUser(currentId).catch(() => []),
            ]);

            setFinals(Array.isArray(finalsData) ? finalsData : []);

            if (Array.isArray(classesData)) {
                const userClassId = Number(user?.classId);
                const myClass = classesData.find((c: any) => c.id === userClassId);
                if (myClass) setClassName(myClass.name);
            }

            const groupsMap = new Map<string, SubjectGroup>();
            if (Array.isArray(subjectsData)) {
                subjectsData.forEach((sub: any) => {
                    if (!sub.name) return;
                    groupsMap.set(sub.name, {
                        subjectId: sub.id,
                        subject: sub.name,
                        grades: [],
                        average: 0,
                        trend: 'stable',
                        lastUpdate: null
                    });
                });
            }

            if (Array.isArray(gradesData)) {
                gradesData.forEach((g: any, index: number) => {
                    const subjectName = g.subjectName || g.SubjectName || g.subject?.name || 'Неизвестный предмет';
                    if (!groupsMap.has(subjectName)) {
                        groupsMap.set(subjectName, {
                            subjectId: index + 5000,
                            subject: String(subjectName),
                            grades: [],
                            average: 0,
                            trend: 'stable',
                            lastUpdate: null
                        });
                    }
                    groupsMap.get(subjectName)!.grades.push(g);
                });
            }

            const processed = Array.from(groupsMap.values())
                .filter(group => group.subject && group.subject.trim() !== '' && group.subject !== 'undefined')
                .map(group => {
                    const sortedGrades = [...group.grades].sort((a, b) =>
                        new Date(b.date).getTime() - new Date(a.date).getTime()
                    );
                    const validGrades = sortedGrades.filter(g => !isNaN(Number(g.value)));
                    const avg = validGrades.length > 0
                        ? validGrades.reduce((sum, g) => sum + Number(g.value), 0) / validGrades.length
                        : 0;
                    return {
                        ...group,
                        grades: sortedGrades,
                        average: Number(avg.toFixed(2)),
                        trend: gradeUtils.calculateTrend(validGrades),
                        lastUpdate: sortedGrades.length > 0 ? sortedGrades[0].date : null
                    };
                });

            setGroups(processed.sort((a, b) => a.subject.localeCompare(b.subject)));
        } catch (err) {
            console.error('System Load Error:', err);
            setError('Системная ошибка при получении данных ведомости');
        } finally {
            setTimeout(() => setLoading(false), 600);
        }
    };

    useEffect(() => { loadData(); }, [user]);

    const filteredGroups = useMemo(() => {
        let result = groups.filter(g => {
            const matchesSearch = g.subject.toLowerCase().includes(searchQuery.toLowerCase());
            const avg = Number(g.average);
            if (filterType === 'high') return matchesSearch && !isNaN(avg) && avg >= 8;
            if (filterType === 'low') return matchesSearch && !isNaN(avg) && avg > 0 && avg < 5;
            return matchesSearch;
        });

        // Сортировка в зависимости от фильтра
        if (filterType === 'high') {
            result = [...result].sort((a, b) => b.average - a.average); // по убыванию
        } else if (filterType === 'low') {
            result = [...result].sort((a, b) => a.average - b.average); // по возрастанию
        } else {
            result = [...result].sort((a, b) => a.subject.localeCompare(b.subject, 'ru')); // по алфавиту
        }
        return result;
    }, [groups, searchQuery, filterType]);

    const stats: PageStats = useMemo(() => {
        const withGrades = groups.filter(g => g.grades.length > 0);
        if (withGrades.length === 0) return { totalGrades: 0, bestSubject: '—', worstSubject: '—', median: 0 };
        const sortedByAvg = [...withGrades].sort((a, b) => b.average - a.average);
        const allValues = withGrades.flatMap(g => g.grades.map(gr => Number(gr.value))).sort((a, b) => a - b);
        return {
            totalGrades: withGrades.reduce((s, g) => s + g.grades.length, 0),
            bestSubject: sortedByAvg[0].subject,
            worstSubject: sortedByAvg[sortedByAvg.length - 1].subject,
            median: allValues[Math.floor(allValues.length / 2)] || 0
        };
    }, [groups]);

    const overallAvg = useMemo(() => {
        const items = groups.filter(g => g.grades.length > 0);
        return items.length > 0 ? items.reduce((s, g) => s + g.average, 0) / items.length : 0;
    }, [groups]);

    if (loading) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 space-y-6 sm:space-y-8">
                <div className="relative">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 border-[5px] sm:border-[6px] border-slate-200 border-t-blue-600 rounded-full animate-spin" />
                    <Zap className="absolute inset-0 m-auto w-6 h-6 sm:w-8 sm:h-8 lg:w-10 lg:h-10 text-blue-600 animate-pulse" />
                </div>
                <div className="text-center">
                    <h2 className="text-lg sm:text-xl font-black text-slate-800 uppercase tracking-widest">Загрузка системы</h2>
                    <p className="text-slate-400 font-bold text-[10px] sm:text-sm">Синхронизация данных с сервером успеваемости...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full mx-auto px-2 sm:px-4 lg:px-6 py-4 sm:py-6 lg:py-8 space-y-4 sm:space-y-6 font-sans text-slate-900 bg-slate-50/30">

            {/* TOP ACTION BAR */}
            <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 lg:gap-6 bg-white p-4 sm:p-6 lg:p-8 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-100">
                <div className="flex items-center gap-3 sm:gap-4 lg:gap-6 w-full lg:w-auto">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-2xl sm:rounded-3xl bg-slate-900 flex items-center justify-center shadow-xl rotate-3 shrink-0">
                        <Award className="w-6 h-6 sm:w-8 sm:h-8 lg:w-10 lg:h-10 text-yellow-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-tight text-slate-800">
                            Учебный профиль
                        </h1>
                        <p className="text-slate-400 font-bold flex items-center gap-1 sm:gap-2 mt-1 min-w-0 text-xs sm:text-sm truncate">
                            <Clock className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
                            <span className="truncate">{user?.fullName || 'Авторизованный пользователь'}</span>
                            {user?.className && <span className="shrink-0">• {user.className}</span>}
                            <span className="shrink-0 text-slate-300">• профиль ученика</span>
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-4 lg:mt-0">
                    <button
                        onClick={loadData}
                        className="p-3 sm:p-4 bg-blue-600 text-white rounded-xl sm:rounded-2xl shadow-lg shadow-blue-200 hover:bg-blue-700 hover:scale-105 active:scale-95 transition-all group"
                    >
                        <RefreshCw className="w-5 h-5 sm:w-6 sm:h-6 group-hover:rotate-180 transition-transform duration-1000" />
                    </button>
                </div>
            </header>

            {/* ПРИВЕТСТВИЕ И АНАЛИЗ */}
            <GreetingBanner />

            {/* DASHBOARD STATS */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
                <StatCard
                    title="Средний балл"
                    value={overallAvg.toFixed(2)}
                    icon={Star}
                    gradient={gradeUtils.getAvgGradient(overallAvg)}
                    subValue="/ 10.0"
                />
                <StatCard
                    title="Активные курсы"
                    value={groups.length}
                    icon={BookOpen}
                    gradient="from-blue-500 to-indigo-600"
                />
                <StatCard
                    title="Всего оценок"
                    value={stats.totalGrades}
                    icon={TrendingUp}
                    gradient="from-violet-500 to-purple-600"
                    subValue={`мед. ${stats.median}`}
                />
                <StatCard
                    title="Топ предмет"
                    value={stats.bestSubject.split(' ')[0] || '—'}
                    icon={Award}
                    gradient="from-emerald-500 to-teal-600"
                />
            </section>

            {/* ИТОГОВЫЕ ОЦЕНКИ: четвертные и годовая */}
            {finals.length > 0 && (
                <section className="bg-white rounded-2xl sm:rounded-[2.5rem] border border-slate-100 shadow-sm p-4 sm:p-6">
                    <div className="flex items-center gap-2 mb-4">
                        <Award className="w-5 h-5 sm:w-6 sm:h-6 text-amber-500" />
                        <h3 className="text-sm sm:text-base font-black text-slate-700 uppercase tracking-wider">
                            Итоговые оценки
                        </h3>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
                        {[...finals]
                            .sort((a, b) =>
                                (a.subjectName || '').localeCompare(b.subjectName || '', 'ru')
                                || a.kind.localeCompare(b.kind)
                                || a.quarter - b.quarter
                            )
                            .map(f => (
                                <div
                                    key={`${f.subjectId}-${f.kind}-${f.quarter}`}
                                    className={`rounded-xl border-2 p-3 flex items-center justify-between gap-2 ${
                                        f.kind === 'Annual'
                                            ? 'border-violet-200 bg-violet-50/40'
                                            : 'border-amber-200 bg-amber-50/30'
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <div className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase truncate">
                                            {f.kind === 'Annual' ? 'Год' : `${f.quarter} четв.`}
                                        </div>
                                        <div className="text-xs sm:text-sm font-bold text-slate-700 truncate">
                                            {f.subjectName}
                                        </div>
                                    </div>
                                    <div className={`shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center font-black text-base ${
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

            {/* РАЗБОР УСПЕВАЕМОСТИ */}
            <AnalysisCard />

            {/* ЗАДАНИЯ И ПРОГНОЗ — рядом на широком экране */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
                <HomeworkToday />
                <ForecastCard />
            </div>

            {/* SEARCH & FILTERS */}
            <div className="flex flex-col md:flex-row gap-3 sm:gap-4 items-center bg-white p-3 sm:p-4 rounded-2xl border border-slate-100 shadow-sm">
                <div className="relative flex-grow w-full">
                    <Search className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-slate-300" />
                    <input
                        type="text"
                        placeholder="Поиск по дисциплинам..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-12 sm:pl-14 pr-4 sm:pr-6 py-3 sm:py-4 bg-slate-50 rounded-xl sm:rounded-2xl border-none focus:ring-2 focus:ring-blue-500 font-bold text-slate-600 text-sm sm:text-base"
                    />
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 p-1 bg-slate-50 rounded-xl sm:rounded-2xl w-full md:w-auto">
                    {(['all', 'high', 'low'] as const).map((type) => (
                        <button
                            key={type}
                            onClick={() => setFilterType(type)}
                            className={`px-4 sm:px-5 lg:px-6 py-2 sm:py-3 rounded-lg sm:rounded-xl font-black text-[8px] sm:text-[10px] uppercase tracking-widest transition-all ${filterType === type ? 'bg-white shadow-sm text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            {type === 'all' ? 'Все' : type === 'high' ? 'Топ' : 'Риск'}
                        </button>
                    ))}
                </div>
            </div>

            {/* MAIN CONTENT GRID */}
            {filteredGroups.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 sm:py-24 lg:py-32 bg-white rounded-2xl sm:rounded-3xl border-2 border-dashed border-slate-100 space-y-3 sm:space-y-4">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 bg-slate-50 rounded-full flex items-center justify-center">
                        <Search className="w-8 h-8 sm:w-10 sm:h-10 text-slate-200" />
                    </div>
                    <p className="text-slate-400 font-black uppercase tracking-widest text-xs sm:text-sm">Ничего не найдено</p>
                </div>
            ) : (
                <main className="grid gap-4 sm:gap-6 lg:gap-8 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
                    {filteredGroups.map(group => {
                        const hasGrades = group.grades.length > 0;
                        const isAtRisk = hasGrades && group.average < 5;

                        return (
                            <article
                                key={group.subjectId}
                                onClick={() => hasGrades && setSelectedGroup(group)}
                                className={`group bg-white rounded-2xl sm:rounded-[2.5rem] border-2 transition-all duration-500 flex flex-col cursor-pointer overflow-hidden
                                ${isAtRisk ? 'border-red-100 bg-red-50/10' : 'border-white hover:border-blue-200 shadow-sm hover:shadow-xl hover:shadow-blue-100/50'}`}
                            >
                                <div className="p-4 sm:p-6 lg:p-8 pb-3 sm:pb-4">
                                    <div className="flex justify-between items-start mb-4 sm:mb-6">
                                        <div className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 group-hover:bg-blue-50 transition-colors`}>
                                            <LayoutGrid className={`w-5 h-5 sm:w-6 sm:h-6 ${isAtRisk ? 'text-red-400' : 'text-blue-500'}`} />
                                        </div>
                                        {hasGrades && (
                                            <div className="text-right">
                                                <div className={`text-3xl sm:text-4xl font-black leading-none ${gradeUtils.getAvgTextColor(group.average)}`}>
                                                    {group.average.toFixed(2)}
                                                </div>
                                                <div className="flex items-center justify-end gap-1 mt-1">
                                                    {group.trend === 'up' && <ArrowUpRight className="w-3 h-3 sm:w-4 sm:h-4 text-emerald-500" />}
                                                    {group.trend === 'down' && <ArrowDownRight className="w-3 h-3 sm:w-4 sm:h-4 text-red-500" />}
                                                    <span className="text-[8px] sm:text-[10px] font-black text-slate-300 uppercase tracking-tighter">Средний балл</span>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <h3 className="text-xl sm:text-2xl font-black text-slate-800 leading-tight mb-2 sm:mb-3 group-hover:text-blue-600 transition-colors break-words">
                                        {group.subject}
                                    </h3>

                                    <div className="flex items-center gap-2 sm:gap-3">
                                        <span className={`flex items-center gap-1.5 px-2 sm:px-3 py-1 rounded-full text-[8px] sm:text-[10px] font-black uppercase tracking-widest ${hasGrades ? 'bg-slate-100 text-slate-500' : 'bg-orange-100 text-orange-600'}`}>
                                            {hasGrades ? <CheckCircle2 className="w-3 h-3" /> : <Info className="w-3 h-3" />}
                                            {hasGrades ? `${group.grades.length} Оценок` : 'Нет данных'}
                                        </span>
                                    </div>
                                </div>

                                <div className="px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex-grow">
                                    {hasGrades ? (
                                        <div className="space-y-4 sm:space-y-6">
                                            <div className="flex flex-wrap gap-2">
                                                {group.grades.slice(0, 8).map((grade, idx) => (
                                                    <div
                                                        key={idx}
                                                        className={`w-10 h-10 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl border-2 flex items-center justify-center font-black text-base sm:text-lg shadow-sm transition-all hover:scale-110 hover:-rotate-6 ${gradeUtils.getColor(grade.value)}`}
                                                    >
                                                        {grade.value}
                                                    </div>
                                                ))}
                                                {group.grades.length > 8 && (
                                                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-slate-50 border-2 border-dashed border-slate-200 flex items-center justify-center text-[10px] sm:text-xs font-black text-slate-400">
                                                        +{group.grades.length - 8}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="h-1.5 sm:h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-1000 bg-gradient-to-r ${gradeUtils.getAvgGradient(group.average)}`}
                                                    style={{ width: `${Math.min(group.average * 10, 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="h-full flex flex-col items-center justify-center py-6 sm:py-10 border-2 border-dashed border-slate-50 rounded-xl sm:rounded-2xl opacity-40">
                                            <MinusCircle className="w-8 h-8 sm:w-10 sm:h-10 text-slate-300 mb-1 sm:mb-2" />
                                            <p className="text-[8px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Ожидание данных</p>
                                        </div>
                                    )}
                                </div>

                                {hasGrades && (
                                    <div className="mt-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 bg-slate-50/50 border-t border-slate-50 flex items-center justify-between group-hover:bg-blue-50/50 transition-colors">
                                        <div className="flex items-center gap-1.5 sm:gap-2">
                                            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 animate-pulse" />
                                            <span className="text-[8px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                Обновлено: {group.lastUpdate ? new Date(group.lastUpdate).toLocaleDateString() : '—'}
                                            </span>
                                        </div>
                                        <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </main>
            )}

            {selectedGroup && (
                <SubjectModal
                    group={selectedGroup}
                    onClose={() => setSelectedGroup(null)}
                />
            )}

            {error && (
                <div className="fixed bottom-6 sm:bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-3 sm:gap-4 bg-red-600 text-white px-4 sm:px-8 py-3 sm:py-5 rounded-xl sm:rounded-2xl shadow-2xl animate-bounce">
                    <AlertCircle className="w-5 h-5 sm:w-6 sm:h-6" />
                    <p className="font-black uppercase text-[10px] sm:text-xs tracking-widest">{error}</p>
                </div>
            )}

            <footer className="pt-6 sm:pt-10 pb-12 sm:pb-20 text-center">
                <p className="text-slate-300 font-bold text-[8px] sm:text-[10px] uppercase tracking-[0.3em]">
                    University Grade Analysis System © 2026 • Build 4.0.1
                </p>
            </footer>
        </div>
    );
}