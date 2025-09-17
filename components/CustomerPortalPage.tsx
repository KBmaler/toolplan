import React, { useMemo } from 'react';
import type { Site, Assignment, Employee } from '../types';
import { BuildingOfficeIcon, CalendarDaysIcon, CameraIcon, CheckCircleIcon, UserCircleIcon } from './icons';

interface CustomerPortalPageProps {
    site: Site;
    allAssignments: Assignment[];
    allEmployees: Employee[];
}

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

const CustomerPortalPage: React.FC<CustomerPortalPageProps> = ({ site, allAssignments, allEmployees }) => {

    const projectSchedule = useMemo(() => {
        const siteAssignments = allAssignments.filter(a => a.siteId === site.id && a.type === 'assignment');
        if (siteAssignments.length === 0) return [];

        const scheduleMap = new Map<string, { employeeNames: Set<string> }>();

        siteAssignments.forEach(assignment => {
            if (assignment.recurrence) {
                // This is a simplified view and might not be perfectly accurate for long-running portals
                // A full implementation would need to expand recurrences properly. For now, we show the series.
                // Or better, just expand for a reasonable future window
                let cursor = new Date();
                cursor.setDate(cursor.getDate() - 30); // Start 30 days ago
                for (let i = 0; i < 90; i++) { // look 90 days into the future
                    const dateStr = formatDateToYYYYMMDD(cursor);
                     const dayOfWeek = cursor.getDay();
                    if (dateStr >= assignment.startDate &&
                        (!assignment.recurrence.until || dateStr <= assignment.recurrence.until) &&
                        !assignment.exceptionDates?.includes(dateStr) &&
                        assignment.recurrence.daysOfWeek.includes(dayOfWeek)
                        ) {
                            const entry = scheduleMap.get(dateStr) || { employeeNames: new Set() };
                            const employee = allEmployees.find(e => e.id === assignment.employeeId);
                            if(employee) entry.employeeNames.add(`${employee.firstName} ${employee.lastName}`);
                            scheduleMap.set(dateStr, entry);
                    }
                    cursor.setDate(cursor.getDate() + 1);
                }

            } else {
                let cursor = parseYYYYMMDD(assignment.startDate);
                const endDate = parseYYYYMMDD(assignment.endDate);
                while (cursor <= endDate) {
                    const dateStr = formatDateToYYYYMMDD(cursor);
                    const entry = scheduleMap.get(dateStr) || { employeeNames: new Set() };
                    const employee = allEmployees.find(e => e.id === assignment.employeeId);
                    if(employee) entry.employeeNames.add(`${employee.firstName} ${employee.lastName}`);
                    scheduleMap.set(dateStr, entry);
                    cursor.setDate(cursor.getDate() + 1);
                }
            }
        });

        return Array.from(scheduleMap.entries())
            .map(([date, data]) => ({ date, employeeNames: Array.from(data.employeeNames) }))
            .sort((a, b) => a.date.localeCompare(b.date));

    }, [site, allAssignments, allEmployees]);

    return (
        <div className="bg-slate-50 min-h-screen font-sans">
            <header className="bg-white shadow-sm">
                <div className="max-w-5xl mx-auto py-6 px-4 sm:px-6 lg:px-8 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg flex-shrink-0 flex items-center justify-center" style={{ backgroundColor: site.color }}>
                        <BuildingOfficeIcon className="w-7 h-7 text-white/90" />
                    </div>
                    <div>
                        <p className="text-sm text-slate-500">Kundenportal</p>
                        <h1 className="text-2xl font-bold text-slate-800">{site.name}</h1>
                    </div>
                </div>
            </header>

            <main className="max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* Main Content */}
                    <div className="md:col-span-2 space-y-8">
                         {/* Schedule Section */}
                        <div className="bg-white p-6 rounded-lg shadow-sm">
                            <h2 className="text-xl font-semibold text-slate-700 flex items-center gap-3 mb-4">
                               <CalendarDaysIcon className="w-6 h-6 text-primary" />
                               Projekt-Zeitplan
                            </h2>
                            <div className="max-h-96 overflow-y-auto pr-3 -mr-3">
                                {projectSchedule.length > 0 ? (
                                    <ul className="space-y-4">
                                        {projectSchedule.map(({ date, employeeNames }) => (
                                            <li key={date} className="flex items-start gap-4">
                                                <div className="flex-shrink-0 w-24 text-right">
                                                    <p className="font-semibold text-slate-700">{parseYYYYMMDD(date).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}</p>
                                                </div>
                                                <div className="flex-shrink-0 relative w-5 flex justify-center">
                                                    <div className="w-px h-full bg-slate-200 absolute top-2"></div>
                                                    <CheckCircleIcon className="w-5 h-5 text-primary bg-white relative" />
                                                </div>
                                                <div className="flex-grow pb-4">
                                                    <p className="font-medium text-slate-600">{employeeNames.join(', ')}</p>
                                                    <p className="text-sm text-slate-500">Mitarbeiter im Einsatz</p>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="text-slate-500 italic text-center py-8">Derzeit sind keine Einsätze für dieses Projekt geplant.</p>
                                )}
                            </div>
                        </div>

                         {/* Photo Section */}
                        {site.photos && site.photos.length > 0 && (
                            <div className="bg-white p-6 rounded-lg shadow-sm">
                                <h2 className="text-xl font-semibold text-slate-700 flex items-center gap-3 mb-4">
                                   <CameraIcon className="w-6 h-6 text-primary" />
                                   Fotodokumentation
                                </h2>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                    {site.photos.map(photo => (
                                        <div key={photo.id} className="group cursor-pointer">
                                            <img src={photo.url} alt={photo.description || 'Projektfoto'} className="w-full h-40 object-cover rounded-lg group-hover:shadow-xl transition-shadow" />
                                            {photo.description && (
                                                <p className="text-xs text-slate-600 mt-2">{photo.description}</p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Sidebar */}
                    <div className="md:col-span-1 space-y-6">
                        <div className="bg-white p-6 rounded-lg shadow-sm">
                             <h3 className="text-lg font-semibold text-slate-700 mb-4">Ihr Ansprechpartner</h3>
                             <div className="flex items-center gap-3">
                                 <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center">
                                     <UserCircleIcon className="w-6 h-6 text-slate-500" />
                                 </div>
                                 <div>
                                     <p className="font-bold text-slate-800">{site.customerContactName || 'Nicht angegeben'}</p>
                                     <p className="text-sm text-slate-500">Kunde</p>
                                 </div>
                             </div>
                        </div>
                         <div className="bg-white p-6 rounded-lg shadow-sm">
                             <h3 className="text-lg font-semibold text-slate-700 mb-4">Dokumente</h3>
                             <p className="text-sm text-slate-500 italic">Hier werden zukünftig wichtige Dokumente wie Abnahmeprotokolle für Sie bereitgestellt.</p>
                        </div>
                    </div>
                </div>
            </main>
            <footer className="text-center py-6 text-sm text-slate-500">
                <p>&copy; {new Date().getFullYear()} Ihr Unternehmen. Alle Rechte vorbehalten.</p>
            </footer>
        </div>
    );
};

export default CustomerPortalPage;