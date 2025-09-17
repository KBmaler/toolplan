import React, { useState, useRef, useMemo, useEffect } from 'react';
import type { Employee, EmployeeGroup, Vehicle, Material, ChecklistTemplate, Tool, CompanyData, VacationRequest, Role, NewEmployeeData, GermanState, Site, SiteCategory, SpecialEventTypeDefinition, Permission } from '../types';
import { UsersIcon, BuildingOfficeIcon, WrenchScrewdriverIcon, ClipboardIcon, PlusIcon, CheckCircleIcon, XCircleIcon, EnvelopeIcon, CakeIcon, PhoneIcon, TruckIcon, CubeIcon, SparklesIcon, CloudArrowUpIcon, ArrowLongDownIcon, ExclamationCircleIcon, TagIcon, ChevronDownIcon, ChevronUpIcon, UserCircleIcon } from './icons';
import { ManagementCard, DraggableList, AddItemForm, EditableName } from './ManagementComponents';
import AddEmployeeModal from './AddEmployeeModal';
import { dataService } from '../data/service';
import SetupAssistantModal from './SetupAssistantModal';
import { SPECIAL_EVENT_ICONS } from '../data/constants';

// Define props for sub-components
type TabProps = {
    employees: Employee[];
    employeeGroups: EmployeeGroup[];
    vehicles: Vehicle[];
    materials: Material[];
    checklistTemplates: ChecklistTemplate[];
    tools: Tool[];
    companyData: CompanyData;
    vacationRequests: VacationRequest[];
    roles: Role[];
    sites: Site[];
    siteCategories: SiteCategory[];
    specialEventTypes: SpecialEventTypeDefinition[];
    onAddEmployee: (employeeData: NewEmployeeData) => Promise<void>;
    onUpdateEmployee: (employee: Employee) => Promise<void>;
    onDeleteEmployee: (id: string) => Promise<void>;
    onAddVehicle: (name: string, licensePlate: string) => Promise<void>;
    onUpdateVehicle: (vehicle: Vehicle) => Promise<void>;
    onDeleteVehicle: (id: string) => Promise<void>;
    onAddMaterial: (name: string, unit: string, price?: number) => Promise<void>;
    onUpdateMaterial: (material: Material) => Promise<void>;
    onDeleteMaterial: (id: string) => Promise<void>;
    onAddEmployeeGroup: (name: string) => Promise<void>;
    onUpdateEmployeeGroup: (group: EmployeeGroup) => Promise<void>;
    onDeleteEmployeeGroup: (id: string) => Promise<void>;
    onReorderEmployeeGroups: (draggedId: string, targetId: string) => Promise<void>;
    onAddChecklistTemplate: (name: string) => Promise<void>;
    onUpdateChecklistTemplate: (template: ChecklistTemplate) => Promise<void>;
    onDeleteChecklistTemplate: (id: string) => Promise<void>;
    onAddTool: (name: string) => Promise<void>;
    onUpdateTool: (tool: Tool) => Promise<void>;
    onDeleteTool: (id: string) => Promise<void>;
    onUpdateCompanyData: (data: CompanyData) => Promise<void>;
    onApproveVacationRequest: (requestId: string) => Promise<void>;
    onRejectVacationRequest: (requestId: string, reason: string) => Promise<void>;
    onAddRole: (name: string) => Promise<void>;
    onUpdateRole: (role: Role) => Promise<void>;
    onDeleteRole: (roleId: string) => Promise<void>;
    onViewEmployeeProfile: (employeeId: string) => void;
    onAddSite: (siteData: Omit<Site, 'id' | 'order' | 'customerPortal' | 'photos' | 'acceptanceProtocols' | 'appointments'>) => Promise<void>;
    onAddSpecialEventType: (name: string) => Promise<void>;
    onUpdateSpecialEventType: (eventType: SpecialEventTypeDefinition) => Promise<void>;
    onDeleteSpecialEventType: (id: string) => Promise<void>;
};

// --- Employee Management Tab ---
const ALL_PERMISSIONS: { id: Permission, label: string, group: string }[] = [
    // Mitarbeiter
    { id: 'employees:read', label: 'Lesen', group: 'Mitarbeiter' },
    { id: 'employees:write', label: 'Schreiben/Bearbeiten', group: 'Mitarbeiter' },
    { id: 'employees:manage-roles', label: 'Rollen verwalten', group: 'Mitarbeiter' },
    // Projekte & Kunden
    { id: 'projects:read', label: 'Lesen', group: 'Projekte' },
    { id: 'projects:write', label: 'Schreiben/Bearbeiten', group: 'Projekte' },
    { id: 'customers:read', label: 'Kunden ansehen', group: 'Kunden' },
    // Ressourcen
    { id: 'resources:read', label: 'Ansehen', group: 'Ressourcen' },
    // Abwesenheiten
    { id: 'absences:read', label: 'Lesen', group: 'Abwesenheiten' },
    { id: 'absences:write', label: 'Schreiben/Bearbeiten', group: 'Abwesenheiten' },
    // Berichte & Finanzen
    { id: 'reports:view', label: 'Berichte ansehen', group: 'Berichte' },
    { id: 'finances:view', label: 'Finanzen ansehen', group: 'Finanzen' },
    // Verwaltung
    { id: 'management:view-all', label: 'Verwaltung ansehen', group: 'Verwaltung' },
    { id: 'assistant:use', label: 'Einrichtungsassistent benutzen', group: 'Verwaltung' },
];

interface RoleItemProps {
    role: Role;
    onUpdateRole: (role: Role) => void;
    isExpanded: boolean;
    onToggle: () => void;
}

const RoleItem: React.FC<RoleItemProps> = ({ role, onUpdateRole, isExpanded, onToggle }) => {
    
    const handlePermissionToggle = (permission: Permission) => {
        const newPermissions = role.permissions.includes(permission)
            ? role.permissions.filter(p => p !== permission)
            : [...role.permissions, permission];
        onUpdateRole({ ...role, permissions: newPermissions });
    };

    const permissionGroups = ALL_PERMISSIONS.reduce((acc, p) => {
        if (!acc[p.group]) acc[p.group] = [];
        acc[p.group].push(p);
        return acc;
    }, {} as Record<string, { id: Permission, label: string }[]>);

    const isImmutableRole = role.id === 'role_admin';

    return (
        <div className="flex-grow">
            <div className="flex items-center cursor-pointer" onClick={onToggle}>
                <div onClick={e => e.stopPropagation()} className="flex-grow">
                     {isImmutableRole ? (
                        <p className="font-medium text-slate-700 dark:text-slate-200 p-1 -m-1">{role.name}</p>
                     ) : (
                        <EditableName item={role} onUpdate={onUpdateRole} />
                     )}
                </div>
                <span className="ml-auto text-xs text-slate-500 mr-2">{role.permissions.length} Berechtigungen</span>
                {isExpanded ? <ChevronUpIcon className="w-4 h-4 text-slate-500" /> : <ChevronDownIcon className="w-4 h-4 text-slate-500" />}
            </div>
            {isExpanded && (
                <div className="mt-4 pl-6 border-l-2 border-slate-200 dark:border-slate-700 animate-fade-in">
                    {isImmutableRole && <p className="text-xs italic text-amber-600 dark:text-amber-400 mb-3">Die Berechtigungen für die Admin-Rolle können nicht geändert werden.</p>}
                    <div className="space-y-4">
                    {Object.entries(permissionGroups).map(([groupName, permissions]) => (
                        <div key={groupName}>
                            <h5 className="font-semibold text-sm mb-2 text-slate-600 dark:text-slate-300">{groupName}</h5>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                                {permissions.map(p => (
                                    <label key={p.id} className={`flex items-center gap-2 text-sm ${isImmutableRole ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}>
                                        <input
                                            type="checkbox"
                                            checked={role.permissions.includes(p.id)}
                                            onChange={() => handlePermissionToggle(p.id)}
                                            onClick={e => e.stopPropagation()}
                                            disabled={isImmutableRole}
                                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary disabled:opacity-50"
                                        />
                                        {p.label}
                                    </label>
                                ))}
                            </div>
                        </div>
                    ))}
                    </div>
                </div>
            )}
            <style>{`
                 @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
                .animate-fade-in { animation: fade-in 0.3s ease-out; }
            `}</style>
        </div>
    );
};


const EmployeeManagementTab: React.FC<TabProps> = (props) => {
    const { employees, employeeGroups, roles, onAddEmployee, onUpdateEmployee, onDeleteEmployee, onAddEmployeeGroup, onUpdateEmployeeGroup, onDeleteEmployeeGroup, onReorderEmployeeGroups, onAddRole, onUpdateRole, onDeleteRole, onViewEmployeeProfile } = props;
    const [expandedRoleId, setExpandedRoleId] = useState<string | null>(null);
    const [isAddEmployeeModalOpen, setIsAddEmployeeModalOpen] = useState(false);

    const getRoleName = (roleId: string) => roles.find(r => r.id === roleId)?.name || 'N/A';
    const getGroupName = (groupId?: string) => employeeGroups.find(g => g.id === groupId)?.name || 'Ohne Gruppe';

    return (
        <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <ManagementCard title="Mitarbeiter verwalten" icon={<UsersIcon className="w-6 h-6" />}>
                     <button onClick={() => setIsAddEmployeeModalOpen(true)} className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600 mb-4">
                        <PlusIcon className="w-5 h-5"/>
                        Neuen Mitarbeiter anlegen
                    </button>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                        {employees.map(emp => (
                            <div key={emp.id} onClick={() => onViewEmployeeProfile(emp.id)} className="flex items-center p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-700/50 cursor-pointer">
                                 <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex-shrink-0 overflow-hidden mr-3">
                                    {emp.photoUrl ? (
                                        <img src={emp.photoUrl} alt={`${emp.firstName} ${emp.lastName}`} className="w-full h-full object-cover" />
                                    ) : (
                                        <UserCircleIcon className="w-full h-full text-slate-400" />
                                    )}
                                </div>
                                <div className="flex-grow">
                                    <p className="font-bold">{emp.firstName} {emp.lastName}</p>
                                    <p className="text-xs text-slate-500">{getRoleName(emp.roleId)} / {getGroupName(emp.groupId)}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </ManagementCard>
                <ManagementCard title="Mitarbeitergruppen" icon={<UsersIcon className="w-6 h-6" />}>
                    <DraggableList items={employeeGroups} onUpdate={onUpdateEmployeeGroup} onDelete={onDeleteEmployeeGroup} onReorder={onReorderEmployeeGroups}>
                        {(group) => <EditableName item={group} onUpdate={onUpdateEmployeeGroup} />}
                    </DraggableList>
                    <AddItemForm onAdd={onAddEmployeeGroup} placeholder="Neue Gruppe..." buttonText="Gruppe hinzufügen" />
                </ManagementCard>

                <ManagementCard title="Rollen & Berechtigungen" icon={<UsersIcon className="w-6 h-6" />}>
                    <DraggableList items={roles} onUpdate={onUpdateRole} onDelete={onDeleteRole}>
                        {(role) => (
                          <RoleItem
                              role={role}
                              onUpdateRole={onUpdateRole}
                              isExpanded={expandedRoleId === role.id}
                              onToggle={() => setExpandedRoleId(prev => prev === role.id ? null : role.id)}
                          />
                        )}
                    </DraggableList>
                    <AddItemForm onAdd={onAddRole} placeholder="Neue Rolle..." buttonText="Rolle hinzufügen" />
                </ManagementCard>
            </div>
            {isAddEmployeeModalOpen && (
                <AddEmployeeModal
                    onClose={() => setIsAddEmployeeModalOpen(false)}
                    onAddEmployee={onAddEmployee}
                    roles={roles}
                    employeeGroups={employeeGroups}
                />
            )}
        </>
    );
};

// --- Company Management Tab ---
const CompanyManagementTab: React.FC<TabProps> = ({ companyData, onUpdateCompanyData, vacationRequests, onApproveVacationRequest, onRejectVacationRequest }) => {
    const [localCompanyData, setLocalCompanyData] = useState(companyData);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const germanStates: { code: GermanState, name: string }[] = [
        { code: 'NATIONAL', name: 'Bundesweit (für Feiertage)' },
        { code: 'BW', name: 'Baden-Württemberg' },
        { code: 'BY', name: 'Bayern' },
        { code: 'BE', name: 'Berlin' },
        { code: 'BB', name: 'Brandenburg' },
        { code: 'HB', name: 'Bremen' },
        { code: 'HH', name: 'Hamburg' },
        { code: 'HE', name: 'Hessen' },
        { code: 'MV', name: 'Mecklenburg-Vorpommern' },
        { code: 'NI', name: 'Niedersachsen' },
        { code: 'NW', name: 'Nordrhein-Westfalen' },
        { code: 'RP', name: 'Rheinland-Pfalz' },
        { code: 'SL', name: 'Saarland' },
        { code: 'SN', name: 'Sachsen' },
        { code: 'ST', name: 'Sachsen-Anhalt' },
        { code: 'SH', name: 'Schleswig-Holstein' },
        { code: 'TH', name: 'Thüringen' },
    ];

    const handleCompanyDataChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        setLocalCompanyData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };
    
    const handleExport = () => {
        const state = dataService.getState();
        const dataStr = JSON.stringify(state, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        
        const exportFileDefaultName = `planungstafel_backup_${new Date().toISOString().split('T')[0]}.json`;
        
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
    };
    
    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const importedState = JSON.parse(event.target?.result as string);
                if (window.confirm("ACHTUNG: Möchten Sie wirklich alle aktuellen Daten mit dem Inhalt dieser Datei überschreiben? Diese Aktion kann nicht rückgängig gemacht werden.")) {
                    await dataService.importState(importedState);
                    alert("Daten erfolgreich importiert!");
                    window.location.reload();
                }
            } catch (error) {
                console.error("Import failed:", error);
                alert("Fehler beim Importieren der Datei. Stellen Sie sicher, dass es sich um eine gültige Backup-Datei handelt.");
            }
        };
        reader.readAsText(file);
    };

    const commonInputClass = "w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary";

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
            <ManagementCard title="Firmendaten" icon={<BuildingOfficeIcon className="w-6 h-6" />}>
                <div className="space-y-4">
                     <input name="name" value={localCompanyData.name} onChange={handleCompanyDataChange} placeholder="Firmenname" className={commonInputClass}/>
                     <textarea name="address" value={localCompanyData.address} onChange={handleCompanyDataChange} placeholder="Adresse" rows={2} className={commonInputClass}/>
                     <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <input name="zipCode" value={localCompanyData.zipCode || ''} onChange={handleCompanyDataChange} placeholder="PLZ" className={`${commonInputClass} sm:col-span-1`}/>
                        <input name="city" value={localCompanyData.city || ''} onChange={handleCompanyDataChange} placeholder="Stadt" className={`${commonInputClass} sm:col-span-2`}/>
                     </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         <input name="phone" value={localCompanyData.phone || ''} onChange={handleCompanyDataChange} placeholder="Telefon" className={commonInputClass}/>
                         <input name="email" value={localCompanyData.email || ''} onChange={handleCompanyDataChange} placeholder="E-Mail" className={commonInputClass}/>
                     </div>
                     <input name="website" value={localCompanyData.website || ''} onChange={handleCompanyDataChange} placeholder="Webseite" className={commonInputClass}/>
                     <select name="federalState" value={localCompanyData.federalState || 'NATIONAL'} onChange={handleCompanyDataChange} className={commonInputClass}>
                       {germanStates.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
                    </select>
                    <button onClick={() => onUpdateCompanyData(localCompanyData)} className="px-4 py-2 bg-primary text-white rounded-lg font-semibold hover:bg-primary-600">Speichern</button>
                </div>
            </ManagementCard>
            <ManagementCard title="Urlaubsanträge" icon={<CakeIcon className="w-6 h-6" />}>
                <div className="space-y-3">
                    {vacationRequests.filter(r => r.status === 'pending').map(req => (
                        <div key={req.id} className="p-3 rounded-lg bg-slate-100 dark:bg-slate-700">
                           {/* Display request info */}
                           <div className="flex justify-end gap-2 mt-2">
                               <button onClick={() => onApproveVacationRequest(req.id)} className="p-1 text-green-500 hover:bg-green-100 rounded-full"><CheckCircleIcon className="w-5 h-5"/></button>
                               <button onClick={() => {
                                   const reason = prompt("Grund für die Ablehnung (optional):");
                                   if (reason !== null) onRejectVacationRequest(req.id, reason);
                               }} className="p-1 text-red-500 hover:bg-red-100 rounded-full"><XCircleIcon className="w-5 h-5"/></button>
                           </div>
                        </div>
                    ))}
                     {vacationRequests.filter(r => r.status === 'pending').length === 0 && (
                        <p className="text-center text-sm text-slate-500 py-4">Keine offenen Anträge.</p>
                    )}
                </div>
            </ManagementCard>
            <ManagementCard title="Datensicherung & Wiederherstellung" icon={<CloudArrowUpIcon className="w-6 h-6" />}>
                <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleFileImport} />
                <div className="space-y-4">
                    <button onClick={handleExport} className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">
                        <ArrowLongDownIcon className="w-5 h-5"/>
                        Backup exportieren
                    </button>
                    <button onClick={handleImportClick} className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-200 dark:bg-slate-700 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600">
                        <CloudArrowUpIcon className="w-5 h-5"/>
                        Backup importieren
                    </button>
                    <div className="p-3 bg-red-50 dark:bg-red-900/30 rounded-lg text-red-800 dark:text-red-200 text-sm flex gap-2">
                        <ExclamationCircleIcon className="w-5 h-5 flex-shrink-0 mt-0.5" />
                        <div>
                            <span className="font-bold">Achtung:</span> Der Import überschreibt alle aktuellen Daten in der Anwendung unwiderruflich.
                        </div>
                    </div>
                </div>
            </ManagementCard>
        </div>
    );
};

// --- Resource Management Tab ---
const ResourceManagementTab: React.FC<TabProps> = (props) => {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <ManagementCard title="Fahrzeuge" icon={<TruckIcon className="w-6 h-6" />}>
                <DraggableList items={props.vehicles} onUpdate={props.onUpdateVehicle} onDelete={props.onDeleteVehicle}>
                     {(vehicle) => (
                        <div className="flex items-baseline gap-3">
                            <EditableName item={vehicle} onUpdate={props.onUpdateVehicle} />
                            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{vehicle.licensePlate}</span>
                        </div>
                     )}
                </DraggableList>
                <AddItemForm onAdd={(name, lp) => props.onAddVehicle(name, lp || '')} placeholder="Fahrzeugname..." buttonText="Hinzufügen" arg2Name="licensePlate" arg2Placeholder="Kennzeichen..." arg2Required />
            </ManagementCard>
            <ManagementCard title="Werkzeuge & Maschinen" icon={<WrenchScrewdriverIcon className="w-6 h-6" />}>
                <DraggableList items={props.tools} onUpdate={props.onUpdateTool} onDelete={props.onDeleteTool}>
                    {(tool) => <EditableName item={tool} onUpdate={props.onUpdateTool} />}
                </DraggableList>
                <AddItemForm onAdd={props.onAddTool} placeholder="Neues Werkzeug..." buttonText="Hinzufügen" />
            </ManagementCard>
            <ManagementCard title="Materialien" icon={<CubeIcon className="w-6 h-6" />}>
                <DraggableList items={props.materials} onUpdate={props.onUpdateMaterial} onDelete={props.onDeleteMaterial}>
                    {(material) => <EditableName item={material} onUpdate={props.onUpdateMaterial} />}
                </DraggableList>
                <AddItemForm onAdd={(name, unit) => props.onAddMaterial(name, unit || 'Stk')} placeholder="Materialname..." buttonText="Hinzufügen" arg2Name="unit" arg2Placeholder="Einheit (z.B. l, m², Stk)" />
            </ManagementCard>
        </div>
    );
};

// --- Template Management Tab ---
const TemplateManagementTab: React.FC<TabProps> = (props) => {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <ManagementCard title="Mitarbeitergruppen" icon={<UsersIcon className="w-6 h-6" />}>
                <DraggableList items={props.employeeGroups} onUpdate={props.onUpdateEmployeeGroup} onDelete={props.onDeleteEmployeeGroup} onReorder={props.onReorderEmployeeGroups}>
                     {(group) => <EditableName item={group} onUpdate={props.onUpdateEmployeeGroup} />}
                </DraggableList>
                <AddItemForm onAdd={props.onAddEmployeeGroup} placeholder="Neue Gruppe..." buttonText="Gruppe hinzufügen" />
            </ManagementCard>
             <ManagementCard title="Checklisten-Vorlagen" icon={<ClipboardIcon className="w-6 h-6" />}>
                <DraggableList items={props.checklistTemplates} onUpdate={props.onUpdateChecklistTemplate} onDelete={props.onDeleteChecklistTemplate}>
                    {(template) => <EditableName item={template} onUpdate={props.onUpdateChecklistTemplate} />}
                </DraggableList>
                <AddItemForm onAdd={props.onAddChecklistTemplate} placeholder="Neue Checkliste..." buttonText="Vorlage hinzufügen" />
            </ManagementCard>
        </div>
    );
};

// --- Absence Management Tab ---
const AbsenceManagementTab: React.FC<TabProps> = ({ specialEventTypes, onUpdateSpecialEventType, onDeleteSpecialEventType, onAddSpecialEventType }) => {
    const canWrite = dataService.hasPermission('absences:write');
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <ManagementCard title="Abwesenheitstypen" icon={<TagIcon className="w-6 h-6" />}>
                <DraggableList
                    items={specialEventTypes}
                    onUpdate={canWrite ? onUpdateSpecialEventType : async () => {}}
                    onDelete={canWrite ? onDeleteSpecialEventType : async () => {}}
                >
                     {(evt) => {
                        const Icon = SPECIAL_EVENT_ICONS[evt.icon] || SPECIAL_EVENT_ICONS.default;
                        return (
                             <div className="flex items-center gap-3">
                                <div className="w-6 h-6 rounded-md flex-shrink-0 flex items-center justify-center" style={{ backgroundColor: evt.color }}>
                                    <Icon className="w-4 h-4 text-white" />
                                </div>
                                {canWrite ? (
                                    <EditableName item={evt} onUpdate={onUpdateSpecialEventType} />
                                ) : (
                                    <p className="font-medium text-slate-700 dark:text-slate-200">{evt.name}</p>
                                )}
                            </div>
                        )
                    }}
                </DraggableList>
                {canWrite && <AddItemForm onAdd={onAddSpecialEventType} placeholder="Neuer Abwesenheitstyp..." buttonText="Hinzufügen" />}
            </ManagementCard>
        </div>
    );
};


// --- Main ManagementPage Component ---
type ManagementPageProps = TabProps & {
    activeTab: 'employees' | 'company' | 'resources' | 'templates' | 'absences';
    onTabChange: (tab: 'employees' | 'company' | 'resources' | 'templates' | 'absences') => void;
}

const TabButton: React.FC<{
    label: string;
    icon: React.ReactNode;
    isActive: boolean;
    onClick: () => void;
}> = ({ label, icon, isActive, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold rounded-t-lg border-b-2 transition-colors ${
            isActive
                ? 'border-primary text-primary'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
        }`}
    >
        {icon}
        <span className="hidden sm:inline">{label}</span>
    </button>
);

const ManagementPage: React.FC<ManagementPageProps> = (props) => {
    const [isAssistantOpen, setIsAssistantOpen] = useState(false);
    
    const accessibleTabs = useMemo(() => {
        return [
            { id: 'employees', label: 'Mitarbeiter & Berechtigungen', icon: <UsersIcon className="w-5 h-5" />, requiredPermission: 'employees:read' },
            { id: 'company', label: 'Unternehmen', icon: <BuildingOfficeIcon className="w-5 h-5" />, requiredPermission: 'management:view-all' },
            { id: 'resources', label: 'Ressourcen', icon: <WrenchScrewdriverIcon className="w-5 h-5" />, requiredPermission: 'resources:read' },
            { id: 'templates', label: 'Vorlagen & Gruppen', icon: <ClipboardIcon className="w-5 h-5" />, requiredPermission: 'employees:write' },
            { id: 'absences', label: 'Abwesenheiten', icon: <TagIcon className="w-5 h-5" />, requiredPermission: 'absences:read' },
        ].filter(tab => dataService.hasPermission(tab.requiredPermission as Permission));
    }, []); // Empty dependency array is fine as permissions for a session are static.

    useEffect(() => {
        // If the currently active tab is no longer accessible due to permission changes,
        // switch to the first accessible tab.
        if (accessibleTabs.length > 0 && !accessibleTabs.some(t => t.id === props.activeTab)) {
            props.onTabChange(accessibleTabs[0].id as any);
        }
    }, [props.activeTab, accessibleTabs, props.onTabChange]);
// FIX: Added a return statement with JSX to the component, which was missing. This resolves the TypeScript error.
    return (
        <div className="p-4 sm:p-6 lg:p-8 h-full flex flex-col bg-slate-50 dark:bg-slate-950">
            <header className="flex-shrink-0 flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Verwaltung</h2>
                    <p className="mt-1 text-md text-slate-600 dark:text-slate-400">
                        Zentrale Konfiguration der Anwendung, Mitarbeiter, Ressourcen und Vorlagen.
                    </p>
                </div>
                <button
                    onClick={() => setIsAssistantOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600"
                >
                    <SparklesIcon className="w-5 h-5" />
                    Einrichtungs-Assistent
                </button>
            </header>
            <nav className="flex-shrink-0 flex border-b border-slate-200 dark:border-slate-800 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 overflow-x-auto">
                {accessibleTabs.map(tab => (
                    <TabButton
                        key={tab.id}
                        label={tab.label}
                        icon={tab.icon}
                        isActive={props.activeTab === tab.id}
                        onClick={() => props.onTabChange(tab.id as any)}
                    />
                ))}
            </nav>
            <div className="flex-grow overflow-y-auto pt-8 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
                {props.activeTab === 'employees' && <EmployeeManagementTab {...props} />}
                {props.activeTab === 'company' && <CompanyManagementTab {...props} />}
                {props.activeTab === 'resources' && <ResourceManagementTab {...props} />}
                {props.activeTab === 'templates' && <TemplateManagementTab {...props} />}
                {props.activeTab === 'absences' && <AbsenceManagementTab {...props} />}
            </div>
            {isAssistantOpen && (
                <SetupAssistantModal
                    onClose={() => setIsAssistantOpen(false)}
                    onAddSite={props.onAddSite}
                    onAddEmployee={props.onAddEmployee}
                    siteCategories={props.siteCategories}
                    roles={props.roles}
                    employeeGroups={props.employeeGroups}
                    employees={props.employees}
                />
            )}
        </div>
    );
};

export default ManagementPage;
