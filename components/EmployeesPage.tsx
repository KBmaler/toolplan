import React, { useState, useMemo } from 'react';
import type { Employee, Role, EmployeeGroup, NewEmployeeData, Vehicle } from '../types';
import { UsersIcon, PlusIcon, MagnifyingGlassIcon, UserCircleIcon, EnvelopeIcon, PhoneIcon, CakeIcon, MapPinIcon, TruckIcon, BriefcaseIcon, CheckBadgeIcon } from './icons';
import AddEmployeeModal from './AddEmployeeModal';

interface EmployeesPageProps {
    employees: Employee[];
    roles: Role[];
    employeeGroups: EmployeeGroup[];
    vehicles: Vehicle[];
    onViewEmployeeProfile: (employeeId: string) => void;
    onAddEmployee: (employeeData: NewEmployeeData) => Promise<void>;
}

const EmployeesPage: React.FC<EmployeesPageProps> = ({ employees, roles, employeeGroups, vehicles, onViewEmployeeProfile, onAddEmployee }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    const filteredEmployees = useMemo(() => {
        const lowercasedSearchTerm = searchTerm.toLowerCase();
        if (!lowercasedSearchTerm) return employees;
        return employees.filter(emp => 
            `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(lowercasedSearchTerm) ||
            emp.email?.toLowerCase().includes(lowercasedSearchTerm) ||
            emp.qualifications?.some(q => q.toLowerCase().includes(lowercasedSearchTerm))
        );
    }, [employees, searchTerm]);
    
    const getRoleName = (roleId: string) => roles.find(r => r.id === roleId)?.name || 'N/A';
    const getGroupName = (groupId?: string) => employeeGroups.find(g => g.id === groupId)?.name || 'Ohne Gruppe';

    const getVehicleInfo = (vehicleId?: string) => {
        if (!vehicleId) return null;
        const vehicle = vehicles.find(v => v.id === vehicleId);
        return vehicle ? `${vehicle.name} (${vehicle.licensePlate})` : 'Unbekannt';
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return null;
        // Parses YYYY-MM-DD as local date to avoid timezone issues
        const parts = dateString.split('-').map(Number);
        if (parts.length !== 3) return null;
        const date = new Date(parts[0], parts[1] - 1, parts[2]);
        if (isNaN(date.getTime())) return null;
        return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 h-full flex flex-col bg-slate-50 dark:bg-slate-950">
            <header className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Mitarbeiterübersicht</h2>
                    <p className="mt-1 text-md text-slate-600 dark:text-slate-400">Verwalten Sie alle Mitarbeiter an einem Ort.</p>
                </div>
                <div className="flex items-center gap-2">
                    <div className="relative flex-grow sm:flex-grow-0">
                        <MagnifyingGlassIcon className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"/>
                        <input
                            type="text"
                            placeholder="Suchen..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full sm:w-64 pl-10 pr-4 py-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-primary focus:outline-none"
                        />
                    </div>
                    <button onClick={() => setIsAddModalOpen(true)} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">
                        <PlusIcon className="w-4 h-4" />
                        <span className="hidden sm:inline">Neuer Mitarbeiter</span>
                    </button>
                </div>
            </header>

            <div className="flex-grow overflow-auto">
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-500 dark:text-slate-400 uppercase bg-slate-50 dark:bg-slate-700/50">
                            <tr>
                                <th className="p-4 w-1/3">Mitarbeiter</th>
                                <th className="p-4 w-1/3 hidden md:table-cell">Kontakt & Details</th>
                                <th className="p-4 hidden lg:table-cell">Qualifikationen</th>
                                <th className="p-4 w-1/4">Fahrzeug</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                            {filteredEmployees.sort((a,b) => a.lastName.localeCompare(b.lastName)).map(emp => (
                                <tr key={emp.id} onClick={() => onViewEmployeeProfile(emp.id)} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer">
                                    <td className="p-4 align-top">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex-shrink-0 overflow-hidden">
                                                 {emp.photoUrl ? (
                                                    <img src={emp.photoUrl} alt={`${emp.firstName} ${emp.lastName}`} className="w-full h-full object-cover" />
                                                ) : (
                                                    <UserCircleIcon className="w-full h-full text-slate-400" />
                                                )}
                                            </div>
                                            <div>
                                                <span className="font-medium text-slate-800 dark:text-slate-100">{emp.firstName} {emp.lastName}</span>
                                                <div className="text-xs text-slate-500">{getRoleName(emp.roleId)} / {getGroupName(emp.groupId)}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-4 hidden md:table-cell align-top space-y-1.5">
                                        {emp.email && <div className="flex items-center gap-2 mb-1"><EnvelopeIcon className="w-4 h-4 text-slate-400 flex-shrink-0" /> <span className="truncate">{emp.email}</span></div>}
                                        {emp.phone && <div className="flex items-center gap-2"><PhoneIcon className="w-4 h-4 text-slate-400 flex-shrink-0" /> {emp.phone}</div>}
                                        {emp.birthday && <div className="flex items-center gap-2"><CakeIcon className="w-4 h-4 text-slate-400 flex-shrink-0" /> {formatDate(emp.birthday)}</div>}
                                        {emp.hireDate && <div className="flex items-center gap-2"><BriefcaseIcon className="w-4 h-4 text-slate-400 flex-shrink-0" /> Eingestellt: {formatDate(emp.hireDate)}</div>}
                                    </td>
                                    <td className="p-4 hidden lg:table-cell align-top">
                                        {emp.qualifications && emp.qualifications.length > 0 ? (
                                            <div className="flex flex-wrap gap-1">
                                                {emp.qualifications.map(q => <span key={q} className="text-xs bg-slate-200 dark:bg-slate-600 px-2 py-0.5 rounded-full">{q}</span>)}
                                            </div>
                                        ) : <span className="text-slate-500">-</span>}
                                    </td>
                                    <td className="p-4 align-top">
                                        {getVehicleInfo(emp.vehicleId) ? (
                                            <div className="flex items-center gap-2">
                                                <TruckIcon className="w-5 h-5 text-slate-400 flex-shrink-0" />
                                                <span>{getVehicleInfo(emp.vehicleId)}</span>
                                            </div>
                                        ) : (
                                            <span className="text-slate-500">-</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {isAddModalOpen && (
                <AddEmployeeModal
                    onClose={() => setIsAddModalOpen(false)}
                    onAddEmployee={onAddEmployee}
                    roles={roles}
                    employeeGroups={employeeGroups}
                />
            )}
        </div>
    );
};

export default EmployeesPage;