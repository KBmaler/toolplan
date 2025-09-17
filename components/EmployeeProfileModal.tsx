

import React, { useMemo, useState, useEffect, useRef } from 'react';
import type { Assignment, Employee, Site, EmployeeGroup, SpecialEventTypeDefinition, VacationRequest, Role, Vehicle, Tool, CompanyData, AuthResult } from '../types';
import { CloseIcon, EnvelopeIcon, CakeIcon, MapPinIcon, PencilIcon, CalendarDaysIcon, TagIcon, UsersIcon, SparklesIcon, DocumentReportIcon, CameraIcon, UserCircleIcon, InformationCircleIcon, CheckCircleIcon, XMarkIcon, PhoneIcon, BellIcon, BellSlashIcon, XCircleIcon, ExclamationCircleIcon, TruckIcon, AcademicCapIcon, BriefcaseIcon, CheckBadgeIcon } from './icons.tsx';
import { SPECIAL_EVENT_ICONS } from '../data/constants';
import { dataService } from '../data/service';
import { QualificationsInput } from './ManagementComponents';
import DispatchOrderModal from './DispatchOrderModal';


interface EmployeeProfileModalProps {
    employee: Employee;
    assignments: Assignment[];
    sites: Site[];
    employeeGroups: EmployeeGroup[];
    specialEventTypes: SpecialEventTypeDefinition[];
    vacationRequests: VacationRequest[];
    roles: Role[];
    vehicles: Vehicle[];
    tools: Tool[];
    companyData: CompanyData;
    onClose: () => void;
    onSave: (employee: Employee) => Promise<string | void>;
}

const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const parseYYYYMMDDLocal = (dateString: string): Date => {
    if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return new Date(NaN);
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
};

const parseAndFormatDate = (dateString?: string, options?: Intl.DateTimeFormatOptions): string => {
    if (!dateString) return 'N/A';
    const date = parseYYYYMMDDLocal(dateString);
    if (isNaN(date.getTime())) return "Ungültiges Datum";
    return date.toLocaleDateString('de-DE', options || { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const TabButton: React.FC<{
    label: string;
    icon: React.ReactNode;
    isActive: boolean;
    onClick: () => void;
}> = ({ label, icon, isActive, onClick }) => (
    <button
        onClick={onClick}
        className={`flex items-center gap-2 px-3 py-2 border-b-2 text-sm font-semibold transition-colors ${isActive ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-primary'}`}
    >
        {icon}
        {label}
    </button>
);

const InfoItem: React.FC<{
    icon: React.ReactNode;
    label: string;
    children: React.ReactNode;
    isEditing?: boolean;
    value?: string | number;
    name?: string;
    type?: string;
    onChange?: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
    options?: { value: string | number; label: string }[];
}> = ({ icon, label, children, isEditing, value, name, type = 'text', onChange, options }) => (
    <div className="flex items-start gap-3">
        <div className="flex-shrink-0 text-slate-400 mt-1">{icon}</div>
        <div className="w-full">
            <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
            {isEditing ? (
                type === 'textarea' ? (
                     <textarea name={name} value={value as string} onChange={onChange} rows={2} className="w-full text-sm bg-slate-100 dark:bg-slate-700/50 p-1 -m-1 rounded-md focus:outline-none focus:ring-2 focus:ring-primary" />
                ) : type === 'select' ? (
                    <select name={name} value={value} onChange={onChange} className="w-full text-sm bg-slate-100 dark:bg-slate-700/50 p-1 -m-1 rounded-md focus:outline-none focus:ring-2 focus:ring-primary">
                        {options?.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                ) : (
                    <input type={type} name={name} value={value} onChange={onChange} className="w-full text-sm bg-slate-100 dark:bg-slate-700/50 p-1 -m-1 rounded-md focus:outline-none focus:ring-2 focus:ring-primary" />
                )
            ) : (
                <div className="font-medium text-slate-800 dark:text-slate-200 text-sm break-words">{children || <span className="text-slate-400 dark:text-slate-500 italic">Nicht angegeben</span>}</div>
            )}
        </div>
    </div>
);

const EmployeeProfileModal: React.FC<EmployeeProfileModalProps> = ({ employee, assignments, sites, employeeGroups, specialEventTypes, vacationRequests, roles, vehicles, tools, companyData, onClose, onSave }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedEmployee, setEditedEmployee] = useState<Employee>(employee);
    const [password, setPassword] = useState('');
    const [passwordConfirm, setPasswordConfirm] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [passwordSuccess, setPasswordSuccess] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [isSavingPassword, setIsSavingPassword] = useState(false);
    const [activeTab, setActiveTab] = useState('information');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const currentUser = dataService.getCurrentUser();
    const canEdit = dataService.hasPermission('employees:write') || currentUser?.id === employee.id;

    const isApprentice = useMemo(() => {
        const group = employeeGroups.find(g => g.id === editedEmployee.groupId);
        return !!group && group.name.toLowerCase().includes('auszubildende');
    }, [employeeGroups, editedEmployee.groupId]);


    const handleSave = async () => {
        setIsSaving(true);
        await onSave(editedEmployee);
        setIsSaving(false);
        setIsEditing(false);
    };

    const handleCancel = () => {
        setEditedEmployee(employee);
        setIsEditing(false);
    };
    
    const handlePasswordChange = async () => {
        setPasswordError('');
        setPasswordSuccess('');
        if (!password) {
            setPasswordError("Bitte geben Sie ein neues Passwort ein.");
            return;
        }
        if (password.length < 6) {
            setPasswordError("Das Passwort muss mindestens 6 Zeichen lang sein.");
            return;
        }
        if (password !== passwordConfirm) {
            setPasswordError("Die Passwörter stimmen nicht überein.");
            return;
        }

        setIsSavingPassword(true);
        const result: AuthResult = await dataService.updateUserPassword(editedEmployee.id, password);
        
        if (result.success) {
            setPasswordSuccess("Passwort erfolgreich geändert.");
            setPassword('');
            setPasswordConfirm('');
        } else {
            setPasswordError(result.error || "Ein Fehler ist aufgetreten.");
        }
        setIsSavingPassword(false);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                if (event.target?.result) {
                    setEditedEmployee(prev => ({...prev, photoUrl: event.target.result as string}));
                }
            };
            reader.readAsDataURL(file);
        }
    };

    const upcomingAssignments = useMemo(() => {
        const today = formatDateToYYYYMMDD(new Date());
        return assignments
            .filter(a => a.employeeId === employee.id && a.endDate >= today)
            .sort((a,b) => a.startDate.localeCompare(b.startDate))
            .slice(0, 5); // Limit to a few upcoming items
    }, [assignments, employee.id]);

    const employeeVacationRequests = useMemo(() => {
        return vacationRequests.filter(vr => vr.employeeId === employee.id)
            .sort((a,b) => b.startDate.localeCompare(a.startDate));
    }, [vacationRequests, employee.id]);

    const employeeRole = roles.find(r => r.id === editedEmployee.roleId)?.name;
    const assignedVehicle = vehicles.find(v => v.id === editedEmployee.vehicleId);
    
    const weekdaysOptions = [
        { value: '', label: 'Kein fester Tag' },
        { value: 1, label: 'Montag' },
        { value: 2, label: 'Dienstag' },
        { value: 3, label: 'Mittwoch' },
        { value: 4, label: 'Donnerstag' },
        { value: 5, label: 'Freitag' },
        { value: 6, label: 'Samstag' },
    ];
    const schoolDayLabel = weekdaysOptions.find(d => d.value === employee.schoolDay)?.label;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in-fast">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="flex-shrink-0 flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-4">
                        <div className="relative">
                             <div className="w-16 h-16 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center overflow-hidden">
                                {editedEmployee.photoUrl ? (
                                    <img src={editedEmployee.photoUrl} alt="Profil" className="w-full h-full object-cover" />
                                ) : (
                                    <UserCircleIcon className="w-12 h-12 text-slate-400" />
                                )}
                            </div>
                            {isEditing && (
                                <button onClick={() => fileInputRef.current?.click()} className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center text-white opacity-0 hover:opacity-100 transition-opacity">
                                    <CameraIcon className="w-6 h-6"/>
                                    <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden"/>
                                </button>
                            )}
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">{employee.firstName} {employee.lastName}</h2>
                            <p className="text-slate-500 dark:text-slate-400 font-medium">{employeeRole}</p>
                        </div>
                    </div>
                     <div className="flex gap-2">
                        {canEdit && !isEditing && <button onClick={() => setIsEditing(true)} className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"><PencilIcon className="w-5 h-5" /></button>}
                        <button onClick={onClose} className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"><CloseIcon className="w-5 h-5" /></button>
                     </div>
                </div>

                {/* Tabs */}
                <nav className="flex-shrink-0 flex flex-wrap border-b border-slate-200 dark:border-slate-800 px-6">
                    <TabButton label="Informationen" icon={<InformationCircleIcon className="w-5 h-5"/>} isActive={activeTab === 'information'} onClick={() => setActiveTab('information')} />
                    <TabButton label="Urlaub/Abwesenheiten" icon={<CalendarDaysIcon className="w-5 h-5"/>} isActive={activeTab === 'vacation'} onClick={() => setActiveTab('vacation')} />
                    {canEdit && <TabButton label="Einstellungen" icon={<UsersIcon className="w-5 h-5"/>} isActive={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />}
                </nav>

                {/* Content */}
                <div className="flex-grow p-6 overflow-y-auto">
                    {activeTab === 'information' && (
                        <div className="grid md:grid-cols-2 gap-8">
                            <div>
                                <h3 className="text-xs font-bold uppercase text-slate-500 tracking-wider mb-4">Persönliche Informationen</h3>
                                <div className="space-y-4">
                                    <InfoItem icon={<EnvelopeIcon className="w-5 h-5"/>} label="E-Mail" isEditing={isEditing} value={editedEmployee.email} name="email" type="email" onChange={e => setEditedEmployee({...editedEmployee, email: e.target.value})}>{employee.email}</InfoItem>
                                    <InfoItem icon={<PhoneIcon className="w-5 h-5"/>} label="Telefon" isEditing={isEditing} value={editedEmployee.phone} name="phone" type="tel" onChange={e => setEditedEmployee({...editedEmployee, phone: e.target.value})}>{employee.phone}</InfoItem>
                                    <InfoItem icon={<CakeIcon className="w-5 h-5"/>} label="Geburtstag" isEditing={isEditing} value={editedEmployee.birthday} name="birthday" type="date" onChange={e => setEditedEmployee({...editedEmployee, birthday: e.target.value})}>{parseAndFormatDate(employee.birthday)}</InfoItem>
                                    <InfoItem icon={<MapPinIcon className="w-5 h-5"/>} label="Adresse" isEditing={isEditing} value={editedEmployee.address} name="address" type="textarea" onChange={e => setEditedEmployee({...editedEmployee, address: e.target.value})}>{employee.address}</InfoItem>
                                    <InfoItem icon={<TruckIcon className="w-5 h-5"/>} label="Fahrzeug">{assignedVehicle?.name || 'N/A'}</InfoItem>
                                    <InfoItem icon={<CheckBadgeIcon className="w-5 h-5"/>} label="Qualifikationen">{(employee.qualifications || []).join(', ')}</InfoItem>
                                    <InfoItem icon={<BriefcaseIcon className="w-5 h-5"/>} label="Firmeneintritt" isEditing={isEditing} value={editedEmployee.hireDate} name="hireDate" type="date" onChange={e => setEditedEmployee({...editedEmployee, hireDate: e.target.value})}>{parseAndFormatDate(employee.hireDate)}</InfoItem>
                                    {isApprentice && (
                                        <>
                                            <InfoItem icon={<AcademicCapIcon className="w-5 h-5"/>} label="Ausbildungsbeginn" isEditing={isEditing} value={editedEmployee.apprenticeshipStartDate} name="apprenticeshipStartDate" type="date" onChange={e => setEditedEmployee({...editedEmployee, apprenticeshipStartDate: e.target.value})}>{parseAndFormatDate(employee.apprenticeshipStartDate)}</InfoItem>
                                            <InfoItem icon={<CalendarDaysIcon className="w-5 h-5"/>} label="Schultag" isEditing={isEditing} value={editedEmployee.schoolDay} name="schoolDay" type="select" onChange={e => setEditedEmployee({...editedEmployee, schoolDay: e.target.value ? parseInt(e.target.value) : undefined})} options={weekdaysOptions}>{schoolDayLabel}</InfoItem>
                                        </>
                                    )}
                                    <InfoItem icon={<TagIcon className="w-5 h-5"/>} label="Rolle">{employeeRole}</InfoItem>
                                </div>
                            </div>
                             <div>
                                <h3 className="text-xs font-bold uppercase text-slate-500 tracking-wider mb-4">Einsatzplanung</h3>
                                <div className="space-y-3">
                                    {upcomingAssignments.length === 0 && <p className="text-sm text-slate-500 italic">Keine anstehenden Einsätze.</p>}
                                    {/* FIX: Correctly handle type differences between Site and SpecialEventTypeDefinition by separating logic paths. */}
                                    {upcomingAssignments.map(a => {
                                        const isProject = a.type === 'assignment';
                                        const site = isProject ? sites.find(s => s.id === a.siteId) : null;
                                        const specialEvent = !isProject ? specialEventTypes.find(se => se.id === a.type) : null;
                                        
                                        const item = site || specialEvent;
                                        const Icon = specialEvent ? SPECIAL_EVENT_ICONS[specialEvent.icon || 'default'] : null;

                                        if (!item) return null;

                                        return (
                                            <div key={a.id} className="bg-slate-100 dark:bg-slate-800/50 p-3 rounded-lg flex items-center gap-3">
                                                <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center" style={{backgroundColor: item.color}}>
                                                    {Icon ? <Icon className="w-5 h-5 text-white"/> : <div className="w-3 h-3 bg-white rounded-full"></div>}
                                                </div>
                                                <div>
                                                    <p className="font-semibold text-slate-800 dark:text-slate-100">{item.name}</p>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400">{parseAndFormatDate(a.startDate)} - {parseAndFormatDate(a.endDate)}</p>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        </div>
                    )}
                    {activeTab === 'vacation' && (
                        <div>
                             <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-4">Urlaubsanträge & Abwesenheiten</h3>
                             <div className="space-y-3">
                                {employeeVacationRequests.map(vr => (
                                    <div key={vr.id} className={`p-3 rounded-lg border-l-4 ${vr.status === 'approved' ? 'border-green-500 bg-green-50 dark:bg-green-900/30' : vr.status === 'rejected' ? 'border-red-500 bg-red-50 dark:bg-red-900/30' : 'border-amber-500 bg-amber-50 dark:bg-amber-900/30'}`}>
                                        <p className="font-semibold">Urlaubsantrag</p>
                                        <p className="text-sm text-slate-600 dark:text-slate-300">{parseAndFormatDate(vr.startDate)} - {parseAndFormatDate(vr.endDate)}</p>
                                        <p className="text-sm font-bold capitalize">{vr.status}</p>
                                        {vr.note && <p className="text-xs italic mt-1">"{vr.note}"</p>}
                                    </div>
                                ))}
                                {employeeVacationRequests.length === 0 && <p className="text-slate-500 italic">Keine Anträge vorhanden.</p>}
                            </div>
                        </div>
                    )}
                    {activeTab === 'settings' && canEdit && (
                         <div>
                            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-4">Kontoeinstellungen</h3>
                            <div className="max-w-md space-y-2">
                                <input type="password" placeholder="Neues Passwort" value={password} onChange={e => setPassword(e.target.value)} className="w-full p-2 bg-slate-100 dark:bg-slate-700 rounded-md"/>
                                <input type="password" placeholder="Passwort bestätigen" value={passwordConfirm} onChange={e => setPasswordConfirm(e.target.value)} className="w-full p-2 bg-slate-100 dark:bg-slate-700 rounded-md"/>
                                {passwordError && <p className="text-xs text-red-500">{passwordError}</p>}
                                {passwordSuccess && <p className="text-xs text-green-500">{passwordSuccess}</p>}
                                <button onClick={handlePasswordChange} disabled={isSavingPassword} className="px-4 py-2 text-sm font-semibold bg-slate-200 dark:bg-slate-700 rounded-lg">{isSavingPassword ? 'Speichern...' : 'Passwort ändern'}</button>
                            </div>
                        </div>
                    )}
                </div>

                {isEditing && (
                     <div className="flex-shrink-0 flex justify-end gap-3 p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                        <button onClick={handleCancel} className="px-4 py-2 rounded-lg text-sm font-semibold">Abbrechen</button>
                        <button onClick={handleSave} disabled={isSaving} className="px-5 py-2 rounded-lg bg-primary text-white font-bold">{isSaving ? 'Speichern...' : 'Änderungen speichern'}</button>
                    </div>
                 )}
            </div>
        </div>
    );
};

export default EmployeeProfileModal;