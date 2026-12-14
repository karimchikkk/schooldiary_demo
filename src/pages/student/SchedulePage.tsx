import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
    Calendar, Filter, Edit3, X, Loader2,
    AlertCircle, Plus, RefreshCw, ChevronLeft, ChevronRight,
    School, Zap
} from 'lucide-react';
import { api, Schedule, User as UserType, Subject, ClassItem, Grade, Homework } from '../../lib/api';
import { useAcademicYear, isHolidayDate, getDatesBetween } from '../../hooks/useAcademicYear';
import { useChild } from '../../contexts/ChildContext';
import Select from '../../components/Select';

// ======================== КОНСТАНТЫ ========================
const dayNames: Record<number, string> = {
    1: 'Понедельник', 2: 'Вторник', 3: 'Среда',
    4: 'Четверг', 5: 'Пятница', 6: 'Суббота', 7: 'Воскресенье'
};

// ======================== УТИЛИТЫ ========================
function getMonday(dateStr: string): string {
    const d = new Date(dateStr + 'T00:00:00Z');
    const day = d.getUTCDay();
    const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
    d.setUTCDate(diff);
    return d.toISOString().split('T')[0];
}

function findFirstMonday(dates: string[]): string | null {
    for (const date of dates) {
        if (new Date(date + 'T00:00:00Z').getUTCDay() === 1) return date;
    }
    return dates[0] || null;
}

// ======================== КОМПОНЕНТ ========================
export default function SchedulePage() {
    const { user } = useAuth();
    const { selectedChild, children: kids, selectChild, selectedChildId } = useChild();

    // Четверти и каникулы — из БД, а не из констант в коде
    const {
        quarters: QUARTERS,
        holidays,
        loading: loadingYear,
        error: yearError,
        currentQuarterIndex,
    } = useAcademicYear();

    // Общие состояния
    const [schedule, setSchedule] = useState<Schedule[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedClassId, setSelectedClassId] = useState<string>('');
    const [className, setClassName] = useState<string>('');
    const [editModal, setEditModal] = useState<Schedule | null>(null);
    const [homework, setHomework] = useState('');
    const [teacherComment, setTeacherComment] = useState('');
    const [saving, setSaving] = useState(false);
    const [classesMap, setClassesMap] = useState<Map<number, string>>(new Map());
    const [classesList, setClassesList] = useState<ClassItem[]>([]);
    const [teachersList, setTeachersList] = useState<UserType[]>([]);
    const [subjectsList, setSubjectsList] = useState<Subject[]>([]);
    const [error, setError] = useState<string | null>(null);

    // Для ученика/учителя/админа: четверть и навигация
    // Начальный индекс берём из хука: текущая четверть по сегодняшней дате
    const [selectedQuarter, setSelectedQuarter] = useState<number>(() => currentQuarterIndex);

    // Когда четверти подгрузились из БД — переключаемся на текущую,
    // если сейчас вне учебного периода (каникулы/лето) — на первую.
    useEffect(() => {
        if (QUARTERS.length === 0) return;
        setSelectedQuarter(currentQuarterIndex >= 0 ? currentQuarterIndex : 0);
    }, [QUARTERS.length, currentQuarterIndex]);
    const [scheduleDates, setScheduleDates] = useState<string[]>([]);
    const [currentWeekStart, setCurrentWeekStart] = useState<string>('');
    const [grades, setGrades] = useState<Grade[]>([]);
    const [homeworks, setHomeworks] = useState<Homework[]>([]);

    // Форма добавления урока (админ)
    const [newDay, setNewDay] = useState(1);
    const [newLessonNum, setNewLessonNum] = useState(1);
    const [newSubjectId, setNewSubjectId] = useState<number | ''>('');
    const [newTeacherId, setNewTeacherId] = useState<number | ''>('');
    const [newStartTime, setNewStartTime] = useState('09:00');
    const [newEndTime, setNewEndTime] = useState('09:45');
    const [addLoading, setAddLoading] = useState(false);
    const [addError, setAddError] = useState('');
    const [homeworkDate, setHomeworkDate] = useState(new Date().toISOString().split('T')[0]);

    // ==================== ЗАГРУЗКА ДАННЫХ ====================
    useEffect(() => {
        if (!user) return;
        const load = async () => {
            try {
                const [classesData, teachersData, subjectsData] = await Promise.all([
                    api.classes.all(),
                    user.role === 2 ? api.users.teachers() : Promise.resolve([]),
                    api.subjects.all(),
                ]);
                const sortedClasses = [...classesData].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
                setClassesList(sortedClasses);
                const map = new Map<number, string>();
                sortedClasses.forEach(c => { if (c.id && c.name) map.set(c.id, c.name); });
                setClassesMap(map);
                setTeachersList([...teachersData].sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru')));
                setSubjectsList([...subjectsData].sort((a, b) => a.name.localeCompare(b.name, 'ru')));

                if (user.role === 0 || user.role === 1) {
                    const userClassId = user.classId || (user.role === 1 ? null : '1');
                    if (userClassId) {
                        setSelectedClassId(String(userClassId));
                        if (map.has(Number(userClassId))) setClassName(map.get(Number(userClassId))!);
                    }
                } else if (user.role === 2 && sortedClasses.length > 0) {
                    setSelectedClassId(String(sortedClasses[0].id));
                    setClassName(sortedClasses[0].name);
                } else if (user.role === 3) {
                    // Родитель смотрит расписание класса выбранного ребёнка
                    const childClassId = selectedChild?.classId;
                    if (childClassId) {
                        setSelectedClassId(String(childClassId));
                        if (map.has(Number(childClassId))) setClassName(map.get(Number(childClassId))!);
                    }
                }
            } catch (err) {
                console.error(err);
            }
        };
        load();
    }, [user, selectedChildId]);

    // Загрузка расписания
    useEffect(() => {
        if (!user) { setSchedule([]); setLoading(false); return; }
        if (user.role === 1 && !user.fullName) {
            setSchedule([]);
            setLoading(false);
            return;
        }
        if (user.role !== 1 && !selectedClassId) {
            setSchedule([]);
            setLoading(false);
            return;
        }
        const fetchSchedule = async () => {
            setLoading(true);
            setError(null);
            try {
                if (user.role === 1) {
                    const data = await api.schedules.getByTeacher(user.fullName || '');
                    setSchedule([...data].sort((a, b) => a.lessonNumber - b.lessonNumber));
                } else {
                    const data = await api.schedules.getByClassId(Number(selectedClassId));
                    setSchedule([...data].sort((a, b) => a.lessonNumber - b.lessonNumber));
                }
            } catch (err: any) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };
        fetchSchedule();
    }, [user, selectedClassId]);

    // ==================== ЛОГИКА ДЛЯ УЧЕНИКА/УЧИТЕЛЯ/АДМИНА ====================
    useEffect(() => {
        const knownRole = user?.role === 0 || user?.role === 1 || user?.role === 2 || user?.role === 3;
        if (!knownRole || selectedQuarter < 0) {
            setScheduleDates([]);
            return;
        }
        // Ученик, админ и родитель смотрят конкретный класс
        const classBound = user?.role === 0 || user?.role === 2 || user?.role === 3;
        if (classBound && !selectedClassId) {
            setScheduleDates([]);
            return;
        }
        const quarter = QUARTERS[selectedQuarter];
        if (!quarter) return;
        const allDates = getDatesBetween(quarter.start, quarter.end);
        const daysOfWeek = [...new Set(schedule.map(s => s.dayOfWeek))];
        const filtered = allDates.filter(dateStr => {
            const d = new Date(dateStr + 'T00:00:00Z');
            const day = d.getUTCDay();
            const normalizedDay = day === 0 ? 7 : day;
            return daysOfWeek.includes(normalizedDay) && !isHolidayDate(dateStr, holidays);
        });
        setScheduleDates(filtered);
    }, [user?.role, selectedClassId, selectedQuarter, schedule, QUARTERS, holidays]);

    useEffect(() => {
        if (scheduleDates.length === 0) {
            setCurrentWeekStart('');
            return;
        }
        const today = new Date().toISOString().split('T')[0];
        const mondayOfToday = getMonday(today);
        if (scheduleDates.includes(mondayOfToday)) {
            setCurrentWeekStart(mondayOfToday);
        } else {
            const firstMonday = findFirstMonday(scheduleDates);
            setCurrentWeekStart(firstMonday || scheduleDates[0]);
        }
    }, [scheduleDates]);

    // Загрузка оценок и ДЗ
    useEffect(() => {
        // Родитель смотрит оценки выбранного ребёнка
        const watchedUserId = user?.role === 3 ? selectedChildId : user?.role === 0 ? user?.userId : undefined;

        if (watchedUserId) {
            const quarter = QUARTERS[selectedQuarter];
            if (quarter) {
                api.grades.getByUser(watchedUserId)
                    .then(allGrades => {
                        const filtered = allGrades.filter(g => {
                            const d = g.date.split('T')[0];
                            return d >= quarter.start && d <= quarter.end;
                        });
                        setGrades(filtered);
                    })
                    .catch(() => setGrades([]));
            }
        } else {
            setGrades([]);
        }

        // Загрузка ДЗ для ученика/родителя (один класс) или учителя (все классы из расписания)
        if (user?.role === 0 || user?.role === 1 || user?.role === 3) {
            const quarter = QUARTERS[selectedQuarter];
            if (quarter) {
                const classIds = user.role === 1
                    ? [...new Set(schedule.map(s => s.classId))].filter(Boolean) as number[]
                    : [Number(selectedClassId)];

                if (classIds.length > 0) {
                    Promise.all(
                        classIds.map(classId =>
                            api.homeworks.getByClassAndPeriod(classId, quarter.start, quarter.end)
                                .catch(() => [] as Homework[])
                        )
                    ).then(results => setHomeworks(results.flat()));
                } else {
                    setHomeworks([]);
                }
            }
        } else {
            setHomeworks([]);
        }
    }, [user?.userId, selectedClassId, selectedQuarter, user?.role, schedule, selectedChildId]);

    // ==================== ХЭНДЛЕРЫ ====================
    const handleAddLesson = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedClassId || !newSubjectId || !newTeacherId) {
            setAddError('Заполните все поля');
            return;
        }
        const cls = classesList.find(c => c.id === Number(selectedClassId));
        const subject = subjectsList.find(s => s.id === Number(newSubjectId));
        const teacher = teachersList.find(t => t.id === Number(newTeacherId));
        if (!cls || !subject || !teacher) {
            setAddError('Некорректные данные');
            return;
        }
        setAddLoading(true);
        setAddError('');
        try {
            await api.schedules.create({
                classId: cls.id,
                className: cls.name,
                dayOfWeek: newDay,
                lessonNumber: newLessonNum,
                subjectName: subject.name,
                teacherName: teacher.fullName,
                startTime: newStartTime,
                endTime: newEndTime,
            });
            const updated = await api.schedules.getByClass(cls.name);
            setSchedule([...updated].sort((a, b) => a.lessonNumber - b.lessonNumber));
        } catch (e: any) {
            setAddError(e.message || 'Ошибка создания урока');
        } finally {
            setAddLoading(false);
        }
    };

    const handleClassChange = (value: string) => {
        setSelectedClassId(value);
        setClassName(classesMap.get(Number(value)) || '');
    };

    const navigateWeek = (direction: 1 | -1) => {
        if (!currentWeekStart) return;
        // Считаем в UTC: иначе в часовом поясе UTC+3 сдвиг на день
        const d = new Date(currentWeekStart + 'T00:00:00Z');
        d.setUTCDate(d.getUTCDate() + direction * 7);
        const newMonday = d.toISOString().split('T')[0];
        const quarter = QUARTERS[selectedQuarter];
        if (quarter && newMonday >= quarter.start && newMonday <= quarter.end) {
            setCurrentWeekStart(newMonday);
        }
    };

    const openEditModal = (item: Schedule, date: string) => {
        setEditModal(item);
        setHomeworkDate(date);
        setHomework(item.homeWork || '');
        setTeacherComment(item.teacherComment || '');
    };

    const handleSaveHomework = async () => {
        if (!editModal) return;
        const classId = editModal.classId;
        if (!classId) {
            setError('Не удалось определить класс урока');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            await api.homeworks.createOrUpdate({
                classId: classId,
                subjectName: editModal.subjectName,
                date: homeworkDate,
                homeWork: homework,
                teacherComment,
            });
            // Обновить список ДЗ (для всех классов учителя или одного класса ученика)
            const quarter = QUARTERS[selectedQuarter];
            if (quarter) {
                const classIds = user?.role === 1
                    ? [...new Set(schedule.map(s => s.classId))].filter(Boolean) as number[]
                    : [classId];
                const results = await Promise.all(
                    classIds.map(cid =>
                        api.homeworks.getByClassAndPeriod(cid, quarter.start, quarter.end)
                            .catch(() => [] as Homework[])
                    )
                );
                setHomeworks(results.flat());
            }
            setEditModal(null);
        } catch (e: any) {
            setError('Ошибка сохранения: ' + (e.message || 'Неизвестно'));
        } finally {
            setSaving(false);
        }
    };

    // ==================== ЦВЕТА ДЛЯ ОЦЕНОК ========================
    const gradeColors: Record<number, string> = {
        1: 'bg-red-100 text-red-700', 2: 'bg-red-100 text-red-700',
        3: 'bg-orange-100 text-orange-700', 4: 'bg-amber-100 text-amber-700',
        5: 'bg-yellow-100 text-yellow-800', 6: 'bg-lime-100 text-lime-700',
        7: 'bg-emerald-100 text-emerald-700', 8: 'bg-teal-100 text-teal-700',
        9: 'bg-blue-100 text-blue-700', 10: 'bg-indigo-100 text-indigo-700',
    };
    const absentColor = 'bg-gray-100 text-gray-500';

    const renderGradeBadge = (grade: Grade) => {
        if (grade.isAbsent) return (
            <span className={`px-2 py-0.5 rounded-full text-xs font-black ${absentColor} border border-gray-200`}>
                н
            </span>
        );
        const color = gradeColors[grade.value] || 'bg-gray-100 text-gray-700';
        return (
            <span className={`px-2 py-0.5 rounded-full text-xs font-black ${color} border border-current/20`}>
                {grade.value}
            </span>
        );
    };

    // ==================== РЕНДЕР НЕДЕЛЬНОГО ВИДА ====================
    const renderWeekView = () => {
        if (!currentWeekStart) return null;

        const weekDays: { date: string; dayOfWeek: number }[] = [];
        for (let i = 0; i < 6; i++) {
            // UTC-арифметика: без неё в UTC+3 день недели уезжает на сутки
            const d = new Date(currentWeekStart + 'T00:00:00Z');
            d.setUTCDate(d.getUTCDate() + i);
            const dateStr = d.toISOString().split('T')[0];
            const dayNum = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
            weekDays.push({ date: dateStr, dayOfWeek: dayNum });
        }

        const scheduleByDay = new Map<number, Schedule[]>();
        schedule.forEach(s => {
            const list = scheduleByDay.get(s.dayOfWeek) || [];
            list.push(s);
            scheduleByDay.set(s.dayOfWeek, list);
        });

        const getGradeForDateAndSubject = (date: string, subjectName: string) => {
            // Ученик видит свои оценки, родитель — оценки выбранного ребёнка
            if (user?.role !== 0 && user?.role !== 3) return null;
            return grades.find(g =>
                g.date.startsWith(date) &&
                g.subjectName.toLowerCase() === subjectName.toLowerCase()
            ) || null;
        };

        // Функция для получения ДЗ на дату и предмет
        const getHomeworkForDateAndSubject = (date: string, subjectName: string) => {
            return homeworks.find(h =>
                h.date.startsWith(date) &&
                h.subjectName.toLowerCase() === subjectName.toLowerCase()
            ) || null;
        };

        const todayStr = new Date().toISOString().split('T')[0];

        return (
            <div className="space-y-4 sm:space-y-6">
                {/* Навигация по неделям */}
                <div className="flex items-center justify-between">
                    <button onClick={() => navigateWeek(-1)} className="p-1.5 sm:p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50">
                        <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                    <div className="flex items-center justify-center">
                        <span className="font-bold text-slate-700 text-sm sm:text-base">
                            {new Date(weekDays[0].date).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}
                            {' – '}
                            {new Date(weekDays[5].date).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}
                        </span>
                    </div>
                    <button onClick={() => navigateWeek(1)} className="p-1.5 sm:p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50">
                        <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                </div>

                {/* Дни недели */}
                <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {weekDays.map(({ date, dayOfWeek }) => {
                        const lessons = scheduleByDay.get(dayOfWeek) || [];
                        const isToday = date === todayStr;
                        const isHolidayDay = isHolidayDate(date, holidays);
                        const isEmpty = lessons.length === 0 || isHolidayDay;

                        // Сет для предотвращения дублирования ДЗ для одного предмета в этот день
                        const shownHomeworkSubjects = new Set<string>();

                        return (
                            <div key={date} className={`bg-white rounded-xl sm:rounded-2xl border-2 overflow-hidden transition-all ${isToday ? 'border-blue-400 shadow-blue-100 shadow-lg' : 'border-slate-100 hover:border-blue-200 shadow-sm'}`}>
                                {/* Заголовок дня */}
                                <div className={`px-3 sm:px-5 py-2 sm:py-3 font-bold text-[10px] sm:text-sm uppercase tracking-wide ${isToday ? 'bg-blue-50 text-blue-700' : 'bg-slate-50 text-slate-600'}`}>
                                    <span className="truncate block">{dayNames[dayOfWeek]}</span>
                                    <span className="text-slate-400">
                                        {new Date(date).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}
                                    </span>
                                </div>

                                {/* Уроки дня */}
                                <div className="p-3 sm:p-4 space-y-3 sm:space-y-4">
                                    {isEmpty ? (
                                        <p className="text-slate-400 text-[10px] sm:text-sm text-center py-2 sm:py-4">
                                            {isHolidayDay ? 'Каникулы' : 'Нет уроков'}
                                        </p>
                                    ) : (
                                        lessons.map(lesson => {
                                            const grade = getGradeForDateAndSubject(date, lesson.subjectName);
                                            const hw = getHomeworkForDateAndSubject(date, lesson.subjectName);
                                            const classDisplayName = classesMap.get(Number(lesson.classId));

                                            // Показываем ДЗ только для первого урока этого предмета в день
                                            const showHomework = hw && !shownHomeworkSubjects.has(lesson.subjectName);
                                            if (hw) {
                                                shownHomeworkSubjects.add(lesson.subjectName);
                                            }

                                            const infoText = user?.role === 0
                                                ? lesson.teacherName
                                                : `Класс: ${classDisplayName || lesson.classId || '—'}`;

                                            return (
                                                <div
                                                    key={lesson.id}
                                                    className={`flex gap-2 sm:gap-3 ${user?.role === 1 ? 'cursor-pointer group' : ''}`}
                                                    onClick={() => user?.role === 1 && openEditModal(lesson, date)}
                                                >
                                                    {/* Время урока */}
                                                    <div className="text-[10px] sm:text-xs text-slate-400 font-mono w-10 sm:w-12 text-right pt-0.5">
                                                        {lesson.startTime?.slice(0, 5)}<br />
                                                        {lesson.endTime?.slice(0, 5)}
                                                    </div>

                                                    {/* Информация об уроке */}
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                                            <span className="font-bold text-slate-800 text-sm sm:text-base truncate">
                                                                {lesson.subjectName}
                                                            </span>
                                                            {/* Оценка (ученик или родитель выбранного ребёнка) */}
                                                            {(user?.role === 0 || user?.role === 3) && grade && (
                                                                <span className="ml-0.5">
                                                                    {renderGradeBadge(grade)}
                                                                </span>
                                                            )}
                                                            {/* Иконка редактирования для учителя */}
                                                            {user?.role === 1 && (
                                                                <Edit3 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-300 group-hover:text-blue-500 transition" />
                                                            )}
                                                        </div>
                                                        {/* Учитель/Класс */}
                                                        <div className="text-[10px] sm:text-xs text-slate-500 truncate">
                                                            {infoText}
                                                        </div>
                                                        {/* ДЗ (один раз на предмет в день) */}
                                                        {showHomework && hw && (
                                                            <div className="mt-1 space-y-1">
                                                                {hw.homeWork && (
                                                                    <div className="text-[10px] sm:text-xs bg-amber-50 text-amber-800 rounded-lg px-2 py-1 inline-block">
                                                                        <span className="font-semibold">📖 ДЗ:</span> {hw.homeWork}
                                                                    </div>
                                                                )}
                                                                {hw.teacherComment && (
                                                                    <div className="text-[10px] sm:text-xs text-slate-400 italic truncate">
                                                                        {hw.teacherComment}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    // ==================== ГЛАВНЫЙ РЕНДЕР ====================
    if ((loading || loadingYear) && schedule.length === 0) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
                <div className="relative">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 border-[5px] sm:border-[6px] border-slate-200 border-t-blue-600 rounded-full animate-spin" />
                    <Zap className="absolute inset-0 m-auto w-6 h-6 sm:w-8 sm:h-8 text-blue-600 animate-pulse" />
                </div>
                <div className="text-center mt-4 sm:mt-6">
                    <h2 className="text-lg sm:text-xl font-black text-slate-800 uppercase tracking-widest">Загрузка расписания</h2>
                    <p className="text-slate-400 font-bold text-xs sm:text-sm mt-1">Синхронизация данных...</p>
                </div>
            </div>
        );
    }

    // Учебный год не настроен — без четвертей расписание не построить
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
        <div className="w-full mx-auto px-2 sm:px-4 lg:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6 font-sans text-slate-900 bg-slate-50/30">

            {/* ХЕДЕР */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 bg-white p-4 sm:p-5 lg:p-6 rounded-xl sm:rounded-2xl shadow-sm border border-slate-100">
                <div className="min-w-0">
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-800 flex items-center gap-2 sm:gap-3">
                        <Calendar className="text-blue-600 w-6 h-6 sm:w-8 sm:h-8" />
                        <span className="truncate">Расписание</span>
                    </h1>
                    <p className="text-slate-500 mt-1 text-xs sm:text-sm truncate">
                        {user?.role === 1 ? `Ваши занятия: ${user.fullName}`
                            : user?.role === 2 ? `Управление расписанием: ${className || 'Выберите класс'}`
                                : user?.role === 3
                                    ? `Расписание: ${selectedChild?.fullName || 'выберите ребёнка'}${className ? ` • ${className}` : ''}`
                                    : 'Просмотр учебного плана'}
                    </p>
                </div>

                {/* Селектор класса для админа */}
                {user?.role === 2 && (
                    <div className="w-full md:w-56 mt-3 md:mt-0">
                        <Select
                            size="sm"
                            value={selectedClassId}
                            onChange={handleClassChange}
                            placeholder="Класс"
                            icon={<Filter className="w-4 h-4" />}
                            options={classesList.map(c => ({ value: c.id, label: c.name }))}
                        />
                    </div>
                )}

                {/* Выбор ребёнка для родителя */}
                {user?.role === 3 && kids.length > 0 && (
                    <div className="w-full md:w-64 mt-3 md:mt-0">
                        <Select
                            size="sm"
                            value={selectedChildId ?? ''}
                            onChange={v => v && selectChild(Number(v))}
                            placeholder="Ребёнок"
                            icon={<Filter className="w-4 h-4" />}
                            options={kids.map(k => ({
                                value: k.studentId,
                                label: k.className ? `${k.fullName} • ${k.className}` : k.fullName,
                            }))}
                        />
                    </div>
                )}
                {/* Бейджи роли убраны: чей это профиль, видно в шапке и в подзаголовке */}
            </div>

            {/* ОШИБКА */}
            {error && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 sm:px-4 py-2 sm:py-3 text-red-700 text-xs sm:text-sm">
                    <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span className="truncate">{error}</span>
                </div>
            )}

            {/* ВЫБОР ЧЕТВЕРТИ (для ученика, учителя, админа и родителя) */}
            {(user?.role === 0 || user?.role === 1 || user?.role === 2 || user?.role === 3) && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-sm border border-slate-100">
                    <div className="w-full sm:w-56">
                        <Select
                            size="sm"
                            value={selectedQuarter}
                            onChange={v => setSelectedQuarter(Number(v))}
                            placeholder="Четверть"
                            icon={<Calendar className="w-4 h-4" />}
                            options={QUARTERS.map((q, i) => ({ value: i, label: q.name }))}
                        />
                    </div>
                    <span className="text-[10px] sm:text-sm text-slate-500 font-medium">
                        Учебных дней: {scheduleDates.length}
                    </span>
                </div>
            )}

            {/* ФОРМА ДОБАВЛЕНИЯ УРОКА (только для админа) */}
            {user?.role === 2 && selectedClassId && (
                <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200 p-4 sm:p-5 lg:p-6 shadow-sm">
                    <h3 className="font-semibold text-slate-700 mb-3 sm:mb-4 flex items-center gap-1.5 sm:gap-2">
                        <Plus className="w-4 h-4 text-blue-600" />
                        <span className="text-sm sm:text-base">Добавить урок</span>
                    </h3>
                    <div className="mb-3 sm:mb-4 p-2.5 sm:p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-1.5 sm:gap-2">
                        <School className="w-4 h-4 text-slate-500" />
                        <span className="text-[10px] sm:text-sm font-medium text-slate-600 truncate">
                            Класс: <span className="font-bold text-slate-800">{className || classesMap.get(Number(selectedClassId)) || '—'}</span>
                        </span>
                    </div>
                    <form onSubmit={handleAddLesson} className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 items-end">
                        <div>
                            <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">День недели</label>
                            <Select
                                size="sm"
                                value={newDay}
                                onChange={v => setNewDay(Number(v))}
                                placeholder="День"
                                options={Object.entries(dayNames).map(([num, name]) => ({ value: num, label: name }))}
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Номер урока</label>
                            <Select
                                size="sm"
                                value={newLessonNum}
                                onChange={v => setNewLessonNum(Number(v))}
                                placeholder="Урок"
                                options={[1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ value: n, label: String(n) }))}
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Предмет</label>
                            <Select
                                size="sm"
                                value={newSubjectId}
                                onChange={v => setNewSubjectId(v ? Number(v) : '')}
                                placeholder="Предмет"
                                options={[
                                    { value: '', label: 'Предмет' },
                                    ...subjectsList.map(s => ({ value: s.id, label: s.name })),
                                ]}
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Учитель</label>
                            <Select
                                size="sm"
                                value={newTeacherId}
                                onChange={v => setNewTeacherId(v ? Number(v) : '')}
                                placeholder="Учитель"
                                options={[
                                    { value: '', label: 'Учитель' },
                                    ...teachersList.map(t => ({ value: t.id, label: t.fullName })),
                                ]}
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Начало</label>
                            <input type="time" value={newStartTime} onChange={e => setNewStartTime(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 sm:px-3 py-2 text-[10px] sm:text-sm" />
                        </div>
                        <div>
                            <label className="block text-[10px] sm:text-xs font-medium text-slate-500 mb-1">Конец</label>
                            <input type="time" value={newEndTime} onChange={e => setNewEndTime(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 sm:px-3 py-2 text-[10px] sm:text-sm" />
                        </div>
                        <div className="col-span-2 flex justify-end">
                            <button type="submit" disabled={addLoading}
                                className="flex items-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2 sm:py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] sm:text-sm font-semibold transition disabled:opacity-70">
                                {addLoading ? <RefreshCw className="w-3 h-3 sm:w-4 sm:h-4 animate-spin" /> : <Plus className="w-3 h-3 sm:w-4 sm:h-4" />}
                                Добавить урок
                            </button>
                        </div>
                    </form>
                    {addError && (
                        <div className="flex items-center gap-1.5 sm:gap-2 bg-red-50 border border-red-200 rounded-xl px-3 sm:px-4 py-2 sm:py-3 text-red-600 text-[10px] sm:text-sm mt-3 sm:mt-4">
                            <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="truncate">{addError}</span>
                        </div>
                    )}
                </div>
            )}

            {/* ОСНОВНОЙ КОНТЕНТ (для ученика, учителя, админа и родителя) */}
            {(user?.role === 0 || user?.role === 1 || user?.role === 2 || user?.role === 3) && renderWeekView()}

            {/* ПУСТОЕ СОСТОЯНИЕ (если нет расписания) */}
            {schedule.length === 0 && !loading && user?.role === 2 && (
                <div className="bg-white p-6 sm:p-8 lg:p-12 rounded-xl sm:rounded-2xl border-2 border-dashed border-slate-200 text-center">
                    <Calendar className="w-8 h-8 sm:w-10 sm:h-10 text-slate-200 mx-auto mb-2 sm:mb-3" />
                    <p className="text-slate-500 text-sm sm:text-base font-medium">Занятий не найдено</p>
                    <p className="text-slate-400 text-xs sm:text-sm mt-1">
                        Выберите класс или добавьте уроки через форму выше.
                    </p>
                </div>
            )}

            {/* МОДАЛКА ДЗ (для учителя) – АДАПТИВНАЯ */}
            {editModal && user?.role === 1 && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-2 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-[95vw] sm:max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col">
                        <div className="p-2.5 sm:p-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex justify-between items-start">
                            <div className="min-w-0 flex-1">
                                <h4 className="text-base sm:text-xl font-black truncate">{editModal.subjectName}</h4>
                                <p className="opacity-80 text-[9px] sm:text-xs mt-0.5 truncate">
                                    {dayNames[editModal.dayOfWeek]}, {editModal.lessonNumber}-й урок • {classesMap.get(Number(editModal.classId)) || `Класс ${editModal.classId}`}
                                </p>
                            </div>
                            <button
                                onClick={() => setEditModal(null)}
                                className="p-1.5 bg-white/20 hover:bg-white/30 rounded-full ml-2 shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-2.5 sm:p-4 space-y-2.5 text-[10px] sm:text-sm">
                            <div>
                                <label className="block font-bold uppercase text-slate-500 mb-1 text-[10px] sm:text-xs">
                                    Дата
                                </label>
                                <input
                                    type="date"
                                    value={homeworkDate}
                                    onChange={e => setHomeworkDate(e.target.value)}
                                    className="w-full bg-slate-50 rounded-xl py-2 px-3 font-bold text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block font-bold uppercase text-slate-500 mb-1 text-[10px] sm:text-xs">
                                    Домашнее задание
                                </label>
                                <input
                                    type="text"
                                    value={homework}
                                    onChange={e => setHomework(e.target.value)}
                                    placeholder="Параграф 5, упр. 10"
                                    className="w-full bg-slate-50 rounded-xl py-2 px-3 font-bold text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block font-bold uppercase text-slate-500 mb-1 text-[10px] sm:text-xs">
                                    Заметка для класса
                                </label>
                                <input
                                    type="text"
                                    value={teacherComment}
                                    onChange={e => setTeacherComment(e.target.value)}
                                    placeholder="Не забудьте линейку"
                                    className="w-full bg-slate-50 rounded-xl py-2 px-3 font-bold text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </div>
                        <div className="p-2.5 sm:p-4 bg-slate-50 border-t flex justify-center">
                            <button
                                onClick={handleSaveHomework}
                                disabled={saving}
                                className="w-full px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                            >
                                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Сохранить'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
