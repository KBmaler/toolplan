import React, { useState, useMemo, FC } from 'react';
import type { Employee, Site, Assignment, SpecialEventTypeDefinition } from '../types';
import { ReportContainer } from './ReportsPage';
import { BriefcaseIcon, UserCircleIcon, ClockIcon } from './icons';

// --- Helper Functions (copied from ReportsPage for self-containment) ---
const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};
const parseYYYYMMDD = (dateString: string): Date => {
    if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return new Date(NaN);
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
};

const getHoursFromAssignment = (assignment: Assignment): number => {
    if (assignment.timeEntries && assignment.timeEntries.length > 0) {
        return assignment.timeEntries.reduce((acc, te) => {
            if (te.endTime) {
                const durationMs = new Date(te.endTime).getTime() - new Date(te.startTime).getTime();
                return acc + (durationMs / (1000 * 60 * 60));
            } return acc;
        }, 0);
    }
    if (assignment.startTime && assignment.endTime) {
        const start = new Date(`1970-01-01T${assignment.startTime}`);
        const end = new Date(`1970-01-01T${assignment.endTime}`);
        if (end > start) return (end.getTime() - start.getTime()) / (1000 * 60 * 60);
    } 
    return 8; // Default
}

const generateAssignmentsInDateRange = (assignments: Assignment[], startDateStr: string, endDateStr: string): (Assignment & { date: string })[] => {
    const start = parseYYYYMMDD(startDateStr);
    const end = parseYYYYMMDD(endDateStr);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return [];
    
    const results: (Assignment & { date: string })[] = [];
    const cursor = new Date(start);

    while (cursor <= end) {
        const dateStr = formatDateToYYYYMMDD(cursor);
        const dayOfWeek = cursor.getDay();
        
        assignments.forEach(a => {
            if (!a) return;
            if (a.recurrence) {
                if (dateStr >= a.startDate && (!a.recurrence.until || dateStr <= a.recurrence.until) && !a.exceptionDates?.includes(dateStr) && a.recurrence.daysOfWeek.includes(dayOfWeek)) {
                    results.push({ ...a, date: dateStr, id: `${a.id}-${dateStr}` });
                }
            } else if (dateStr >= a.startDate && dateStr <= a.endDate) {
                results.push({ ...a, date: dateStr });
            }
        });
        
        cursor.setDate(cursor.getDate() + 1);
    }
    return results;
}

const commonInputClass = "w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary";
const commonLabelClass = "text-sm font-medium text-slate-600 dark:text-slate-300 mb-1 block";

interface ReportGeneratorProps {
    employees: Employee[];
    sites: Site[];
    assignments: Assignment[];
    specialEventTypes: SpecialEventTypeDefinition[];
    onBack: () => void;
}

type ReportRow = {
    date: string;
    employeeName: string;
    siteName: string;
    hours: number;
    note?: string;
};

const ReportGenerator: FC<ReportGeneratorProps> = ({ employees, sites, assignments, specialEventTypes, onBack }) => {
    const today = new Date();
    const firstDayOfMonth = formatDateToYYYYMMDD(new Date(today.getFullYear(), today.getMonth(), 1));
    const lastDayOfMonth = formatDateToYYYYMMDD(new Date(today.getFullYear(), today.getMonth() + 1, 0));

    const [startDate, setStartDate] = useState(firstDayOfMonth);
    const [endDate, setEndDate] = useState(lastDayOfMonth);
    const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
    const [selectedSiteIds, setSelectedSiteIds] = useState<string[]>([]);
    const [generatedReport, setGeneratedReport] = useState<ReportRow[] | null>(null);

    const handleEmployeeToggle = (id: string) => {
        setSelectedEmployeeIds(prev => 
            prev.includes(id) ? prev.filter(eId => eId !== id) : [...prev, id]
        );
    };

    const handleSiteToggle = (id: string) => {
        setSelectedSiteIds(prev => 
            prev.includes(id) ? prev.filter(sId => sId !== id) : [...prev, id]
        );
    };
    
    const handleSelectAllEmployees = () => setSelectedEmployeeIds(employees.map(e => e.id));
    const handleDeselectAllEmployees = () => setSelectedEmployeeIds([]);
    const handleSelectAllSites = () => setSelectedSiteIds(sites.map(s => s.id));
    const handleDeselectAllSites = () => setSelectedSiteIds([]);

    const handleGenerateReport = () => {
        if (!startDate || !endDate) {
            alert("Bitte wählen Sie einen Start- und Enddatum.");
            return;
        }

        const expandedAssignments = generateAssignmentsInDateRange(assignments, startDate, endDate);
        
        const filteredAssignments = expandedAssignments.filter(a => {
            const employeeMatch = selectedEmployeeIds.length === 0 || selectedEmployeeIds.includes(a.employeeId);
            const siteMatch = selectedSiteIds.length === 0 || (a.siteId && selectedSiteIds.includes(a.siteId));
            return a.type === 'assignment' && employeeMatch && siteMatch;
        });

        const employeeMap = new Map(employees.map(e => [e.id, `${e.firstName} ${e.lastName}`]));
        const siteMap = new Map(sites.map(s => [s.id, s.name]));

        const reportData = filteredAssignments.map(a => ({
            date: a.date,
            employeeName: employeeMap.get(a.employeeId) || 'Unbekannt',
            siteName: a.siteId ? siteMap.get(a.siteId) || 'Unbekannt' : 'Kein Projekt',
            hours: getHoursFromAssignment(a),
            note: a.note
        })).sort((a, b) => a.date.localeCompare(b.date) || a.employeeName.localeCompare(b.employeeName));

        setGeneratedReport(reportData);
    };

    const totalHours = useMemo(() => {
        return generatedReport?.reduce((acc, row) => acc + row.hours, 0) || 0;
    }, [generatedReport]);

    return (
        <ReportContainer title="Flexibler Bericht-Generator" onBack={onBack}>
            <div className="no-print space-y-6">
                {/* Filter Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4 border dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <div>
                        <label htmlFor="startDate" className={commonLabelClass}>Startdatum</label>
                        <input type="date" id="startDate" value={startDate} onChange={e => setStartDate(e.target.value)} className={commonInputClass} />
                    </div>
                    <div>
                        <label htmlFor="endDate" className={commonLabelClass}>Enddatum</label>
                        <input type="date" id="endDate" value={endDate} onChange={e => setEndDate(e.target.value)} className={commonInputClass} />
                    </div>
                    <div>
                        <label className={commonLabelClass}>Mitarbeiter ({selectedEmployeeIds.length})</label>
                        <div className="max-h-32 overflow-y-auto p-2 border dark:border-slate-600 rounded-md bg-white dark:bg-slate-700">
                             <div className="flex gap-2 mb-2"><button onClick={handleSelectAllEmployees} className="text-xs text-primary hover:underline">Alle</button><button onClick={handleDeselectAllEmployees} className="text-xs text-primary hover:underline">Keine</button></div>
                            {employees.map(emp => (
                                <label key={emp.id} className="flex items-center gap-2 text-sm">
                                    <input type="checkbox" checked={selectedEmployeeIds.includes(emp.id)} onChange={() => handleEmployeeToggle(emp.id)} />
                                    {emp.firstName} {emp.lastName}
                                </label>
                            ))}
                        </div>
                    </div>
                    <div>
                        <label className={commonLabelClass}>Projekte ({selectedSiteIds.length})</label>
                         <div className="max-h-32 overflow-y-auto p-2 border dark:border-slate-600 rounded-md bg-white dark:bg-slate-700">
                             <div className="flex gap-2 mb-2"><button onClick={handleSelectAllSites} className="text-xs text-primary hover:underline">Alle</button><button onClick={handleDeselectAllSites} className="text-xs text-primary hover:underline">Keine</button></div>
                            {sites.map(site => (
                                <label key={site.id} className="flex items-center gap-2 text-sm">
                                    <input type="checkbox" checked={selectedSiteIds.includes(site.id)} onChange={() => handleSiteToggle(site.id)} />
                                    {site.name}
                                </label>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="flex justify-end">
                    <button onClick={handleGenerateReport} className="px-6 py-2 bg-primary text-white font-bold rounded-lg hover:bg-primary-600">
                        Bericht erstellen
                    </button>
                </div>
            </div>

            {/* Report Display Section */}
            {generatedReport && (
                <div className="mt-8">
                    <h3 className="text-xl font-bold mb-4">Berichtsergebnis</h3>
                    <div className="mb-4 p-4 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-between">
                        <div className="font-bold text-lg">Gesamtstunden: {totalHours.toFixed(2)}</div>
                    </div>
                    <table className="w-full border-collapse">
                        <thead>
                            <tr>
                                <th className="p-2 border dark:border-slate-700 text-left">Datum</th>
                                <th className="p-2 border dark:border-slate-700 text-left">Mitarbeiter</th>
                                <th className="p-2 border dark:border-slate-700 text-left">Projekt</th>
                                <th className="p-2 border dark:border-slate-700 text-right">Stunden</th>
                                <th className="p-2 border dark:border-slate-700 text-left">Notiz</th>
                            </tr>
                        </thead>
                        <tbody>
                            {generatedReport.map((row, index) => (
                                <tr key={index} className="border-b dark:border-slate-700">
                                    <td className="p-2 border-x dark:border-slate-700">{new Date(row.date).toLocaleDateString('de-DE')}</td>
                                    <td className="p-2 border-x dark:border-slate-700">{row.employeeName}</td>
                                    <td className="p-2 border-x dark:border-slate-700">{row.siteName}</td>
                                    <td className="p-2 border-x dark:border-slate-700 text-right font-semibold">{row.hours.toFixed(2)}</td>
                                    <td className="p-2 border-x dark:border-slate-700 text-xs italic">{row.note}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </ReportContainer>
    );
};

export default ReportGenerator;
