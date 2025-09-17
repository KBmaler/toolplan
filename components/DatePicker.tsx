import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from './icons';

interface DatePickerProps {
    targetDate: string; // YYYY-MM-DD
    onSelectDate: (date: string) => void;
    onClose: () => void;
}

const parseDateString = (dateString: string): Date | null => {
    if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
        return null;
    }
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return isNaN(date.getTime()) ? null : date;
}

const DatePicker: React.FC<DatePickerProps> = ({ targetDate, onSelectDate, onClose }) => {
    const [currentMonth, setCurrentMonth] = useState(() => {
        return parseDateString(targetDate) || new Date();
    });

    const pickerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const parsedDate = parseDateString(targetDate);
        if (parsedDate) {
            setCurrentMonth(new Date(parsedDate.getFullYear(), parsedDate.getMonth(), 1));
        }
    }, [targetDate]);


    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [onClose]);
    
    const changeMonth = (offset: number) => {
        setCurrentMonth(prev => {
            const newDate = new Date(prev);
            newDate.setDate(1); 
            newDate.setMonth(newDate.getMonth() + offset);
            return newDate;
        });
    };

    const calendarGrid = useMemo(() => {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();
        const firstDayOfMonth = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const dayOfWeekOffset = (firstDayOfMonth === 0) ? 6 : firstDayOfMonth - 1;

        const grid: (Date | null)[] = [];
        
        for (let i = 0; i < dayOfWeekOffset; i++) {
            grid.push(null);
        }
        
        for (let day = 1; day <= daysInMonth; day++) {
            grid.push(new Date(year, month, day));
        }
        
        return grid;
    }, [currentMonth]);

    const formatDateToYYYYMMDD = (date: Date): string => {
        const year = date.getFullYear();
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const day = date.getDate().toString().padStart(2, '0');
        return `${year}-${month}-${day}`;
    };
    
    const todayStr = formatDateToYYYYMMDD(new Date());

    return (
        <div ref={pickerRef} className="absolute top-full mt-2 w-72 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-20 p-4 animate-fade-in-up">
            <div className="flex justify-between items-center mb-4">
                <button type="button" onClick={() => changeMonth(-1)} className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors" aria-label="Vorheriger Monat">
                    <ChevronLeftIcon className="w-5 h-5"/>
                </button>
                <span className="font-semibold text-center capitalize text-slate-700 dark:text-slate-200">
                    {currentMonth.toLocaleString('de-DE', { month: 'long', year: 'numeric' })}
                </span>
                <button type="button" onClick={() => changeMonth(1)} className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors" aria-label="Nächster Monat">
                    <ChevronRightIcon className="w-5 h-5" />
                </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500 dark:text-slate-400 mb-2 font-medium">
                {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(day => <div key={day}>{day}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
                {calendarGrid.map((date, index) => {
                    if (!date) return <div key={`empty-${index}`}></div>;
                    const dateStr = formatDateToYYYYMMDD(date);
                    const isSelected = dateStr === targetDate;
                    const isToday = dateStr === todayStr;

                    const buttonClasses = [
                        'w-9 h-9 flex items-center justify-center rounded-full text-sm transition-colors duration-150',
                        isSelected ? 'bg-primary-500 text-white font-bold shadow-sm' : 'hover:bg-slate-200 dark:hover:bg-slate-700',
                        !isSelected && isToday ? 'border-2 border-primary-400/50' : '',
                        !isSelected ? 'text-slate-700 dark:text-slate-200' : ''
                    ].filter(Boolean).join(' ');
                    
                    return (
                        <button key={dateStr} type="button" onClick={() => onSelectDate(dateStr)} className={buttonClasses}>
                            {date.getDate()}
                        </button>
                    );
                })}
            </div>
            <style>{`
                @keyframes fade-in-up {
                    from { opacity: 0; transform: translateY(-10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in-up {
                    animation: fade-in-up 0.2s ease-out forwards;
                }
            `}</style>
        </div>
    );
};

export default DatePicker;
