import React from 'react';
import type { Assignment, Site, SpecialEventTypeDefinition, Vehicle, Task, Tool } from '../types';
import { TrashIcon, TruckIcon, ClipboardCheckIcon, WrenchScrewdriverIcon, CalendarDaysIcon } from './icons';
import { SPECIAL_EVENT_ICONS } from '../data/constants';


const extractCity = (address?: string): string | null => {
    if (!address) return null;
    const match = address.match(/\b\d{5}\s+([^\s,]+)/);
    return match ? match[1] : null;
};

interface AssignmentSegmentProps {
    assignment: Assignment & { originalId?: string; isRecurringInstance?: boolean };
    site: Site | null;
    specialEvent: SpecialEventTypeDefinition | null;
    dateString: string;
    isFirstDay: boolean;
    isLastDay: boolean;
    isDraggable: boolean;
    dimmed: boolean;
    vehicles: Vehicle[];
    tools: Tool[];
    onEditAssignment: (assignmentId: string, dateString: string) => void;
    onDeleteAssignment: (assignmentId: string, instanceDate: string) => Promise<void>;
    onAssignmentDragStart: (e: React.DragEvent<HTMLDivElement>, assignmentId: string) => void;
    onResizeStartDragStart: (e: React.DragEvent<HTMLDivElement>, assignmentId: string) => void;
    onResizeDragStart: (e: React.DragEvent<HTMLDivElement>, assignmentId: string) => void;
    onMouseEnter: (e: React.MouseEvent<HTMLDivElement>) => void;
    onMouseLeave: (e: React.MouseEvent<HTMLDivElement>) => void;
}

const AssignmentSegment: React.FC<AssignmentSegmentProps> = React.memo(({
    assignment, site, specialEvent, dateString, isFirstDay, isLastDay, isDraggable, dimmed, vehicles, tools,
    onEditAssignment, onDeleteAssignment, onAssignmentDragStart, onResizeStartDragStart, onResizeDragStart,
    onMouseEnter, onMouseLeave
}) => {
    const isAssignment = assignment.type === 'assignment';
    const Icon = specialEvent ? SPECIAL_EVENT_ICONS[specialEvent.icon] || SPECIAL_EVENT_ICONS.default : null;
    const vehicle = vehicles.find(v => v.id === assignment.vehicleId);
    const assignedTools = (assignment.toolIds || []).map(id => tools.find(t => t.id === id)?.name).filter(Boolean);
    const tasks = assignment.tasks || [];
    const completedTasks = tasks.filter(t => t.completed).length;
    const appointmentsOnThisDay = site?.appointments?.filter(app => app.date === dateString);

    const segmentClass = [
        'group relative flex flex-col items-start text-white text-xs font-semibold p-1 min-h-[36px] shadow-sm w-full',
        'cursor-pointer',
        'transition-opacity duration-200',
        isDraggable ? 'active:cursor-grabbing' : '',
        isFirstDay && isLastDay ? 'rounded-md' : '',
        isFirstDay && !isLastDay ? 'rounded-l-md' : '',
        isLastDay && !isFirstDay ? 'rounded-r-md' : '',
        !isFirstDay && !isLastDay ? 'rounded-none' : '',
        dimmed ? 'opacity-30 hover:opacity-100' : ''
    ].filter(Boolean).join(' ');

    const bgColor = isAssignment ? site?.color : specialEvent?.color;
    const city = isAssignment ? extractCity(site?.address) : null;
    const label = isAssignment ? `${site?.name}${city ? ` (${city})` : ''}` : specialEvent?.name;

    return (
        <div
            className={segmentClass}
            style={{ backgroundColor: bgColor }}
            onClick={() => onEditAssignment(assignment.originalId || assignment.id, dateString)}
            draggable={isDraggable}
            onDragStart={(e) => onAssignmentDragStart(e, assignment.id)}
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
        >
            <div className="w-full flex justify-between items-start pl-1">
                <span className="truncate select-none font-semibold flex-grow">{label}</span>
            </div>
            
            <button
                onClick={async (e) => { e.stopPropagation(); await onDeleteAssignment(assignment.originalId || assignment.id, dateString); }}
                className="opacity-0 group-hover:opacity-70 hover:!opacity-100 flex-shrink-0 transition-opacity z-20 p-1 bg-black/20 rounded-full absolute top-1 right-1"
                aria-label={`Eintrag für ${label} am ${dateString} löschen`}
                title={`Diesen Tag entfernen`}
            >
                <TrashIcon className="w-3.5 h-3.5" />
            </button>
            
            <div className="flex-grow w-full"></div>

            <div className="w-full hidden sm:flex items-end justify-between gap-1.5 opacity-80 group-hover:opacity-100 mt-0.5 pl-1 transition-opacity">
                <div className="flex items-center gap-1.5">
                    {appointmentsOnThisDay && appointmentsOnThisDay.length > 0 && <span title={appointmentsOnThisDay.map(a => `${a.title} (${a.startTime})`).join(', ')}><CalendarDaysIcon className="w-3 h-3 text-yellow-300"/></span>}
                    {vehicle && (
                        <span title={`${vehicle.name} (${vehicle.licensePlate})`} className="flex items-center gap-1">
                            <TruckIcon className="w-3 h-3"/>
                            <span className="text-[10px] font-mono tracking-tight">{vehicle.licensePlate}</span>
                        </span>
                    )}
                    {assignedTools.length > 0 && <span title={assignedTools.join(', ')}><WrenchScrewdriverIcon className="w-3 h-3"/></span>}
                    {tasks.length > 0 && <div className="flex items-center gap-0.5" title={`${completedTasks}/${tasks.length} Aufgaben erledigt`}><ClipboardCheckIcon className="w-3 h-3" /><span>{completedTasks}/{tasks.length}</span></div>}
                </div>
            </div>

            {isFirstDay && isDraggable && (
                <div
                    draggable
                    onDragStart={(e) => onResizeStartDragStart(e, assignment.id)}
                    className="absolute inset-y-0 left-0 h-full w-3 sm:w-4 cursor-ew-resize z-10 flex items-center justify-center flex-shrink-0 group-hover:bg-black/15 rounded-l-md transition-colors"
                    data-resize-handle="true"
                    aria-label={`Startdatum ändern: ${label}`}
                    title={`Startdatum ändern: ${label}`}
                >
                    <div className="w-1 h-3/5 rounded-full bg-white/60 group-hover:bg-white transition-colors" />
                </div>
            )}

            {isLastDay && isDraggable && (
                <div
                    draggable
                    onDragStart={(e) => onResizeDragStart(e, assignment.id)}
                    className="absolute inset-y-0 right-0 h-full w-3 sm:w-4 cursor-ew-resize z-10 flex items-center justify-center flex-shrink-0 group-hover:bg-black/15 rounded-r-md transition-colors"
                    data-resize-handle="true"
                    aria-label={`Enddatum ändern: ${label}`}
                    title={`Enddatum ändern: ${label}`}
                >
                    <div className="w-1 h-3/5 rounded-full bg-white/60 group-hover:bg-white transition-colors" />
                </div>
            )}
        </div>
    );
});

export default AssignmentSegment;