import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export interface AuthUser {
    token: string;
    userId: number;   // в ответе бэкенда — userId
    role: number;     // 0 = student, 1 = teacher, 2 = admin, 3 = parent
    fullName: string;
    classId?: number;
    className?: string;
    institutionId?: number;
}

interface AuthContextValue {
    user: AuthUser | null;
    login: (user: AuthUser) => void;
    logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Приводит роль из ответа бэкенда к числу 0/1/2. */
function normalizeRole(role: unknown): number {
    if (typeof role === 'number') return role;

    if (typeof role === 'string') {
        // На случай, если бэкенд когда-нибудь отдаст строку
        const asNumber = Number(role);
        if (!Number.isNaN(asNumber)) return asNumber;

        switch (role.toLowerCase()) {
            case 'student': return 0;
            case 'teacher': return 1;
            case 'admin': return 2;
            case 'parent': return 3;
        }
    }

    return 0;
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(() => {
        try {
            const stored = localStorage.getItem('auth_user');
            if (!stored) return null;

            const parsed = JSON.parse(stored);

            // Старые сессии могли сохранить id вместо userId или без токена —
            // такие данные невалидны, лучше перелогиниться.
            const userId = parsed.userId ?? parsed.id;
            const token = parsed.token ?? localStorage.getItem('token');

            if (!userId || !token) return null;

            return {
                token,
                userId,
                role: normalizeRole(parsed.role),
                fullName: parsed.fullName ?? '',
                classId: parsed.classId,
                className: parsed.className,
                institutionId: parsed.institutionId,
            };
        } catch (e) {
            console.error('Auth initialization error:', e);
            return null;
        }
    });

    useEffect(() => {
        if (user) {
            localStorage.setItem('auth_user', JSON.stringify(user));
            localStorage.setItem('token', user.token);
        } else {
            localStorage.removeItem('auth_user');
            localStorage.removeItem('token');
            localStorage.removeItem('user');
        }
    }, [user]);

    const login = (u: AuthUser) => {
        setUser({ ...u, role: normalizeRole(u.role) });
    };

    const logout = () => {
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}
