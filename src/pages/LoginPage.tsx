import { useState } from 'react';
import {
    BookOpen, GraduationCap, Users, School, ShieldCheck, ArrowRight,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

/** Демо-аккаунты: по одному на каждую роль. */
const DEMO_ROLES = [
    {
        key: 'student',
        title: 'Ученик',
        hint: 'Оценки, ИИ-анализ, расписание',
        name: 'Чебаевский Карим Александрович',
        icon: GraduationCap,
        accent: 'from-blue-500 to-indigo-600',
        ring: 'hover:border-blue-400',
    },
    {
        key: 'parent',
        title: 'Родитель',
        hint: 'Совет родителю, оценки ребёнка',
        name: 'Майорова Людмила Леонидовна',
        icon: Users,
        accent: 'from-amber-500 to-orange-600',
        ring: 'hover:border-amber-400',
    },
    {
        key: 'teacher',
        title: 'Учитель',
        hint: 'Журнал, кто отстаёт, расписание',
        name: 'Китунович Элеонора Станиславовна',
        icon: BookOpen,
        accent: 'from-emerald-500 to-teal-600',
        ring: 'hover:border-emerald-400',
    },
    {
        key: 'admin',
        title: 'Администратор',
        hint: 'Классы, учебный год, родители',
        name: 'Админ',
        icon: School,
        accent: 'from-violet-500 to-purple-600',
        ring: 'hover:border-violet-400',
    },
];

export default function LoginPage() {
    const { login } = useAuth();
    const [loadingKey, setLoadingKey] = useState<string | null>(null);
    const [error, setError] = useState('');

    async function enterAs(roleKey: string, fullName: string) {
        setLoadingKey(roleKey);
        setError('');

        try {
            const res = await api.auth.login({ fullName, accessCode: 'ДЕМО' });

            const token = res.token ?? '';
            const userId = res.userId ?? res.id ?? 0;
            const role = res.role ?? 0;
            const name = res.fullName ?? res.name ?? fullName;

            if (!token || !userId) {
                setError('Не удалось открыть демо-режим.');
                return;
            }

            login({
                token,
                userId,
                role,
                fullName: name,
                classId: res.classId,
                className: res.className,
                institutionId: res.institutionId,
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка демо-входа');
        } finally {
            setLoadingKey(null);
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
            <div className="w-full max-w-2xl">
                {/* Логотип */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl mb-4 shadow-lg shadow-blue-500/30">
                        <BookOpen className="w-8 h-8 text-white" />
                    </div>
                    <h1 className="text-3xl font-bold text-white tracking-tight">Электронный дневник</h1>
                    <p className="text-slate-400 mt-2 text-sm">
                        Демо-версия. Выберите роль — и посмотрите интерфейс.
                    </p>
                </div>

                {/* Карточки ролей */}
                <div className="grid sm:grid-cols-2 gap-3">
                    {DEMO_ROLES.map((r) => {
                        const Icon = r.icon;
                        const busy = loadingKey === r.key;

                        return (
                            <button
                                key={r.key}
                                type="button"
                                disabled={loadingKey !== null}
                                onClick={() => enterAs(r.key, r.name)}
                                className={`group text-left bg-slate-800/60 backdrop-blur border border-slate-700/60 ${r.ring} rounded-2xl p-4 sm:p-5 transition-all disabled:opacity-60 disabled:cursor-wait`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${r.accent} flex items-center justify-center text-white shrink-0 shadow-lg`}>
                                        {busy ? (
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ) : (
                                            <Icon className="w-5 h-5" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-white font-bold text-base truncate">{r.title}</p>
                                        <p className="text-slate-400 text-xs truncate">{r.hint}</p>
                                    </div>
                                    <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors shrink-0" />
                                </div>
                            </button>
                        );
                    })}
                </div>

                {error && (
                    <div className="mt-4 flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm">
                        {error}
                    </div>
                )}

                <div className="mt-6 flex items-center justify-center gap-2 text-slate-500 text-xs">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Демо-данные локальные — изменения не сохраняются
                </div>
            </div>
        </div>
    );
}
