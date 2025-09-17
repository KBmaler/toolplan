import React, { useState } from 'react';
import type { Employee, VacationRequest } from '../types';
import { CloseIcon, CalendarDaysIcon } from './icons';

interface RequestVacationModalProps {
    currentUser: Employee;
    onClose: () => void;
    onAddVacationRequest: (requestData: Omit<VacationRequest, 'id' | 'status'>) => Promise<void>;
}

export const RequestVacationModal: React.FC<RequestVacationModalProps> = ({ currentUser, onClose, onAddVacationRequest }) => {
    const [newRequest, setNewRequest] = useState({ startDate: '', endDate: '', note: '' });
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newRequest.startDate && newRequest.endDate && newRequest.startDate <= newRequest.endDate) {
            setLoading(true);
            await onAddVacationRequest({
                employeeId: currentUser.id,
                startDate: newRequest.startDate,
                endDate: newRequest.endDate,
                note: newRequest.note,
            });
            // The modal is closed by the parent component on success
        } else {
            alert("Bitte geben Sie ein gültiges Start- und Enddatum an, wobei das Startdatum nicht nach dem Enddatum liegen darf.");
        }
    };
    
    const commonInputClass = "w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg";

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-0 relative flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="flex-shrink-0 flex justify-between items-start p-6 sm:p-8 border-b border-slate-200 dark:border-slate-700">
                    <div>
                        <h2 className="text-xl font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                            <CalendarDaysIcon className="w-6 h-6 text-primary"/>
                            Urlaub beantragen
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Reichen Sie Ihren Urlaubsantrag zur Genehmigung ein.</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors -mt-2 -mr-2 p-2" aria-label="Schließen">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
                    <div className="flex gap-4">
                        <div className="flex-1">
                            <label htmlFor="startDate" className="text-sm font-medium">Von</label>
                            <input type="date" id="startDate" value={newRequest.startDate} onChange={e => setNewRequest(p => ({...p, startDate: e.target.value}))} required className={`${commonInputClass} mt-1`}/>
                        </div>
                        <div className="flex-1">
                            <label htmlFor="endDate" className="text-sm font-medium">Bis</label>
                            <input type="date" id="endDate" value={newRequest.endDate} onChange={e => setNewRequest(p => ({...p, endDate: e.target.value}))} required className={`${commonInputClass} mt-1`}/>
                        </div>
                    </div>
                    <div>
                        <label htmlFor="note" className="text-sm font-medium">Notiz (optional)</label>
                        <textarea id="note" value={newRequest.note} onChange={e => setNewRequest(p => ({...p, note: e.target.value}))} rows={3} className={`${commonInputClass} mt-1`}></textarea>
                    </div>
                    <div className="flex justify-end items-center gap-4 pt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/50 rounded-lg transition-colors">Abbrechen</button>
                        <button type="submit" disabled={loading} className="px-6 py-2 bg-primary hover:bg-primary-600 text-white font-bold rounded-lg shadow-sm transition-colors disabled:opacity-50">
                            {loading ? 'Senden...' : 'Antrag absenden'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
