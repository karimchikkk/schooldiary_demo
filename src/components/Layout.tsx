import { ReactNode } from 'react';
import { BookOpen, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Link, useLocation } from 'react-router-dom';

interface Tab {
    id: string;
    label: string;
    icon: ReactNode;
}

interface LayoutProps {
    children: ReactNode;
    tabs?: Tab[];
}

export default function Layout({ children, tabs }: LayoutProps) {
    const { user, logout } = useAuth();
    const location = useLocation(); // Следим за текущим адресом

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center w-9 h-9 bg-blue-600 rounded-lg">
                            <BookOpen className="w-5 h-5 text-white" />
                        </div>
                        <span className="font-bold text-slate-800 text-lg hidden sm:block">Электронный дневник</span>
                        <span className="font-bold text-slate-800 text-lg sm:hidden">Дневник</span>
                        <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-wider">Демо</span>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="hidden sm:flex flex-col items-end">
                            <span className="text-sm font-semibold text-slate-700">{user?.fullName}</span>
                            <span className="text-[11px] text-slate-400">
                                {user?.role === 0
                                    ? (user?.className ? `ученик • ${user.className}` : 'ученик')
                                    : user?.role === 1
                                        ? 'учитель'
                                        : user?.role === 3
                                            ? 'родитель'
                                            : 'администратор'}
                            </span>
                        </div>
                        <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-sm sm:flex hidden">
                            {user?.fullName?.charAt(0).toUpperCase()}
                        </div>
                        <button
                            onClick={logout}
                            className="flex items-center gap-1.5 text-slate-500 hover:text-red-500 transition-colors px-3 py-2 rounded-lg hover:bg-red-50"
                            title="Выйти"
                        >
                            <LogOut className="w-4 h-4" />
                            <span className="text-sm hidden sm:block">Выйти</span>
                        </button>
                    </div>
                </div>

                {/* Tabs - Теперь это ссылки (Link) */}
                {tabs && tabs.length > 0 && (
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto pb-0">
                        {tabs.map(tab => {
                            // Формируем путь: если id 'grades', путь будет '/grades'
                            const tabPath = `/${tab.id}`;
                            const isActive = location.pathname === tabPath;

                            return (
                                <Link
                                    key={tab.id}
                                    to={tabPath}
                                    className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${isActive
                                            ? 'border-blue-600 text-blue-600'
                                            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                                        }`}
                                >
                                    {tab.icon}
                                    {tab.label}
                                </Link>
                            );
                        })}
                    </div>
                )}
            </header>

            {/* Main */}
            <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6">
                {children}
            </main>
        </div>
    );
}