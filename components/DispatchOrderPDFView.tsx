import React from 'react';
import type { Employee, Site, Assignment, CompanyData, Vehicle, Tool } from '../types';
import { BuildingOfficeIcon, CalendarDaysIcon, ClockIcon, CubeIcon, MapPinIcon, UserCircleIcon, WrenchScrewdriverIcon, TruckIcon, ClipboardCheckIcon, InformationCircleIcon, LockClosedIcon, PaletteIcon, PhoneIcon } from './icons';

interface DispatchOrderPDFViewProps {
    employee: Employee;
    assignment: Assignment;
    date: string;
    site: Site;
    companyData: CompanyData;
    vehicles: Vehicle[];
    tools: Tool[];
}

const InfoRow: React.FC<{ icon: React.ReactNode; label: string; value?: string; children?: React.ReactNode }> = ({ icon, label, value, children }) => (
    <div className="flex items-start">
        <div className="flex-shrink-0 w-5 h-5 flex items-center justify-center text-gray-500">{icon}</div>
        <div className="ml-2">
            <p className="font-bold text-gray-700">{label}</p>
            <div className="text-gray-600">{children || value || <span className="text-gray-400">N/A</span>}</div>
        </div>
    </div>
);

const DispatchOrderPDFView: React.FC<DispatchOrderPDFViewProps> = ({ employee, assignment, date, site, companyData, vehicles, tools }) => {
    const vehicle = vehicles.find(v => v.id === assignment.vehicleId);
    const assignedTools = (assignment.toolIds || []).map(id => tools.find(t => t.id === id)?.name).filter(Boolean);

    return (
        <div className="p-8 bg-white text-black font-sans text-xs" style={{ width: '210mm', minHeight: '297mm', boxShadow: '0 0 10px rgba(0,0,0,0.1)' }}>
            {/* Header */}
            <header className="flex justify-between items-start pb-4 border-b-2 border-gray-800">
                <div>
                    <h1 className="text-2xl font-bold">{companyData.name}</h1>
                    <p>{companyData.address}</p>
                    <p>{companyData.phone} | {companyData.email}</p>
                </div>
                <h2 className="text-3xl font-bold text-gray-600 tracking-wider">EINSATZPLAN</h2>
            </header>

            {/* Main Info Grid */}
            <section className="grid grid-cols-3 gap-6 mt-6 pb-4 border-b border-gray-300">
                <InfoRow icon={<CalendarDaysIcon />} label="Datum" value={new Date(date).toLocaleDateString('de-DE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} />
                <InfoRow icon={<UserCircleIcon />} label="Mitarbeiter" value={`${employee.firstName} ${employee.lastName}`} />
                <InfoRow icon={<ClockIcon />} label="Arbeitszeit" value={`${assignment.startTime || '--:--'} - ${assignment.endTime || '--:--'} Uhr`} />
            </section>
            
            <section className="grid grid-cols-2 gap-8 mt-6">
                {/* Project Info */}
                <div className="space-y-4">
                    <h3 className="text-base font-bold text-sky-600 border-b border-sky-200 pb-1">PROJEKTINFORMATIONEN</h3>
                    <InfoRow icon={<BuildingOfficeIcon />} label="Projekt" value={site.name} />
                    <InfoRow icon={<MapPinIcon />} label="Adresse" value={site.address} />
                    <InfoRow icon={<PhoneIcon />} label="Ansprechpartner" value={`${site.customerContactName || ''} ${site.customerContactPhone ? `(${site.customerContactPhone})` : ''}`} />
                </div>
                
                {/* Equipment & Notes */}
                <div className="space-y-4">
                    <h3 className="text-base font-bold text-sky-600 border-b border-sky-200 pb-1">AUSRÜSTUNG & HINWEISE</h3>
                    {vehicle && <InfoRow icon={<TruckIcon />} label="Fahrzeug" value={`${vehicle.name} (${vehicle.licensePlate})`} />}
                    {assignedTools.length > 0 && <InfoRow icon={<WrenchScrewdriverIcon />} label="Werkzeuge" value={assignedTools.join(', ')} />}
                    {site.safeCode && <InfoRow icon={<LockClosedIcon />} label="Tresorcode" value={site.safeCode} />}
                     {site.paintTones && site.paintTones.length > 0 && (
                        <InfoRow icon={<PaletteIcon />} label="Farbtöne">
                            <ul className="list-disc list-inside">
                                {site.paintTones.map(pt => <li key={pt.id}><span className="font-semibold">{pt.area}:</span> {pt.tone}</li>)}
                            </ul>
                        </InfoRow>
                    )}
                </div>
            </section>
            
            {/* Tasks & Description */}
            <section className="mt-6">
                <h3 className="text-base font-bold text-sky-600 border-b border-sky-200 pb-1">AUFGABEN & ARBEITSBESCHREIBUNG</h3>
                <div className="mt-2 p-2 min-h-[100px]">
                    {assignment.tasks && assignment.tasks.length > 0 ? (
                        <ul className="list-decimal list-inside space-y-1">
                            {assignment.tasks.map(task => <li key={task.id}>{task.text}</li>)}
                        </ul>
                    ) : (
                        <p>{assignment.note || 'Keine spezifischen Aufgaben oder Notizen für diesen Tag.'}</p>
                    )}
                </div>
            </section>
            
            {/* Signature Area */}
            <footer className="mt-auto pt-10 text-xs">
                 <div className="grid grid-cols-2 gap-8">
                     <div>
                         <div className="border-t border-gray-400 pt-2">Unterschrift Mitarbeiter</div>
                     </div>
                      <div>
                         <div className="border-t border-gray-400 pt-2">Unterschrift Kunde / Bauleitung</div>
                     </div>
                 </div>
            </footer>
        </div>
    );
};

export default DispatchOrderPDFView;
