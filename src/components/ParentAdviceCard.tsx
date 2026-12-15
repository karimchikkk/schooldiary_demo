import { useEffect, useState } from 'react';
import { RefreshCw, AlertCircle, Info, Lightbulb } from 'lucide-react';
import { api, AiText } from '../lib/api';

interface Props {
    childId: number;
    childName?: string;
}

/**
 * «Совет для вас»: ИИ-разбор успеваемости ребёнка глазами родителя.
 * Текст генерируется один раз и кэшируется на сервере по данным ребёнка.
 */
export default function ParentAdviceCard({ childId, childName }: Props) {
    const [data, setData] = useState<AiText | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const load = async (refresh = false) => {
        refresh ? setRefreshing(true) : setLoading(true);
        setError('');

        try {
            const result = await api.ai.parentAdvice(childId, refresh);
            setData(result);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Не удалось загрузить совет');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        setData(null);
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [childId]);

    const paragraphs = (data?.content ?? '')
        .split(/\n{2,}/)
        .map(p => p.trim())
        .filter(Boolean);

    return (
        <section className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-100">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0">
                        <Lightbulb className="w-4 h-4 text-white" />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-sm sm:text-base font-black leading-tight text-slate-800 truncate">
                            Совет для вас
                        </h2>
                        <p className="text-[10px] sm:text-xs text-slate-400 truncate">
                            {data?.fromCache
                                ? 'из кэша'
                                : data?.isStub
                                    ? 'предварительный разбор'
                                    : 'сформировано ИИ'}
                            {childName ? ` • ${childName}` : ''}
                        </p>
                    </div>
                </div>

                <button
                    onClick={() => load(true)}
                    disabled={refreshing || loading}
                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-semibold text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-all disabled:opacity-50 shrink-0"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    <span className="hidden sm:inline">Обновить</span>
                </button>
            </div>

            <div className="px-4 sm:px-6 py-4 sm:py-5">
                {loading && (
                    <div className="space-y-2 animate-pulse">
                        <div className="h-3 bg-slate-100 rounded w-full" />
                        <div className="h-3 bg-slate-100 rounded w-11/12" />
                        <div className="h-3 bg-slate-100 rounded w-4/5" />
                    </div>
                )}

                {error && !loading && (
                    <div className="flex items-start gap-2 text-red-600 text-xs sm:text-sm">
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {!loading && !error && (
                    <>
                        <div className="space-y-2.5 sm:space-y-3">
                            {paragraphs.map((p, i) => (
                                <p key={i} className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                    {p}
                                </p>
                            ))}
                        </div>

                        {data?.isStub && (
                            <div className="mt-4 flex items-start gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[10px] sm:text-xs text-slate-500">
                                <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                                <span>
                                    Ключ OpenRouter не подключён — показан автоматический разбор по оценкам.
                                    Цифры точные, а развёрнутые советы появятся после подключения ключа.
                                </span>
                            </div>
                        )}
                    </>
                )}
            </div>
        </section>
    );
}
