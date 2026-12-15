import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { api, Subject, ClassItem, JournalEntry, Grade, Schedule, Homework, StudentFinals } from '../../lib/api';
import { useAcademicYear, isHolidayDate, getDatesBetween } from '../../hooks/useAcademicYear';
import Select from '../../components/Select';
import {
    BookOpen, Plus, Trash2, X, Calendar, AlertCircle,
    Loader2, Users, Clock, CheckCircle2, Zap, LayoutGrid, Info
} from 'lucide-react';

// ======================== УТИЛИТЫ ========================
const gradeUtils = {
    getColor: (value: number): string => {
        const v = Number(value);
        if (v >= 9) return 'bg-emerald-100 text-emerald-700 border-emerald-200';
        if (v >= 7) return 'bg-blue-100 text-blue-700 border-blue-200';
        if (v >= 5) return 'bg-amber-100 text-amber-700 border-amber-200';
        if (v >= 3) return 'bg-orange-100 text-orange-700 border-orange-200';
        return 'bg-red-100 text-red-700 border-red-200';
    },
    absentColor: 'bg-gray-100 text-gray-500 border-gray-200',
};

// ======================== КОМПОНЕНТ ========================
export default function JournalPage() {
    const { user } = useAuth();
    const teacherId = user?.userId ?? 0;

    // Четверти и каникулы приходят из БД — их задаёт администратор в начале года
    const { quarters: QUARTERS, holidays, loading: loadingYear, error: yearError } = useAcademicYear();

    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [classes, setClasses] = useState<ClassItem[]>([]);
    const [journal, setJournal] = useState<JournalEntry[]>([]);

    const [selectedSubjectId, setSelectedSubjectId] = useState<number | undefined>();
    const [selectedClassId, setSelectedClassId] = useState<number | undefined>();
    const [selectedQuarter, setSelectedQuarter] = useState<number>(0);

    const [loadingSubjects, setLoadingSubjects] = useState(true);
    const [loadingJournal, setLoadingJournal] = useState(false);
    const [loadingSchedule, setLoadingSchedule] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [scheduleMissing, setScheduleMissing] = useState(false);

    // Модалка оценки
    const [modalOpen, setModalOpen] = useState(false);
    const [editingGrade, setEditingGrade] = useState<Grade | null>(null);
    const [currentStudentId, setCurrentStudentId] = useState<number | null>(null);
    const [gradeDate, setGradeDate] = useState(new Date().toISOString().split('T')[0]);
    const [gradeValue, setGradeValue] = useState<number>(0);
    const [gradeAbsent, setGradeAbsent] = useState(false);
    const [gradeComment, setGradeComment] = useState('');
    const [saving, setSaving] = useState(false);

    // Модалка ДЗ для класса
    const [homeworkModalOpen, setHomeworkModalOpen] = useState(false);
    const [homeworkDate, setHomeworkDate] = useState(new Date().toISOString().split('T')[0]);
    const [homeworkText, setHomeworkText] = useState('');
    const [homeworkNote, setHomeworkNote] = useState('');
    const [savingHomework, setSavingHomework] = useState(false);
    const [, setHomeworks] = useState<Homework[]>([]);

    // Итоговые оценки (четвертные + годовая) для класса по выбранному предмету
    const [finals, setFinals] = useState<StudentFinals[]>([]);
    const [finalModal, setFinalModal] = useState<{
        studentId: number;
        studentName: string;
        kind: 'Quarter' | 'Annual';
        quarter: number;
        value: string;
    } | null>(null);
    const [savingFinal, setSavingFinal] = useState(false);

    // ==================== ЗАГРУЗКА ДАННЫХ ====================
    useEffect(() => {
        if (!teacherId) {
            // Пользователь ещё не поднялся из хранилища — не оставляем
            // вечный спиннер «Загрузка системы».
            setLoadingSubjects(false);
            return;
        }
        setLoadingSubjects(true);
        api.teachers.subjects(teacherId)
            .then(setSubjects)
            .catch((e) => setError('Ошибка загрузки предметов: ' + e.message))
            .finally(() => setLoadingSubjects(false));
    }, [teacherId]);

    useEffect(() => {
        api.classes.all()
            .then(setClasses)
            .catch((e) => setError('Ошибка загрузки классов: ' + e.message));
    }, []);

    const fetchJournal = useCallback(() => {
        if (!selectedClassId || !selectedSubjectId) return;
        setLoadingJournal(true);
        setError(null);
        // Журнал и итоговые — параллельно, одним «залпом», чтобы таблица не ждала
        // второй запрос после первого.
        Promise.all([
            api.journal.get(selectedClassId, selectedSubjectId),
            api.finalGrades.getBoard(selectedClassId, selectedSubjectId).catch(() => []),
        ])
            .then(([journalData, finalsData]) => {
                setJournal(journalData);
                setFinals(finalsData);
            })
            .catch((e) => setError('Ошибка загрузки журнала: ' + e.message))
            .finally(() => setLoadingJournal(false));
    }, [selectedClassId, selectedSubjectId]);

    useEffect(() => { fetchJournal(); }, [fetchJournal]);

    // Сброс при смене класса/предмета — в одном месте с загрузкой,
    // чтобы пустой массив не перетирал только что пришедшие данные.
    useEffect(() => {
        setJournal([]);
        setFinals([]);
    }, [selectedSubjectId, selectedClassId]);

    /** Итоговая конкретного ученика: четвертная за выбранную четверть или годовая. */
    const getFinal = (studentId: number, kind: 'Quarter' | 'Annual', quarter = 0) =>
        finals.find(f => f.studentId === studentId)?.finals
            .find(x => x.kind === kind && (kind === 'Annual' || x.quarter === quarter));

    const openFinalModal = (studentId: number, studentName: string,
                            kind: 'Quarter' | 'Annual', quarter: number) => {
        const existing = getFinal(studentId, kind, quarter);
        setFinalModal({
            studentId, studentName, kind, quarter,
            value: existing ? String(existing.value) : '',
        });
    };

    const saveFinal = async () => {
        if (!finalModal || !selectedSubjectId) return;
        const v = Number(finalModal.value);
        if (!Number.isInteger(v) || v < 1 || v > 10) {
            setError('Итоговая оценка должна быть от 1 до 10.');
            return;
        }
        setSavingFinal(true);
        setError(null);
        try {
            await api.finalGrades.set({
                userId: finalModal.studentId,
                subjectId: selectedSubjectId,
                kind: finalModal.kind,
                quarter: finalModal.kind === 'Quarter' ? finalModal.quarter : 0,
                value: v,
            });
            setFinalModal(null);
            fetchJournal();
        } catch (e: any) {
            setError('Не удалось сохранить итоговую: ' + e.message);
        } finally {
            setSavingFinal(false);
        }
    };

    // ==================== СОРТИРОВКА ====================
    const sortedJournal = useMemo(() =>
        [...journal].sort((a, b) => a.studentName.localeCompare(b.studentName, 'ru'))
        , [journal]);

    // ==================== ДАТЫ ЧЕТВЕРТИ + УЧЁТ РАСПИСАНИЯ ====================
    const [scheduleDates, setScheduleDates] = useState<string[]>([]);

    useEffect(() => {
        if (!selectedClassId || !selectedSubjectId) {
            setScheduleDates([]);
            setScheduleMissing(false);
            return;
        }
        const subject = subjects.find(s => s.id === selectedSubjectId);
        if (!subject) return;

        const quarter = QUARTERS[selectedQuarter];
        if (!quarter) {
            setScheduleDates([]);
            setLoadingSchedule(false);
            return;
        }
        const allDates = getDatesBetween(quarter.start, quarter.end);

        setLoadingSchedule(true);
        setScheduleMissing(false);
        api.schedules.getByClassId(selectedClassId)
            .then((allSchedule: Schedule[]) => {
                const subjectSchedule = allSchedule.filter(
                    item => item.subjectName === subject.name
                );
                const daysOfWeek = subjectSchedule.map(item => item.dayOfWeek);

                if (daysOfWeek.length === 0) {
                    setScheduleMissing(true);
                    const filtered = allDates.filter(dateStr => {
                        const d = new Date(dateStr);
                        const day = d.getDay();
                        const normalizedDay = day === 0 ? 7 : day;
                        return normalizedDay >= 1 && normalizedDay <= 5 && !isHolidayDate(dateStr, holidays);
                    });
                    setScheduleDates(filtered);
                } else {
                    const filtered = allDates.filter(dateStr => {
                        const d = new Date(dateStr);
                        const day = d.getDay();
                        const normalizedDay = day === 0 ? 7 : day;
                        return daysOfWeek.includes(normalizedDay) && !isHolidayDate(dateStr, holidays);
                    });
                    setScheduleDates(filtered);
                }
            })
            .catch(() => {
                setScheduleMissing(true);
                const filtered = allDates.filter(dateStr => {
                    const d = new Date(dateStr);
                    const day = d.getDay();
                    const normalizedDay = day === 0 ? 7 : day;
                    return normalizedDay >= 1 && normalizedDay <= 5 && !isHolidayDate(dateStr, holidays);
                });
                setScheduleDates(filtered);
            })
            .finally(() => setLoadingSchedule(false));
    }, [selectedClassId, selectedSubjectId, selectedQuarter, subjects, QUARTERS, holidays]);

    // ==================== МОДАЛКА ОЦЕНКИ ====================
    const openAddModal = (studentId: number, date?: string) => {
        setEditingGrade(null);
        setCurrentStudentId(studentId);
        setGradeDate(date || new Date().toISOString().split('T')[0]);
        setGradeValue(0);
        setGradeAbsent(false);
        setGradeComment('');
        setModalOpen(true);
    };

    const openEditModal = (grade: Grade) => {
        setEditingGrade(grade);
        setCurrentStudentId(grade.userId);
        setGradeDate(grade.date.split('T')[0]);
        setGradeValue(grade.isAbsent ? 0 : grade.value);
        setGradeAbsent(grade.isAbsent);
        setGradeComment(grade.comment ?? '');
        setModalOpen(true);
    };

    const handleSave = async () => {
        if (!currentStudentId || !selectedSubjectId) return;
        setSaving(true);
        setError(null);
        try {
            const payload = {
                userId: currentStudentId,
                subjectId: selectedSubjectId,
                value: gradeAbsent ? 0 : gradeValue,
                isAbsent: gradeAbsent,
                date: new Date(gradeDate).toISOString(),
                comment: gradeComment || undefined,
            };
            if (editingGrade) {
                await api.grades.update(editingGrade.id, { ...payload, userId: editingGrade.userId, subjectId: editingGrade.subjectId });
            } else {
                await api.grades.add(payload);
            }
            setModalOpen(false);
            fetchJournal();
        } catch (e: any) {
            setError('Ошибка сохранения: ' + e.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!editingGrade) return;
        if (!confirm('Удалить оценку?')) return;
        try {
            await api.grades.delete(editingGrade.id);
            setModalOpen(false);
            fetchJournal();
        } catch (e: any) {
            setError('Ошибка удаления: ' + e.message);
        }
    };

    const renderBadge = (g: Grade) => {
        const colorClass = g.isAbsent ? gradeUtils.absentColor : gradeUtils.getColor(g.value);
        return (
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-sm font-black border ${colorClass}`}>
                {g.isAbsent ? 'н' : g.value}
            </span>
        );
    };

    // ==================== ДОМАШНЕЕ ЗАДАНИЕ ДЛЯ КЛАССА ====================
    const handleOpenHomeworkModal = () => {
        if (!selectedClassId || !selectedSubjectId) {
            setError('Выберите класс и предмет');
            return;
        }
        setHomeworkDate(new Date().toISOString().split('T')[0]);
        setHomeworkText('');
        setHomeworkNote('');
        setHomeworkModalOpen(true);
    };

    const handleSaveHomework = async () => {
        if (!selectedClassId || !selectedSubjectId) return;
        const subject = subjects.find(s => s.id === selectedSubjectId);
        if (!subject) return;

        setSavingHomework(true);
        setError(null);
        try {
            await api.homeworks.createOrUpdate({
                classId: Number(selectedClassId),
                subjectName: subject.name,
                date: homeworkDate,
                homeWork: homeworkText,
                teacherComment: homeworkNote,
            });
            // Обновляем список ДЗ (можно использовать позже)
            const quarter = QUARTERS[selectedQuarter];
            if (quarter) {
                const updated = await api.homeworks.getByClassAndPeriod(Number(selectedClassId), quarter.start, quarter.end);
                setHomeworks(updated);
            }
            setHomeworkModalOpen(false);
        } catch (e: any) {
            setError('Ошибка сохранения ДЗ: ' + (e.message || 'Неизвестно'));
        } finally {
            setSavingHomework(false);
        }
    };

    // ==================== РЕНДЕР ====================
    if (loadingSubjects || loadingYear) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 space-y-8">
                <div className="relative">
                    <div className="w-24 h-24 border-[6px] border-slate-200 border-t-blue-600 rounded-full animate-spin" />
                    <Zap className="absolute inset-0 m-auto w-10 h-10 text-blue-600 animate-pulse" />
                </div>
                <div className="text-center">
                    <h2 className="text-xl font-black text-slate-800 uppercase tracking-widest">Загрузка системы</h2>
                    <p className="text-slate-400 font-bold text-sm">Синхронизация данных журнала...</p>
                </div>
            </div>
        );
    }

    // Учебный год не настроен — без четвертей журнал бессмысленен
    if (yearError || QUARTERS.length === 0) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
                <div className="max-w-md w-full bg-white rounded-2xl border border-amber-200 shadow-sm p-8 text-center space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 flex items-center justify-center">
                        <Calendar className="w-8 h-8 text-amber-600" />
                    </div>
                    <h2 className="text-lg font-black text-slate-800">Учебный год не настроен</h2>
                    <p className="text-sm text-slate-500 leading-relaxed">
                        {yearError || 'В текущем учебном году не заданы четверти.'}
                    </p>
                    <p className="text-xs text-slate-400">
                        Администратор должен указать даты четвертей в начале учебного года.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 font-sans text-slate-900 bg-slate-50/30">
            {/* HEADER */}
            <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 bg-white p-4 sm:p-6 lg:p-8 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-100">
                <div className="flex items-center gap-4 sm:gap-6 w-full lg:w-auto">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-slate-900 flex items-center justify-center shadow-xl rotate-3 shrink-0">
                        <BookOpen className="w-8 h-8 sm:w-10 sm:h-10 text-blue-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-tight text-slate-800">
                                Журнал успеваемости
                            </h1>
                            <span className="px-2 sm:px-3 py-0.5 sm:py-1 bg-blue-100 text-blue-600 rounded-full text-[8px] sm:text-[10px] font-black uppercase tracking-widest shrink-0">
                                Учитель
                            </span>                        </div>
                        <p className="text-slate-400 font-bold flex items-center gap-1 sm:gap-2 mt-1 min-w-0 truncate text-xs sm:text-sm">
                            <Clock className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
                            <span className="truncate">{user?.fullName || 'Преподаватель'}</span>
                            <span className="shrink-0 hidden sm:inline">• Управление оценками</span>
                        </p>
                    </div>
                </div>
                {/* Кнопка ДЗ классу */}
                {selectedClassId && selectedSubjectId && (
                    <button
                        onClick={handleOpenHomeworkModal}
                        className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-2xl text-amber-700 font-bold text-sm hover:bg-amber-100 transition-all"
                    >
                        <BookOpen className="w-4 h-4" /> ДЗ классу
                    </button>
                )}
            </header>

            {/* ФИЛЬТРЫ */}
            <div className="flex flex-col md:flex-row gap-4 items-center bg-white p-4 rounded-[2rem] border border-slate-100 shadow-sm">
                <div className="flex-grow w-full">
                    <Select
                        value={selectedSubjectId ?? ''}
                        onChange={v => setSelectedSubjectId(v ? Number(v) : undefined)}
                        placeholder="Все предметы"
                        icon={<LayoutGrid className="w-5 h-5" />}
                        options={[
                            { value: '', label: 'Все предметы' },
                            ...subjects.map(s => ({ value: s.id, label: s.name })),
                        ]}
                    />
                </div>
                <div className="w-full md:w-64">
                    <Select
                        value={selectedClassId ?? ''}
                        onChange={v => setSelectedClassId(v ? Number(v) : undefined)}
                        placeholder="Все классы"
                        icon={<Users className="w-5 h-5" />}
                        options={[
                            { value: '', label: 'Все классы' },
                            ...classes.map(c => ({ value: c.id, label: c.name })),
                        ]}
                    />
                </div>
                <div className="w-full md:w-64">
                    <Select
                        value={selectedQuarter}
                        onChange={v => setSelectedQuarter(Number(v))}
                        placeholder="Четверть"
                        icon={<Calendar className="w-5 h-5" />}
                        options={QUARTERS.map((q, i) => ({ value: i, label: q.name }))}
                    />
                </div>
            </div>

            {/* ОШИБКИ */}
            {error && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700">
                    <AlertCircle className="w-5 h-5" /> {error}
                </div>
            )}

            {/* ПРЕДУПРЕЖДЕНИЕ ОБ ОТСУТСТВИИ РАСПИСАНИЯ */}
            {scheduleMissing && selectedClassId && selectedSubjectId && (
                <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-amber-700">
                    <Info className="w-5 h-5" />
                    Расписание для этого класса и предмета не найдено. Показаны все будние дни четверти. Настройте расписание для более точного журнала.
                </div>
            )}

            {/* ЗАГРУЗКА */}
            {(loadingJournal || loadingSchedule) && (
                <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
                    <Loader2 className="w-6 h-6 animate-spin" /> Загрузка...
                </div>
            )}

            {/* ПУСТО */}
            {selectedSubjectId && selectedClassId && !loadingJournal && sortedJournal.length === 0 && (
                <div className="bg-white rounded-[3rem] border-2 border-dashed border-slate-100 p-16 text-center">
                    <Users className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                    <p className="text-slate-400 font-black uppercase tracking-widest">Нет учеников в этом классе</p>
                </div>
            )}

            {/* ТАБЛИЦА-ЖУРНАЛ */}
            {sortedJournal.length > 0 && scheduleDates.length > 0 && (
                <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full border-separate border-spacing-0">
                            <thead>
                                <tr>
                                    {/* Номер закреплён: при прокрутке дат он остаётся на месте.
                                        Фон непрозрачный, плюс тень-разделитель справа. */}
                                    <th className="sticky left-0 z-20 bg-white border-b border-r border-slate-300 shadow-[2px_0_0_0_rgba(148,163,184,0.6)] px-4 py-3 text-left text-sm font-black text-slate-600 uppercase tracking-wider w-16 min-w-[4rem]">
                                        №
                                    </th>
                                    <th className="bg-white border-b border-r border-slate-200 px-4 py-3 text-left text-sm font-black text-slate-600 uppercase tracking-wider min-w-[12rem]">
                                        Ученик
                                    </th>
                                    {scheduleDates.map(date => (
                                        <th key={date} className="bg-white border-b border-r border-slate-200 px-4 py-3 text-center text-sm font-black text-slate-600 uppercase tracking-wider min-w-[7rem]">
                                            {new Date(date).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}
                                        </th>
                                    ))}
                                    {/* Итоговые: четвертная (за выбранную четверть) и годовая */}
                                    <th className="bg-white border-b border-l-2 border-l-slate-300 border-r border-slate-200 px-4 py-3 text-center text-sm font-black text-amber-600 uppercase tracking-wider min-w-[8rem]">
                                        Четверть
                                    </th>
                                    <th className="bg-white border-b border-r border-slate-200 px-4 py-3 text-center text-sm font-black text-amber-600 uppercase tracking-wider min-w-[8rem]">
                                        Год
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {sortedJournal.map((entry, idx) => (
                                    <tr key={entry.studentId} className="group hover:bg-blue-50/30 transition-colors">
                                        {/* Закреплённая ячейка: фон обязателен, иначе
                                            при прокрутке сквозь неё видны даты.
                                            group-hover повторяет подсветку строки. */}
                                        <td className="sticky left-0 z-10 bg-white group-hover:bg-blue-50 border-b border-r border-slate-300 shadow-[2px_0_0_0_rgba(148,163,184,0.6)] px-4 py-3 text-center text-sm font-bold text-slate-500 w-16 min-w-[4rem]">
                                            {idx + 1}
                                        </td>
                                        <td className="bg-white border-b border-r border-slate-200 px-4 py-3 text-sm font-bold text-slate-800">
                                            {entry.studentName}
                                        </td>
                                        {scheduleDates.map(date => {
                                            const grade = entry.grades.find(g => g.date.startsWith(date));
                                            return (
                                                <td
                                                    key={date}
                                                    className="border-b border-r border-slate-200 px-2 py-2 text-center cursor-pointer hover:bg-blue-50 transition"
                                                    onClick={() => {
                                                        if (grade) {
                                                            openEditModal(grade);
                                                        } else {
                                                            openAddModal(entry.studentId, date);
                                                        }
                                                    }}
                                                >
                                                    {grade ? (
                                                        renderBadge(grade)
                                                    ) : (
                                                        <span className="text-slate-300 text-xs font-medium hover:text-blue-500 transition">
                                                            <Plus className="w-4 h-4 mx-auto" />
                                                        </span>
                                                    )}
                                                </td>
                                            );
                                        })}

                                        {/* Итоговая за выбранную четверть */}
                                        {(() => {
                                            const qFinal = getFinal(entry.studentId, 'Quarter', selectedQuarter + 1);
                                            return (
                                                <td
                                                    className="border-b border-l-2 border-l-slate-300 border-r border-slate-200 px-2 py-2 text-center cursor-pointer hover:bg-amber-50 transition"
                                                    onClick={() => openFinalModal(entry.studentId, entry.studentName, 'Quarter', selectedQuarter + 1)}
                                                    title={`Четвертная за ${QUARTERS[selectedQuarter]?.name ?? 'четверть'}`}
                                                >
                                                    {qFinal ? (
                                                        <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl font-black text-base bg-amber-100 text-amber-700 border-2 border-amber-300">
                                                            {qFinal.value}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-300 hover:text-amber-500 transition">
                                                            <Plus className="w-4 h-4 mx-auto" />
                                                        </span>
                                                    )}
                                                </td>
                                            );
                                        })()}

                                        {/* Годовая */}
                                        {(() => {
                                            const aFinal = getFinal(entry.studentId, 'Annual');
                                            return (
                                                <td
                                                    className="border-b border-r border-slate-200 px-2 py-2 text-center cursor-pointer hover:bg-amber-50 transition"
                                                    onClick={() => openFinalModal(entry.studentId, entry.studentName, 'Annual', 0)}
                                                    title="Годовая оценка"
                                                >
                                                    {aFinal ? (
                                                        <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl font-black text-base bg-violet-100 text-violet-700 border-2 border-violet-300">
                                                            {aFinal.value}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-300 hover:text-amber-500 transition">
                                                            <Plus className="w-4 h-4 mx-auto" />
                                                        </span>
                                                    )}
                                                </td>
                                            );
                                        })()}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* МОДАЛКА ОЦЕНКИ */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-2 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-[95vw] sm:max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col">
                        {/* Заголовок */}
                        <div className="p-2.5 sm:p-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex justify-between items-start">
                            <div className="min-w-0 flex-1">
                                <h4 className="text-base sm:text-xl font-black truncate">
                                    {editingGrade ? 'Редактирование' : 'Новая оценка'}
                                </h4>
                                <p className="opacity-80 text-[9px] sm:text-xs mt-0.5 truncate">
                                    Полная информация о занятии
                                </p>
                            </div>
                            <button
                                onClick={() => setModalOpen(false)}
                                className="p-1.5 bg-white/20 hover:bg-white/30 rounded-full ml-2 shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Тело */}
                        <div className="p-2.5 sm:p-4 space-y-2.5 text-[10px] sm:text-sm">
                            {/* Дата + быстрые кнопки */}
                            <div>
                                <label className="block font-bold uppercase text-slate-500 mb-0.5 text-[10px] sm:text-xs">
                                    Дата
                                </label>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <div className="relative flex-1 min-w-[100px]">
                                        <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                                        <input
                                            type="date"
                                            value={gradeDate}
                                            onChange={e => setGradeDate(e.target.value)}
                                            className="w-full pl-8 pr-2 py-2 bg-slate-50 rounded-lg font-bold text-slate-700 text-xs focus:ring-2 focus:ring-blue-500"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setGradeDate(new Date().toISOString().split('T')[0])}
                                        className="px-2 py-1.5 bg-slate-100 rounded-lg text-[9px] font-bold uppercase whitespace-nowrap"
                                    >
                                        Сегодня
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const d = new Date();
                                            d.setDate(d.getDate() - 1);
                                            setGradeDate(d.toISOString().split('T')[0]);
                                        }}
                                        className="px-2 py-1.5 bg-slate-100 rounded-lg text-[9px] font-bold uppercase whitespace-nowrap"
                                    >
                                        Вчера
                                    </button>
                                </div>
                            </div>

                            {/* Оценка */}
                            <div>
                                <label className="block font-bold uppercase text-slate-500 mb-0.5 text-[10px] sm:text-xs">
                                    Оценка
                                </label>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <div className="flex-1 min-w-[80px]">
                                        <Select
                                            size="sm"
                                            value={gradeAbsent ? 0 : gradeValue}
                                            onChange={v => { if (!gradeAbsent) setGradeValue(Number(v)); }}
                                            disabled={gradeAbsent}
                                            placeholder="Балл"
                                            options={[
                                                { value: 0, label: 'Балл' },
                                                ...Array.from({ length: 10 }, (_, i) => i + 1)
                                                    .map(n => ({ value: n, label: String(n) })),
                                            ]}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setGradeAbsent(!gradeAbsent)}
                                        className={`px-3 py-2 rounded-lg font-bold text-xs uppercase whitespace-nowrap border-2 transition ${gradeAbsent
                                                ? 'bg-slate-800 text-white border-slate-800'
                                                : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                                            }`}
                                    >
                                        н
                                    </button>
                                </div>
                            </div>

                            {/* Комментарий */}
                            <div>
                                <label className="block font-bold uppercase text-slate-500 mb-0.5 text-[10px] sm:text-xs">
                                    Комментарий
                                </label>
                                <input
                                    type="text"
                                    value={gradeComment}
                                    onChange={e => setGradeComment(e.target.value)}
                                    placeholder="Например: 'Отличная работа'"
                                    className="w-full bg-slate-50 rounded-lg py-2 px-2.5 font-bold text-slate-700 text-xs focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </div>

                        {/* Кнопки действий */}
                        <div className="p-2.5 sm:p-4 bg-slate-50 border-t flex justify-center gap-2 flex-wrap">
                            {editingGrade && (
                                <button
                                    onClick={handleDelete}
                                    className="px-4 py-2 bg-red-100 text-red-600 rounded-lg font-bold text-xs flex items-center gap-1.5 hover:bg-red-200"
                                >
                                    <Trash2 className="w-3.5 h-3.5" /> Удалить
                                </button>
                            )}
                            <button
                                onClick={() => setModalOpen(false)}
                                className="px-4 py-2 bg-white border-2 border-slate-200 rounded-lg font-bold text-xs hover:bg-slate-100"
                            >
                                Отмена
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={saving || (!gradeAbsent && gradeValue === 0)}
                                className="px-5 py-2 bg-blue-600 text-white rounded-lg font-bold text-xs flex items-center gap-1.5 hover:bg-blue-700 disabled:opacity-50"
                            >
                                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                                {saving ? 'Сохранение...' : 'Сохранить'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* МОДАЛКА ИТОГОВОЙ (ЧЕТВЕРТНАЯ / ГОДОВАЯ) */}
            {finalModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-2 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-[95vw] sm:max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col">
                        <div className="p-2.5 sm:p-4 bg-gradient-to-r from-amber-500 to-amber-600 text-white flex justify-between items-start">
                            <div className="min-w-0 flex-1">
                                <h4 className="text-base sm:text-lg font-black truncate">
                                    {finalModal.kind === 'Annual'
                                        ? 'Годовая оценка'
                                        : `Четвертная за ${QUARTERS[finalModal.quarter - 1]?.name ?? 'четверть'}`}
                                </h4>
                                <p className="opacity-80 text-[9px] sm:text-xs mt-0.5 truncate">
                                    {finalModal.studentName}
                                </p>
                            </div>
                            <button
                                onClick={() => setFinalModal(null)}
                                className="p-1.5 bg-white/20 hover:bg-white/30 rounded-full ml-2 shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 sm:p-4 space-y-3">
                            <label className="block">
                                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                                    Оценка (1–10)
                                </span>
                                <input
                                    type="number"
                                    min={1}
                                    max={10}
                                    value={finalModal.value}
                                    onChange={e => setFinalModal({ ...finalModal, value: e.target.value })}
                                    className="mt-1 w-full px-3 py-2 rounded-xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-lg font-bold text-center"
                                    placeholder="—"
                                    autoFocus
                                />
                            </label>

                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    onClick={() => setFinalModal(null)}
                                    className="px-3 py-2 rounded-xl border-2 border-slate-200 text-slate-500 font-bold text-sm hover:bg-slate-50"
                                >
                                    Отмена
                                </button>
                                <button
                                    onClick={saveFinal}
                                    disabled={savingFinal || !finalModal.value}
                                    className="px-3 py-2 rounded-xl bg-amber-500 text-white font-bold text-sm hover:bg-amber-600 disabled:opacity-50 flex items-center justify-center gap-1"
                                >
                                    {savingFinal ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                                    Сохранить
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* МОДАЛКА ДЗ ДЛЯ КЛАССА */}
            {homeworkModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-2 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-[95vw] sm:max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col">
                        <div className="p-2.5 sm:p-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white flex justify-between items-start">
                            <div className="min-w-0 flex-1">
                                <h4 className="text-base sm:text-lg font-black truncate">Домашнее задание</h4>
                                <p className="opacity-80 text-[9px] sm:text-xs mt-0.5 truncate">
                                    Для всего класса
                                </p>
                            </div>
                            <button
                                onClick={() => setHomeworkModalOpen(false)}
                                className="p-1.5 bg-white/20 hover:bg-white/30 rounded-full ml-2 shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-2.5 sm:p-4 space-y-2.5 text-[10px] sm:text-sm">
                            <div>
                                <label className="block font-bold uppercase text-slate-500 mb-0.5 text-[10px] sm:text-xs">
                                    Дата
                                </label>
                                <input
                                    type="date"
                                    value={homeworkDate}
                                    onChange={e => setHomeworkDate(e.target.value)}
                                    className="w-full bg-slate-50 rounded-lg py-2 px-3 font-bold text-slate-700 text-xs focus:ring-2 focus:ring-amber-500"
                                />
                            </div>
                            <div>
                                <label className="block font-bold uppercase text-slate-500 mb-0.5 text-[10px] sm:text-xs">
                                    Домашнее задание
                                </label>
                                <input
                                    type="text"
                                    value={homeworkText}
                                    onChange={e => setHomeworkText(e.target.value)}
                                    placeholder="Параграф 5, упр. 10"
                                    className="w-full bg-slate-50 rounded-lg py-2 px-3 font-bold text-slate-700 text-xs focus:ring-2 focus:ring-amber-500"
                                />
                            </div>
                            <div>
                                <label className="block font-bold uppercase text-slate-500 mb-0.5 text-[10px] sm:text-xs">
                                    Заметка
                                </label>
                                <input
                                    type="text"
                                    value={homeworkNote}
                                    onChange={e => setHomeworkNote(e.target.value)}
                                    placeholder="Не забудьте линейку"
                                    className="w-full bg-slate-50 rounded-lg py-2 px-3 font-bold text-slate-700 text-xs focus:ring-2 focus:ring-amber-500"
                                />
                            </div>
                        </div>
                        <div className="p-2.5 sm:p-4 bg-slate-50 border-t flex justify-center">
                            <button
                                onClick={handleSaveHomework}
                                disabled={savingHomework}
                                className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                            >
                                {savingHomework ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Сохранить ДЗ'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}