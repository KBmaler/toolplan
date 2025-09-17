import React, { useMemo } from 'react';
import type { Assignment, Employee, Site, Vehicle, Tool, CompanyData } from '../types';
import { TruckIcon, WrenchScrewdriverIcon, UserCircleIcon } from './icons';
import { getHolidays } from '../data/holidays';

const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const getWeekNumber = (d: Date): number => {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return weekNo;
}

interface ResourceBoardProps {
  sites: Site[];
  employees: Employee[];
  assignments: (Assignment & { originalId?: string; isRecurringInstance?: boolean; date?: string })[]; // expanded assignments
  dates: Date[];
  vehicles: Vehicle[];
  tools: Tool[];
  companyData: CompanyData;
  viewMode: 'week' | 'month';
  isMobileView?: boolean;
  onEditAssignment: (assignmentId: string, dateString?: string) => void;
}

const isVehicle = (item: any): item is Vehicle => 'licensePlate' in item;

const MobileResourceBoard: React.FC<ResourceBoardProps> = (props) => {
    const { sites, employees, assignments, dates, vehicles, tools, companyData, onEditAssignment } = props;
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

    return (
        <div className="p-2 space-y-3 h-full overflow-y-auto">
            {dates.map(date => {
                const dateString = formatDateToYYYYMMDD(date);
                const isToday = dateString === todayStr;
                const holidayName = holidays.get(dateString);
                const assignmentsOnThisDay = assignments.filter(a =>
                    a.type === 'assignment' && dateString >= a.startDate && dateString <= a.endDate && !(a.exceptionDates || []).includes(dateString)
                );
                
                const usedVehicles = vehicles.map(vehicle => {
                    const assignment = assignmentsOnThisDay.find(a => {
                        if (a.vehicleId === vehicle.id) return true; // Explicit
                        if (!a.vehicleId) { // Implicit
                            const employee = employees.find(e => e.id === a.employeeId);
                            return employee?.vehicleId === vehicle.id;
                        }
                        return false;
                    });
                    return assignment ? { resource: vehicle, assignment } : null;
                }).filter((item): item is NonNullable<typeof item> => item !== null);

                const usedTools = tools.map(tool => {
                    const assignment = assignmentsOnThisDay.find(a => (a.toolIds || []).includes(tool.id));
                    return assignment ? { resource: tool, assignment } : null;
                }).filter((item): item is NonNullable<typeof item> => item !== null);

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
                            {(usedTools.length === 0 && usedVehicles.length === 0 && !holidayName) && <p className="text-center text-slate-400 py-4">Keine Ressourcen im Einsatz</p>}

                            {usedVehicles.length > 0 && (
                                <div>
                                    <h4 className="font-semibold text-slate-600 dark:text-slate-300 mb-2 flex items-center gap-2"><TruckIcon className="w-5 h-5" /> Fahrzeuge</h4>
                                    <div className="space-y-2">
                                        {usedVehicles.map(({ resource, assignment }) => {
                                            const site = sites.find(s => s.id === assignment.siteId);
                                            const employee = employees.find(e => e.id === assignment.employeeId);
                                            return (
                                                <div key={resource.id} onClick={() => onEditAssignment(assignment.originalId || assignment.id, dateString)} className="bg-white dark:bg-slate-700 p-2 rounded-md shadow-sm cursor-pointer">
                                                    <p className="font-medium text-sm">{resource.name} ({resource.licensePlate})</p>
                                                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                        {site && <p>Projekt: {site.name}</p>}
                                                        {employee && <p>Mitarbeiter: {employee.firstName} {employee.lastName}</p>}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {usedTools.length > 0 && (
                                <div>
                                    <h4 className="font-semibold text-slate-600 dark:text-slate-300 mb-2 flex items-center gap-2"><WrenchScrewdriverIcon className="w-5 h-5" /> Maschinen & Werkzeuge</h4>
                                     <div className="space-y-2">
                                        {usedTools.map(({ resource, assignment }) => {
                                            const site = sites.find(s => s.id === assignment.siteId);
                                            const employee = employees.find(e => e.id === assignment.employeeId);
                                            return (
                                                <div key={resource.id} onClick={() => onEditAssignment(assignment.originalId || assignment.id, dateString)} className="bg-white dark:bg-slate-700 p-2 rounded-md shadow-sm cursor-pointer">
                                                    <p className="font-medium text-sm">{resource.name}</p>
                                                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                        {site && <p>Projekt: {site.name}</p>}
                                                        {employee && <p>Mitarbeiter: {employee.firstName} {employee.lastName}</p>}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};


const ResourceBoard: React.FC<ResourceBoardProps> = (props) => {
    const { isMobileView, sites, employees, assignments, dates, vehicles, tools, companyData, viewMode, onEditAssignment } = props;
    const todayStr = useMemo(() => formatDateToYYYYMMDD(new Date()), []);
    
    if (isMobileView) {
        return <MobileResourceBoard {...props} />;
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

    const resources = useMemo(() => {
        const allResources: ((Vehicle | Tool) | { id: string, name: string, isGroup: true })[] = [];
        if (vehicles.length > 0) {
            allResources.push({ id: 'group-vehicles', name: 'Fahrzeuge', isGroup: true });
            allResources.push(...vehicles.sort((a,b) => a.name.localeCompare(b.name)));
        }
        if (tools.length > 0) {
            allResources.push({ id: 'group-tools', name: 'Maschinen & Werkzeuge', isGroup: true });
            allResources.push(...tools.sort((a,b) => a.name.localeCompare(b.name)));
        }
        return allResources;
    }, [vehicles, tools]);
    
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
           group.range = `${firstDate.getDate()}. ${firstDate.toLocaleString('de-DE', { month: 'short' })} - ${lastDate.getDate()}. ${lastDate.toLocaleString('de-DE', { month: 'short' })}`;
        });
        return groups;
    }, [dates]);

    return (
        <div id="planning-board-wrapper" className="h-full overflow-auto bg-white dark:bg-slate-900 shadow-sm rounded-xl">
          <table className="w-full border-collapse table-fixed min-w-[900px]">
            <thead className="sticky top-0 bg-white/70 dark:bg-slate-900/70 backdrop-blur-sm z-30">
              <tr>
                <th className="sticky left-0 bg-white dark:bg-slate-900 p-2 font-semibold text-left border-b-2 border-slate-200 dark:border-slate-800 w-48 md:w-56 z-20 align-bottom" rowSpan={2}>
                    <span className="ml-1 text-sm">Ressource</span>
                </th>
                {dateGroups.map(group => (
                    <th key={group.weekNumber} colSpan={group.dates.length} className="font-semibold text-center border-b border-l border-slate-200 dark:border-slate-800 py-2">
                        <div className="text-base text-primary-600 dark:text-primary-400">KW{group.weekNumber}</div>
                        <div className="text-xs font-normal text-slate-500 dark:text-slate-400">{group.range}</div>
                    </th>
                ))}
              </tr>
              <tr>
                {dates.map(date => {
                    const dateStr = formatDateToYYYYMMDD(date);
                    const isToday = dateStr === todayStr;
                    const isWeekSeparator = viewMode === 'month' && date.getDay() === 5;
                    const holidayName = holidays.get(dateStr);
                    return (
                        <th key={date.toString()} className={`font-normal text-center border-l border-slate-200 dark:border-slate-800 py-1.5 align-top ${isWeekSeparator ? 'border-r-2 border-r-slate-300 dark:border-r-slate-700' : ''} ${holidayName ? 'bg-sky-50 dark:bg-sky-900/40' : ''}`}>
                            <div className={`text-xs capitalize ${isToday ? 'text-primary font-semibold' : 'text-slate-500 dark:text-slate-400'}`}>
                                {date.toLocaleString('de-DE', { weekday: 'short' }).replace('.', '')}
                            </div>
                            <div className={`text-base w-7 h-7 flex items-center justify-center rounded-full mx-auto mt-0.5 ${isToday ? 'bg-primary text-white font-bold' : 'text-slate-700 dark:text-slate-200 font-medium'}`}>
                                {date.getDate()}
                            </div>
                            {holidayName && <div className="text-[10px] text-sky-600 dark:text-sky-400 font-semibold mt-0.5 truncate px-1" title={holidayName}>{holidayName}</div>}
                        </th>
                    )
                })}
              </tr>
            </thead>
            <tbody>
              {resources.map((resource) => {
                    if ('isGroup' in resource) {
                         return (
                            <tr key={resource.id} className="bg-slate-50 dark:bg-slate-800/50 sticky top-[104px] z-20">
                                <th colSpan={dates.length + 1} className="text-left p-2 pl-4 border-b border-t border-slate-200 dark:border-slate-800">
                                    <span className="font-bold text-sm text-slate-600 dark:text-slate-300">{resource.name}</span>
                                </th>
                            </tr>
                        )
                    }
                    return (
                        <tr key={resource.id} className="border-b border-slate-200 dark:border-slate-800">
                            <td className="sticky left-0 bg-white dark:bg-slate-900 p-2 font-medium border-r border-slate-200 dark:border-slate-800 align-top z-10">
                                <div className="flex items-center gap-2">
                                     {isVehicle(resource) ? <TruckIcon className="w-5 h-5 text-slate-500"/> : <WrenchScrewdriverIcon className="w-5 h-5 text-slate-500"/>}
                                    <div>
                                        <p className="text-sm">{resource.name}</p>
                                        {isVehicle(resource) && <p className="text-xs text-slate-500">{resource.licensePlate}</p>}
                                    </div>
                                </div>
                            </td>
                            {dates.map(date => {
                                const dateString = formatDateToYYYYMMDD(date);
                                const isWeekSeparator = viewMode === 'month' && date.getDay() === 5;
                                
                                const assignmentsForCell = (assignments || []).filter(a => {
                                    if (a.type !== 'assignment' || !a.startDate || !a.endDate) return false;
                                    if (dateString < a.startDate || dateString > a.endDate) return false;
                                    if ((a.exceptionDates || []).includes(dateString)) return false;
                                    
                                    if (isVehicle(resource)) {
                                        // Explicit assignment on task takes precedence
                                        if (a.vehicleId) {
                                            return a.vehicleId === resource.id;
                                        }
                                        // Fallback to employee's default vehicle if no vehicle is assigned to the task
                                        const employee = employees.find(e => e.id === a.employeeId);
                                        return employee?.vehicleId === resource.id;
                                    }
                                    
                                    // Tool logic remains the same
                                    return (a.toolIds || []).includes(resource.id);
                                });

                                return (
                                    <td key={`${resource.id}-${dateString}`} className={`relative border-r p-1 align-top ${isWeekSeparator ? 'border-r-2 border-r-slate-300 dark:border-r-slate-700' : 'border-r-slate-200 dark:border-slate-800'}`}>
                                        <div className="flex flex-col gap-1 min-h-[4rem]">
                                            {assignmentsForCell.map(assignment => {
                                                const site = sites.find(s => s.id === assignment.siteId);
                                                const employee = employees.find(e => e.id === assignment.employeeId);
                                                return (
                                                    <div
                                                        key={assignment.id}
                                                        className="p-2 rounded text-white text-xs cursor-pointer"
                                                        style={{backgroundColor: site?.color || '#64748b'}}
                                                        onClick={() => onEditAssignment(assignment.originalId || assignment.id, dateString)}
                                                    >
                                                        <p className="font-bold truncate">{site?.name || 'Unbekanntes Projekt'}</p>
                                                        {employee && <p className="flex items-center gap-1 opacity-90 truncate"><UserCircleIcon className="w-3 h-3"/>{employee.firstName} {employee.lastName}</p>}
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    </td>
                                )
                            })}
                        </tr>
                    )
              })}
              {resources.length === 0 && (
                <tr>
                    <td colSpan={dates.length + 1} className="text-center p-10 text-slate-500 dark:text-slate-400">
                        Fügen Sie Fahrzeuge, Maschinen oder Werkzeuge auf der Verwaltungs-Seite hinzu, um die Ressourcen-Planung zu nutzen.
                    </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
    );
};

export default ResourceBoard;