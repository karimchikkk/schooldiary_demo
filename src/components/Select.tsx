import { ReactNode, useEffect, useLayoutEffect, useRef, useState, KeyboardEvent, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

export interface SelectOption {
    value: string | number;
    label: string;
    /** Необязательная подпись справа, например класс ученика */
    hint?: string;
}

interface SelectProps {
    value: string | number | '';
    onChange: (value: string) => void;
    options: SelectOption[];
    placeholder?: string;
    icon?: ReactNode;
    /** Размер: компактный для форм в модалках, обычный для фильтров */
    size?: 'sm' | 'md';
    disabled?: boolean;
    className?: string;
    /** Занимает всю ширину контейнера */
    fullWidth?: boolean;
}

interface MenuPosition {
    top: number;
    left: number;
    width: number;
    /** Список раскрыт вверх (когда снизу нет места) */
    above: boolean;
}

/**
 * Красивый выпадающий список вместо нативного <select>.
 * Нативный select нельзя нормально стилизовать (список рисует ОС),
 * поэтому здесь свой, с иконками, поиском по первой букве и клавиатурой.
 *
 * Список рендерится через портал в body с fixed-позиционированием,
 * чтобы его НЕ обрезали родительские блоки с overflow: hidden /
 * overflow-x: auto (карточки, таблицы, модалки).
 */
export default function Select({
    value,
    onChange,
    options,
    placeholder = 'Выберите...',
    icon,
    size = 'md',
    disabled = false,
    className = '',
    fullWidth = true,
}: SelectProps) {
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const [pos, setPos] = useState<MenuPosition | null>(null);

    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    const selected = options.find(o => String(o.value) === String(value));

    /** Считает координаты списка по положению триггера (fixed, поверх всего). */
    const updatePosition = useCallback(() => {
        const trigger = triggerRef.current;
        if (!trigger) return;

        const rect = trigger.getBoundingClientRect();
        const gap = 8;
        const viewportHeight = window.innerHeight;
        const estimatedHeight = Math.min(options.length * 44 + 16, 288);

        // Если снизу не хватает места, а сверху — хватает, раскрываем вверх
        const above = rect.bottom + gap + estimatedHeight > viewportHeight
            && rect.top - gap - estimatedHeight > 0;

        setPos({
            top: above ? rect.top - gap : rect.bottom + gap,
            left: rect.left,
            width: rect.width,
            above,
        });
    }, [options.length]);

    // Пересчёт позиции при открытии и при скролле/ресайзе окна
    useLayoutEffect(() => {
        if (!open) return;
        updatePosition();

        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);

        return () => {
            window.removeEventListener('resize', updatePosition);
            window.removeEventListener('scroll', updatePosition, true);
        };
    }, [open, updatePosition]);

    // Закрытие по клику вне компонента (учитываем портал — список не в rootRef)
    useEffect(() => {
        if (!open) return;

        const onPointerDown = (e: MouseEvent) => {
            const t = e.target as Node;
            if (rootRef.current?.contains(t)) return;
            if (listRef.current?.contains(t)) return;
            setOpen(false);
        };

        document.addEventListener('mousedown', onPointerDown);
        return () => document.removeEventListener('mousedown', onPointerDown);
    }, [open]);

    // При открытии подсвечиваем текущий выбор
    useEffect(() => {
        if (open) {
            const idx = options.findIndex(o => String(o.value) === String(value));
            setActiveIndex(idx >= 0 ? idx : 0);
        }
    }, [open, options, value]);

    // Держим активный пункт в зоне видимости
    useEffect(() => {
        if (!open || activeIndex < 0 || !listRef.current) return;

        const el = listRef.current.children[activeIndex] as HTMLElement | undefined;
        el?.scrollIntoView({ block: 'nearest' });
    }, [open, activeIndex]);

    const commit = (opt: SelectOption) => {
        onChange(String(opt.value));
        setOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (disabled) return;

        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!open) {
                setOpen(true);
            } else if (activeIndex >= 0 && options[activeIndex]) {
                commit(options[activeIndex]);
            }
            return;
        }

        if (e.key === 'Escape') {
            e.preventDefault();
            setOpen(false);
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!open) {
                setOpen(true);
                return;
            }
            setActiveIndex(i => Math.min(i + 1, options.length - 1));
            return;
        }

        if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex(i => Math.max(i - 1, 0));
            return;
        }

        if (e.key === 'Tab') {
            setOpen(false);
        }
    };

    const sizeClasses = size === 'sm'
        ? 'px-3 py-2 text-xs sm:text-sm rounded-xl'
        : 'px-4 py-3 text-sm sm:text-base rounded-2xl';

    const iconPad = icon ? (size === 'sm' ? 'pl-9' : 'pl-12') : '';

    // Список рендерим в body — так его не обрежет ни один родитель
    const menu = open && pos ? createPortal(
        <div
            ref={listRef}
            role="listbox"
            style={{
                position: 'fixed',
                top: pos.above ? undefined : pos.top,
                bottom: pos.above ? window.innerHeight - pos.top : undefined,
                left: pos.left,
                width: pos.width,
                zIndex: 9999,
            }}
            className="
                max-h-72 overflow-y-auto
                bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-900/10
                p-1.5 animate-[selectIn_120ms_ease-out]
            "
        >
            {options.length === 0 && (
                <div className="px-3 py-3 text-xs text-slate-400 text-center">
                    Нет вариантов
                </div>
            )}

            {options.map((opt, i) => {
                const isSelected = String(opt.value) === String(value);
                const isActive = i === activeIndex;

                return (
                    <div
                        key={opt.value}
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setActiveIndex(i)}
                        onClick={() => commit(opt)}
                        className={`
                            flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl
                            cursor-pointer transition-colors text-sm
                            ${isActive ? 'bg-blue-50' : ''}
                            ${isSelected ? 'text-blue-700 font-bold' : 'text-slate-600 font-medium'}
                        `}
                    >
                        <span className="truncate">{opt.label}</span>

                        <span className="flex items-center gap-2 shrink-0">
                            {opt.hint && (
                                <span className="text-[10px] text-slate-400 font-normal">{opt.hint}</span>
                            )}
                            {isSelected && <Check className="w-4 h-4 text-blue-600" />}
                        </span>
                    </div>
                );
            })}
        </div>,
        document.body
    ) : null;

    return (
        <div
            ref={rootRef}
            className={`relative ${fullWidth ? 'w-full' : ''} ${className}`}
        >
            <div
                ref={triggerRef}
                role="combobox"
                aria-expanded={open}
                aria-haspopup="listbox"
                tabIndex={disabled ? -1 : 0}
                onClick={() => !disabled && setOpen(o => !o)}
                onKeyDown={onKeyDown}
                className={`
                    relative flex items-center justify-between gap-2 w-full
                    bg-slate-50 border transition-all duration-200 select-none
                    ${sizeClasses}
                    ${disabled
                        ? 'opacity-50 cursor-not-allowed border-slate-200'
                        : 'cursor-pointer border-slate-200 hover:border-slate-300 hover:bg-white'}
                    ${open ? 'ring-2 ring-blue-500/40 border-blue-400 bg-white' : ''}
                    ${icon ? iconPad : ''}
                `}
            >
                {icon && (
                    <span className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none flex items-center">
                        {icon}
                    </span>
                )}

                <span className={`truncate font-semibold ${selected ? 'text-slate-700' : 'text-slate-400'}`}>
                    {selected ? selected.label : placeholder}
                </span>

                <ChevronDown
                    className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180 text-blue-500' : ''}`}
                />
            </div>

            {menu}
        </div>
    );
}
