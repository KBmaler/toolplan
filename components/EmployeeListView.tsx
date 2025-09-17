import React, { FC, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import type { Employee, EmployeeGroup, CompanyData } from '../types';
import { ChevronLeftIcon, PrinterIcon, UserCircleIcon, EnvelopeIcon, PhoneIcon, CakeIcon, MapPinIcon, UsersIcon, DocumentReportIcon, DownloadIcon } from './icons';
import { dataService } from '../data/service';
import { ReportContainer } from './ReportsPage';


const parseYYYYMMDDLocal = (dateString: string): Date => {
    if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return new Date(NaN);
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
};

const calculateAge = (dateString?: string): number | null => {
    if (!dateString) return null;
    const birthDate = parseYYYYMMDDLocal(dateString);
    if (isNaN(birthDate.getTime())) return null;

    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
};

const getBirthdayDisplay = (birthday?: string): string | undefined => {
    if (!birthday) return undefined;
    const date = parseYYYYMMDDLocal(birthday);
    if (isNaN(date.getTime())) return 'Ungültiges Datum';
    const formattedDate = date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const age = calculateAge(birthday);
    return age !== null && age >= 0 ? `${formattedDate} (${age})` : formattedDate;
};

interface EmployeeListViewProps {
    employees: Employee[];
    employeeGroups: EmployeeGroup[];
    companyData: CompanyData;
    onBack: () => void;
}

const EmployeeListView: FC<EmployeeListViewProps> = ({ employees, employeeGroups, companyData, onBack }) => {
    const canViewFinances = dataService.hasPermission('finances:view');
    
    const sortedGroupedEmployees = useMemo(() => {
        const groups = [...employeeGroups].sort((a, b) => a.order - b.order);
        const uncategorizedGroup = { id: 'no-group', name: 'Ohne Gruppe', order: 999 };
        const allGroups = [...groups, uncategorizedGroup];

        return allGroups
            .map(group => ({
                ...group,
                employees: employees
                    .filter(e => (e.groupId || 'no-group') === group.id)
                    .sort((a, b) => a.lastName.localeCompare(b.lastName)),
            }))
            .filter(g => g.employees.length > 0);
    }, [employees, employeeGroups]);

    return (
        <ReportContainer title="Mitarbeiterliste" onBack={onBack}>
            <div className="print-only mb-8">
                <h1 className="text-3xl font-bold">{companyData.name} - Mitarbeiterliste</h1>
                <p className="text-slate-600">Stand: {new Date().toLocaleDateString('de-DE')}</p>
            </div>
            {sortedGroupedEmployees.map(group => (
                <div key={group.id} className="mb-10 break-inside-avoid">
                    <h2 className="text-xl font-bold border-b-2 border-primary pb-2 mb-4 text-slate-800 dark:text-slate-100">{group.name}</h2>
                    <table className="w-full border-collapse text-sm">
                        <thead className="text-left text-slate-500 dark:text-slate-400">
                            <tr>
                                <th className="p-2 w-2/12">Mitarbeiter</th>
                                <th className="p-2 w-3/12">Kontakt</th>
                                <th className="p-2 w-3/12">Adresse</th>
                                <th className="p-2 w-1/12">Geburtstag</th>
                                <th className="p-2 w-3/12">Qualifikationen</th>
                            </tr>
                        </thead>
                        <tbody>
                            {group.employees.map(emp => (
                                <tr key={emp.id} className="border-b dark:border-slate-700">
                                    <td className="p-2 align-top">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex-shrink-0 overflow-hidden">
                                                {emp.photoUrl ? (
                                                    <img src={emp.photoUrl} alt={`${emp.firstName} ${emp.lastName}`} className="w-full h-full object-cover" />
                                                ) : (
                                                    <UserCircleIcon className="w-full h-full text-slate-400" />
                                                )}
                                            </div>
                                            <span className="font-bold">{emp.firstName} {emp.lastName}</span>
                                        </div>
                                    </td>
                                    <td className="p-2 align-top">
                                        {emp.email && <div className="flex items-center gap-2"><EnvelopeIcon className="w-4 h-4 text-slate-400" /> {emp.email}</div>}
                                        {emp.phone && <div className="flex items-center gap-2 mt-1"><PhoneIcon className="w-4 h-4 text-slate-400" /> {emp.phone}</div>}
                                    </td>
                                    <td className="p-2 align-top">
                                        {emp.address && <div className="flex items-start gap-2"><MapPinIcon className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" /> <span>{emp.address}</span></div>}
                                    </td>
                                    <td className="p-2 align-top">
                                        {emp.birthday && <div className="flex items-center gap-2"><CakeIcon className="w-4 h-4 text-slate-400" /> {getBirthdayDisplay(emp.birthday)}</div>}
                                    </td>
                                    <td className="p-2 align-top">
                                        {emp.qualifications && emp.qualifications.length > 0 && (
                                            <div className="flex flex-wrap gap-1">
                                                {emp.qualifications.map(q => <span key={q} className="text-xs bg-slate-200 dark:bg-slate-600 px-2 py-1 rounded-full">{q}</span>)}
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ))}
        </ReportContainer>
    );
};

export default EmployeeListView;