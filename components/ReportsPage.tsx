import React, { useState, useMemo, useRef, FC } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { ClockIcon, BuildingOfficeIcon, CubeIcon, PrinterIcon, ChevronLeftIcon, CalendarIcon, UserCircleIcon, ChevronRightIcon, TruckIcon, WrenchScrewdriverIcon, ChartBarIcon, BriefcaseIcon, UsersIcon, PaperAirplaneIcon, DownloadIcon, ClipboardDocumentCheckIcon, PencilSwooshIcon, HeartIcon, CalendarDaysIcon } from './icons';
import type { Employee, Site, Assignment, SpecialEventTypeDefinition, Material, Vehicle, Tool, CompanyData, EmployeeGroup } from '../types';
import EmailPlanView from './EmailPlanView';
import EmployeeListView from './EmployeeListView';
import ReportGenerator from './ReportGenerator';
import DailyWageReport from './DailyWageReport';
import { SPECIAL_EVENT_ICONS } from '../data/constants';
import { dataService } from '../data/service';

// --- TYPE DEFINITIONS ---
interface ReportsPageProps {
    employees: Employee[];
    sites: Site[];
    assignments: Assignment[];
    materials: Material[];
    specialEventTypes: SpecialEventTypeDefinition[];
    vehicles: Vehicle[];
    tools: Tool[];
    companyData: CompanyData;
    employeeGroups: EmployeeGroup[];
}
type ReportId = 'employee_hours' | 'material_usage' | 'site_activity' | 'employee_weekly_plan' | 'project_summary' | 'equipment_usage' | 'email_sender' | 'employee_list' | 'custom_report' | 'daily_wage_report' | 'sickness_report' | 'yearly_summary';

// --- HELPER FUNCTIONS ---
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
const formatDateForDisplay = (dateString?: string, options?: Intl.DateTimeFormatOptions): string => {
    if(!dateString) return 'N/A';
    const date = parseYYYYMMDD(dateString);
    if (isNaN(date.getTime())) return "Ungültiges Datum";
    return date.toLocaleDateString('de-DE', options || { day: '2-digit', month: '2-digit', year: 'numeric' });
};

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
            if (!a) return; // Guard clause to prevent crash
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

export const calculateAutomaticProjectHours = (site: Site, allAssignments: Assignment[]): number => {
    let totalHours = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const siteAssignments = allAssignments.filter(a => a.siteId === site.id && a.type === 'assignment');
    
    // Key: "YYYY-MM-DD", Value: Set of employeeIds that worked on this day to avoid double counting for a single employee
    const dailyEmployeeRegister = new Map<string, Set<string>>();

    for (const assignment of siteAssignments) {
        const startDate = parseYYYYMMDD(assignment.startDate);
        
        const loopEndDateSource = assignment.recurrence?.until ? parseYYYYMMDD(assignment.recurrence.until) : today;
        const loopEndDate = assignment.recurrence ? loopEndDateSource : parseYYYYMMDD(assignment.endDate);
        
        let cursor = new Date(startDate);

        while(cursor <= loopEndDate && cursor <= today) {
            const dateStr = formatDateToYYYYMMDD(cursor);
            const dayOfWeek = cursor.getDay();

            let isEmployeeScheduledOnThisDay = false;
            if (assignment.recurrence) {
                if(assignment.recurrence.daysOfWeek.includes(dayOfWeek) && !(assignment.exceptionDates || []).includes(dateStr)) {
                    isEmployeeScheduledOnThisDay = true;
                }
            } else {
                isEmployeeScheduledOnThisDay = true;
            }

            if (isEmployeeScheduledOnThisDay) {
                if (!dailyEmployeeRegister.has(dateStr)) {
                    dailyEmployeeRegister.set(dateStr, new Set());
                }
                dailyEmployeeRegister.get(dateStr)!.add(assignment.employeeId);
            }
            cursor.setDate(cursor.getDate() + 1);
        }
    }

    // Now, iterate over the daily register and sum up hours.
    for (const [dateStr, employeeIds] of dailyEmployeeRegister.entries()) {
        const date = parseYYYYMMDD(dateStr);
        const dayOfWeek = date.getDay();
        const numEmployees = employeeIds.size;

        if (dayOfWeek >= 1 && dayOfWeek <= 4) { // Monday to Thursday
            totalHours += numEmployees * 8.5;
        } else if (dayOfWeek === 5) { // Friday
            totalHours += numEmployees * 6.0;
        }
    }

    return totalHours;
};

const getHoursFromAssignment = (assignment: Assignment & { date: string }): number => {
    // 1. Prioritize actual time entries if they exist
    if (assignment.timeEntries && assignment.timeEntries.length > 0) {
        return assignment.timeEntries.reduce((acc, te) => {
            if (te.endTime) {
                const durationMs = new Date(te.endTime).getTime() - new Date(te.startTime).getTime();
                return acc + (durationMs / (1000 * 60 * 60));
            }
            return acc;
        }, 0);
    }
    // 2. Use start and end times if available
    if (assignment.startTime && assignment.endTime) {
        const start = new Date(`1970-01-01T${assignment.startTime}`);
        const end = new Date(`1970-01-01T${assignment.endTime}`);
        if (end > start) {
            return (end.getTime() - start.getTime()) / (1000 * 60 * 60);
        }
    }
    // 3. Fallback to standard work hours based on the day of the week
    const assignmentDate = parseYYYYMMDD(assignment.date);
    const dayOfWeek = assignmentDate.getDay(); // Sunday = 0, Monday = 1, ...
    if (dayOfWeek >= 1 && dayOfWeek <= 4) return 8.5; // Mo-Do
    if (dayOfWeek === 5) return 6.0; // Fr
    
    return 8; // Default fallback for Saturday or if something is wrong
};


// --- UI COMPONENTS ---
export const ReportContainer: FC<{ title: string; onBack: () => void; children: React.ReactNode; noPadding?: boolean; }> = ({ title, onBack, children, noPadding }) => {
    const printRef = useRef<HTMLDivElement>(null);
    const [isDownloading, setIsDownloading] = useState(false);
    const handlePrint = () => window.print();

    const handleDownloadPdf = async () => {
        const reportElement = printRef.current;
        if (!reportElement) {
            console.error("Printable area not found.");
            return;
        }
        setIsDownloading(true);

        const scrollContainer = reportElement.closest('.overflow-y-auto') as HTMLElement | null;
        
        const originalStyles: { overflowY?: string; height?: string } = {};
        if (scrollContainer) {
            originalStyles.overflowY = scrollContainer.style.overflowY;
            originalStyles.height = scrollContainer.style.height;
            scrollContainer.style.overflowY = 'visible';
            scrollContainer.style.height = 'auto';
        }
        
        await new Promise(resolve => setTimeout(resolve, 50));

        try {
            const canvas = await html2canvas(reportElement, {
                scale: 2,
                useCORS: true,
                backgroundColor: 'white',
            });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });

            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            const canvasWidth = canvas.width;
            const canvasHeight = canvas.height;
            const ratio = canvasWidth / pdfWidth;
            const canvasHeightInPdf = canvasHeight / ratio;
            
            let position = 0;
            pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, canvasHeightInPdf);
            let heightLeft = canvasHeightInPdf - pdfHeight;
            
            while (heightLeft > 0) {
                position -= pdfHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, canvasHeightInPdf);
                heightLeft -= pdfHeight;
            }
            
            const fileName = `${title.replace(/[\s/]/g, '_')}_${new Date().toLocaleDateString('de-DE')}.pdf`;
            pdf.save(fileName);
        } catch (error) {
            console.error("Error generating PDF:", error);
            alert("Beim Erstellen des PDFs ist ein Fehler aufgetreten.");
        } finally {
            if (scrollContainer) {
                scrollContainer.style.overflowY = originalStyles.overflowY || '';
                scrollContainer.style.height = originalStyles.height || '';
            }
            setIsDownloading(false);
        }
    };

    return (
     <div className="animate-fade-in">
        <div className="flex justify-between items-center mb-6 no-print">
            <button onClick={onBack} className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-primary transition-colors">
                <ChevronLeftIcon className="w-5 h-5" />
                Zurück zur Berichtsauswahl
            </button>
            <div className="flex items-center gap-2">
                <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600/50">
                    <PrinterIcon className="w-4 h-4"/>
                    Drucken
                </button>
                <button onClick={handleDownloadPdf} disabled={isDownloading} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-wait">
                    <DownloadIcon className="w-4 h-4"/>
                    {isDownloading ? 'Lade...' : 'PDF'}
                </button>
            </div>
        </div>
        <div className={`${noPadding ? '' : 'p-6 sm:p-8'} bg-white dark:bg-slate-800 rounded-xl shadow-sm printable-area`} ref={printRef}>
            {children}
        </div>
    </div>
    );
};

const WeekPicker: FC<{ value: string, onChange: (date: string) => void }> = ({ value, onChange }) => {
    const date = parseYYYYMMDD(value);
    const changeWeek = (offset: number) => {
        const newDate = new Date(date);
        newDate.setDate(newDate.getDate() + offset * 7);
        onChange(formatDateToYYYYMMDD(newDate));
    };

    const getWeekRange = (d: Date) => {
        const startOfWeek = new Date(d);
        const day = startOfWeek.getDay();
        const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
        startOfWeek.setDate(diff);
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(endOfWeek.getDate() + 6);
        return `KW${getWeekNumber(d)}: ${formatDateForDisplay(formatDateToYYYYMMDD(startOfWeek))} - ${formatDateForDisplay(formatDateToYYYYMMDD(endOfWeek))}`;
    };

    const getWeekNumber = (d: Date): number => {
        const dateCopy = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
        dateCopy.setUTCDate(dateCopy.getUTCDate() + 4 - (dateCopy.getUTCDay() || 7));
        const yearStart = new Date(Date.UTC(dateCopy.getUTCFullYear(), 0, 1));
        return Math.ceil((((dateCopy.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    }
    
    return (
        <div className="flex items-center gap-2">
            <button onClick={() => changeWeek(-1)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"><ChevronLeftIcon /></button>
            <span className="font-semibold text-center w-64">{getWeekRange(date)}</span>
            <button onClick={() => changeWeek(1)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"><ChevronRightIcon /></button>
        </div>
    );
};

// --- REPORT IMPLEMENTATIONS ---
// ... (other report components remain unchanged) ...

const EmployeeWeeklyPlanView: FC<ReportsPageProps & { onBack: () => void }> = (props) => {
    const { employees, assignments, sites, specialEventTypes, onBack, vehicles, tools } = props;
    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(employees[0]?.id || '');
    const [weekStart, setWeekStart] = useState(() => {
        const today = new Date();
        const day = today.getDay();
        const diff = today.getDate() - day + (day === 0 ? -6 : 1);
        return formatDateToYYYYMMDD(new Date(today.setDate(diff)));
    });
    
    const weekDates = useMemo(() => {
        const start = parseYYYYMMDD(weekStart);
        return Array.from({ length: 7 }, (_, i) => {
            const date = new Date(start);
            date.setDate(date.getDate() + i);
            return date;
        });
    }, [weekStart]);

    const weeklyAssignments = useMemo(() => {
        const end = new Date(parseYYYYMMDD(weekStart));
        end.setDate(end.getDate() + 6);
        return generateAssignmentsInDateRange(assignments, weekStart, formatDateToYYYYMMDD(end))
            .filter(a => a.employeeId === selectedEmployeeId);
    }, [assignments, weekStart, selectedEmployeeId]);
    
    return (
        <ReportContainer title="Mein Wochenplan" onBack={onBack}>
            <div className="no-print mb-6 flex flex-col md:flex-row gap-4">
                 <div className="flex-1">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Mitarbeiter</label>
                    <select value={selectedEmployeeId} onChange={e => setSelectedEmployeeId(e.target.value)} className="w-full p-2.5 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600">
                        {employees.map(e => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
                    </select>
                </div>
                <div className="flex-1">
                     <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Woche auswählen</label>
                    <WeekPicker value={weekStart} onChange={setWeekStart} />
                </div>
            </div>
            <div className="print-only mb-4">
                 <p><span className="font-bold">Mitarbeiter:</span> {employees.find(e => e.id === selectedEmployeeId) ? `${employees.find(e => e.id === selectedEmployeeId)?.firstName} ${employees.find(e => e.id === selectedEmployeeId)?.lastName}`: ''}</p>
                 <p><span className="font-bold">Woche:</span> {formatDateForDisplay(weekStart)} - {formatDateForDisplay(weekDates[6] ? formatDateToYYYYMMDD(weekDates[6]) : weekStart)}</p>
            </div>
            <table className="w-full border-collapse">
                <thead>
                    <tr>
                        {weekDates.map(d => (
                            <th key={d.toISOString()} className="p-2 border dark:border-slate-700 text-left font-semibold">
                                {d.toLocaleDateString('de-DE', { weekday: 'short' })} {d.getDate()}.{d.getMonth()+1}.
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        {weekDates.map(date => {
                            const dateStr = formatDateToYYYYMMDD(date);
                            const assignment = weeklyAssignments.find(a => a.date === dateStr);
                            
                            if (!assignment) {
                                return <td key={date.toISOString()} className="p-2 border dark:border-slate-700 align-top h-24"></td>
                            }
                            
                            if (!assignment.type) {
                                 console.warn("Assignment found without a type:", assignment);
                                 return <td key={date.toISOString()} className="p-2 border dark:border-slate-700 align-top h-24 bg-red-100 text-xs text-red-700">Datenfehler!</td>
                            }

                            const site = assignment.siteId ? sites.find(s => s.id === assignment.siteId) : null;
                            const specialEvent = assignment.type !== 'assignment' ? specialEventTypes.find(se => se.id === assignment.type) : null;
                            const Icon = specialEvent ? SPECIAL_EVENT_ICONS[specialEvent.icon] : null;
                            const vehicle = vehicles.find(v => v.id === assignment.vehicleId);
                            const assignedTools = (assignment.toolIds || []).map(id => tools.find(t => t.id === id)).filter((t): t is Tool => !!t);

                            return (
                                <td key={date.toISOString()} className="p-2 border dark:border-slate-700 align-top h-24">
                                    <div className="p-2 rounded-md text-white text-sm" style={{backgroundColor: site?.color || specialEvent?.color || '#64748b'}}>
                                        <p className="font-bold flex items-center gap-1">
                                            {Icon && <Icon className="w-4 h-4 text-white" />}
                                            {site?.name || specialEvent?.name}
                                        </p>
                                        {site?.address && <p className="text-xs mt-1">{site.address}</p>}
                                        {assignment.note && <p className="text-xs italic mt-1">"{assignment.note}"</p>}
                                        {vehicle && <p className="text-xs mt-1 flex items-center gap-1 opacity-90"><TruckIcon className="w-3 h-3" /> {vehicle.name}</p>}
                                        {assignedTools.length > 0 && <p className="text-xs mt-1 flex items-center gap-1 opacity-90"><WrenchScrewdriverIcon className="w-3 h-3" /> {assignedTools.map(t => t.name).join(', ')}</p>}
                                    </div>
                                </td>
                            )
                        })}
                    </tr>
                </tbody>
            </table>
        </ReportContainer>
    );
};

const ProjectSummaryView: FC<ReportsPageProps & { onBack: () => void }> = (props) => {
    const { onBack, sites, assignments, employees, vehicles, tools } = props;
    const [selectedSiteId, setSelectedSiteId] = useState(sites[0]?.id || '');
    
    const site = useMemo(() => sites.find(s => s.id === selectedSiteId), [sites, selectedSiteId]);
    const canViewFinances = dataService.hasPermission('finances:view');

    const { assignedEmployees, totalHours, usedEquipment, actualMaterialCost } = useMemo(() => {
        if (!site) return { assignedEmployees: [], totalHours: 0, usedEquipment: { vehicles: [], tools: [] }, actualMaterialCost: 0 };
        const employeeIds = new Set<string>();
        const vehicleIds = new Set<string>();
        const toolIds = new Set<string>();
        
        const hours = calculateAutomaticProjectHours(site, assignments);
        
        assignments.filter(a => a.siteId === site.id).forEach(a => {
            employeeIds.add(a.employeeId);
            if(a.vehicleId) vehicleIds.add(a.vehicleId);
            if(a.toolIds) a.toolIds.forEach(toolId => toolIds.add(toolId));
        });
        
        return {
            assignedEmployees: Array.from(employeeIds).map(id => employees.find(e => e.id === id)).filter((e): e is Employee => !!e),
            totalHours: hours,
            usedEquipment: {
                vehicles: Array.from(vehicleIds).map(id => vehicles.find(v => v.id === id)).filter((v): v is Vehicle => !!v),
                tools: Array.from(toolIds).map(id => tools.find(t => t.id === id)).filter((t): t is Tool => !!t)
            },
            actualMaterialCost: (site.actualMaterialEntries || []).reduce((sum, entry) => sum + entry.cost, 0),
        };
    }, [site, assignments, employees, vehicles, tools]);

    if (!site) {
        return <p>Bitte wählen Sie ein Projekt aus.</p>;
    }

    return (
        <ReportContainer title="Projekt-Zusammenfassung" onBack={onBack}>
             <div className="no-print mb-6">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Projekt auswählen</label>
                <select value={selectedSiteId} onChange={e => setSelectedSiteId(e.target.value)} className="w-full p-2.5 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600">
                    {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
            </div>
             <div className="print-only mb-4">
                 <h2 className="text-xl font-bold">{site.name}</h2>
                 <p className="text-slate-600">{site.address}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                    <div>
                        <h3 className="font-semibold text-lg mb-2">Personal</h3>
                        <div className="flex flex-wrap gap-2">
                            {assignedEmployees.length > 0 ? assignedEmployees.map(e => <span key={e.id} className="bg-slate-200 dark:bg-slate-700 px-3 py-1 rounded-full text-sm">{e.firstName} {e.lastName}</span>) : <p className="text-slate-500 text-sm">Keine Mitarbeiter zugewiesen.</p>}
                        </div>
                    </div>
                     <div>
                        <h3 className="font-semibold text-lg mb-2">Eingesetzte Ausrüstung</h3>
                         <div className="space-y-2">
                            {usedEquipment.vehicles.length > 0 && <div><h4 className="font-medium text-slate-600 dark:text-slate-400">Fahrzeuge</h4><div className="flex flex-wrap gap-2 mt-1">{usedEquipment.vehicles.map(v => <span key={v.id} className="bg-slate-200 dark:bg-slate-700 px-3 py-1 rounded-full text-sm">{v.name}</span>)}</div></div>}
                             {usedEquipment.tools.length > 0 && <div><h4 className="font-medium text-slate-600 dark:text-slate-400">Werkzeuge</h4><div className="flex flex-wrap gap-2 mt-1">{usedEquipment.tools.map(t => <span key={t.id} className="bg-slate-200 dark:bg-slate-700 px-3 py-1 rounded-full text-sm">{t.name}</span>)}</div></div>}
                             {usedEquipment.vehicles.length === 0 && usedEquipment.tools.length === 0 && <p className="text-slate-500 text-sm">Keine Ausrüstung zugewiesen.</p>}
                        </div>
                    </div>
                </div>
                {canViewFinances && 
                    <div className="space-y-4 bg-slate-50 dark:bg-slate-700/50 p-4 rounded-lg">
                        <h3 className="font-semibold text-lg">Budget</h3>
                        <div>
                            <p className="font-medium">Stunden:</p>
                            <p><b>Geplant:</b> {site.budgetHours || 0}h</p>
                            <p><b>Erfasst:</b> {totalHours.toFixed(2)}h</p>
                        </div>
                        <div className="pt-4 border-t border-slate-200 dark:border-slate-600">
                             <p className="font-medium">Material:</p>
                             <p><b>Geplant:</b> {(site.budgetMaterialCost || 0).toFixed(2)}€</p>
                             <p><b>Ist-Kosten:</b> {(actualMaterialCost).toFixed(2)}€</p>
                        </div>
                    </div>
                }
            </div>
        </ReportContainer>
    );
};

const EquipmentUsageView: FC<ReportsPageProps & { onBack: () => void }> = ({ onBack, assignments, vehicles, tools, sites }) => {
     const [weekStart, setWeekStart] = useState(() => {
        const today = new Date();
        const day = today.getDay();
        const diff = today.getDate() - day + (day === 0 ? -6 : 1);
        return formatDateToYYYYMMDD(new Date(today.setDate(diff)));
    });
    
    const weekDates = useMemo(() => {
        const start = parseYYYYMMDD(weekStart);
        return Array.from({ length: 7 }, (_, i) => {
            const date = new Date(start);
            date.setDate(date.getDate() + i);
            return date;
        });
    }, [weekStart]);

    const equipmentData = useMemo(() => {
        const end = new Date(parseYYYYMMDD(weekStart));
        end.setDate(end.getDate() + 6);
        const assignmentsInRange = generateAssignmentsInDateRange(assignments, weekStart, formatDateToYYYYMMDD(end));
        const data = new Map<string, { name: string; type: 'vehicle' | 'tool'; usage: Map<string, string>}>();

        vehicles.forEach(v => data.set(v.id, { name: v.name, type: 'vehicle', usage: new Map() }));
        tools.forEach(t => data.set(t.id, { name: t.name, type: 'tool', usage: new Map() }));
        
        assignmentsInRange.forEach(a => {
            const dateStr = a.date;
            if (a.vehicleId) {
                data.get(a.vehicleId)?.usage.set(dateStr, a.siteId || 'Abwesend');
            }
            a.toolIds?.forEach(toolId => {
                 data.get(toolId)?.usage.set(dateStr, a.siteId || 'Abwesend');
            });
        });
        
        return data;
    }, [assignments, vehicles, tools, weekStart]);
    
    return (
        <ReportContainer title="Fahrzeug- & Werkzeugauslastung" onBack={onBack}>
             <div className="no-print mb-6">
                 <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Woche auswählen</label>
                <WeekPicker value={weekStart} onChange={setWeekStart} />
            </div>
            <table className="w-full border-collapse">
                 <thead>
                    <tr>
                        <th className="p-2 border dark:border-slate-700 text-left">Ausrüstung</th>
                        {weekDates.map(d => (
                            <th key={d.toISOString()} className="p-2 border dark:border-slate-700 text-center font-semibold">
                                {d.toLocaleDateString('de-DE', { weekday: 'short' })}<br/>{d.getDate()}.
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {Array.from(equipmentData.values()).map(item => (
                        <tr key={item.name}>
                            <td className="p-2 border dark:border-slate-700 font-semibold">{item.name}</td>
                            {weekDates.map(date => {
                                const usage = item.usage.get(formatDateToYYYYMMDD(date));
                                const site = sites.find(s => s.id === usage);
                                return (
                                    <td key={date.toISOString()} className="p-1 border dark:border-slate-700 text-center text-xs">
                                        {usage && (
                                            <div className="p-1 rounded" style={{backgroundColor: site?.color || '#64748b', color: 'white'}}>
                                                {site?.name || usage}
                                                {site?.address && <div className="text-[10px] opacity-80 truncate" title={site.address}>{site.address}</div>}
                                            </div>
                                        )}
                                    </td>
                                )
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </ReportContainer>
    );
};

const SicknessReportView: FC<ReportsPageProps & { onBack: () => void }> = ({ employees, assignments, specialEventTypes, onBack }) => {
    const [year, setYear] = useState(new Date().getFullYear());
    const [selectedEmployeeId, setSelectedEmployeeId] = useState('all');

    const reportData = useMemo(() => {
        const sicknessEventType = specialEventTypes.find(t => t.name.toLowerCase() === 'krank');
        if (!sicknessEventType) return [];

        const startDate = `${year}-01-01`;
        const endDate = `${year}-12-31`;

        const assignmentsForYear = generateAssignmentsInDateRange(assignments, startDate, endDate);

        if (selectedEmployeeId === 'all') {
            const sicknessDaysByEmployee = new Map<string, number>();
            assignmentsForYear.forEach(a => {
                if (a.type === sicknessEventType.id) {
                    const currentCount = sicknessDaysByEmployee.get(a.employeeId) || 0;
                    sicknessDaysByEmployee.set(a.employeeId, currentCount + 1);
                }
            });
            return employees.map(emp => ({
                employee: emp,
                days: sicknessDaysByEmployee.get(emp.id) || 0,
            })).sort((a,b) => b.days - a.days);
        } else {
            const sicknessDays = assignmentsForYear
                .filter(a => a.employeeId === selectedEmployeeId && a.type === sicknessEventType.id)
                .map(a => a.date)
                .sort();
            
            if (sicknessDays.length === 0) return [];
            
            const ranges: { startDate: string, endDate: string }[] = [];
            if (sicknessDays.length > 0) {
                let currentRange = { startDate: sicknessDays[0], endDate: sicknessDays[0] };
                for (let i = 1; i < sicknessDays.length; i++) {
                    const currentDate = parseYYYYMMDD(sicknessDays[i]);
                    const prevDate = parseYYYYMMDD(currentRange.endDate);
                    const diffTime = currentDate.getTime() - prevDate.getTime();
                    const diffDays = diffTime / (1000 * 60 * 60 * 24);

                    if (diffDays === 1) {
                        currentRange.endDate = sicknessDays[i];
                    } else {
                        ranges.push(currentRange);
                        currentRange = { startDate: sicknessDays[i], endDate: sicknessDays[i] };
                    }
                }
                ranges.push(currentRange);
            }
            return ranges;
        }
    }, [year, employees, assignments, specialEventTypes, selectedEmployeeId]);
    
    const totalSicknessDays = useMemo(() => {
        if (selectedEmployeeId === 'all') {
            return (reportData as { employee: Employee; days: number }[]).reduce((sum, item) => sum + item.days, 0);
        }
        return (reportData as { startDate: string, endDate: string }[]).reduce((acc, range) => {
            const start = parseYYYYMMDD(range.startDate);
            const end = parseYYYYMMDD(range.endDate);
            const diffTime = Math.abs(end.getTime() - start.getTime());
            return acc + Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
        }, 0);
    }, [reportData, selectedEmployeeId]);


    return (
        <ReportContainer title="Krankheitsübersicht" onBack={onBack}>
            <div className="no-print mb-6 flex items-center gap-4">
                <label className="text-sm font-medium">Jahr:</label>
                <input type="number" value={year} onChange={e => setYear(parseInt(e.target.value))} className="p-2 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600 w-24"/>
                <label className="text-sm font-medium">Mitarbeiter:</label>
                <select value={selectedEmployeeId} onChange={e => setSelectedEmployeeId(e.target.value)} className="p-2 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600">
                    <option value="all">Alle Mitarbeiter</option>
                    {employees.map(e => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
                </select>
            </div>
            <div className="print-only mb-4">
                <h2 className="text-xl font-bold">Krankheitsübersicht für das Jahr {year}</h2>
                {selectedEmployeeId !== 'all' && <p>Mitarbeiter: {employees.find(e => e.id === selectedEmployeeId)?.firstName} {employees.find(e => e.id === selectedEmployeeId)?.lastName}</p>}
            </div>
            
            {selectedEmployeeId === 'all' ? (
                <>
                    <div className="mb-4 p-4 bg-slate-100 dark:bg-slate-700 rounded-lg">
                        <p className="font-bold text-lg">Gesamte Krankheitstage: {totalSicknessDays}</p>
                    </div>
                    <table className="w-full border-collapse">
                        <thead>
                            <tr>
                                <th className="p-2 border dark:border-slate-700 text-left">Mitarbeiter</th>
                                <th className="p-2 border dark:border-slate-700 text-right">Krankheitstage</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(reportData as { employee: Employee; days: number }[]).map(({ employee, days }) => (
                                <tr key={employee.id} className="border-b dark:border-slate-700">
                                    <td className="p-2 border-x dark:border-slate-700">{employee.firstName} {employee.lastName}</td>
                                    <td className="p-2 border-x dark:border-slate-700 text-right font-semibold">{days}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            ) : (
                <>
                    <div className="mb-4 p-4 bg-slate-100 dark:bg-slate-700 rounded-lg">
                        <p className="font-bold text-lg">Gesamte Krankheitstage: {totalSicknessDays}</p>
                    </div>
                    <table className="w-full border-collapse">
                        <thead>
                            <tr>
                                <th className="p-2 border dark:border-slate-700 text-left">Von</th>
                                <th className="p-2 border dark:border-slate-700 text-left">Bis</th>
                                <th className="p-2 border dark:border-slate-700 text-right">Tage</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(reportData as { startDate: string, endDate: string }[]).map((range, index) => {
                                const start = parseYYYYMMDD(range.startDate);
                                const end = parseYYYYMMDD(range.endDate);
                                const diffTime = Math.abs(end.getTime() - start.getTime());
                                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                                return (
                                    <tr key={index} className="border-b dark:border-slate-700">
                                        <td className="p-2 border-x dark:border-slate-700">{formatDateForDisplay(range.startDate)}</td>
                                        <td className="p-2 border-x dark:border-slate-700">{formatDateForDisplay(range.endDate)}</td>
                                        <td className="p-2 border-x dark:border-slate-700 text-right font-semibold">{diffDays}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </>
            )}
        </ReportContainer>
    );
};

const EmployeeHoursReportView: FC<ReportsPageProps & { onBack: () => void }> = (props) => {
    const { onBack, employees, sites, assignments } = props;
    const today = new Date();
    const firstDayOfMonth = formatDateToYYYYMMDD(new Date(today.getFullYear(), today.getMonth(), 1));
    const lastDayOfMonth = formatDateToYYYYMMDD(new Date(today.getFullYear(), today.getMonth() + 1, 0));

    const [startDate, setStartDate] = useState(firstDayOfMonth);
    const [endDate, setEndDate] = useState(lastDayOfMonth);
    const [selectedEmployeeId, setSelectedEmployeeId] = useState('all');

    const reportData = useMemo(() => {
        const expandedAssignments = generateAssignmentsInDateRange(assignments, startDate, endDate);
        const employeeHours = new Map<string, { employeeName: string, totalHours: number, projectHours: Map<string, number> }>();
        
        employees.forEach(e => {
            if (selectedEmployeeId === 'all' || selectedEmployeeId === e.id) {
                employeeHours.set(e.id, {
                    employeeName: `${e.firstName} ${e.lastName}`,
                    totalHours: 0,
                    projectHours: new Map()
                });
            }
        });

        expandedAssignments.forEach(a => {
            if (a.type === 'assignment' && (selectedEmployeeId === 'all' || a.employeeId === selectedEmployeeId) && a.siteId) {
                const employeeData = employeeHours.get(a.employeeId);
                if (employeeData) {
                    const hours = getHoursFromAssignment(a);
                    employeeData.totalHours += hours;
                    const siteName = sites.find(s => s.id === a.siteId)?.name || 'Unbekanntes Projekt';
                    employeeData.projectHours.set(siteName, (employeeData.projectHours.get(siteName) || 0) + hours);
                }
            }
        });

        return Array.from(employeeHours.values()).filter(d => d.totalHours > 0).sort((a,b) => a.employeeName.localeCompare(b.employeeName));
    }, [startDate, endDate, selectedEmployeeId, employees, sites, assignments]);
    
    return (
        <ReportContainer title="Mitarbeiter-Stunden" onBack={onBack}>
            <div className="no-print mb-6 flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Zeitraum von</label>
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full p-2.5 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600" />
                </div>
                <div className="flex-1">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Zeitraum bis</label>
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full p-2.5 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600" />
                </div>
                <div className="flex-1">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Mitarbeiter</label>
                    <select value={selectedEmployeeId} onChange={e => setSelectedEmployeeId(e.target.value)} className="w-full p-2.5 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600">
                        <option value="all">Alle Mitarbeiter</option>
                        {employees.map(e => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
                    </select>
                </div>
            </div>

            {reportData.map(data => (
                <div key={data.employeeName} className="mb-8 break-inside-avoid">
                    <h3 className="text-xl font-bold mb-2">{data.employeeName}</h3>
                    <table className="w-full border-collapse">
                        <thead>
                            <tr className="bg-slate-100 dark:bg-slate-700">
                                <th className="p-2 border dark:border-slate-600 text-left">Projekt</th>
                                <th className="p-2 border dark:border-slate-600 text-right">Stunden</th>
                            </tr>
                        </thead>
                        <tbody>
                            {Array.from(data.projectHours.entries()).map(([projectName, hours]) => (
                                <tr key={projectName} className="border-b dark:border-slate-700">
                                    <td className="p-2 border-x dark:border-slate-600">{projectName}</td>
                                    <td className="p-2 border-x dark:border-slate-600 text-right">{hours.toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr className="font-bold bg-slate-200 dark:bg-slate-600">
                                <td className="p-2 border dark:border-slate-600 text-left">Gesamt</td>
                                <td className="p-2 border dark:border-slate-600 text-right">{data.totalHours.toFixed(2)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            ))}
             {reportData.length === 0 && <p className="text-center text-slate-500 italic py-8">Keine Daten für die ausgewählten Filter gefunden.</p>}
        </ReportContainer>
    );
};

const MaterialUsageReportView: FC<ReportsPageProps & { onBack: () => void }> = (props) => {
    const { onBack, sites, assignments, materials } = props;
    const today = new Date();
    const firstDayOfMonth = formatDateToYYYYMMDD(new Date(today.getFullYear(), today.getMonth(), 1));
    const lastDayOfMonth = formatDateToYYYYMMDD(new Date(today.getFullYear(), today.getMonth() + 1, 0));

    const [startDate, setStartDate] = useState(firstDayOfMonth);
    const [endDate, setEndDate] = useState(lastDayOfMonth);
    const [selectedSiteId, setSelectedSiteId] = useState('all');

    const reportData = useMemo(() => {
        const expandedAssignments = generateAssignmentsInDateRange(assignments, startDate, endDate);
        const materialUsage = new Map<string, { materialName: string, unit: string, totalQty: number, siteUsage: Map<string, number> }>();
        
        materials.forEach(m => {
            materialUsage.set(m.id, {
                materialName: m.name,
                unit: m.unit,
                totalQty: 0,
                siteUsage: new Map()
            });
        });

        expandedAssignments.forEach(a => {
            if (a.siteId && (selectedSiteId === 'all' || a.siteId === selectedSiteId) && a.materialsNeeded) {
                const siteName = sites.find(s => s.id === a.siteId)?.name || 'Unbekanntes Projekt';
                a.materialsNeeded.forEach(mat => {
                    const materialData = materialUsage.get(mat.materialId);
                    if (materialData) {
                        materialData.totalQty += mat.quantity;
                        materialData.siteUsage.set(siteName, (materialData.siteUsage.get(siteName) || 0) + mat.quantity);
                    }
                });
            }
        });

        return Array.from(materialUsage.values()).filter(d => d.totalQty > 0).sort((a,b) => a.materialName.localeCompare(b.materialName));
    }, [startDate, endDate, selectedSiteId, materials, sites, assignments]);
    
    return (
        <ReportContainer title="Materialverbrauch" onBack={onBack}>
            <div className="no-print mb-6 flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Zeitraum von</label>
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full p-2.5 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600" />
                </div>
                <div className="flex-1">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Zeitraum bis</label>
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full p-2.5 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600" />
                </div>
                <div className="flex-1">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Projekt</label>
                    <select value={selectedSiteId} onChange={e => setSelectedSiteId(e.target.value)} className="w-full p-2.5 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600">
                        <option value="all">Alle Projekte</option>
                        {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                </div>
            </div>
            
            <table className="w-full border-collapse">
                <thead>
                    <tr className="bg-slate-100 dark:bg-slate-700">
                        <th className="p-2 border dark:border-slate-600 text-left">Material</th>
                        <th className="p-2 border dark:border-slate-600 text-left">Projekt</th>
                        <th className="p-2 border dark:border-slate-600 text-right">Verbrauchte Menge</th>
                    </tr>
                </thead>
                <tbody>
                    {reportData.length === 0 && (
                        <tr>
                            <td colSpan={3} className="p-4 text-center text-slate-500">Kein Materialverbrauch in diesem Zeitraum/Projekt gefunden.</td>
                        </tr>
                    )}
                    {reportData.map(data => (
                        <React.Fragment key={data.materialName}>
                            {Array.from(data.siteUsage.entries()).map(([siteName, qty], index) => (
                                <tr key={`${data.materialName}-${siteName}`} className="border-b dark:border-slate-700">
                                    {index === 0 && (
                                        <td rowSpan={data.siteUsage.size} className="p-2 border-x dark:border-slate-600 font-bold align-top">{data.materialName}</td>
                                    )}
                                    <td className="p-2 border-x dark:border-slate-600">{siteName}</td>
                                    <td className="p-2 border-x dark:border-slate-600 text-right">{qty} {data.unit}</td>
                                </tr>
                            ))}
                            {data.siteUsage.size > 1 && (
                                <tr className="font-bold bg-slate-100 dark:bg-slate-700/50">
                                    <td colSpan={2} className="p-2 border dark:border-slate-600 text-left">Gesamt für {data.materialName}</td>
                                    <td className="p-2 border dark:border-slate-600 text-right">{data.totalQty} {data.unit}</td>
                                </tr>
                            )}
                        </React.Fragment>
                    ))}
                </tbody>
            </table>
        </ReportContainer>
    );
};

const YearlySummaryReportView: FC<ReportsPageProps & { onBack: () => void }> = (props) => {
    const { onBack, assignments, sites, employees, specialEventTypes } = props;
    const [year, setYear] = useState(new Date().getFullYear());

    const reportData = useMemo(() => {
        const startDate = `${year}-01-01`;
        const endDate = `${year}-12-31`;
        const expanded = generateAssignmentsInDateRange(assignments, startDate, endDate);
        
        const sicknessType = specialEventTypes.find(t => t.name.toLowerCase() === 'krank');
        const vacationType = specialEventTypes.find(t => t.name.toLowerCase() === 'urlaub');
        
        let totalHours = 0;
        let totalSicknessDays = 0;
        let totalVacationDays = 0;
        const activeProjects = new Set<string>();
        
        const monthlyData = Array.from({ length: 12 }, (_, i) => ({
            month: new Date(year, i).toLocaleString('de-DE', { month: 'long' }),
            hours: 0,
            projects: 0,
            sicknessDays: 0,
            vacationDays: 0,
        }));
        
        expanded.forEach(a => {
            const monthIndex = parseYYYYMMDD(a.date).getMonth();
            if (a.type === 'assignment' && a.siteId) {
                const hours = getHoursFromAssignment(a);
                totalHours += hours;
                monthlyData[monthIndex].hours += hours;
                activeProjects.add(a.siteId);
            } else if (sicknessType && a.type === sicknessType.id) {
                totalSicknessDays++;
                monthlyData[monthIndex].sicknessDays++;
            } else if (vacationType && a.type === vacationType.id) {
                totalVacationDays++;
                monthlyData[monthIndex].vacationDays++;
            }
        });

        // Count unique projects per month
        for (let i = 0; i < 12; i++) {
            const monthStart = `${year}-${(i + 1).toString().padStart(2, '0')}-01`;
            const monthEnd = formatDateToYYYYMMDD(new Date(year, i + 1, 0));
            const monthExpanded = generateAssignmentsInDateRange(assignments, monthStart, monthEnd);
            const monthProjects = new Set<string>();
            monthExpanded.forEach(a => { if (a.siteId) monthProjects.add(a.siteId) });
            monthlyData[i].projects = monthProjects.size;
        }

        return {
            totalHours,
            totalSicknessDays,
            totalVacationDays,
            totalProjects: activeProjects.size,
            monthlyData
        };

    }, [year, assignments, sites, employees, specialEventTypes]);
    
    return (
        <ReportContainer title={`Jahresübersicht ${year}`} onBack={onBack}>
             <div className="no-print mb-6 flex items-center gap-4">
                <label className="text-sm font-medium">Jahr auswählen:</label>
                <input type="number" value={year} onChange={e => setYear(parseInt(e.target.value))} className="p-2 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600 w-24"/>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="bg-slate-100 dark:bg-slate-700 p-4 rounded-lg text-center">
                    <p className="text-sm text-slate-500">Geleistete Stunden</p>
                    <p className="text-2xl font-bold">{reportData.totalHours.toFixed(1)}</p>
                </div>
                <div className="bg-slate-100 dark:bg-slate-700 p-4 rounded-lg text-center">
                    <p className="text-sm text-slate-500">Aktive Projekte</p>
                    <p className="text-2xl font-bold">{reportData.totalProjects}</p>
                </div>
                <div className="bg-slate-100 dark:bg-slate-700 p-4 rounded-lg text-center">
                    <p className="text-sm text-slate-500">Urlaubstage</p>
                    <p className="text-2xl font-bold">{reportData.totalVacationDays}</p>
                </div>
                <div className="bg-slate-100 dark:bg-slate-700 p-4 rounded-lg text-center">
                    <p className="text-sm text-slate-500">Krankheitstage</p>
                    <p className="text-2xl font-bold">{reportData.totalSicknessDays}</p>
                </div>
            </div>

            <table className="w-full border-collapse">
                <thead>
                    <tr className="bg-slate-100 dark:bg-slate-700">
                        <th className="p-2 border dark:border-slate-600 text-left">Monat</th>
                        <th className="p-2 border dark:border-slate-600 text-right">Stunden</th>
                        <th className="p-2 border dark:border-slate-600 text-right">Projekte</th>
                        <th className="p-2 border dark:border-slate-600 text-right">Urlaubstage</th>
                        <th className="p-2 border dark:border-slate-600 text-right">Krankheitstage</th>
                    </tr>
                </thead>
                 <tbody>
                    {reportData.monthlyData.map(month => (
                        <tr key={month.month} className="border-b dark:border-slate-700">
                            <td className="p-2 border-x dark:border-slate-600 font-semibold">{month.month}</td>
                            <td className="p-2 border-x dark:border-slate-600 text-right">{month.hours.toFixed(1)}</td>
                            <td className="p-2 border-x dark:border-slate-600 text-right">{month.projects}</td>
                            <td className="p-2 border-x dark:border-slate-600 text-right">{month.vacationDays}</td>
                            <td className="p-2 border-x dark:border-slate-600 text-right">{month.sicknessDays}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </ReportContainer>
    );
};


// FIX: Define ReportCard component
const ReportCard: FC<{
    icon: React.ReactNode;
    title: string;
    description: string;
    onClick: () => void;
}> = ({ icon, title, description, onClick }) => (
    <button
        onClick={onClick}
        className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm hover:shadow-lg hover:ring-2 hover:ring-primary-300 dark:hover:ring-primary-700 transition-all text-left flex flex-col items-start h-full"
    >
        <div className="mb-4">{icon}</div>
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{title}</h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 flex-grow">{description}</p>
    </button>
);


// --- MAIN PAGE COMPONENT ---
const ReportsPage: FC<ReportsPageProps> = (props) => {
    const [activeReport, setActiveReport] = useState<ReportId | null>(null);

    const reportOptions = [
        { id: 'custom_report', title: 'Flexibler Bericht-Generator', description: 'Erstellen Sie benutzerdefinierte Berichte mit Filtern für Zeit, Mitarbeiter und Projekte.', icon: <ClipboardDocumentCheckIcon className="w-6 h-6 text-primary"/> },
        { id: 'yearly_summary', title: 'Jahresübersicht', description: 'Eine Zusammenfassung der wichtigsten Kennzahlen für ein ausgewähltes Jahr.', icon: <CalendarDaysIcon className="w-6 h-6 text-primary"/>, permission: 'reports:view' },
        { id: 'daily_wage_report', title: 'Tagelohnnachweis', description: 'Ausfüllbarer Nachweis für tägliche Lohnarbeiten, Material- und Maschinenverbrauch.', icon: <PencilSwooshIcon className="w-6 h-6 text-primary"/> },
        { id: 'email_sender', title: 'Wochenpläne per E-Mail versenden', description: 'Wochenpläne erstellen und per E-Mail an ausgewählte Mitarbeiter versenden.', icon: <PaperAirplaneIcon className="w-6 h-6 text-primary"/> },
        { id: 'sickness_report', title: 'Krankheitsübersicht', description: 'Jahresübersicht der Krankheitstage pro Mitarbeiter.', icon: <HeartIcon className="w-6 h-6 text-primary"/>, permission: 'employees:read' },
        { id: 'employee_list', title: 'Mitarbeiterliste', description: 'Eine druckbare Liste aller Mitarbeiter mit Kontaktdaten, Geburtstagen und Qualifikationen.', icon: <UsersIcon className="w-6 h-6 text-primary"/>, permission: 'employees:read' },
        { id: 'employee_weekly_plan', title: 'Mein Wochenplan (Druckansicht)', description: 'Ein persönlicher, druckbarer Plan für einen Mitarbeiter für eine bestimmte Woche.', icon: <UserCircleIcon className="w-6 h-6 text-primary"/> },
        { id: 'project_summary', title: 'Projekt-Zusammenfassung', description: 'Alle wichtigen Details zu einem Projekt auf einen Blick: Personal, Budget, Materialien.', icon: <BriefcaseIcon className="w-6 h-6 text-primary"/> },
        { id: 'equipment_usage', title: 'Fahrzeug-/Werkzeugauslastung', description: 'Zeigt, welches Fahrzeug oder Werkzeug in einer Woche welchem Projekt zugewiesen ist.', icon: <TruckIcon className="w-6 h-6 text-primary"/> },
        { id: 'employee_hours', title: 'Mitarbeiter-Stunden', description: 'Eine detaillierte Aufschlüsselung der Arbeitsstunden pro Mitarbeiter und Projekt.', icon: <ChartBarIcon className="w-6 h-6 text-primary"/>, permission: 'finances:view' },
        { id: 'material_usage', title: 'Materialverbrauch', description: 'Zeigt den Verbrauch von Materialien, aufgeschlüsselt nach Projekten.', icon: <CubeIcon className="w-6 h-6 text-primary"/> },
    ].filter(opt => !opt.permission || dataService.hasPermission(opt.permission as any));

    const renderActiveReport = () => {
        const commonProps = { ...props, onBack: () => setActiveReport(null) };
        switch (activeReport) {
            case 'custom_report': return <ReportGenerator {...commonProps} />;
            case 'daily_wage_report': return <DailyWageReport {...commonProps} />;
            case 'email_sender': return <EmailPlanView {...commonProps} />;
            case 'sickness_report': return <SicknessReportView {...commonProps} />;
            case 'employee_list': return <EmployeeListView employees={props.employees} employeeGroups={props.employeeGroups} onBack={() => setActiveReport(null)} companyData={props.companyData} />;
            case 'employee_weekly_plan': return <EmployeeWeeklyPlanView {...commonProps} />;
            case 'project_summary': return <ProjectSummaryView {...commonProps} />;
            case 'equipment_usage': return <EquipmentUsageView {...commonProps} />;
            case 'employee_hours': return <EmployeeHoursReportView {...commonProps} />;
            case 'material_usage': return <MaterialUsageReportView {...commonProps} />;
            case 'yearly_summary': return <YearlySummaryReportView {...commonProps} />;
            default: return (
                <ReportContainer title="Bericht nicht gefunden" onBack={() => setActiveReport(null)}>
                    <div>Dieser Bericht konnte nicht geladen werden.</div>
                </ReportContainer>
            );
        }
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 h-full overflow-y-auto bg-slate-50 dark:bg-slate-950">
            {activeReport ? (
                renderActiveReport()
            ) : (
                <>
                    <header className="mb-8">
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Berichte & Auswertungen</h2>
                        <p className="mt-1 text-md text-slate-600 dark:text-slate-400">Wählen Sie einen Berichtstyp aus, um zu beginnen.</p>
                    </header>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {reportOptions.map(opt => (
                            <ReportCard
                                key={opt.id}
                                icon={opt.icon}
                                title={opt.title}
                                description={opt.description}
                                onClick={() => setActiveReport(opt.id as ReportId)}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

export default ReportsPage;