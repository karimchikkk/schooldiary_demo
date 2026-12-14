import { useEffect, useState } from 'react';
import { BookOpen, CalendarDays, ChevronRight } from 'lucide-react';
import { api, Homework } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

interface DayItem {
    date: Date;
    label: string;
    homeworks: Homework[];
}

/** Сдвигает дату на дни вперёд, не теряя часовой пояс. */
function addDays(date: Date, days: number): Date {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
}

function toIso(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/**
 * Домашние задания на сегодня и завтра одним блоком.
 * Раньше приходилось искать их в расписании по дням.
 */
export default function HomeworkToday() {
    const { user } = useAuth();
    const [items, setItems] = useState<DayItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            if (!user?.classId) {
                setLoading(false);
                return;
            }

            try {
                const today = new Date();
                const start = toIso(today);
                const end = toIso(addDays(today, 1));

                const list = await api.homeworks.getByClassAndPeriod(user.classId, start, end);

                if (cancelled) return;

                const todayIso = toIso(today);
                const tomorrowIso = toIso(addDays(today, 1));

                const build = (iso: string, label: string): DayItem => ({
                    date: new Date(iso),
                    label,
                    homeworks: list.filter((h) => (h.date || '').slice(0, 10) === iso),
                });

                setItems([
                    build(todayIso, 'Сегодня'),
                    build(tomorrowIso, 'Завтра'),
                ]);
            } catch (e) {
                if (!cancelled) setError('Не удалось загрузить задания');
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        load();
        return () => {
            cancelled = true;
        };
    }, [user?.classId]);

    if (loading) {
        return (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 animate-pulse">
                <div className="h-5 bg-slate-100 rounded w-40 mb-4" />
                <div className="h-16 bg-slate-50 rounded-xl" />
            </div>
        );
    }

    if (error) return null;

    const total = items.reduce((sum, i) => sum + i.homeworks.length, 0);

    return (
        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <header className="flex items-center gap-2.5 px-5 pt-4 pb-3">
                <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                    <BookOpen className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                    <h2 className="font-bold text-slate-800 text-sm sm:text-base">Что задали</h2>
                    <p className="text-[11px] text-slate-400">
                        {total === 0 ? 'на сегодня и завтра' : `заданий: ${total}`}
                    </p>
                </div>
            </header>

            <div className="px-5 pb-5 space-y-4">
                {total === 0 && (
                    <div className="text-center py-6">
                        <CalendarDays className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                        <p className="text-sm text-slate-400 font-medium">
                            На сегодня и завтра заданий нет
                        </p>
                    </div>
                )}

                {items.map((day) =>
                    day.homeworks.length === 0 ? null : (
                        <div key={day.label}>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    {day.label}
                                </span>
                                <span className="text-[11px] text-slate-300">
                                    {day.date.toLocaleDateString('ru-RU', {
                                        day: 'numeric',
                                        month: 'long',
                                    })}
                                </span>
                                <div className="flex-1 h-px bg-slate-100" />
                            </div>

                            <ul className="space-y-1.5">
                                {day.homeworks.map((hw) => (
                                    <li
                                        key={hw.id}
                                        className="group flex items-start gap-2.5 p-2.5 rounded-xl hover:bg-slate-50 transition-colors"
                                    >
                                        <ChevronRight className="w-3.5 h-3.5 text-slate-300 mt-1 shrink-0" />
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-slate-700 truncate">
                                                {hw.subjectName}
                                            </p>
                                            <p className="text-[13px] text-slate-500 leading-snug">
                                                {hw.homeWork || '—'}
                                            </p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )
                )}
            </div>
        </section>
    );
}
