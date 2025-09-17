import React, { useState } from 'react';
import type { Employee, SpecialEventTypeDefinition } from '../types';
import { CloseIcon, HeartIcon } from './icons';

interface ReportAbsenceModalProps {
    currentUser: Employee;
    specialEventTypes: SpecialEventTypeDefinition[];
    onClose: () => void;
    onReportAbsence: (absenceTypeId: string, startDate: string, endDate: string, note?: string, startTime?: string, endTime?: string) => Promise<void>;
}

export const ReportAbsenceModal: React.FC<ReportAbsenceModalProps> = ({ currentUser, specialEventTypes, onClose, onReportAbsence }) => {
    const [newAbsence, setNewAbsence] = useState({
        absenceTypeId: specialEventTypes.find(se => se.name.toLowerCase() === 'krank')?.id || specialEventTypes[0]?.id || '',
        startDate: '',
        endDate: '',
        note: '',
        startTime: '',
        endTime: '',
    });
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newAbsence.absenceTypeId && newAbsence.startDate && newAbsence.endDate && newAbsence.startDate <= newAbsence.endDate) {
            setLoading(true);
            await onReportAbsence(
                newAbsence.absenceTypeId,
                newAbsence.startDate,
                newAbsence.endDate,
                newAbsence.note,
                newAbsence.startTime,
                newAbsence.endTime
            );
        } else {
            alert("Bitte füllen Sie alle Felder korrekt aus. Das Startdatum darf nicht nach dem Enddatum liegen.");
        }
    };

    const commonInputClass = "w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg";
    
    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-0 relative flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="flex-shrink-0 flex justify-between items-start p-6 sm:p-8 border-b border-slate-200 dark:border-slate-700">
                    <div>
                         <h2 className="text-xl font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                            <HeartIcon className="w-6 h-6 text-primary"/>
                            Abwesenheit melden
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Melden Sie eine Abwesenheit wie z.B. Krankheit.</p>
                    </div>
                     <button onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors -mt-2 -mr-2 p-2" aria-label="Schließen">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>
                 <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
                    <div>
                        <label htmlFor="absenceTypeId" className="text-sm font-medium">Grund</label>
                        <select id="absenceTypeId" value={newAbsence.absenceTypeId} onChange={e => setNewAbsence(p => ({...p, absenceTypeId: e.target.value}))} required className={`${commonInputClass} mt-1`}>
                            {specialEventTypes.map(type => (
                                <option key={type.id} value={type.id}>{type.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="flex gap-4">
                        <div className="flex-1">
                            <label htmlFor="absenceStartDate" className="text-sm font-medium">Von</label>
                            <input type="date" id="absenceStartDate" value={newAbsence.startDate} onChange={e => setNewAbsence(p => ({...p, startDate: e.target.value}))} required className={`${commonInputClass} mt-1`}/>
                        </div>
                        <div className="flex-1">
                            <label htmlFor="absenceEndDate" className="text-sm font-medium">Bis</label>
                            <input type="date" id="absenceEndDate" value={newAbsence.endDate} onChange={e => setNewAbsence(p => ({...p, endDate: e.target.value}))} required className={`${commonInputClass} mt-1`}/>
                        </div>
                    </div>
                    <div className="flex gap-4">
                        <div className="flex-1">
                            <label htmlFor="absenceStartTime" className="text-sm font-medium">Startzeit (optional)</label>
                            <input type="time" id="absenceStartTime" value={newAbsence.startTime} onChange={e => setNewAbsence(p => ({...p, startTime: e.target.value}))} className={`${commonInputClass} mt-1`}/>
                        </div>
                        <div className="flex-1">
                            <label htmlFor="absenceEndTime" className="text-sm font-medium">Endzeit (optional)</label>
                            <input type="time" id="absenceEndTime" value={newAbsence.endTime} onChange={e => setNewAbsence(p => ({...p, endTime: e.target.value}))} className={`${commonInputClass} mt-1`}/>
                        </div>
                    </div>
                    <div>
                        <label htmlFor="absenceNote" className="text-sm font-medium">Notiz (optional)</label>
                        <textarea id="absenceNote" value={newAbsence.note} onChange={e => setNewAbsence(p => ({...p, note: e.target.value}))} rows={3} className={`${commonInputClass} mt-1`}></textarea>
                    </div>
                    <div className="flex justify-end items-center gap-4 pt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/50 rounded-lg transition-colors">Abbrechen</button>
                        <button type="submit" disabled={loading} className="px-6 py-2 bg-primary hover:bg-primary-600 text-white font-bold rounded-lg shadow-sm transition-colors disabled:opacity-50">
                             {loading ? 'Senden...' : 'Abwesenheit melden'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};