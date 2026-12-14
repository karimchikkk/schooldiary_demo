import { useEffect, useState, useCallback, useMemo } from 'react';
import { api, AcademicYear, AcademicPeriod } from '../lib/api';

/**
 * Четверть в привычном для страниц виде.
 * Совместимо с прежней константой QUARTERS: { name, start, end }.
 */
export interface Quarter {
    id: number;
    name: string;
    start: string;
    end: string;
    order: number;
}

export interface HolidayRange {
    id: number;
    name: string;
    start: string;
    end: string;
}

interface UseAcademicYearResult {
    year: AcademicYear | null;
    quarters: Quarter[];
    holidays: HolidayRange[];
    loading: boolean;
    error: string | null;
    /** Индекс текущей четверти или -1, если сегодня вне четвертей. */
    currentQuarterIndex: number;
    reload: () => void;
}

/** Приводит DateOnly-строку бэкенда ("2025-09-01") к виду YYYY-MM-DD. */
function toIsoDate(value: string): string {
    return value.split('T')[0];
}

/**
 * Единый источник четвертей и каникул вместо захардкоженных констант.
 * Данные приходят из БД: их задаёт администратор в начале учебного года.
 */
export function useAcademicYear(): UseAcademicYearResult {
    const [year, setYear] = useState<AcademicYear | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);

    const reload = useCallback(() => setReloadKey(k => k + 1), []);

    useEffect(() => {
        let cancelled = false;

        setLoading(true);
        setError(null);

        api.academicYears.current()
            .then(data => {
                if (!cancelled) setYear(data);
            })
            .catch((e: Error) => {
                if (!cancelled) {
                    setError(
                        e.message ||
                        'Не удалось загрузить учебный год. Администратор должен настроить четверти.'
                    );
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => { cancelled = true; };
    }, [reloadKey]);

    const quarters = useMemo<Quarter[]>(() => {
        if (!year) return [];
        return year.periods
            .filter(p => p.kind === 'Quarter')
            .sort((a, b) => a.order - b.order)
            .map(p => ({
                id: p.id,
                name: p.name,
                start: toIsoDate(p.startDate),
                end: toIsoDate(p.endDate),
                order: p.order,
            }));
    }, [year]);

    const holidays = useMemo<HolidayRange[]>(() => {
        if (!year) return [];
        return year.periods
            .filter(p => p.kind === 'Holiday')
            .sort((a, b) => a.startDate.localeCompare(b.startDate))
            .map(p => ({
                id: p.id,
                name: p.name,
                start: toIsoDate(p.startDate),
                end: toIsoDate(p.endDate),
            }));
    }, [year]);

    const currentQuarterIndex = useMemo(() => {
        const today = new Date().toISOString().split('T')[0];
        return quarters.findIndex(q => today >= q.start && today <= q.end);
    }, [quarters]);

    return { year, quarters, holidays, loading, error, currentQuarterIndex, reload };
}

/** Попадает ли дата в каникулы. */
export function isHolidayDate(dateStr: string, holidays: HolidayRange[]): boolean {
    return holidays.some(h => dateStr >= h.start && dateStr <= h.end);
}

/** Все даты между start и end включительно (без часового пояса — по UTC). */
export function getDatesBetween(start: string, end: string): string[] {
    const dates: string[] = [];
    const current = new Date(start + 'T00:00:00Z');
    const last = new Date(end + 'T00:00:00Z');

    while (current <= last) {
        dates.push(current.toISOString().split('T')[0]);
        current.setUTCDate(current.getUTCDate() + 1);
    }

    return dates;
}

export type { AcademicPeriod };
