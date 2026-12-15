import { useEffect, useState, useMemo } from 'react';
import {
    Users, BookOpen, GraduationCap, Plus, Check, AlertCircle,
    RefreshCw, School, Calendar,
} from 'lucide-react';
import { api, User, Subject, ClassItem, AdminStats } from '../../lib/api';
import AcademicYearSettings from './AcademicYearSettings';
import Select from '../../components/Select';

type AdminTab = 'students' | 'teachers' | 'parents' | 'classes' | 'year' | 'register';

const ROLE_LABELS: Record<number, string> = { 0: 'Ученик', 1: 'Учитель', 2: 'Администратор', 3: 'Родитель' };

export default function AdminPage() {
    const [tab, setTab] = useState<AdminTab>('students');
    const [students, setStudents] = useState<User[]>([]);
    const [teachers, setTeachers] = useState<User[]>([]);
    const [classes, setClasses] = useState<ClassItem[]>([]);
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [stats, setStats] = useState<AdminStats | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Register form
    const [regFullName, setRegFullName] = useState('');
    const [regCode, setRegCode] = useState('');
    const [regRole, setRegRole] = useState<0 | 1 | 2 | 3>(0);
    const [regClassId, setRegClassId] = useState<number | ''>('');
    const [regLoading, setRegLoading] = useState(false);
    const [regSuccess, setRegSuccess] = useState(false);
    const [regError, setRegError] = useState('');

    // Привязка родитель — ребёнок
    const [parents, setParents] = useState<User[]>([]);
    const [links, setLinks] = useState<any[]>([]);
    const [linkParentId, setLinkParentId] = useState<number | ''>('');
    const [linkStudentId, setLinkStudentId] = useState<number | ''>('');
    const [linkLoading, setLinkLoading] = useState(false);
    const [linkError, setLinkError] = useState('');
    const [linkSuccess, setLinkSuccess] = useState(false);

    // New class form
    const [newClassName, setNewClassName] = useState('');
    const [classLoading, setClassLoading] = useState(false);
    const [classSuccess, setClassSuccess] = useState(false);

    // Teacher assign form
    const [assignTeacherId, setAssignTeacherId] = useState<number | ''>('');
    const [assignSubjectId, setAssignSubjectId] = useState<number | ''>('');
    const [assignLoading, setAssignLoading] = useState(false);
    const [assignSuccess, setAssignSuccess] = useState(false);
    const [assignError, setAssignError] = useState('');

    async function loadAll() {
        setLoading(true);
        setError('');
        try {
            const [s, t, c, sub] = await Promise.all([
                api.users.students(),
                api.users.teachers(),
                api.classes.all(),
                api.subjects.all(),
            ]);
            setStudents(s);
            setTeachers(t);
            setClasses(c);
            setSubjects(sub);

            // Родители и их привязки
            const [linksData, parentsData] = await Promise.all([
                api.parent.children().catch(() => []),
                api.parent.all().catch(() => []),
            ]);
            setLinks(Array.isArray(linksData) ? linksData : []);
            setParents(Array.isArray(parentsData) ? parentsData as User[] : []);

            // Общие счётчики (оценки и т.д.)
            const statsData = await api.analytics.stats().catch(() => null);
            setStats(statsData);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка загрузки');
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { loadAll(); }, []);

    // Сортированные списки
    const sortedStudents = useMemo(() => [...students].sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru')), [students]);
    const sortedTeachers = useMemo(() => [...teachers].sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru')), [teachers]);
    const sortedClasses = useMemo(() => [...classes].sort((a, b) => a.name.localeCompare(b.name, 'ru')), [classes]);
    const sortedSubjects = useMemo(() => [...subjects].sort((a, b) => a.name.localeCompare(b.name, 'ru')), [subjects]);

    async function handleRegister(e: React.FormEvent) {
        e.preventDefault();
        if (!regFullName.trim() || !regCode.trim()) {
            setRegError('Заполните имя и код доступа');
            return;
        }
        setRegLoading(true);
        setRegError('');
        try {
            await api.users.register({
                fullName: regFullName.trim(),
                accessCode: regCode.trim(),
                role: regRole,
                classId: regRole === 0 && regClassId ? Number(regClassId) : undefined,
            });
            setRegSuccess(true);
            setRegFullName('');
            setRegCode('');
            setRegClassId('');
            setTimeout(() => setRegSuccess(false), 2500);
            loadAll();
        } catch (err) {
            setRegError(err instanceof Error ? err.message : 'Ошибка регистрации');
        } finally {
            setRegLoading(false);
        }
    }

    async function handleCreateClass(e: React.FormEvent) {
        e.preventDefault();
        if (!newClassName.trim()) return;
        setClassLoading(true);
        try {
            await api.classes.create(newClassName.trim());
            setClassSuccess(true);
            setNewClassName('');
            setTimeout(() => setClassSuccess(false), 2000);
            loadAll();
        } catch { } finally {
            setClassLoading(false);
        }
    }

    async function handleAssign(e: React.FormEvent) {
        e.preventDefault();
        if (!assignTeacherId || !assignSubjectId) {
            setAssignError('Выберите учителя и предмет');
            return;
        }
        setAssignLoading(true);
        setAssignError('');
        try {
            await api.teachers.assign(Number(assignTeacherId), Number(assignSubjectId));
            setAssignSuccess(true);
            setTimeout(() => setAssignSuccess(false), 2000);
        } catch (err) {
            setAssignError(err instanceof Error ? err.message : 'Ошибка назначения');
        } finally {
            setAssignLoading(false);
        }
    }

    async function handleLink(e: React.FormEvent) {
        e.preventDefault();
        if (!linkParentId || !linkStudentId) {
            setLinkError('Выберите родителя и ребёнка');
            return;
        }
        setLinkLoading(true);
        setLinkError('');
        try {
            await api.parent.link(Number(linkParentId), Number(linkStudentId));
            setLinkSuccess(true);
            setTimeout(() => setLinkSuccess(false), 2000);
            setLinkParentId('');
            setLinkStudentId('');
            loadAll();
        } catch (err) {
            setLinkError(err instanceof Error ? err.message : 'Ошибка привязки');
        } finally {
            setLinkLoading(false);
        }
    }

    async function handleUnlink(parentId: number, studentId: number) {
        try {
            await api.parent.unlink(parentId, studentId);
            loadAll();
        } catch {
            setLinkError('Не удалось отвязать');
        }
    }

    const tabs: { id: AdminTab; label: string; icon: JSX.Element; count?: number }[] = [
        { id: 'students', label: 'Ученики', icon: <GraduationCap className="w-4 h-4" />, count: students.length },
        { id: 'teachers', label: 'Учителя', icon: <Users className="w-4 h-4" />, count: teachers.length },
        { id: 'parents', label: 'Родители', icon: <Users className="w-4 h-4" />, count: links.length },
        { id: 'classes', label: 'Классы', icon: <School className="w-4 h-4" />, count: classes.length },
        { id: 'year', label: 'Учебный год', icon: <Calendar className="w-4 h-4" /> },
        { id: 'register', label: 'Регистрация', icon: <Plus className="w-4 h-4" /> },
    ];

    return (
        <div className="w-full mx-auto px-2 sm:px-4 lg:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6 font-sans text-slate-900">

            {/* ХЕДЕР */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-xl sm:text-2xl font-black leading-tight text-slate-800">Администрирование</h2>
                    <p className="text-slate-500 text-xs sm:text-sm mt-0.5 truncate">Управление пользователями и классами</p>
                </div>
                <button onClick={loadAll} className="flex items-center gap-1.5 sm:gap-2 text-slate-500 hover:text-slate-700 bg-white border border-slate-200 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg hover:border-slate-300 transition-all text-xs sm:text-sm">
                    <RefreshCw className="w-4 h-4" />
                    <span className="hidden sm:inline">Обновить</span>
                </button>
            </div>

            {error && (
                <div className="flex items-center gap-1.5 sm:gap-2 bg-red-50 border border-red-200 rounded-xl px-3 sm:px-4 py-2 sm:py-3 text-red-600 text-xs sm:text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span className="truncate">{error}</span>
                </div>
            )}

            {/* STATS */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm text-center">
                    <div className="text-2xl sm:text-3xl font-bold text-blue-600">{students.length}</div>
                    <div className="text-[10px] sm:text-sm text-slate-500 mt-1">Учеников</div>
                </div>
                <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm text-center">
                    <div className="text-2xl sm:text-3xl font-bold text-teal-600">{teachers.length}</div>
                    <div className="text-[10px] sm:text-sm text-slate-500 mt-1">Учителей</div>
                </div>
                <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm text-center">
                    <div className="text-2xl sm:text-3xl font-bold text-slate-700">{classes.length}</div>
                    <div className="text-[10px] sm:text-sm text-slate-500 mt-1">Классов</div>
                </div>
                <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm text-center">
                    <div className="text-2xl sm:text-3xl font-bold text-amber-600" title="Всего оценок в системе">
                        {stats ? stats.totalGrades.toLocaleString('ru-RU') : '—'}
                    </div>
                    <div className="text-[10px] sm:text-sm text-slate-500 mt-1">
                        Оценок выставлено
                    </div>
                </div>
            </div>

            {/* TABS */}
            <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="flex border-b border-slate-100 overflow-x-auto">
                    {tabs.map(t => (
                        <button
                            key={t.id}
                            onClick={() => setTab(t.id)}
                            className={`flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2.5 sm:py-3.5 text-xs sm:text-sm font-medium border-b-2 transition-all whitespace-nowrap ${tab === t.id ? 'border-blue-600 text-blue-600 bg-blue-50/50' : 'border-transparent text-slate-500 hover:text-slate-700'
                                }`}
                        >
                            {t.icon}
                            <span className="truncate">{t.label}</span>
                            {t.count !== undefined && (
                                <span className={`text-[10px] sm:text-xs rounded-full px-1.5 py-0.5 ${tab === t.id ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>
                                    {t.count}
                                </span>
                            )}
                        </button>
                    ))}
                </div>

                <div className="p-4 sm:p-6">
                    {/* STUDENTS */}
                    {tab === 'students' && (
                        <UserTable users={sortedStudents} loading={loading} emptyText="Нет учеников" classes={sortedClasses} />
                    )}

                    {/* TEACHERS */}
                    {tab === 'teachers' && (
                        <>
                            <UserTable users={sortedTeachers} loading={loading} emptyText="Нет учителей" classes={sortedClasses} />
                            {/* Assign subject */}
                            <div className="mt-4 sm:mt-6 pt-4 sm:pt-6 border-t border-slate-100">
                                <h4 className="font-semibold text-slate-700 mb-3 sm:mb-4 flex items-center gap-1.5 sm:gap-2">
                                    <BookOpen className="w-4 h-4 text-teal-600" />
                                    <span className="text-sm sm:text-base">Назначить предмет учителю</span>
                                </h4>
                                <form onSubmit={handleAssign} className="grid sm:grid-cols-3 gap-3 sm:gap-4 items-end">
                                    <div>
                                        <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Учитель</label>
                                        <Select
                                            size="sm"
                                            value={assignTeacherId}
                                            onChange={v => setAssignTeacherId(v ? Number(v) : '')}
                                            placeholder="Учитель"
                                            options={[
                                                { value: '', label: 'Учитель' },
                                                ...sortedTeachers.map(t => ({ value: t.id, label: t.fullName })),
                                            ]}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Предмет</label>
                                        <Select
                                            size="sm"
                                            value={assignSubjectId}
                                            onChange={v => setAssignSubjectId(v ? Number(v) : '')}
                                            placeholder="Предмет"
                                            options={[
                                                { value: '', label: 'Предмет' },
                                                ...sortedSubjects.map(s => ({ value: s.id, label: s.name })),
                                            ]}
                                        />
                                    </div>
                                    <button type="submit" disabled={assignLoading || assignSuccess}
                                        className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[10px] sm:text-sm font-semibold transition-all ${assignSuccess ? 'bg-emerald-500 text-white' : 'bg-teal-600 hover:bg-teal-700 text-white'}`}>
                                        {assignSuccess ? <><Check className="w-3 h-3 sm:w-4 sm:h-4" /> Назначено!</> : 'Назначить'}
                                    </button>
                                </form>
                                {assignError && <p className="text-red-500 text-[10px] sm:text-xs mt-1.5 sm:mt-2">{assignError}</p>}
                            </div>
                        </>
                    )}

                    {/* PARENTS: привязка родитель — ребёнок */}
                    {tab === 'parents' && (
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 sm:mb-4 text-sm sm:text-base">
                                Привязать ребёнка к родителю
                            </h3>
                            <form onSubmit={handleLink} className="flex flex-col sm:flex-row gap-2 sm:gap-3 mb-4 sm:mb-6 max-w-3xl">
                                <div className="flex-1">
                                    <Select
                                        size="sm"
                                        value={linkParentId}
                                        onChange={v => setLinkParentId(v ? Number(v) : '')}
                                        placeholder="Родитель"
                                        options={[
                                            { value: '', label: 'Выберите родителя' },
                                            ...parents.map(p => ({ value: p.id, label: p.fullName })),
                                        ]}
                                    />
                                </div>
                                <div className="flex-1">
                                    <Select
                                        size="sm"
                                        value={linkStudentId}
                                        onChange={v => setLinkStudentId(v ? Number(v) : '')}
                                        placeholder="Ребёнок"
                                        options={[
                                            { value: '', label: 'Выберите ученика' },
                                            ...sortedStudents.map(s => ({ value: s.id, label: s.fullName })),
                                        ]}
                                    />
                                </div>
                                <button type="submit" disabled={linkLoading || linkSuccess}
                                    className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[10px] sm:text-sm font-semibold transition-all ${linkSuccess ? 'bg-emerald-500 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}>
                                    {linkSuccess ? <><Check className="w-3 h-3 sm:w-4 sm:h-4" /> Привязано!</> : 'Привязать'}
                                </button>
                            </form>

                            {linkError && (
                                <div className="flex items-center gap-1.5 sm:gap-2 bg-red-50 border border-red-200 rounded-xl px-3 sm:px-4 py-2 text-red-600 text-xs sm:text-sm mb-3">
                                    <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                                    <span>{linkError}</span>
                                </div>
                            )}

                            <h3 className="font-semibold text-slate-700 mb-2 sm:mb-3 text-sm sm:text-base">
                                Текущие привязки
                            </h3>
                            {links.length === 0 ? (
                                <p className="text-slate-400 text-xs sm:text-sm py-3">Пока ни один ребёнок не привязан</p>
                            ) : (
                                <div className="space-y-2">
                                    {links.map((l: any) => (
                                        <div key={l.id} className="flex items-center gap-2 sm:gap-3 bg-slate-50 rounded-xl px-3 sm:px-4 py-2.5 border border-slate-200">
                                            <span className="font-medium text-slate-700 text-xs sm:text-sm truncate">{l.parentName}</span>
                                            <span className="text-slate-300">→</span>
                                            <span className="text-slate-600 text-xs sm:text-sm truncate">{l.studentName}</span>
                                            {l.className && (
                                                <span className="text-[10px] sm:text-xs text-slate-400 ml-auto shrink-0">{l.className}</span>
                                            )}
                                            <button
                                                onClick={() => handleUnlink(l.parentId, l.studentId)}
                                                className="ml-auto text-xs text-red-500 hover:text-red-700 transition-colors shrink-0"
                                            >
                                                Отвязать
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* CLASSES */}
                    {tab === 'classes' && (
                        <div>
                            <form onSubmit={handleCreateClass} className="flex gap-2 sm:gap-3 mb-4 sm:mb-6">
                                <input
                                    type="text"
                                    value={newClassName}
                                    onChange={e => setNewClassName(e.target.value)}
                                    placeholder="Название класса (напр. 9А)"
                                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <button type="submit" disabled={classLoading || classSuccess}
                                    className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[10px] sm:text-sm font-semibold transition-all whitespace-nowrap ${classSuccess ? 'bg-emerald-500 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}>
                                    {classSuccess ? <><Check className="w-3 h-3 sm:w-4 sm:h-4" /> Создан!</> : <><Plus className="w-3 h-3 sm:w-4 sm:h-4" /> Создать</>}
                                </button>
                            </form>
                            {loading ? (
                                <div className="h-12 sm:h-16 flex items-center justify-center">
                                    <div className="w-5 h-5 sm:w-6 sm:h-6 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
                                </div>
                            ) : sortedClasses.length === 0 ? (
                                <p className="text-slate-400 text-xs sm:text-sm text-center py-3 sm:py-4">Нет классов</p>
                            ) : (
                                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
                                    {sortedClasses.map(c => (
                                        <div key={c.id} className="flex items-center gap-2 sm:gap-3 bg-slate-50 rounded-xl px-3 sm:px-4 py-2 sm:py-3 border border-slate-200">
                                            <div className="w-6 h-6 sm:w-8 sm:h-8 bg-blue-100 rounded-lg flex items-center justify-center shrink-0">
                                                <School className="w-3 h-3 sm:w-4 sm:h-4 text-blue-600" />
                                            </div>
                                            <span className="font-medium text-slate-700 text-xs sm:text-sm truncate">{c.name}</span>
                                            <span className="ml-auto text-[10px] sm:text-xs text-slate-400">#{c.id}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* УЧЕБНЫЙ ГОД: четверти и каникулы */}
                    {tab === 'year' && (
                        <div>
                            <AcademicYearSettings />
                        </div>
                    )}

                    {/* REGISTER */}
                    {tab === 'register' && (
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-4 sm:mb-5 text-sm sm:text-base">Зарегистрировать пользователя</h3>
                            <form onSubmit={handleRegister} className="space-y-3 sm:space-y-4 max-w-lg">
                                <div>
                                    <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Полное имя</label>
                                    <input type="text" value={regFullName} onChange={e => setRegFullName(e.target.value)}
                                        placeholder="Иванов Иван Иванович"
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </div>
                                <div>
                                    <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Код доступа</label>
                                    <input type="text" value={regCode} onChange={e => setRegCode(e.target.value)}
                                        placeholder="Уникальный код"
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </div>
                                <div>
                                    <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Роль</label>
                                    <div className="flex gap-2 sm:gap-3">
                                        {([0, 1, 2, 3] as const).map(r => (
                                            <button key={r} type="button" onClick={() => setRegRole(r)}
                                                className={`flex-1 py-2 rounded-xl text-[10px] sm:text-xs font-medium border-2 transition-all ${regRole === r ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>
                                                {ROLE_LABELS[r]}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                {regRole === 0 && (
                                    <div>
                                        <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Класс (необязательно)</label>
                                        <Select
                                            size="sm"
                                            value={regClassId}
                                            onChange={v => setRegClassId(v ? Number(v) : '')}
                                            placeholder="Без класса"
                                            options={[
                                                { value: '', label: 'Без класса' },
                                                ...sortedClasses.map(c => ({ value: c.id, label: c.name })),
                                            ]}
                                        />
                                    </div>
                                )}

                                {regError && (
                                    <div className="flex items-center gap-1.5 sm:gap-2 bg-red-50 border border-red-200 rounded-xl px-3 sm:px-4 py-2 text-red-600 text-xs sm:text-sm">
                                        <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                                        <span className="truncate">{regError}</span>
                                    </div>
                                )}

                                <button type="submit" disabled={regLoading || regSuccess}
                                    className={`flex items-center justify-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${regSuccess ? 'bg-emerald-500 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'} disabled:opacity-70`}>
                                    {regLoading ? <div className="w-3 h-3 sm:w-4 sm:h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        : regSuccess ? <><Check className="w-3 h-3 sm:w-4 sm:h-4" /> Зарегистрирован!</>
                                            : <><Plus className="w-3 h-3 sm:w-4 sm:h-4" /> Зарегистрировать</>}
                                </button>
                            </form>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// Вспомогательная таблица
function UserTable({ users, loading, emptyText, classes }: {
    users: User[];
    loading: boolean;
    emptyText: string;
    classes: ClassItem[];
}) {
    if (loading) return (
        <div className="h-12 sm:h-16 flex items-center justify-center">
            <div className="w-5 h-5 sm:w-6 sm:h-6 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
        </div>
    );
    if (users.length === 0) return <p className="text-slate-400 text-xs sm:text-sm text-center py-3 sm:py-4">{emptyText}</p>;

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-[10px] sm:text-sm">
                <thead>
                    <tr className="bg-slate-50 text-left">
                        <th className="px-3 sm:px-4 py-2.5 sm:py-3 font-semibold text-slate-500">Имя</th>
                        <th className="px-3 sm:px-4 py-2.5 sm:py-3 font-semibold text-slate-500 text-center">ID</th>
                        <th className="px-3 sm:px-4 py-2.5 sm:py-3 font-semibold text-slate-500">Класс</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {users.map(u => (
                        <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-3 sm:px-4 py-2.5 sm:py-3 font-medium text-slate-700 truncate">{u.fullName}</td>
                            <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-center text-slate-400">#{u.id}</td>
                            <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-slate-500 truncate">
                                {u.classId ? classes.find(c => c.id === u.classId)?.name ?? `#${u.classId}` : '—'}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}