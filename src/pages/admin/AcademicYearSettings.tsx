import { useEffect, useState } from 'react';
import { Calendar, Plus, Trash2, Save, AlertCircle, Check, Loader2 } from 'lucide-react';
import { api, AcademicYear, PeriodKind } from '../../lib/api';

interface DraftPeriod {
    key: string;
    kind: PeriodKind;
    name: string;
    order: number;
    startDate: string;
    endDate: string;
}

const DEFAULT_QUARTERS = ['I четверть', 'II четверть', 'III четверть', 'IV четверть'];

let keySeq = 0;
const nextKey = () => `p${++keySeq}`;

function toDraft(year: AcademicYear): DraftPeriod[] {
    return year.periods
        .map(p => ({
            key: nextKey(),
            kind: p.kind,
            name: p.name,
            order: p.order,
            startDate: p.startDate.split('T')[0],
            endDate: p.endDate.split('T')[0],
        }))
        .sort((a, b) => (a.kind === b.kind ? a.order - b.order : a.kind === 'Quarter' ? -1 : 1));
}

export default function AcademicYearSettings() {
    const [year, setYear] = useState<AcademicYear | null>(null);
    const [periods, setPeriods] = useState<DraftPeriod[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    useEffect(() => {
        api.academicYears.current()
            .then(y => {
                setYear(y);
                setPeriods(toDraft(y));
            })
            .catch(e => setError(e instanceof Error ? e.message : 'Не удалось загрузить учебный год'))
            .finally(() => setLoading(false));
    }, []);

    const update = (key: string, patch: Partial<DraftPeriod>) => {
        setPeriods(prev => prev.map(p => (p.key === key ? { ...p, ...patch } : p)));
        setSuccess(false);
    };

    const addPeriod = (kind: PeriodKind) => {
        const sameKind = periods.filter(p => p.kind === kind);
        const nextOrder = sameKind.length > 0 ? Math.max(...sameKind.map(p => p.order)) + 1 : 1;

        setPeriods(prev => [
            ...prev,
            {
                key: nextKey(),
                kind,
                name: kind === 'Quarter' ? `${nextOrder} четверть` : 'Каникулы',
                order: nextOrder,
                startDate: '',
                endDate: '',
            },
        ]);
        setSuccess(false);
    };

    const removePeriod = (key: string) => {
        setPeriods(prev => prev.filter(p => p.key !== key));
        setSuccess(false);
    };

    /** Автозаполнение четырёх четвертей РБ для выбранного года. */
    const fillDefaultQuarters = () => {
        if (!year) return;
        const y = year.startYear;
        const defaults: DraftPeriod[] = [
            { key: nextKey(), kind: 'Quarter', name: DEFAULT_QUARTERS[0], order: 1, startDate: `${y}-09-01`, endDate: `${y}-11-01` },
            { key: nextKey(), kind: 'Quarter', name: DEFAULT_QUARTERS[1], order: 2, startDate: `${y}-11-10`, endDate: `${y}-12-24` },
            { key: nextKey(), kind: 'Quarter', name: DEFAULT_QUARTERS[2], order: 3, startDate: `${y + 1}-01-08`, endDate: `${y + 1}-03-21` },
            { key: nextKey(), kind: 'Quarter', name: DEFAULT_QUARTERS[3], order: 4, startDate: `${y + 1}-03-30`, endDate: `${y + 1}-05-31` },
        ];
        setPeriods(prev => [...prev.filter(p => p.kind !== 'Quarter'), ...defaults]);
        setSuccess(false);
    };

    const save = async () => {
        if (!year) return;
        setSaving(true);
        setError('');
        setSuccess(false);

        try {
            const payload = periods.map(p => ({
                kind: p.kind,
                name: p.name.trim(),
                order: p.order,
                startDate: p.startDate,
                endDate: p.endDate,
            }));

            const updated = await api.academicYears.replacePeriods(year.id, payload);
            setYear(updated);
            setPeriods(toDraft(updated));
            setSuccess(true);
            setTimeout(() => setSuccess(false), 2500);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Ошибка сохранения');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="h-32 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
            </div>
        );
    }

    if (!year) {
        return (
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-amber-700 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error || 'Текущий учебный год не настроен.'}</span>
            </div>
        );
    }

    const quarters = periods.filter(p => p.kind === 'Quarter');
    const holidays = periods.filter(p => p.kind === 'Holiday');

    const renderRow = (p: DraftPeriod) => (
        <div key={p.key} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <input
                value={p.name}
                onChange={e => update(p.key, { name: e.target.value })}
                className="sm:col-span-4 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Название"
            />
            <input
                type="date"
                value={p.startDate}
                onChange={e => update(p.key, { startDate: e.target.value })}
                className="sm:col-span-3 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
                type="date"
                value={p.endDate}
                onChange={e => update(p.key, { endDate: e.target.value })}
                className="sm:col-span-3 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
                onClick={() => removePeriod(p.key)}
                className="sm:col-span-2 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] sm:text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors"
            >
                <Trash2 className="w-3 h-3" /> Удалить
            </button>
        </div>
    );

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h3 className="font-semibold text-slate-700 flex items-center gap-2 text-sm sm:text-base">
                        <Calendar className="w-4 h-4 text-blue-600" />
                        Учебный год {year.displayName}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                        Даты четвертей и каникул хранятся в базе и задаются один раз в начале года.
                    </p>
                </div>
                <button
                    onClick={fillDefaultQuarters}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[10px] sm:text-xs font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all whitespace-nowrap"
                >
                    Заполнить четверти по умолчанию
                </button>
            </div>

            {error && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 text-red-600 text-xs sm:text-sm">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* Четверти */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Четверти ({quarters.length})
                    </h4>
                    <button
                        onClick={() => addPeriod('Quarter')}
                        className="flex items-center gap-1 text-[10px] sm:text-xs font-semibold text-blue-600 hover:text-blue-700"
                    >
                        <Plus className="w-3 h-3" /> Добавить
                    </button>
                </div>
                {quarters.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">Четверти не заданы.</p>
                ) : quarters.map(renderRow)}
            </div>

            {/* Каникулы */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Каникулы ({holidays.length})
                    </h4>
                    <button
                        onClick={() => addPeriod('Holiday')}
                        className="flex items-center gap-1 text-[10px] sm:text-xs font-semibold text-teal-600 hover:text-teal-700"
                    >
                        <Plus className="w-3 h-3" /> Добавить
                    </button>
                </div>
                {holidays.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">Каникулы не заданы.</p>
                ) : holidays.map(renderRow)}
            </div>

            <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                <button
                    onClick={save}
                    disabled={saving}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all disabled:opacity-60 ${success ? 'bg-emerald-500 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }`}
                >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" />
                        : success ? <><Check className="w-4 h-4" /> Сохранено</>
                            : <><Save className="w-4 h-4" /> Сохранить</>}
                </button>
                <span className="text-[10px] sm:text-xs text-slate-400">
                    Четвертей должно быть ровно 4 или ни одной.
                </span>
            </div>
        </div>
    );
}
