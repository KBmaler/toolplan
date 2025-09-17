import React, { useState, useMemo, useRef, useEffect } from 'react';
import ReactDOM from 'react-dom';
import type { Assignment, Employee, Site, EmployeeGroup, SpecialEventTypeDefinition, Vehicle, Task, Tool, CompanyData, ActiveFilters, Role } from '../types';
import { TrashIcon, GripVerticalIcon, SparklesIcon, TruckIcon, ClipboardCheckIcon, WrenchScrewdriverIcon, PlusIcon, CloseIcon, BuildingOfficeIcon, TagIcon, ClockIcon, CalendarIcon, InformationCircleIcon, UserCircleIcon, BriefcaseIcon, CalendarDaysIcon, MapPinIcon, FireIcon, MinusIcon, ArrowLongDownIcon } from './icons';
import { SPECIAL_EVENT_ICONS } from '../data/constants';
import { getHolidays } from '../data/holidays';
import AssignmentSegment from './AssignmentSegment';

const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const parseYYYYMMDDLocal = (dateString: string): Date => {
    if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return new Date(NaN);
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
};

const calculateApprenticeshipYear = (startDateString?: string): number | null => {
    if (!startDateString) return null;
    const startDate = parseYYYYMMDDLocal(startDateString);
    if (isNaN(startDate.getTime())) return null;

    const today = new Date();
    let years = today.getFullYear() - startDate.getFullYear();
    const m = today.getMonth() - startDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < startDate.getDate())) {
        years--;
    }
    return years + 1;
};

const getWeekNumber = (d: Date): number => {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return weekNo;
}

const getQualificationColor = (qualification: string) => {
    let hash = 0;
    for (let i = 0; i < qualification.length; i++) {
        hash = qualification.charCodeAt(i) + ((hash << 5) - hash);
    }
    const color = `hsl(${hash % 360}, 60%, 85%)`;
    return color;
};

interface QuickAddPopoverProps {
    x: number;
    y: number;
    sites: Site[];
    specialEventTypes: SpecialEventTypeDefinition[];
    onAddItem: (item: { type: 'site', id: string } | { type: 'new-special-event', eventTypeId: string }) => void;
    onClose: () => void;
}

const QuickAddPopover: React.FC<QuickAddPopoverProps> = ({ x, y, sites, specialEventTypes, onAddItem, onClose }) => {
    const popoverRef = useRef<HTMLDivElement>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [position, setPosition] = useState({ top: y, left: x });

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [onClose]);

    useEffect(() => {
        if (popoverRef.current) {
            const rect = popoverRef.current.getBoundingClientRect();
            let newX = x + 10;
            let newY = y + 10;

            if (newX + rect.width > window.innerWidth) {
                newX = window.innerWidth - rect.width - 10;
            }
            if (newY + rect.height > window.innerHeight) {
                newY = window.innerHeight - rect.height - 10;
            }
            setPosition({ top: newY, left: newX });
        }
    }, [x, y]);

    const handleSelect = (item: { type: 'site', id: string } | { type: 'new-special-event', eventTypeId: string }) => {
        onAddItem(item);
        onClose();
    };
    
    const filteredSites = sites.filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase()));
    const filteredEvents = specialEventTypes.filter(e => e.name.toLowerCase().includes(searchTerm.toLowerCase()));

    return (
        <div ref={popoverRef} style={{ top: `${position.top}px`, left: `${position.left}px` }} className="fixed z-50 w-72 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col animate-fade-in-up">
            <div className="flex items-center justify-between p-3 border-b border-slate-200 dark:border-slate-700/50">
                 <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Eintrag hinzufügen</h3>
                 <button onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><CloseIcon className="w-4 h-4"/></button>
            </div>
            <div className="p-2">
                <input
                    type="text"
                    placeholder="Suchen..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    autoFocus
                    className="w-full p-2 text-sm bg-slate-100 dark:bg-slate-800 rounded-md border-transparent focus:border-primary-500 focus:ring-primary-500 transition"
                />
            </div>
            <div className="overflow-y-auto max-h-80 text-sm p-2">
                {filteredSites.length > 0 && (
                    <div className="mb-2">
                         <h4 className="px-2 py-1 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-2"><BriefcaseIcon className="w-4 h-4"/> Projekte</h4>
                         <div className="mt-1 space-y-1">
                            {filteredSites.map(site => {
                                return (
                                <button key={site.id} onClick={() => handleSelect({ type: 'site', id: site.id })} className="w-full flex items-center gap-3 text-left p-2 rounded-md hover:bg-primary-50 dark:hover:bg-primary-900/50 transition-colors">
                                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: site.color }}></div>
                                    <span className="truncate text-slate-700 dark:text-slate-200 font-medium">{site.name} {site.zipCode && <span className="text-slate-400">({site.zipCode})</span>}</span>
                                </button>
                                );
                            })}
                         </div>
                    </div>
                )}
                 {filteredEvents.length > 0 && (
                     <div>
                         <h4 className="px-2 py-1 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-2"><TagIcon className="w-4 h-4"/> Abwesenheiten</h4>
                         <div className="mt-1 space-y-1">
                            {filteredEvents.map(evt => {
                                const Icon = SPECIAL_EVENT_ICONS[evt.icon] || SPECIAL_EVENT_ICONS.default;
                                return (
                                <button key={evt.id} onClick={() => handleSelect({ type: 'new-special-event', eventTypeId: evt.id })} className="w-full flex items-center gap-3 text-left p-2 rounded-md hover:bg-primary-50 dark:hover:bg-primary-900/50 transition-colors">
                                    <div className="w-6 h-6 rounded-md flex-shrink-0 flex items-center justify-center" style={{ backgroundColor: evt.color }}>
                                        <Icon className="w-4 h-4 text-white" />
                                    </div>
                                    <span className="truncate text-slate-700 dark:text-slate-200 font-medium">{evt.name}</span>
                                </button>
                                );
                            })}
                         </div>
                    </div>
                 )}
                 {filteredSites.length === 0 && filteredEvents.length === 0 && (
                    <p className="text-center text-slate-500 p-4">Keine Ergebnisse für "{searchTerm}"</p>
                 )}
            </div>
            <style>{`
                @keyframes fade-in-up {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in-up {
                    animation: fade-in-up 0.15s ease-out forwards;
                }
            `}</style>
        </div>
    )
}

const PriorityIcon: React.FC<{ priority?: 'high' | 'medium' | 'low' }> = ({ priority }) => {
    switch (priority) {
        case 'high': return <span title="Hohe Priorität"><FireIcon className="w-4 h-4 text-red-400 flex-shrink-0" /></span>;
        case 'medium': return <span title="Mittlere Priorität"><MinusIcon className="w-4 h-4 text-amber-400 flex-shrink-0" /></span>;
        case 'low': return <span title="Niedrige Priorität"><ArrowLongDownIcon className="w-4 h-4 text-sky-400 flex-shrink-0" /></span>;
        default: return null;
    }
};

const AssignmentTooltip: React.FC<{
    info: { assignment: Assignment, x: number, y: number, dateString: string },
    sites: Site[],
    specialEventTypes: SpecialEventTypeDefinition[],
    vehicles: Vehicle[],
    tools: Tool[],
    employees: Employee[],
}> = ({ info, sites, specialEventTypes, vehicles, tools, employees }) => {
    const { assignment, x, y, dateString } = info;
    const tooltipRef = useRef<HTMLDivElement>(null);
    const [position, setPosition] = useState({ top: y + 20, left: x + 20 });
    
    useEffect(() => {
        if (tooltipRef.current) {
            const rect = tooltipRef.current.getBoundingClientRect();
            let newX = x + 20;
            let newY = y + 20;
            if (newX + rect.width > window.innerWidth) {
                newX = x - rect.width - 20;
            }
            if (newY + rect.height > window.innerHeight) {
                newY = y - rect.height - 20;
            }
            setPosition({ top: newY, left: newX });
        }
    }, [x, y]);

    const isAssignment = assignment.type === 'assignment';
    const site = isAssignment ? sites.find(s => s.id === assignment.siteId) : null;
    const employee = employees.find(e => e.id === assignment.employeeId);
    const specialEvent = !isAssignment ? specialEventTypes.find(se => se.id === assignment.type) : null;
    const EventIcon = specialEvent ? SPECIAL_EVENT_ICONS[specialEvent.icon] || SPECIAL_EVENT_ICONS.default : null;
    const vehicle = vehicles.find(v => v.id === assignment.vehicleId);
    const assignedTools = (assignment.toolIds || []).map(id => tools.find(t => t.id === id)?.name).filter(Boolean);
    const tasks = assignment.tasks || [];
    const completedTasks = tasks.filter(t => t.completed).length;
    const appointmentsOnThisDay = site?.appointments?.filter(app => app.date === dateString);
    // FIX: Changed participantIds to participants and mapped to employeeId
    const appointmentParticipants = (appointmentsOnThisDay || [])
        .flatMap(app => (app.participants || []).map(p => p.employeeId))
        .map(id => employees.find(e => e.id === id))
        .filter((e): e is Employee => !!e)
        .map(e => `${e.firstName} ${e.lastName}`);


    const bgColor = isAssignment ? site?.color : specialEvent?.color;
    const label = isAssignment ? `${site?.name}${site?.zipCode ? ` (${site.zipCode})` : ''}` : specialEvent?.name;

    return ReactDOM.createPortal(
        <div 
            ref={tooltipRef} 
            style={{ ...position, position: 'fixed', zIndex: 100 }}
            className="p-4 rounded-lg shadow-2xl max-w-sm w-full animate-fade-in text-sm bg-slate-800 text-white border border-slate-700"
        >
            <div className="flex items-start gap-3 pb-3 mb-3 border-b border-slate-700">
                <div className="w-4 h-4 rounded-full mt-1 flex-shrink-0" style={{backgroundColor: bgColor}} />
                <div className="flex-grow">
                    <h4 className="font-bold text-base">{label}</h4>
                    {site?.address && <p className="text-slate-300 flex items-center gap-1.5 mt-1"><MapPinIcon className="w-4 h-4"/> {site.address}</p>}
                    {employee && <p className="text-slate-300 flex items-center gap-1.5 mt-1"><UserCircleIcon className="w-4 h-4"/> {employee.firstName} {employee.lastName}</p>}
                </div>
                {EventIcon && <EventIcon className="w-6 h-6 text-slate-300 flex-shrink-0"/>}
            </div>
            <div className="space-y-3">
                 <div className="flex items-center gap-2"><CalendarIcon className="w-4 h-4 text-slate-400"/><span>{new Date(assignment.startDate).toLocaleDateString('de-DE')} - {new Date(assignment.endDate).toLocaleDateString('de-DE')}</span></div>
                 {assignment.startTime && assignment.endTime && <div className="flex items-center gap-2"><ClockIcon className="w-4 h-4 text-slate-400"/><span>{assignment.startTime} - {assignment.endTime}</span></div>}
                 {vehicle && <div className="flex items-center gap-2"><TruckIcon className="w-4 h-4 text-slate-400"/><span>{vehicle.name} ({vehicle.licensePlate})</span></div>}
                 {assignedTools.length > 0 && <div className="flex items-start gap-2"><WrenchScrewdriverIcon className="w-4 h-4 text-slate-400 mt-0.5"/><div>{assignedTools.join(', ')}</div></div>}
                 {tasks.length > 0 && (
                     <div className="flex items-start gap-2"><ClipboardCheckIcon className="w-4 h-4 text-slate-400 mt-0.5"/>
                         <div>
                             <p className="font-medium">{completedTasks} / {tasks.length} Aufgaben erledigt</p>
                             <ul className="space-y-0.5 text-xs text-slate-300 mt-1">
                                {tasks.map(t => {
                                    const assignee = employees.find(e => e.id === t.assigneeId);
                                    return <li key={t.id} className={`flex items-center gap-1.5 ${t.completed ? 'line-through text-slate-500' : ''}`}><PriorityIcon priority={t.priority} /><span>{t.text} {assignee && <span className="text-slate-400 text-[10px]">({assignee.firstName})</span>}</span></li>
                                })}
                             </ul>
                         </div>
                     </div>
                 )}
                 {assignment.note && <div className="flex items-start gap-2 pt-2 border-t border-slate-700"><InformationCircleIcon className="w-4 h-4 text-slate-400 mt-0.5"/><p className="italic">"{assignment.note}"</p></div>}
                 {appointmentsOnThisDay && appointmentsOnThisDay.length > 0 && (
                    <div className="flex items-start gap-2 pt-3 mt-3 border-t border-slate-700">
                        <CalendarDaysIcon className="w-4 h-4 text-slate-400 mt-0.5"/>
                        <div>
                            <p className="font-medium text-slate-200">Termine am Projekt:</p>
                            <ul className="text-xs text-slate-300 mt-1 space-y-1">
                                {appointmentsOnThisDay.map(app => (
                                <li key={app.id}>
                                    <div>• {app.title} ({app.startTime})</div>
                                    {/* FIX: Changed participantIds to participants */}
                                    {app.participants && app.participants.length > 0 && <div className="pl-3 text-slate-400">Teilnehmer: {appointmentParticipants.join(', ')}</div>}
                                </li>))}
                            </ul>
                        </div>
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
};


interface PlanningBoardProps {
  sites: Site[];
  employees: Employee[];
  assignments: (Assignment & { originalId?: string; isRecurringInstance?: boolean })[];
  dates: Date[];
  employeeGroups: EmployeeGroup[];
  specialEventTypes: SpecialEventTypeDefinition[];
  vehicles: Vehicle[];
  tools: Tool[];
  companyData: CompanyData;
  roles: Role[];
  viewMode: 'week' | 'month';
  boardView: 'assignments' | 'utilization';
  isMobileView?: boolean;
  searchTerm: string;
  activeFilters: ActiveFilters;
  onDropNewItem: (employeeId: string, date: string, item: { type: 'site', id: string } | { type: 'new-special-event', eventTypeId: string }) => Promise<void>;
  onDeleteAssignment: (assignmentId: string, instanceDate?: string) => Promise<void>;
  onMoveAssignment: (assignmentId: string, newEmployeeId: string, newDate: string) => Promise<void>;
  onResizeAssignment: (assignmentId: string, newEndDate: string) => Promise<void>;
  onResizeAssignmentStart: (assignmentId: string, newStartDate: string) => Promise<void>;
  onEditAssignment: (assignmentId: string, dateString?: string) => void;
  onViewEmployeeProfile: (employeeId: string) => void;
  onReorderEmployees: (draggedId: string, targetId: string) => Promise<void>;
  onMoveEmployeeToGroup: (employeeId: string, newGroupId: string) => Promise<void>;
  onReorderEmployeeGroups: (draggedId: string, targetId: string) => Promise<void>;
}

const MobilePlanningBoard: React.FC<PlanningBoardProps> = (props) => {
    const { sites, employees, assignments, dates, specialEventTypes, companyData, onEditAssignment, onDropNewItem, activeFilters, searchTerm } = props;
    const [popoverState, setPopoverState] = useState<{ x: number, y: number, employeeId: string, date: string } | null>(null);
    const todayStr = useMemo(() => formatDateToYYYYMMDD(new Date()), []);

    const holidays = useMemo(() => {
        if (!dates.length || !companyData.federalState) return new Map<string, string>();
        const firstYear = dates[0].getFullYear();
        const lastYear = dates[dates.length - 1].getFullYear();
        let holidayMap = getHolidays(firstYear, companyData.federalState);
        if (lastYear !== firstYear) {
            const nextYearHolidays = getHolidays(lastYear, companyData.federalState);
            holidayMap = new Map([...holidayMap.entries(), ...nextYearHolidays.entries()]);
        }
        return holidayMap;
    }, [dates, companyData.federalState]);

    const handleQuickAdd = (event: React.MouseEvent, date: string, employeeId: string) => {
        event.stopPropagation();
        setPopoverState({ x: event.clientX, y: event.clientY, employeeId, date });
    };
    
    const searchedEmployeeIds = useMemo(() => {
        if (!searchTerm) {
            return null; // Return null to indicate no filtering is needed
        }
        const lowercasedSearchTerm = searchTerm.toLowerCase();
        return new Set(
            employees
                .filter(emp => 
                    `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(lowercasedSearchTerm)
                )
                .map(emp => emp.id)
        );
    }, [employees, searchTerm]);

    const filteredAssignments = useMemo(() => {
        const hasFilters = activeFilters.sites.length > 0 || activeFilters.qualifications.length > 0;
        if (!hasFilters) {
            return assignments;
        }
        const siteSet = new Set(activeFilters.sites);
        const qualSet = new Set(activeFilters.qualifications);

        return assignments.filter(a => {
            const employee = employees.find(e => e.id === a.employeeId);
            const siteMatch = siteSet.size === 0 || (a.siteId && siteSet.has(a.siteId));
            const qualMatch = qualSet.size === 0 || (employee?.qualifications && employee.qualifications.some(q => qualSet.has(q)));
            return siteMatch && qualMatch;
        });
    }, [assignments, activeFilters, employees]);


    return (
        <div className="p-2 space-y-3 h-full overflow-y-auto">
            {dates.map(date => {
                const dateString = formatDateToYYYYMMDD(date);
                const isToday = dateString === todayStr;
                const holidayName = holidays.get(dateString);
                const assignmentsOnThisDay = filteredAssignments.filter(a =>
                    dateString >= a.startDate && dateString <= a.endDate && !(a.exceptionDates || []).includes(dateString) &&
                    (searchedEmployeeIds === null || searchedEmployeeIds.has(a.employeeId))
                );

                const groupedAssignments = assignmentsOnThisDay.reduce((acc, assignment) => {
                    const key = assignment.type === 'assignment' ? assignment.siteId! : assignment.type;
                    if (!acc[key]) {
                        acc[key] = [];
                    }
                    acc[key].push(assignment);
                    return acc;
                }, {} as Record<string, typeof assignmentsOnThisDay>);

                return (
                    <div key={dateString} className={`rounded-lg shadow-sm ${isToday ? 'bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800' : 'bg-white dark:bg-slate-800/50'}`}>
                        <header className="flex justify-between items-center p-3 border-b border-slate-200 dark:border-slate-700/50">
                            <div>
                                <h3 className={`font-bold capitalize ${isToday ? 'text-primary' : 'text-slate-800 dark:text-slate-100'}`}>
                                    {date.toLocaleDateString('de-DE', { weekday: 'long' })}
                                </h3>
                                <p className="text-sm text-slate-500">{date.toLocaleDateString('de-DE', { day: '2-digit', month: 'long' })}</p>
                            </div>
                             {holidayName && <div className="text-sm font-semibold text-sky-600 dark:text-sky-400">{holidayName}</div>}
                        </header>
                        <div className="p-3 space-y-4">
                            {assignmentsOnThisDay.length === 0 && !holidayName && <p className="text-center text-slate-400 py-4">Keine Einträge für diesen Tag</p>}
                            {Object.entries(groupedAssignments).map(([groupId, assignmentsInGroup]) => {
                                const isSite = assignmentsInGroup[0].type === 'assignment';
                                const site = isSite ? sites.find(s => s.id === groupId) : null;
                                const event = !isSite ? specialEventTypes.find(e => e.id === groupId) : null;
                                const EventIcon = event ? SPECIAL_EVENT_ICONS[event.icon] || SPECIAL_EVENT_ICONS.default : null;

                                return (
                                    <div key={groupId}>
                                        <div className="flex items-center gap-3">
                                            <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: site?.color || event?.color }}>
                                                {EventIcon && <EventIcon className="w-3 h-3 text-white m-auto" />}
                                            </div>
                                            <h4 className="font-semibold text-slate-700 dark:text-slate-200">{site?.name || event?.name}</h4>
                                        </div>
                                        <div className="pl-7 mt-2 space-y-2">
                                            {assignmentsInGroup.map(assignment => {
                                                const employee = employees.find(e => e.id === assignment.employeeId);
                                                return (
                                                    <div key={assignment.id} role="button" onClick={() => onEditAssignment(assignment.originalId || assignment.id, dateString)} className="bg-white dark:bg-slate-700 p-2 rounded-md shadow-sm cursor-pointer transition-all hover:bg-slate-50 dark:hover:bg-slate-600/50 active:bg-slate-100 dark:active:bg-slate-600 hover:ring-2 hover:ring-primary-300 active:scale-[0.98]">
                                                        <p className="font-medium text-sm text-slate-800 dark:text-slate-100">{employee?.firstName} {employee?.lastName}</p>
                                                        {(assignment.startTime || assignment.note) && (
                                                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2">
                                                            {assignment.startTime && <span>{assignment.startTime} - {assignment.endTime}</span>}
                                                            {assignment.note && <span className="italic truncate">"{assignment.note}"</span>}
                                                          </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
             {popoverState && (
            <QuickAddPopover
                x={popoverState.x}
                y={popoverState.y}
                sites={sites}
                specialEventTypes={specialEventTypes}
                onAddItem={(item) => { onDropNewItem(popoverState.employeeId, popoverState.date, item); }}
                onClose={() => setPopoverState(null)}
            />
        )}
        </div>
    );
};

const getHoursFromAssignment = (assignment: Assignment & { date?: string }): number => {
    if (assignment.timeEntries && assignment.timeEntries.length > 0) {
        return assignment.timeEntries.reduce((acc, te) => {
            if (te.endTime) {
                const durationMs = new Date(te.endTime).getTime() - new Date(te.startTime).getTime();
                return acc + (durationMs / (1000 * 60 * 60));
            }
            return acc;
        }, 0);
    }
    if (assignment.startTime && assignment.endTime) {
        const start = new Date(`1970-01-01T${assignment.startTime}`);
        const end = new Date(`1970-01-01T${assignment.endTime}`);
        if (end > start) {
            return (end.getTime() - start.getTime()) / (1000 * 60 * 60);
        }
    }
    if (assignment.type !== 'assignment') return 0; // Absences don't count towards work hours

    const assignmentDate = parseYYYYMMDDLocal(assignment.date || assignment.startDate);
    const dayOfWeek = assignmentDate.getDay();
    if (dayOfWeek >= 1 && dayOfWeek <= 4) return 8.5; // Mo-Do
    if (dayOfWeek === 5) return 6.0; // Fr
    
    return 8;
};


const PlanningBoard: React.FC<PlanningBoardProps> = (props) => {
  const { isMobileView, sites, employees, assignments, dates, employeeGroups, specialEventTypes, vehicles, tools, companyData, viewMode, boardView, searchTerm, activeFilters, roles, onDropNewItem, onDeleteAssignment, onMoveAssignment, onResizeAssignment, onResizeAssignmentStart, onEditAssignment, onViewEmployeeProfile, onReorderEmployees, onMoveEmployeeToGroup, onReorderEmployeeGroups } = props;
  const [draggedOverCell, setDraggedOverCell] = useState<string | null>(null);
  const [popoverState, setPopoverState] = useState<{ x: number, y: number, employeeId: string, date: string } | null>(null);
  const [hoveredAssignmentInfo, setHoveredAssignmentInfo] = useState<{ assignment: Assignment, x: number, y: number, dateString: string } | null>(null);
  const [isTrashHovered, setIsTrashHovered] = useState(false);
  const todayStr = useMemo(() => formatDateToYYYYMMDD(new Date()), []);

  if (isMobileView) {
      return <MobilePlanningBoard {...props} />;
  }

  const holidays = useMemo(() => {
    if (!dates.length || !companyData.federalState) return new Map<string, string>();
    
    const firstYear = dates[0].getFullYear();
    const lastYear = dates[dates.length - 1].getFullYear();

    let holidayMap = getHolidays(firstYear, companyData.federalState);
    if (lastYear !== firstYear) {
        const nextYearHolidays = getHolidays(lastYear, companyData.federalState);
        holidayMap = new Map([...holidayMap.entries(), ...nextYearHolidays.entries()]);
    }
    return holidayMap;
  }, [dates, companyData.federalState]);

  const handleCellDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const target = e.currentTarget as HTMLDivElement;
    setDraggedOverCell(target.dataset.cellKey || null);
  };
  
  const handleCellDragLeave = () => {
    setDraggedOverCell(null);
  }

  const handleCellDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const target = e.currentTarget as HTMLDivElement;
    const employeeId = target.dataset.employeeId;
    const date = target.dataset.date;
    
    setDraggedOverCell(null);
    if (!employeeId || !date) return;

    const dataString = e.dataTransfer.getData("application/json");
    if (!dataString) return;

    try {
      const data = JSON.parse(dataString);
      if (!data.type) return;

      switch (data.type) {
        case 'resize-assignment':
          await onResizeAssignment(data.id, date);
          break;
        case 'resize-assignment-start':
          await onResizeAssignmentStart(data.id, date);
          break;
        case 'move-assignment':
          await onMoveAssignment(data.id, employeeId, date);
          break;
        case 'site':
          await onDropNewItem(employeeId, date, { type: 'site', id: data.id });
          break;
        case 'new-special-event':
          await onDropNewItem(employeeId, date, { type: 'new-special-event', eventTypeId: data.id });
          break;
        default:
          break;
      }
    } catch (error) {
        console.error("Failed to parse drop data", error);
    }
  };
  
  const handleAssignmentDragStart = (e: React.DragEvent<HTMLDivElement>, assignmentId: string) => {
    e.stopPropagation();
    const dragData = JSON.stringify({ type: 'move-assignment', id: assignmentId });
    e.dataTransfer.setData("application/json", dragData);
    e.dataTransfer.effectAllowed = 'move';
  }
  
  const handleResizeDragStart = (e: React.DragEvent<HTMLDivElement>, assignmentId: string) => {
    e.stopPropagation();
    const dragData = JSON.stringify({ type: 'resize-assignment', id: assignmentId });
    e.dataTransfer.setData("application/json", dragData);
    e.dataTransfer.effectAllowed = 'copy';
  };
  
  const handleResizeStartDragStart = (e: React.DragEvent<HTMLDivElement>, assignmentId: string) => {
    e.stopPropagation();
    const dragData = JSON.stringify({ type: 'resize-assignment-start', id: assignmentId });
    e.dataTransfer.setData("application/json", dragData);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleDragStart = (e: React.DragEvent, type: 'employee' | 'employeeGroup', id: string) => {
    e.dataTransfer.effectAllowed = 'move';
    const dragData = JSON.stringify({ type, id });
    e.dataTransfer.setData('application/json', dragData);
 };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.add('dragging-over');
  }
  
  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove('dragging-over');
  }
  
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.classList.remove('dragging-over');
    
    const dataString = e.dataTransfer.getData("application/json");
    if (!dataString) return;
    
    try {
        const data = JSON.parse(dataString);
        const targetElement = e.currentTarget as HTMLElement;
        const targetType = targetElement.dataset.dropType;
        const targetId = targetElement.dataset.dropId;

        if (!targetType || !targetId || !data.type || data.id === targetId) return;

        if (data.type === 'employee' && targetType === 'employee') {
            await onReorderEmployees(data.id, targetId);
        } else if (data.type === 'employee' && targetType === 'employeeGroup') {
            await onMoveEmployeeToGroup(data.id, targetId);
        } else if (data.type === 'employeeGroup' && targetType === 'employeeGroup') {
            await onReorderEmployeeGroups(data.id, targetId);
        }
    } catch(error) {
        console.error('Failed to parse board drop data:', error);
    }
 };
 
  const handleTrashDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setIsTrashHovered(true);
  };
  const handleTrashDragLeave = () => {
    setIsTrashHovered(false);
  };
  const handleTrashDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsTrashHovered(false);
    const dataString = e.dataTransfer.getData("application/json");
    if (!dataString) return;

    try {
        const data = JSON.parse(dataString);
        if (data.type === 'move-assignment') {
            if (window.confirm("Sind Sie sicher, dass Sie diesen Eintrag endgültig löschen möchten?")) {
                const assignmentToDelete = assignments.find(a => a.id === data.id);
                if (assignmentToDelete?.isRecurringInstance) {
                    await onDeleteAssignment(assignmentToDelete.originalId!, assignmentToDelete.startDate);
                } else {
                    await onDeleteAssignment(data.id);
                }
            }
        }
    } catch (error) {
        console.error('Failed to parse trash drop data:', error);
    }
  };


  const dateGroups = React.useMemo(() => {
    if (!dates.length) return [];
    
    const groups: { weekNumber: number; range: string; dates: Date[] }[] = [];
    let currentGroup: { weekNumber: number; range:string; dates: Date[] } | null = null;

    dates.forEach(date => {
        const weekNum = getWeekNumber(date);
        if (currentGroup?.weekNumber !== weekNum) {
            if (currentGroup) groups.push(currentGroup);
            currentGroup = { weekNumber: weekNum, dates: [date], range: '' };
        } else {
            currentGroup.dates.push(date);
        }
    });
    if (currentGroup) groups.push(currentGroup);

    groups.forEach(group => {
       const firstDate = group.dates[0];
       const lastDate = group.dates[group.dates.length - 1];
       const firstDay = firstDate.getDate();
       const lastDay = lastDate.getDate();
       const monthOptions = { month: 'short' as const };
       const firstMonth = firstDate.toLocaleString('de-DE', monthOptions).toUpperCase().replace('.', '');
       const lastMonth = lastDate.toLocaleString('de-DE', monthOptions).toUpperCase().replace('.', '');
       group.range = `${firstMonth} ${firstDay} - ${lastMonth} ${lastDay}`;
    });

    return groups;
}, [dates]);

const groupedEmployees = useMemo(() => {
    const adminRole = roles.find(r => r.name.toLowerCase() === 'admin');
    const adminRoleId = adminRole ? adminRole.id : null;
    const nonAdminEmployees = employees.filter(e => !adminRoleId || e.roleId !== adminRoleId);

    const lowercasedSearchTerm = searchTerm.toLowerCase();
    const { qualifications: qualFilters, sites: siteFilters } = activeFilters;
    const hasQualFilter = qualFilters.length > 0;
    const hasSiteFilter = siteFilters.length > 0;
    const hasSearchTerm = searchTerm.length > 0;

    const employeesToGroup = nonAdminEmployees.filter(emp => {
        const nameMatch = !hasSearchTerm || `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(lowercasedSearchTerm);
        const qualMatch = !hasQualFilter || (emp.qualifications && emp.qualifications.some(q => qualFilters.includes(q)));
        const siteMatch = !hasSiteFilter || assignments.some(a => a.employeeId === emp.id && a.siteId && siteFilters.includes(a.siteId));
        return nameMatch && qualMatch && siteMatch;
    });

    const groups = [...employeeGroups].sort((a, b) => a.order - b.order);
    const uncategorizedGroup = { id: 'no-group', name: 'Ohne Gruppe', order: 999 };
    const allGroups = [...groups, uncategorizedGroup];
    
    const mappedGroups = allGroups.map(group => ({
        group: group,
        employees: employeesToGroup.filter(e => (e.groupId || 'no-group') === group.id).sort((a, b) => a.order - b.order),
    }));

    const hiddenGroupNames = ['teamleiter', 'assistenten', 'abteilungsleiter'];
    const hiddenGroupIds = new Set(
        employeeGroups
            .filter(g => hiddenGroupNames.includes(g.name.toLowerCase()))
            .map(g => g.id)
    );

    if (hasSearchTerm || hasQualFilter || hasSiteFilter) {
        return mappedGroups.filter(g => g.employees.length > 0);
    } else {
         const visibleEmployees = nonAdminEmployees.filter(e => !e.groupId || !hiddenGroupIds.has(e.groupId));
         const visibleGroups = mappedGroups.filter(g => !hiddenGroupIds.has(g.group.id));

         return visibleGroups.map(g => ({
             ...g,
             employees: g.employees.filter(e => visibleEmployees.some(ve => ve.id === e.id))
         })).filter(g => g.employees.length > 0 || (g.group.id !== 'no-group' && !hiddenGroupIds.has(g.group.id)));
    }
}, [employees, employeeGroups, searchTerm, activeFilters, assignments, roles]);


  const isAssignmentDimmed = useMemo(() => {
    const { sites: siteFilters, qualifications: qualFilters } = activeFilters;
    const hasActiveFilter = siteFilters.length > 0 || qualFilters.length > 0;
    if (!hasActiveFilter) return () => false;

    const siteSet = new Set(siteFilters);
    const qualSet = new Set(qualFilters);

    return (assignment: Assignment, employee?: Employee) => {
      let siteMatch = siteFilters.length === 0 || (assignment.siteId && siteSet.has(assignment.siteId));
      let qualMatch = qualFilters.length === 0 || (employee?.qualifications && employee.qualifications.some(q => qualSet.has(q)));
      
      if (siteFilters.length > 0 && qualFilters.length > 0) {
        return !(siteMatch && qualMatch);
      }
      if (siteFilters.length > 0) return !siteMatch;
      if (qualFilters.length > 0) return !qualMatch;
      return false;
    };
  }, [activeFilters]);


  const hasVisibleEmployees = React.useMemo(() => {
    return groupedEmployees.some(g => g.employees.length > 0);
  }, [groupedEmployees]);


  return (
    <div id="planning-board-wrapper" className="h-full overflow-auto bg-white dark:bg-slate-900 shadow-sm rounded-xl">
      <style>{`
        .dragging-over {
            outline: 2px dashed #0ea5e9;
            outline-offset: -2px;
        }
      `}</style>
      <table className="w-full border-collapse table-fixed md:min-w-[900px]">
        <thead className="sticky top-0 bg-white/70 dark:bg-slate-900/70 backdrop-blur-sm z-30">
          <tr>
            <th className="sticky left-0 bg-white dark:bg-slate-900 p-2 font-semibold text-left border-b-2 border-slate-200 dark:border-slate-800 w-32 sm:w-48 md:w-56 z-20 align-bottom" rowSpan={2}>
                 <div className="flex items-center justify-between h-full">
                    <span className="ml-1 text-sm">Mitarbeiter</span>
                    <div
                        onDragOver={handleTrashDragOver}
                        onDragLeave={handleTrashDragLeave}
                        onDrop={handleTrashDrop}
                        className={`p-3 rounded-full transition-all duration-200 ${isTrashHovered ? 'bg-red-100 dark:bg-red-900/50 scale-125' : ''}`}
                        title="Ziehen Sie einen Eintrag hierher, um ihn zu löschen"
                    >
                        <TrashIcon className={`w-6 h-6 transition-colors ${isTrashHovered ? 'text-red-600' : 'text-red-500'}`} />
                    </div>
                </div>
            </th>
            {dateGroups.map(group => (
                <th key={group.weekNumber} colSpan={group.dates.length} className="font-semibold text-center border-b border-l border-slate-200 dark:border-slate-800 py-2">
                    <div className="text-base text-primary-600 dark:text-primary-400">KW{group.weekNumber}</div>
                    <div className="text-xs font-normal text-slate-500 dark:text-slate-400">{group.range}</div>
                </th>
            ))}
          </tr>
          <tr>
            {(() => {
                return dates.map((date, index) => {
                    const dateStr = formatDateToYYYYMMDD(date);
                    const isToday = dateStr === todayStr;
                    const isWeekSeparator = viewMode === 'month' && date.getDay() === 5;
                    const isStartOfWeek = date.getDay() === 1 && index > 0;
                    const holidayName = holidays.get(dateStr);

                    return (
                        <th key={date.toString()} className={`font-normal text-center border-l border-slate-200 dark:border-slate-800 py-1.5 align-top ${isWeekSeparator ? 'border-r-2 border-r-slate-300 dark:border-r-slate-700' : ''} ${isStartOfWeek && viewMode === 'week' ? 'border-l-2 border-l-slate-300 dark:border-l-slate-700' : ''} ${holidayName ? 'bg-sky-50 dark:bg-sky-900/40' : ''}`}>
                            <div className={`text-xs capitalize ${isToday ? 'text-primary font-semibold' : 'text-slate-500 dark:text-slate-400'}`}>
                                {date.toLocaleString('de-DE', { weekday: 'short' }).replace('.', '')}
                            </div>
                            <div className={`text-base w-7 h-7 flex items-center justify-center rounded-full mx-auto mt-0.5 ${isToday ? 'bg-primary text-white font-bold' : 'text-slate-700 dark:text-slate-200 font-medium'}`}>
                                {date.getDate()}
                            </div>
                            {holidayName && <div className="text-[10px] text-sky-600 dark:text-sky-400 font-semibold mt-0.5 truncate px-1" title={holidayName}>{holidayName}</div>}
                        </th>
                    )
                });
            })()}
          </tr>
        </thead>
        <tbody>
          {groupedEmployees.map(({ group, employees: employeesInGroup }) => (
            <React.Fragment key={group.id}>
                <tr 
                    draggable={group.id !== 'no-group'}
                    onDragStart={(e) => handleDragStart(e, 'employeeGroup', group.id)}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    data-drop-type="employeeGroup"
                    data-drop-id={group.id}
                    className="bg-slate-50 dark:bg-slate-800/50 sticky top-[104px] z-20 transition-all"
                >
                    <th colSpan={dates.length + 1} className="text-left p-2 pl-4 border-b border-t border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            {group.id !== 'no-group' && <GripVerticalIcon className="w-5 h-5 text-slate-400 cursor-grab active:cursor-grabbing" />}
                            <span className="font-bold text-sm text-slate-600 dark:text-slate-300">{group.name}</span>
                        </div>
                    </th>
                </tr>
                {employeesInGroup.map((employee) => {
                    const assignedVehicle = employee.vehicleId ? vehicles.find(v => v.id === employee.vehicleId) : null;
                    const apprenticeshipYear = calculateApprenticeshipYear(employee.apprenticeshipStartDate);
                    const todaysTools = useMemo(() => {
                        const toolIds = new Set<string>();
                        assignments.forEach(a => {
                            if (a.employeeId === employee.id && todayStr >= a.startDate && todayStr <= a.endDate && !(a.exceptionDates || []).includes(todayStr) && a.toolIds) {
                                a.toolIds.forEach(tid => toolIds.add(tid));
                            }
                        });
                        const allTools = (Array.from(toolIds).map(id => tools.find(t => t.id === id)).filter(Boolean) as Tool[]);
                        return allTools.filter(t => t.name.toLowerCase() !== 'festool sauger');
                    }, [assignments, employee.id, todayStr, tools]);

                    return (
                        <tr 
                            key={employee.id} 
                            className="border-b border-slate-200 dark:border-slate-800 transition-all"
                            draggable
                            onDragStart={(e) => handleDragStart(e, 'employee', employee.id)}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            data-drop-type="employee"
                            data-drop-id={employee.id}
                        >
                            <td className="sticky left-0 bg-white dark:bg-slate-900 p-1 sm:p-2 font-medium border-r border-slate-200 dark:border-slate-800 align-top z-10">
                                <div className="flex items-start gap-1 sm:gap-2">
                                    <GripVerticalIcon className="w-5 h-5 text-slate-400 cursor-grab active:cursor-grabbing mt-1" />
                                    <div className="flex-grow">
                                        <div className="flex items-center gap-2 cursor-pointer group" onClick={() => onViewEmployeeProfile(employee.id)} title={`${employee.firstName} ${employee.lastName} Profil ansehen`}>
                                            <span className="text-sm group-hover:text-primary transition-colors">{employee.firstName} {employee.lastName}</span>
                                            {apprenticeshipYear && <span className="text-xs font-bold text-slate-500">({apprenticeshipYear}. LJ)</span>}
                                        </div>
                                        <div className="space-y-1.5 mt-1.5">
                                             {assignedVehicle && (
                                                <div className="hidden sm:flex items-center gap-1.5" title={`${assignedVehicle.name} (${assignedVehicle.licensePlate})`}>
                                                    <TruckIcon className="w-4 h-4 text-slate-500"/>
                                                    <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 tracking-tight">{assignedVehicle.licensePlate}</span>
                                                </div>
                                            )}
                                            {employee.qualifications && employee.qualifications.length > 0 && (
                                                <div className="hidden sm:flex flex-wrap gap-1" title={employee.qualifications.join(', ')}>
                                                    {employee.qualifications.map(q => (
                                                        <span key={q} style={{backgroundColor: getQualificationColor(q)}} className="text-xs font-semibold text-slate-700 px-1.5 py-0.5 rounded-full">{q}</span>
                                                    ))}
                                                </div>
                                            )}
                                            {todaysTools.length > 0 && (
                                                <div className="hidden sm:flex flex-wrap gap-1" title={todaysTools.map(t => t.name).join(', ')}>
                                                    {todaysTools.map(t => (
                                                        <span key={t.id} className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                                                            <WrenchScrewdriverIcon className="w-3 h-3"/>
                                                            {t.name}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </td>
                            {dates.map((date, index) => {
                                const dateString = formatDateToYYYYMMDD(date);
                                const cellKey = `${employee.id}-${dateString}`;
                                const assignmentsInCell = assignments.filter(a => a.employeeId === employee.id && dateString >= a.startDate && dateString <= a.endDate && !(a.exceptionDates || []).includes(dateString));
                                
                                const isWeekSeparator = viewMode === 'month' && date.getDay() === 5;
                                const isStartOfWeek = date.getDay() === 1 && index > 0;
                                const holidayName = holidays.get(dateString);
                                const hasAbsence = assignmentsInCell.some(a => a.type !== 'assignment');
                                const isDroppable = !holidayName && !hasAbsence;
                                const hasAssignments = assignmentsInCell.length > 0;


                                return (
                                    <td
                                        key={cellKey}
                                        data-cell-key={cellKey}
                                        data-employee-id={employee.id}
                                        data-date={dateString}
                                        onDragOver={isDroppable ? handleCellDragOver : undefined}
                                        onDragLeave={handleCellDragLeave}
                                        onDrop={isDroppable ? handleCellDrop : undefined}
                                        className={`relative border-r p-0.5 sm:p-1 align-top transition-colors duration-200 group ${isWeekSeparator ? 'border-r-2 border-r-slate-300 dark:border-r-slate-700' : 'border-r-slate-200 dark:border-slate-800'} ${isStartOfWeek && viewMode === 'week' ? 'border-l-2 border-l-slate-300 dark:border-l-slate-700' : ''} ${draggedOverCell === cellKey ? 'bg-primary-50 dark:bg-primary-950/70' : ''} ${assignmentsInCell.length === 0 && isDroppable ? 'hover:bg-slate-50 dark:hover:bg-slate-800' : ''} ${holidayName ? 'bg-slate-50 dark:bg-slate-800/30' : ''} ${hasAbsence ? 'bg-slate-100 dark:bg-slate-800 cursor-not-allowed' : ''}`}
                                    >
                                    <div className="flex flex-col gap-1 min-h-[4rem]">
                                        {holidayName ? (
                                            <div className="absolute inset-0 flex items-center justify-center p-1" title={holidayName}>
                                                <span className="text-slate-400 dark:text-slate-500 text-xs font-medium select-none text-center leading-tight">{holidayName}</span>
                                            </div>
                                        ) : boardView === 'utilization' ? (() => {
                                            const totalHours = assignmentsInCell.reduce((sum, a) => sum + getHoursFromAssignment({...a, date: dateString}), 0);
                                            const capacity = date.getDay() === 5 ? 6.0 : 8.5; // Friday vs Mon-Thu
                                            const utilization = capacity > 0 ? (totalHours / capacity) * 100 : 0;
                                            
                                            let bgColor = 'bg-transparent';
                                            if (utilization > 0) bgColor = 'bg-green-100 dark:bg-green-900/40';
                                            if (utilization >= 90) bgColor = 'bg-amber-100 dark:bg-amber-900/40';
                                            if (utilization > 110) bgColor = 'bg-red-100 dark:bg-red-900/40';
                                            
                                            return totalHours > 0 ? (
                                                <div className={`absolute inset-0.5 rounded-md flex items-center justify-center ${bgColor}`} title={`Geplant: ${totalHours.toFixed(1)}h / Kapazität: ${capacity}h`}>
                                                    <span className="font-bold text-slate-700 dark:text-slate-200">{totalHours.toFixed(1)}h</span>
                                                </div>
                                            ) : null;
                                        })() : (
                                            <>
                                                {assignmentsInCell.map(assignmentToRender => {
                                                    const isAssignment = assignmentToRender.type === 'assignment';
                                                    const site = isAssignment ? sites.find(s => s.id === assignmentToRender.siteId) : null;
                                                    const specialEvent = !isAssignment ? specialEventTypes.find(se => se.id === assignmentToRender.type) : null;
                                                    const dimmed = isAssignmentDimmed(assignmentToRender, employee);

                                                    if ((isAssignment && !site) && (!isAssignment && !specialEvent)) return null;
                                                    
                                                    return (
                                                        <AssignmentSegment
                                                            key={assignmentToRender.id}
                                                            assignment={assignmentToRender}
                                                            site={site}
                                                            specialEvent={specialEvent}
                                                            dateString={dateString}
                                                            isFirstDay={assignmentToRender.startDate === dateString}
                                                            isLastDay={assignmentToRender.endDate === dateString}
                                                            isDraggable={!assignmentToRender.isRecurringInstance}
                                                            dimmed={dimmed}
                                                            vehicles={vehicles}
                                                            tools={tools}
                                                            onEditAssignment={onEditAssignment}
                                                            onDeleteAssignment={onDeleteAssignment}
                                                            onAssignmentDragStart={handleAssignmentDragStart}
                                                            onResizeStartDragStart={handleResizeStartDragStart}
                                                            onResizeDragStart={handleResizeDragStart}
                                                            onMouseEnter={(e) => setHoveredAssignmentInfo({ assignment: assignmentToRender, x: e.clientX, y: e.clientY, dateString })}
                                                            onMouseLeave={() => setHoveredAssignmentInfo(null)}
                                                        />
                                                    );
                                                })}
                                                {isDroppable && (
                                                    <div className={`absolute inset-0 flex text-slate-400 dark:text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none ${hasAssignments ? 'justify-end items-end p-0.5' : 'items-center justify-center'}`}>
                                                        <button onClick={(e) => { e.stopPropagation(); setPopoverState({ x: e.clientX, y: e.clientY, employeeId: employee.id, date: dateString }); }} className={`rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-primary pointer-events-auto ${hasAssignments ? 'p-1' : 'p-2'}`} title="Manuell hinzufügen">
                                                            <PlusIcon className={hasAssignments ? 'w-4 h-4' : 'w-5 h-5'}/>
                                                        </button>
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>
                                    </td>
                                );
                            })}
                        </tr>
                    )
                })}
            </React.Fragment>
          ))}
           {!hasVisibleEmployees && (
             <tr>
                <td colSpan={dates.length + 1} className="text-center p-10 text-slate-500 dark:text-slate-400">
                    Keine Mitarbeiter entsprechen den aktuellen Such- oder Filterkriterien.
                </td>
             </tr>
           )}
        </tbody>
      </table>
        {popoverState && (
            <QuickAddPopover
                x={popoverState.x}
                y={popoverState.y}
                sites={sites}
                specialEventTypes={specialEventTypes}
                onAddItem={(item) => { onDropNewItem(popoverState.employeeId, popoverState.date, item); }}
                onClose={() => setPopoverState(null)}
            />
        )}
        {hoveredAssignmentInfo && (
            <AssignmentTooltip 
                info={hoveredAssignmentInfo}
                sites={sites}
                employees={employees}
                specialEventTypes={specialEventTypes}
                vehicles={vehicles}
                tools={tools}
            />
        )}
    </div>
  );
};

export default PlanningBoard;