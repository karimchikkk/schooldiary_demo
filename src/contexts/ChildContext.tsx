import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { api, Child } from '../lib/api';
import { useAuth } from './AuthContext';

interface ChildContextValue {
    /** Дети родителя. Пустой массив у всех, кроме родителя. */
    children: Child[];
    loading: boolean;
    error: string;
    /** Кто выбран сейчас (у родителя — ребёнок). */
    selectedChildId: number | undefined;
    selectChild: (id: number) => void;
    /** Выбранный ребёнок целиком, для отображения имени и класса. */
    selectedChild: Child | undefined;
    /** Перечитать список (например, после привязки в админке). */
    reload: () => void;
}

const ChildContext = createContext<ChildContextValue | null>(null);

/**
 * Хранит, какой ребёнок выбран у родителя.
 * Обычный ученик и учитель прозрачно получают своё обычное поведение:
 * children пуст, selectedChildId = undefined.
 */
export function ChildProvider({ children: node }: { children: ReactNode }) {
    const { user } = useAuth();
    const [list, setList] = useState<Child[]>([]);
    const [selectedId, setSelectedId] = useState<number | undefined>(undefined);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const isParent = user?.role === 3;

    const load = () => {
        if (!isParent) {
            setList([]);
            setSelectedId(undefined);
            return;
        }

        setLoading(true);
        setError('');

        api.parent
            .children()
            .then((kids) => {
                setList(kids);
                // Если выбранного больше нет — берём первого
                setSelectedId((prev) => {
                    if (prev && kids.some((k) => k.studentId === prev)) return prev;
                    return kids[0]?.studentId;
                });
            })
            .catch((e) => {
                setError(e instanceof Error ? e.message : 'Не удалось загрузить детей');
                setList([]);
            })
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.userId, isParent]);

    const value = useMemo<ChildContextValue>(() => {
        const selected = list.find((k) => k.studentId === selectedId);

        return {
            children: list,
            loading,
            error,
            selectedChildId: selected?.studentId,
            selectChild: setSelectedId,
            selectedChild: selected,
            reload: load,
        };
    }, [list, loading, error, selectedId]);

    return <ChildContext.Provider value={value}>{node}</ChildContext.Provider>;
}

export function useChild() {
    const ctx = useContext(ChildContext);
    if (!ctx) throw new Error('useChild must be used within ChildProvider');
    return ctx;
}
