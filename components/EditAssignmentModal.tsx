
import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { Assignment, Employee, Site, SpecialEventTypeDefinition, Vehicle, Task, TimeEntry, Material, MaterialNeeded, ChecklistTemplate, Comment, Tool } from '../types';
import { TrashIcon, CloseIcon, MapPinIcon, TruckIcon, ClipboardCheckIcon, PlusIcon, CalendarIcon, ClockIcon, PlayIcon, StopIcon, CubeIcon, ChatBubbleBottomCenterTextIcon, WrenchScrewdriverIcon, UserCircleIcon, FireIcon, MinusIcon, ArrowLongDownIcon } from './icons.tsx';
import DatePicker from './DatePicker';
import { SPECIAL_EVENT_ICONS } from '../data/constants';
import { dataService } from '../data/service';

interface EditAssignmentModalProps {
    assignment: Assignment;
    instanceDate?: string;
    employees: Employee[];
    sites: Site[];
    vehicles: Vehicle[];
    materials: Material[];
    tools: Tool[];
    specialEventTypes: SpecialEventTypeDefinition[];
    checklistTemplates: ChecklistTemplate[];
    onClose: () => void;
    onSave: (assignment: Assignment) => Promise<void>;
    onDelete: (assignmentId: string, instanceDate?: string) => Promise<void>;
}

const parseYYYYMMDDLocal = (dateString: string): Date => {
    if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return new Date(NaN);
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
};

const formatDateForDisplay = (dateString?: string): string => {
    if (!dateString) return '';
    const date = parseYYYYMMDDLocal(dateString);
    if (isNaN(date.getTime())) return "Ungültiges Datum";
    return date.toLocaleDateString('de-DE');
};

const Weekday = { MONDAY: 1, TUESDAY: 2, WEDNESDAY: 3, THURSDAY: 4, FRIDAY: 5, SATURDAY: 6, SUNDAY: 0 };
const WEEKDAYS = [
    { label: 'Mo', value: Weekday.MONDAY }, { label: 'Di', value: Weekday.TUESDAY },
    { label: 'Mi', value: Weekday.WEDNESDAY }, { label: 'Do', value: Weekday.THURSDAY },
    { label: 'Fr', value: Weekday.FRIDAY }, { label: 'Sa', value: Weekday.SATURDAY },
    { label: 'So', value: Weekday.SUNDAY }
];

const TabButton: React.FC<{
    label: string;
    icon: React.ReactNode;
    isActive: boolean;
    onClick: () => void;
}> = ({ label, icon, isActive, onClick }) => {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-t-lg border-b-2 transition-colors ${
                isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
        >
            {icon}
            {label}
        </button>
    );
};

const EditAssignmentModal: React.FC<EditAssignmentModalProps> = ({ assignment, instanceDate, employees, sites, vehicles, materials, tools, specialEventTypes, checklistTemplates, onClose, onSave, onDelete }) => {
    const [formData, setFormData] = useState<Assignment>(assignment);
    const [openPicker, setOpenPicker] = useState<'startDate' | 'endDate' | 'recurrenceUntil' | null>(null);
    const [newTaskText, setNewTaskText] = useState('');
    const [newCommentText, setNewCommentText] = useState('');
    const [activeTab, setActiveTab] = useState<'details' | 'equipment' | 'comments'>('details');

    const isRecurring = !!formData.recurrence;
    const selectedEmployee = useMemo(() => employees.find(e => e.id === formData.employeeId), [employees, formData.employeeId]);
    const selectedSite = useMemo(() => sites.find(s => s.id === formData.siteId), [sites, formData.siteId]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            const { checked } = e.target as HTMLInputElement;
            if (name === 'isRecurring') {
                setFormData(prev => ({
                    ...prev,
                    recurrence: checked ? { frequency: 'weekly', daysOfWeek: [] } : undefined,
                }));
            }
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };
    
    const handleDateSelect = (field: 'startDate' | 'endDate' | 'recurrenceUntil', date: string) => {
        if (field === 'recurrenceUntil') {
            setFormData(prev => ({
                ...prev,
                recurrence: prev.recurrence ? { ...prev.recurrence, until: date } : { frequency: 'weekly', daysOfWeek: [], until: date }
            }));
        } else {
            setFormData(prev => ({ ...prev, [field]: date }));
        }
        setOpenPicker(null);
    };

    const handleWeekdayToggle = (day: number) => {
        setFormData(prev => {
            if (!prev.recurrence) return prev;
            const daysOfWeek = prev.recurrence.daysOfWeek.includes(day)
                ? prev.recurrence.daysOfWeek.filter(d => d !== day)
                : [...prev.recurrence.daysOfWeek, day];
            return { ...prev, recurrence: { ...prev.recurrence, daysOfWeek } };
        });
    };
    
    const handleAddComment = () => {
        if (newCommentText.trim() === '') return;
        const currentUser = dataService.getCurrentUser();
        const newComment: Comment = {
            id: `comment-${Date.now()}`,
            authorName: currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'Unbekannt',
            timestamp: new Date().toISOString(),
            text: newCommentText.trim(),
        };
        setFormData(prev => ({
            ...prev,
            comments: [...(prev.comments || []), newComment]
        }));
        setNewCommentText('');
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await onSave(formData);
    };

    const isSpecialEvent = formData.type !== 'assignment';
    const specialEventInfo = isSpecialEvent ? specialEventTypes.find(se => se.id === formData.type) : null;
    const title = isSpecialEvent ? `Abwesenheit bearbeiten: ${specialEventInfo?.name}` : `Einsatz bearbeiten: ${selectedSite?.name}`;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4 animate-fade-in-fast">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl p-0 relative flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
                <div className="flex-shrink-0 flex justify-between items-start p-6 border-b border-slate-200 dark:border-slate-700">
                    <div>
                        <h2 className="text-xl font-bold text-slate-700 dark:text-slate-200">{title}</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Mitarbeiter: {selectedEmployee?.firstName} {selectedEmployee?.lastName}</p>
                    </div>
                    <button onClick={onClose} className="p-2 -mt-2 -mr-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"><CloseIcon className="w-6 h-6"/></button>
                </div>

                {!isSpecialEvent && (
                    <div className="flex-shrink-0 px-6 border-b border-slate-200 dark:border-slate-700">
                        <nav className="flex -mb-px">
                            <TabButton label="Details" icon={<CalendarIcon className="w-4 h-4" />} isActive={activeTab === 'details'} onClick={() => setActiveTab('details')} />
                            <TabButton label="Ausrüstung" icon={<TruckIcon className="w-4 h-4"/>} isActive={activeTab === 'equipment'} onClick={() => setActiveTab('equipment')} />
                            <TabButton label="Kommentare" icon={<ChatBubbleBottomCenterTextIcon className="w-4 h-4"/>} isActive={activeTab === 'comments'} onClick={() => setActiveTab('comments')} />
                        </nav>
                    </div>
                )}
                
                <form id="edit-assignment-form" onSubmit={handleSubmit} className="flex-grow overflow-y-auto p-6 space-y-4">
                    {(activeTab === 'details' || isSpecialEvent) && (
                        <div className="space-y-4">
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-sm font-medium">Mitarbeiter</label>
                                    <p className="p-2 bg-slate-100 dark:bg-slate-700 rounded-md mt-1">{selectedEmployee?.firstName} {selectedEmployee?.lastName}</p>
                                </div>
                                {!isSpecialEvent && (
                                    <div>
                                        <label className="text-sm font-medium">Projekt</label>
                                        <select name="siteId" value={formData.siteId || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700 rounded-md mt-1 border-slate-200 dark:border-slate-600">
                                            {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                        </select>
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="text-sm font-medium flex items-center gap-2">
                                    <input type="checkbox" name="isRecurring" checked={isRecurring} onChange={handleInputChange} className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"/>
                                    Serientermin
                                </label>
                            </div>
                            {isRecurring ? (
                                <div className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg space-y-3">
                                    <div className="flex items-center gap-2">
                                        {WEEKDAYS.map(day => (
                                            <button type="button" key={day.value} onClick={() => handleWeekdayToggle(day.value)}
                                                className={`w-8 h-8 rounded-full text-xs font-bold transition-colors ${formData.recurrence?.daysOfWeek.includes(day.value) ? 'bg-primary text-white' : 'bg-white dark:bg-slate-600 hover:bg-slate-200'}`}>
                                                {day.label}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="relative">
                                        <label className="text-sm font-medium">Endet am (optional)</label>
                                        <input type="text" readOnly value={formatDateForDisplay(formData.recurrence?.until)} onClick={() => setOpenPicker('recurrenceUntil')} className="w-full p-2 bg-white dark:bg-slate-800 border rounded-md cursor-pointer mt-1"/>
                                        {openPicker === 'recurrenceUntil' && <DatePicker targetDate={formData.recurrence?.until || ''} onSelectDate={(d) => handleDateSelect('recurrenceUntil', d)} onClose={() => setOpenPicker(null)} />}
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="relative">
                                        <label className="text-sm font-medium">Startdatum</label>
                                        <input type="text" readOnly value={formatDateForDisplay(formData.startDate)} onClick={() => setOpenPicker('startDate')} className="w-full p-2 bg-slate-100 dark:bg-slate-700 border rounded-md cursor-pointer mt-1"/>
                                        {openPicker === 'startDate' && <DatePicker targetDate={formData.startDate} onSelectDate={(d) => handleDateSelect('startDate', d)} onClose={() => setOpenPicker(null)} />}
                                    </div>
                                    <div className="relative">
                                        <label className="text-sm font-medium">Enddatum</label>
                                        <input type="text" readOnly value={formatDateForDisplay(formData.endDate)} onClick={() => setOpenPicker('endDate')} className="w-full p-2 bg-slate-100 dark:bg-slate-700 border rounded-md cursor-pointer mt-1"/>
                                        {openPicker === 'endDate' && <DatePicker targetDate={formData.endDate} onSelectDate={(d) => handleDateSelect('endDate', d)} onClose={() => setOpenPicker(null)} />}
                                    </div>
                                </div>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div><label className="text-sm font-medium">Startzeit</label><input name="startTime" type="time" value={formData.startTime || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700 rounded-md mt-1"/></div>
                                <div><label className="text-sm font-medium">Endzeit</label><input name="endTime" type="time" value={formData.endTime || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700 rounded-md mt-1"/></div>
                            </div>
                            <div>
                                <label className="text-sm font-medium">Notiz</label>
                                <textarea name="note" value={formData.note || ''} onChange={handleInputChange} rows={3} className="w-full p-2 bg-slate-100 dark:bg-slate-700 rounded-md mt-1"></textarea>
                            </div>
                        </div>
                    )}
                    {activeTab === 'equipment' && !isSpecialEvent && (
                        <div className="space-y-4">
                            <div>
                                <label className="text-sm font-medium">Fahrzeug</label>
                                <select name="vehicleId" value={formData.vehicleId || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700 rounded-md mt-1">
                                    <option value="">Kein Fahrzeug</option>
                                    {vehicles.map(v => <option key={v.id} value={v.id}>{v.name} ({v.licensePlate})</option>)}
                                </select>
                            </div>
                        </div>
                    )}
                    {activeTab === 'comments' && !isSpecialEvent && (
                        <div className="space-y-4">
                            <div className="space-y-3 max-h-60 overflow-y-auto">
                                {(formData.comments || []).map(comment => (
                                    <div key={comment.id}>
                                        <p className="text-sm font-semibold">{comment.authorName} <span className="text-xs text-slate-500 font-normal">{new Date(comment.timestamp).toLocaleString('de-DE')}</span></p>
                                        <p className="text-sm bg-slate-100 dark:bg-slate-700 p-2 rounded-md">{comment.text}</p>
                                    </div>
                                ))}
                            </div>
                            <div className="flex gap-2">
                                <input type="text" value={newCommentText} onChange={e => setNewCommentText(e.target.value)} placeholder="Kommentar schreiben..." className="flex-grow p-2 bg-slate-100 dark:bg-slate-700 rounded-md"/>
                                <button type="button" onClick={handleAddComment} className="p-2 bg-primary text-white rounded-md">Senden</button>
                            </div>
                        </div>
                    )}
                </form>

                <div className="flex-shrink-0 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50 p-6 border-t border-slate-200 dark:border-slate-700">
                    <button type="button" onClick={() => onDelete(assignment.id, instanceDate)} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-lg transition-colors">
                        <TrashIcon className="w-4 h-4"/> Löschen
                    </button>
                    <div className="flex items-center gap-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/50 rounded-lg transition-colors">Abbrechen</button>
                        <button type="submit" form="edit-assignment-form" className="px-6 py-2 bg-primary hover:bg-primary-600 text-white font-bold rounded-lg shadow-sm transition-colors">
                            Speichern
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EditAssignmentModal;
