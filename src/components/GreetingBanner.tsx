import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api } from '../lib/api';

/**
 * Приветствие на главном экране ученика.
 * Текст короткий (одно-два предложения), генерируется сервером.
 */
export default function GreetingBanner() {
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let alive = true;

        api.ai.greeting()
            .then(r => { if (alive) setText(r.content); })
            .catch(() => { /* приветствие не критично — молча пропускаем */ })
            .finally(() => { if (alive) setLoading(false); });

        return () => { alive = false; };
    }, []);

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
