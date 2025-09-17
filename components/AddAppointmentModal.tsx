import React, { useState, useEffect } from 'react';
import type { Employee, Site, ProjectAppointment, AppointmentParticipant } from '../types';
import { CloseIcon, CalendarDaysIcon } from './icons';
import DatePicker from './DatePicker';

interface AddAppointmentModalProps {
    sites: Site[];
    employees: Employee[];
    onClose: () => void;
    onSave: (siteId: string, appointmentData: Omit<ProjectAppointment, 'id'> | ProjectAppointment) => Promise<void>;
    appointmentToEdit?: ProjectAppointment;
    siteOfAppointment?: Site;
}

const AddAppointmentModal: React.FC<AddAppointmentModalProps> = ({ sites, employees, onClose, onSave, appointmentToEdit, siteOfAppointment }) => {
    
    const getInitialFormData = (): Partial<ProjectAppointment> => {
        if (appointmentToEdit && siteOfAppointment) {
            return { ...appointmentToEdit, siteId: siteOfAppointment.id };
        }
        return {
            siteId: sites[0]?.id || '',
            title: '',
            date: new Date().toISOString().split('T')[0],
            startTime: '08:00',
            endTime: '',
            notes: '',
            participants: [],
        };
    }
    
    const [formData, setFormData] = useState<Partial<ProjectAppointment>>(getInitialFormData());
    const [openDatePicker, setOpenDatePicker] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.siteId || !formData.title || !formData.date || !formData.startTime) {
            alert("Projekt, Titel, Datum und Startzeit sind erforderlich.");
            return;
        }
        setLoading(true);
        // The parent (App.tsx) will distinguish between add/update based on the presence of an ID.
        await onSave(formData.siteId, formData as ProjectAppointment);
    };

    const handleParticipantToggle = (employeeId: string) => {
        setFormData(p => {
            const currentParticipants = p.participants || [];
            const existingParticipant = currentParticipants.find(par => par.employeeId === employeeId);

            if (existingParticipant) {
                // remove
                return { ...p, participants: currentParticipants.filter(par => par.employeeId !== employeeId) };
            } else {
                // add with pending status
                return { ...p, participants: [...currentParticipants, { employeeId, status: 'pending' }] };
            }
        });
    };

    const formatDateForDisplay = (dateString?: string): string => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleDateString('de-DE');
    };

    const commonInputClass = "w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg";
    const commonLabelClass = "text-sm font-medium text-slate-600 dark:text-slate-300 mb-1 block";
    const isEditing = !!appointmentToEdit;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-lg p-0 relative flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="flex-shrink-0 flex justify-between items-start p-6 sm:p-8 border-b border-slate-200 dark:border-slate-700">
                    <div>
                        <h2 className="text-xl font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                            <CalendarDaysIcon className="w-6 h-6 text-primary"/>
                            {isEditing ? 'Termin bearbeiten' : 'Neuer Termin'}
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            {isEditing ? 'Ändern Sie die Details des Termins.' : 'Erstellen Sie schnell einen neuen Projekttermin.'}
                        </p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors -mt-2 -mr-2 p-2" aria-label="Schließen">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
                    <div>
                        <label htmlFor="siteId" className={commonLabelClass}>Projekt*</label>
                        <select id="siteId" value={formData.siteId} onChange={e => setFormData(p => ({ ...p, siteId: e.target.value }))} required className={`${commonInputClass} mt-1`}>
                            {sites.map(site => <option key={site.id} value={site.id}>{site.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="title" className={commonLabelClass}>Titel*</label>
                        <input id="title" type="text" value={formData.title} onChange={e => setFormData(p => ({ ...p, title: e.target.value }))} required className={`${commonInputClass} mt-1`} placeholder="z.B. Baubesprechung"/>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="relative sm:col-span-1">
                            <label className={commonLabelClass}>Datum*</label>
                            <input type="text" readOnly value={formatDateForDisplay(formData.date)} onClick={() => setOpenDatePicker(true)} className="w-full p-2 mt-1 bg-white dark:bg-slate-800 border rounded-md cursor-pointer"/>
                            {openDatePicker && <DatePicker targetDate={formData.date || ''} onSelectDate={date => { setFormData(p => ({...p, date})); setOpenDatePicker(false); }} onClose={() => setOpenDatePicker(false)} />}
                        </div>
                        <div className="sm:col-span-1">
                            <label className={commonLabelClass}>Startzeit*</label>
                            <input type="time" value={formData.startTime} onChange={e => setFormData(p => ({...p, startTime: e.target.value}))} required className={`${commonInputClass} mt-1`}/>
                        </div>
                        <div className="sm:col-span-1">
                            <label className={commonLabelClass}>Endzeit</label>
                            <input type="time" value={formData.endTime} onChange={e => setFormData(p => ({...p, endTime: e.target.value}))} className={`${commonInputClass} mt-1`}/>
                        </div>
                    </div>
                    <div>
                        <label className={commonLabelClass}>Teilnehmer</label>
                        <div className="mt-1 max-h-32 overflow-y-auto space-y-1 p-2 border rounded-md bg-white dark:bg-slate-800 dark:border-slate-600">
                            {employees.map(emp => (
                                <label key={emp.id} className="flex items-center gap-2 p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer">
                                    <input type="checkbox" checked={(formData.participants || []).some(p => p.employeeId === emp.id)} onChange={() => handleParticipantToggle(emp.id)} className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"/>
                                    <span className="text-sm">{emp.firstName} {emp.lastName}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                    <div>
                        <label htmlFor="notes" className={commonLabelClass}>Notizen</label>
                        <textarea id="notes" value={formData.notes || ''} onChange={e => setFormData(p => ({...p, notes: e.target.value}))} rows={2} className={`${commonInputClass} mt-1`}></textarea>
                    </div>
                    <div className="flex justify-end items-center gap-4 pt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/50 rounded-lg transition-colors">Abbrechen</button>
                        <button type="submit" disabled={loading} className="px-6 py-2 bg-primary hover:bg-primary-600 text-white font-bold rounded-lg shadow-sm transition-colors disabled:opacity-50">
                            {loading ? 'Speichern...' : (isEditing ? 'Änderungen speichern' : 'Termin erstellen')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AddAppointmentModal;