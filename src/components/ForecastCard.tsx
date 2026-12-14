import { useEffect, useState } from 'react';
import { Target, TrendingDown, TrendingUp } from 'lucide-react';
import { api, GradeForecast } from '../lib/api';

/** Цвет оценки по 10-балльной шкале. */
function gradeColor(grade: number): string {
    if (grade >= 9) return 'bg-emerald-500';
    if (grade >= 7) return 'bg-teal-500';
    if (grade >= 5) return 'bg-amber-500';
    if (grade >= 4) return 'bg-orange-500';
    return 'bg-rose-500';
}

function gradeTextColor(grade: number): string {
    if (grade >= 9) return 'text-emerald-600';
    if (grade >= 7) return 'text-teal-600';
    if (grade >= 5) return 'text-amber-600';
    if (grade >= 4) return 'text-orange-600';
    return 'text-rose-600';
}

/**
 * Прогноз оценки за четверть по каждому предмету.
 * Все числа считает сервер, здесь только показ.
 */
export default function ForecastCard() {
    const [items, setItems] = useState<GradeForecast[]>([]);
    const [loading, setLoading] = useState(true);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        let cancelled = false;

        api.analytics
            .forecast()
            .then((data) => {
                if (!cancelled) setItems(data);
            })
            .catch(() => {
                if (!cancelled) setItems([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    if (loading) {
        return (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 animate-pulse">
                <div className="h-5 bg-slate-100 rounded w-48 mb-4" />
                <div className="h-20 bg-slate-50 rounded-xl" />
            </div>
        );
    }

    if (items.length === 0) return null;

    const shown = open ? items : items.slice(0, 4);
    const average =
        items.reduce((sum, i) => sum + i.forecastGrade, 0) / items.length;

    return (
        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <header className="flex items-center gap-2.5 px-5 pt-4 pb-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                    <Target className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="flex-1">
                    <h2 className="font-bold text-slate-800 text-sm sm:text-base">
                        Прогноз за четверть
                    </h2>
                    <p className="text-[11px] text-slate-400">
                        если оценки останутся такими же
                    </p>
                </div>
                <div className="text-right">
                    <p className={`text-xl font-black leading-none ${gradeTextColor(Math.round(average))}`}>
                        {average.toFixed(1)}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">в среднем</p>
                </div>
            </header>

            <div className="px-5 pb-4 space-y-1">
                {shown.map((item) => (
                    <div key={item.subject} className="py-2">
                        <div className="flex items-center gap-3">
                            <span className="text-sm text-slate-700 font-medium flex-1 truncate">
                                {item.subject}
                            </span>

                            {/* Тренд внутри четверти */}
                            {typeof item.trend === 'number' && Math.abs(item.trend) >= 0.3 && (
                                <span
                                    className={`flex items-center gap-0.5 text-[11px] font-bold ${
                                        item.trend > 0 ? 'text-emerald-600' : 'text-rose-500'
                                    }`}
                                >
                                    {item.trend > 0 ? (
                                        <TrendingUp className="w-3 h-3" />
                                    ) : (
                                        <TrendingDown className="w-3 h-3" />
                                    )}
                                    {item.trend > 0 ? '+' : ''}
                                    {item.trend.toFixed(1)}
                                </span>
                            )}

                            <span className="text-xs text-slate-400 tabular-nums">
                                {item.currentAverage.toFixed(2)}
                            </span>

                            <span
                                className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-black text-white ${gradeColor(
                                    item.forecastGrade
                                )}`}
                            >
                                {item.forecastGrade}
                            </span>
                        </div>

                        {/* Подсказка: что нужно для следующей оценки */}
                        {item.toNextHint && (
                            <p className="text-[11px] text-slate-400 mt-1 pl-0.5">
                                {item.toNextHint}
                            </p>
                        )}
                    </div>
                ))}
            </div>

            {items.length > 4 && (
                <button
                    onClick={() => setOpen((v) => !v)}
                    className="w-full py-2.5 text-xs font-bold text-indigo-600 hover:bg-indigo-50 transition-colors border-t border-slate-50"
                >
                    {open ? 'Свернуть' : `Показать все ${items.length} предметов`}
                </button>
            )}
        </section>
    );
}
