
import React, { useState, useMemo, FC, useEffect } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, PaperAirplaneIcon, UserCircleIcon, InformationCircleIcon, CheckCircleIcon, XCircleIcon, ExclamationCircleIcon } from './icons';
import type { Employee, Site, Assignment, SpecialEventTypeDefinition, CompanyData, Vehicle, Tool } from '../types';
import { ManagementCard } from './ManagementComponents';
import { dataService } from '../data/service';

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

const getWeekNumber = (d: Date): number => {
    const dateCopy = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    dateCopy.setUTCDate(dateCopy.getUTCDate() + 4 - (dateCopy.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(dateCopy.getUTCFullYear(), 0, 1));
    return Math.ceil((((dateCopy.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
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
};

// --- COMPONENT PROPS ---
interface EmailPlanViewProps {
    employees: Employee[];
    sites: Site[];
    assignments: Assignment[];
    specialEventTypes: SpecialEventTypeDefinition[];
    companyData: CompanyData;
    vehicles: Vehicle[];
    tools: Tool[];
    onBack: () => void;
}

type SendingStatus = 'idle' | 'sending' | 'sent' | 'error';

const extractPLZ = (address?: string): string | null => {
    if (!address) return null;
    const match = address.match(/\b(\d{5})\b/);
    return match ? match[1] : null;
};


// --- MAIN COMPONENT ---
const EmailPlanView: React.FC<EmailPlanViewProps> = ({ employees, sites, assignments, specialEventTypes, companyData, vehicles, tools, onBack }) => {
    const [weekStart, setWeekStart] = useState(() => {
        const today = new Date();
        const day = today.getDay();
        const diff = today.getDate() - day + (day === 0 ? -6 : 1);
        return formatDateToYYYYMMDD(new Date(today.setDate(diff)));
    });

    const getInitialSelectedIds = () => {
        const employeeMap = new Map<string, boolean>();
        employees.forEach(e => {
            if (e.email) {
                employeeMap.set(e.id, true);
            }
        });
        return employeeMap;
    };

    const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<Map<string, boolean>>(getInitialSelectedIds());
    const weekNumber = useMemo(() => getWeekNumber(parseYYYYMMDD(weekStart)), [weekStart]);
    const [subject, setSubject] = useState(`Ihr Wochenplan für KW ${weekNumber}`);
    const [body, setBody] = useState(`Hallo,\n\nanbei Ihr persönlicher Plan für die kommende Woche.\n\nViele Grüße,\n${companyData.name || 'Das Büro'}`);
    
    const [sendingStatus, setSendingStatus] = useState<Record<string, SendingStatus>>({});
    const [lastError, setLastError] = useState<Record<string, string | null>>({});
    const [isSendingAll, setIsSendingAll] = useState(false);

    useEffect(() => {
        setSubject(`Ihr Wochenplan für KW ${weekNumber}`);
    }, [weekNumber]);
    
    const handleEmployeeSelect = (id: string, isSelected: boolean) => {
        setSelectedEmployeeIds(prev => new Map(prev).set(id, isSelected));
    };

    const handleSelectAll = (select: boolean) => {
        const newMap = new Map<string, boolean>();
        employees.forEach(e => {
            if (e.email) {
                newMap.set(e.id, select);
            }
        });
        setSelectedEmployeeIds(newMap);
    };

    const generatePlanForEmployeeHTML = (employee: Employee): string => {
        const start = parseYYYYMMDD(weekStart);
        const end = new Date(start);
        end.setDate(end.getDate() + 6);
        const assignmentsInRange = generateAssignmentsInDateRange(assignments, weekStart, formatDateToYYYYMMDD(end));
    
        const employeeAssignments = assignmentsInRange.filter(a => a.employeeId === employee.id);
        const uniqueSiteIds = [...new Set(employeeAssignments.filter(a => a.type === 'assignment' && a.siteId).map(a => a.siteId!))];
    
        let planHTML = `<div style="font-family: Arial, sans-serif; font-size: 14px; color: #333; line-height: 1.6;">`;
    
        for (let i = 0; i < 5; i++) { // Monday to Friday
            const day = new Date(start);
            day.setDate(day.getDate() + i);
            const dateStr = formatDateToYYYYMMDD(day);
            const dayAssignments = employeeAssignments.filter(a => a.date === dateStr);
            
            const dayLabel = day.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit' });
            planHTML += `<h3 style="margin-top: 20px; margin-bottom: 5px; color: #0ea5e9;">${dayLabel}</h3>`;
    
            if (dayAssignments.length === 0) {
                planHTML += `<p style="margin: 0 0 0 15px;">- Kein Einsatz geplant</p>`;
            } else {
                planHTML += `<ul style="margin: 0; padding-left: 20px;">`;
                dayAssignments.forEach(a => {
                    if (a.type === 'assignment') {
                        const site = sites.find(s => s.id === a.siteId);
                        let assignmentText = `<li><strong>Projekt: ${site?.name || 'Unbekanntes Projekt'}</strong>`;
                        if (a.startTime) {
                            assignmentText += ` (ab ${a.startTime} Uhr)`;
                        }
                        planHTML += `${assignmentText}</li>`;
                    } else {
                        const eventType = specialEventTypes.find(se => se.id === a.type);
                        planHTML += `<li>${eventType?.name || 'Sondertermin'}</li>`;
                    }
                });
                planHTML += `</ul>`;
            }
        }
    
        if (uniqueSiteIds.length > 0) {
            planHTML += `<hr style="margin-top: 25px; margin-bottom: 20px; border: none; border-top: 1px solid #eee;">`;
            planHTML += `<h2 style="color: #333; font-size: 18px;">Projektdetails:</h2>`;
            uniqueSiteIds.forEach(siteId => {
                const site = sites.find(s => s.id === siteId);
                if (site) {
                    const plz = site.address ? site.address.match(/\b(\d{5})\b/)?.[1] : null;
                    planHTML += `<div style="margin-bottom: 15px; padding-left: 10px; border-left: 3px solid ${site.color || '#ccc'};">`;
                    planHTML += `<h4 style="margin: 0 0 5px 0;">Projekt: ${site.name}${plz ? ` (${plz})` : ''}</h4>`;
                    
                    if (site.address) {
                        planHTML += `<p style="margin: 2px 0;"><strong style="color: #0284c7;">Adresse:</strong> ${site.address}</p>`;
                    }
                    if (site.customerContactName) {
                        planHTML += `<p style="margin: 2px 0;"><strong style="color: #0284c7;">Ansprechpartner:</strong> ${site.customerContactName}${site.customerContactPhone ? ` (${site.customerContactPhone})` : ''}</p>`;
                    }
                    if (site.safeCode) {
                        planHTML += `<p style="margin: 2px 0;"><strong style="color: #0284c7;">Schlüsselcode:</strong> ${site.safeCode}</p>`;
                    }
                    if (site.paintTones) {
                        planHTML += `<p style="margin: 2px 0;"><strong style="color: #0284c7;">Farbtöne:</strong> ${site.paintTones}</p>`;
                    }
    
                    planHTML += `</div>`;
                }
            });
        }
        
        planHTML += `</div>`;
        return planHTML;
    };
    
    const selectedEmployees = useMemo(() => employees.filter(e => selectedEmployeeIds.get(e.id)), [employees, selectedEmployeeIds]);

    const handleSendEmail = async (employee: Employee) => {
        if (!employee.email) return;

        setSendingStatus(prev => ({ ...prev, [employee.id]: 'sending' }));
        setLastError(prev => ({ ...prev, [employee.id]: null }));

        const planHtml = generatePlanForEmployeeHTML(employee);
        const introHtml = body.replace(/\n/g, '<br/>');
        const fullBody = `<div style="font-family: Arial, sans-serif; font-size: 14px; color: #333; line-height: 1.6;">${introHtml}</div><hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">${planHtml}`;
        const result = await dataService.sendSinglePlan(employee.id, subject, fullBody);

        if (result.success) {
            setSendingStatus(prev => ({ ...prev, [employee.id]: 'sent' }));
            setTimeout(() => setSendingStatus(prev => ({ ...prev, [employee.id]: 'idle' })), 3000);
        } else {
            setSendingStatus(prev => ({ ...prev, [employee.id]: 'error' }));
            setLastError(prev => ({ ...prev, [employee.id]: result.error || 'Unbekannter Fehler' }));
        }
    };

    const handleSendAll = async () => {
        if (selectedEmployees.length === 0) return;
        setIsSendingAll(true);
        setLastError({});

        // Send emails sequentially to avoid hitting API rate limits.
        for (const employee of selectedEmployees) {
            setSendingStatus(prev => ({ ...prev, [employee.id]: 'sending' }));

            const planHtml = generatePlanForEmployeeHTML(employee);
            const introHtml = body.replace(/\n/g, '<br/>');
            const fullBody = `<div style="font-family: Arial, sans-serif; font-size: 14px; color: #333; line-height: 1.6;">${introHtml}</div><hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">${planHtml}`;
            
            const result = await dataService.sendSinglePlan(employee.id, subject, fullBody);
            
            if (result.success) {
                setSendingStatus(prev => ({ ...prev, [employee.id]: 'sent' }));
            } else {
                setSendingStatus(prev => ({ ...prev, [employee.id]: 'error' }));
                setLastError(prev => ({ ...prev, [employee.id]: result.error || 'Fehler' }));
            }
        }

        setIsSendingAll(false);
        // Reset 'sent' status after a delay to allow sending again.
        setTimeout(() => {
             setSendingStatus(prev => {
                const nextState = {...prev};
                Object.keys(nextState).forEach(key => {
                    if (nextState[key] === 'sent') nextState[key] = 'idle';
                });
                return nextState;
            });
        }, 5000);
    };
    
    const SendButtonContent: FC<{ status: SendingStatus }> = ({ status }) => {
        switch (status) {
            case 'sending': return <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>;
            case 'sent': return <CheckCircleIcon className="w-5 h-5 text-green-500" />;
            case 'error': return <ExclamationCircleIcon className="w-5 h-5 text-red-500" />;
            default: return <><PaperAirplaneIcon className="w-4 h-4" /><span className="hidden sm:inline">Senden</span></>;
        }
    };

    return (
        <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-6">
                <button onClick={onBack} className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-primary transition-colors">
                    <ChevronLeftIcon className="w-5 h-5" />
                    Zurück zur Berichtsauswahl
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left side: Configuration */}
                <div className="space-y-6">
                    <ManagementCard title="1. E-Mail Inhalt &amp; Empfänger" icon={<PaperAirplaneIcon className="w-5 h-5" />}>
                         <div className="space-y-4">
                            <div>
                                <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Woche für den Plan</label>
                                <div className="flex items-center gap-2">
                                    <button onClick={() => setWeekStart(formatDateToYYYYMMDD(new Date(parseYYYYMMDD(weekStart).setDate(parseYYYYMMDD(weekStart).getDate() - 7))))} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"><ChevronLeftIcon /></button>
                                    <span className="font-semibold text-center flex-grow">KW {weekNumber}</span>
                                    <button onClick={() => setWeekStart(formatDateToYYYYMMDD(new Date(parseYYYYMMDD(weekStart).setDate(parseYYYYMMDD(weekStart).getDate() + 7))))} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"><ChevronRightIcon /></button>
                                </div>
                            </div>
                             <div>
                                <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Mitarbeiter auswählen</label>
                                <div className="flex gap-2 mb-2">
                                    <button onClick={() => handleSelectAll(true)} className="text-xs px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300">Alle auswählen</button>
                                    <button onClick={() => handleSelectAll(false)} className="text-xs px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300">Alle abwählen</button>
                                </div>
                                <div className="max-h-60 overflow-y-auto border dark:border-slate-700 rounded-lg p-2 space-y-1">
                                    {employees.map(emp => (
                                        <label key={emp.id} className={`flex items-center gap-3 p-2 rounded-md ${!emp.email ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}>
                                            <input
                                                type="checkbox"
                                                checked={!!selectedEmployeeIds.get(emp.id)}
                                                onChange={e => handleEmployeeSelect(emp.id, e.target.checked)}
                                                disabled={!emp.email}
                                                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                                            />
                                            <div className="flex-grow">
                                                <p className="font-medium text-sm">{emp.firstName} {emp.lastName}</p>
                                                <p className="text-xs text-slate-500">{emp.email || 'Keine E-Mail-Adresse'}</p>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                            </div>
                             <div>
                                <label htmlFor="subject" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Betreff</label>
                                <input id="subject" type="text" value={subject} onChange={e => setSubject(e.target.value)} className="w-full p-2 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600" />
                            </div>
                             <div>
                                <label htmlFor="body" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Einleitungstext</label>
                                <textarea id="body" value={body} onChange={e => setBody(e.target.value)} rows={5} className="w-full p-2 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600" />
                            </div>
                        </div>
                    </ManagementCard>
                    <div className="p-4 bg-sky-50 dark:bg-sky-900/30 rounded-lg text-sky-800 dark:text-sky-200 text-sm flex gap-3">
                        <InformationCircleIcon className="w-5 h-5 flex-shrink-0 mt-0.5 text-sky-500" />
                        <div>
                            Die Einstellungen für den <b className="font-semibold">automatischen E-Mail-Versand</b> finden Sie jetzt zentral auf der <b className="font-semibold">Verwaltungsseite</b>.
                        </div>
                    </div>
                </div>
                {/* Right side: Preview and send */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm flex flex-col">
                    <h3 className="text-lg font-bold mb-4">2. E-Mails versenden</h3>
                     <div className="mb-4">
                        <button
                            onClick={handleSendAll}
                            disabled={selectedEmployees.length === 0 || isSendingAll}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <PaperAirplaneIcon className="w-5 h-5" />
                            {isSendingAll ? `Sende ${selectedEmployees.length} E-Mails...` : `Alle ${selectedEmployees.length} ausgewählten Pläne senden`}
                        </button>
                    </div>

                    <div className="border-t border-slate-200 dark:border-slate-700 my-4"></div>

                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">Einzelversand &amp; Status</p>

                    <div className="flex-grow space-y-3 max-h-[45vh] overflow-y-auto pr-2 -mr-2">
                        {employees.filter(e => e.email).length > 0 ? (
                            employees.filter(e => e.email).map(emp => {
                                const status = sendingStatus[emp.id] || 'idle';
                                const error = lastError[emp.id];
                                const isSelected = selectedEmployeeIds.get(emp.id);
                                if (!isSelected) return null;

                                return (
                                <div key={emp.id} className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center">
                                                <UserCircleIcon className="w-5 h-5 text-slate-500" />
                                            </div>
                                            <div>
                                                <p className="font-semibold text-slate-800 dark:text-slate-100">{emp.firstName} {emp.lastName}</p>
                                                <p className="text-sm text-slate-500">{emp.email}</p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => handleSendEmail(emp)}
                                            disabled={status === 'sending' || status === 'sent' || isSendingAll}
                                            className="flex items-center justify-center w-28 px-3 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                            title={`E-Mail an ${emp.firstName} ${emp.lastName} senden`}
                                        >
                                            <SendButtonContent status={status} />
                                        </button>
                                    </div>
                                    {error && status === 'error' && (
                                        <div className="mt-2 ml-11 p-3 bg-red-100 dark:bg-red-900/50 rounded-md border border-red-200 dark:border-red-700/50">
                                            <p className="text-xs text-red-700 dark:text-red-300 font-semibold mb-1">Fehler:</p>
                                            <div className="text-xs text-red-600 dark:text-red-400 whitespace-pre-wrap font-mono">{error}</div>
                                        </div>
                                    )}
                                </div>
                                );
                            })
                        ) : (
                            <p className="text-center text-slate-500 italic py-8">Keine Mitarbeiter mit E-Mail-Adressen vorhanden.</p>
                        )}
                         {selectedEmployees.length === 0 && <p className="text-center text-slate-500 italic py-8">Keine Mitarbeiter zum Senden ausgewählt.</p>}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EmailPlanView;
