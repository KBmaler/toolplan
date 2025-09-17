import React, { useState } from 'react';
import type { Site, SiteCategory, NewEmployeeData, Role, EmployeeGroup, PaintTone, Employee } from '../types';
import { CloseIcon, BuildingOfficeIcon, UserCircleIcon, CheckCircleIcon, PlusIcon, TrashIcon, PaletteIcon, LockClosedIcon, MapPinIcon, PhoneIcon, EnvelopeIcon, InformationCircleIcon, ChartBarIcon, CubeIcon, CakeIcon, CalendarIcon, UsersIcon, TagIcon } from './icons';
import { PRESET_COLORS } from '../data/constants';
import { QualificationsInput } from './ManagementComponents';
import { dataService } from '../data/service';

interface SetupAssistantModalProps {
    onClose: () => void;
    onAddSite: (siteData: Omit<Site, 'id' | 'order' | 'customerPortal' | 'photos' | 'acceptanceProtocols' | 'appointments'>) => Promise<void>;
    onAddEmployee: (employeeData: NewEmployeeData) => Promise<void>;
    siteCategories: SiteCategory[];
    roles: Role[];
    employeeGroups: EmployeeGroup[];
    employees: Employee[];
}

const commonInputClass = "w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary";
const commonLabelClass = "text-sm font-medium text-slate-600 dark:text-slate-300 mb-1 block";

const EditableInfoItem: React.FC<{ icon: React.ReactNode, label: string, children: React.ReactNode }> = ({ icon, label, children }) => (
    <div>
        <label className="text-sm font-medium text-slate-600 dark:text-slate-300 flex items-center gap-2 mb-1.5">
            {icon}
            {label}
        </label>
        {children}
    </div>
);

const ProgressIndicator: React.FC<{ steps: number; current: number }> = ({ steps, current }) => (
    <div className="flex items-center justify-center gap-2">
        {Array.from({ length: steps }).map((_, index) => (
            <div key={index} className={`w-2.5 h-2.5 rounded-full transition-colors ${index < current ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
        ))}
    </div>
);


const SetupAssistantModal: React.FC<SetupAssistantModalProps> = ({ onClose, onAddSite, onAddEmployee, siteCategories, roles, employeeGroups, employees }) => {
    type Step = 'welcome' | 'project-1' | 'project-2' | 'project-3' | 'project-4' | 'project-5' | 'employee-1' | 'employee-2' | 'success';
    const [step, setStep] = useState<Step>('welcome');

    const [projectData, setProjectData] = useState<Partial<Site>>({
        name: '', color: PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)], address: '',
        customerContactName: '', customerContactPhone: '', customerContactEmail: '', customerNotes: '',
        bauherr: '', bauleiter: '', architekt: '', safeCode: '', paintTones: [],
        angebotssumme: undefined, budgetHours: undefined, budgetMaterialCost: undefined,
    });
    
    const initialRoleId = roles.find(r => r.name.toLowerCase() === 'mitarbeiter')?.id || roles[0]?.id || '';
    const [employeeData, setEmployeeData] = useState<Partial<NewEmployeeData>>({
        firstName: '', lastName: '', email: '', password: '', roleId: initialRoleId, phone: '', address: '',
        birthday: '', hireDate: ''
    });

    const [successMessage, setSuccessMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const canViewFinances = dataService.hasPermission('finances:view');
    const projectStepsCount = canViewFinances ? 5 : 4;

    const handleDataChange = (setter: React.Dispatch<React.SetStateAction<any>>) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        setter((prev: any) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handlePaintToneChange = (index: number, field: 'area' | 'tone', value: string) => {
        setProjectData(prev => {
            const newPaintTones = [...(prev.paintTones || [])];
            const currentTone = newPaintTones[index] || { id: `pt-${Date.now()}-${index}`, area: '', tone: '' };
            newPaintTones[index] = { ...currentTone, [field]: value };
            return { ...prev, paintTones: newPaintTones };
        });
    };

    const handleAddPaintTone = () => {
        setProjectData(prev => ({
            ...prev,
            paintTones: [...(prev.paintTones || []), { id: `pt-${Date.now()}`, area: '', tone: '' }],
        }));
    };

    const handleRemovePaintTone = (id: string) => {
        setProjectData(prev => ({
            ...prev,
            paintTones: (prev.paintTones || []).filter(pt => pt.id !== id),
        }));
    };


    const handleSaveProject = async () => {
        setError('');
        if (!projectData.name) {
            setError("Bitte geben Sie einen Projektnamen an.");
            return;
        }
        setLoading(true);
        try {
            await onAddSite(projectData as Omit<Site, 'id' | 'order' | 'customerPortal' | 'photos' | 'acceptanceProtocols' | 'appointments'>);
            setSuccessMessage(`Projekt "${projectData.name}" wurde erfolgreich angelegt.`);
            setStep('success');
            setProjectData({ name: '', color: PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)] }); // Reset form
        } catch (err: any) {
            setError(err.message || "Projekt konnte nicht gespeichert werden.");
        } finally {
            setLoading(false);
        }
    };

    const handleSaveEmployee = async () => {
        setError('');
        const { firstName, lastName, email, password, roleId } = employeeData;
        if (!firstName || !lastName || !email || !password || !roleId) {
            setError("Alle Felder mit * sind Pflichtfelder.");
            return;
        }
        if (password.length < 6) {
            setError("Das Passwort muss mindestens 6 Zeichen lang sein.");
            return;
        }
        setLoading(true);
        try {
            await onAddEmployee(employeeData as NewEmployeeData);
            setSuccessMessage(`Mitarbeiter "${firstName} ${lastName}" wurde erfolgreich angelegt.`);
            setStep('success');
            setEmployeeData({ firstName: '', lastName: '', email: '', password: '', roleId: initialRoleId }); // Reset form
        } catch (err: any) {
            setError(err.message || "Mitarbeiter konnte nicht gespeichert werden.");
        } finally {
            setLoading(false);
        }
    };
    
    const renderContent = () => {
        switch(step) {
            case 'welcome':
                return (
                     <div className="text-center">
                        <h3 className="text-xl font-bold">Willkommen beim Einrichtungs-Assistenten!</h3>
                        <p className="mt-2 text-slate-600 dark:text-slate-400">Was möchten Sie als Erstes tun?</p>
                        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <button onClick={() => { setStep('project-1'); setError(''); }} className="p-6 border-2 border-dashed border-slate-300 hover:border-primary hover:bg-primary-50 dark:border-slate-600 dark:hover:bg-primary-900/50 dark:hover:border-primary-700 rounded-lg flex flex-col items-center justify-center transition-colors">
                                <BuildingOfficeIcon className="w-10 h-10 text-primary mb-2"/>
                                <span className="font-semibold">Projekt anlegen</span>
                            </button>
                             <button onClick={() => { setStep('employee-1'); setError(''); }} className="p-6 border-2 border-dashed border-slate-300 hover:border-primary hover:bg-primary-50 dark:border-slate-600 dark:hover:bg-primary-900/50 dark:hover:border-primary-700 rounded-lg flex flex-col items-center justify-center transition-colors">
                                <UserCircleIcon className="w-10 h-10 text-primary mb-2"/>
                                <span className="font-semibold">Mitarbeiter anlegen</span>
                            </button>
                        </div>
                    </div>
                );
            case 'project-1':
                return (
                    <div className="space-y-4">
                        <ProgressIndicator steps={projectStepsCount} current={1} />
                        <h4 className="font-bold text-lg text-center mt-4 mb-6">Schritt 1: Projekt-Stammdaten</h4>
                        <EditableInfoItem icon={<BuildingOfficeIcon className="w-5 h-5" />} label="Projektname*"><input name="name" type="text" value={projectData.name} onChange={handleDataChange(setProjectData)} required className={commonInputClass} autoFocus/></EditableInfoItem>
                        <EditableInfoItem icon={<MapPinIcon className="w-5 h-5" />} label="Adresse"><input name="address" type="text" value={projectData.address} onChange={handleDataChange(setProjectData)} className={commonInputClass}/></EditableInfoItem>
                        <EditableInfoItem icon={<TagIcon className="w-5 h-5" />} label="Projekt-Nr."><input name="projectNumber" type="text" value={projectData.projectNumber || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass}/></EditableInfoItem>
                        <EditableInfoItem icon={<TagIcon className="w-5 h-5" />} label="Kostenstelle"><input name="costCenter" type="text" value={projectData.costCenter || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass}/></EditableInfoItem>
                        <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Zuständiger Bauleiter">
                            <select name="projectManagerId" value={projectData.projectManagerId || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass}>
                                <option value="">Kein fester Ansprechpartner</option>
                                {employees.map(emp => (
                                    <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</option>
                                ))}
                            </select>
                        </EditableInfoItem>
                        <EditableInfoItem icon={<TagIcon className="w-5 h-5" />} label="Kategorie"><select name="categoryId" value={projectData.categoryId || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass}><option value="">Keine Kategorie</option>{siteCategories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}</select></EditableInfoItem>
                        <EditableInfoItem icon={<div className="w-5 h-5 rounded-full" style={{backgroundColor: projectData.color}} />} label="Farbe"><input name="color" type="color" value={projectData.color} onChange={handleDataChange(setProjectData)} className="w-full h-10 p-1 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer"/></EditableInfoItem>
                    </div>
                );
            case 'project-2':
                 return (
                    <div className="space-y-4">
                        <ProgressIndicator steps={projectStepsCount} current={2} />
                        <h4 className="font-bold text-lg text-center mt-4 mb-6">Schritt 2: Projekt-Team</h4>
                        <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Bauherr"><input name="bauherr" type="text" value={projectData.bauherr || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass} autoFocus/></EditableInfoItem>
                        <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Bauleiter"><input name="bauleiter" type="text" value={projectData.bauleiter || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass}/></EditableInfoItem>
                        <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Architekt"><input name="architekt" type="text" value={projectData.architekt || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass}/></EditableInfoItem>
                    </div>
                 );
             case 'project-3':
                 return (
                    <div className="space-y-4">
                        <ProgressIndicator steps={projectStepsCount} current={3} />
                        <h4 className="font-bold text-lg text-center mt-4 mb-6">Schritt 3: Auftraggeber</h4>
                        <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Name"><input name="customerContactName" type="text" value={projectData.customerContactName || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass} autoFocus/></EditableInfoItem>
                        <EditableInfoItem icon={<PhoneIcon className="w-5 h-5" />} label="Telefon"><input name="customerContactPhone" type="tel" value={projectData.customerContactPhone || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass}/></EditableInfoItem>
                        <EditableInfoItem icon={<EnvelopeIcon className="w-5 h-5" />} label="E-Mail"><input name="customerContactEmail" type="email" value={projectData.customerContactEmail || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass}/></EditableInfoItem>
                        <EditableInfoItem icon={<InformationCircleIcon className="w-5 h-5" />} label="Notizen"><textarea name="customerNotes" value={projectData.customerNotes || ''} onChange={handleDataChange(setProjectData)} rows={2} className={commonInputClass}/></EditableInfoItem>
                    </div>
                 );
            case 'project-4':
                return (
                     <div className="space-y-4">
                        <ProgressIndicator steps={projectStepsCount} current={4} />
                        <h4 className="font-bold text-lg text-center mt-4 mb-6">Schritt 4: Details</h4>
                        <EditableInfoItem icon={<LockClosedIcon className="w-5 h-5" />} label="Tresorcode / Zugang"><input name="safeCode" type="text" value={projectData.safeCode || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass} autoFocus/></EditableInfoItem>
                        <EditableInfoItem icon={<PaletteIcon className="w-5 h-5" />} label="Farbtöne">
                            <div className="space-y-2">
                                {(projectData.paintTones || []).map((pt, index) => (
                                    <div key={pt.id} className="flex items-center gap-2">
                                        <input type="text" placeholder="Bereich (z.B. Wände)" value={pt.area} onChange={(e) => handlePaintToneChange(index, 'area', e.target.value)} className={commonInputClass}/>
                                        <input type="text" placeholder="Farbton (z.B. RAL 9010)" value={pt.tone} onChange={(e) => handlePaintToneChange(index, 'tone', e.target.value)} className={commonInputClass}/>
                                        <button type="button" onClick={() => handleRemovePaintTone(pt.id)} className="p-2 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-full"><TrashIcon className="w-4 h-4" /></button>
                                    </div>
                                ))}
                                <button type="button" onClick={handleAddPaintTone} className="flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary-700 transition"><PlusIcon className="w-4 h-4" /> Farbton hinzufügen</button>
                            </div>
                        </EditableInfoItem>
                    </div>
                );
            case 'project-5':
                if (!canViewFinances) return null;
                return (
                     <div className="space-y-4">
                        <ProgressIndicator steps={projectStepsCount} current={5} />
                        <h4 className="font-bold text-lg text-center mt-4 mb-6">Schritt 5: Budget & Finanzen</h4>
                        <EditableInfoItem icon={<CubeIcon className="w-5 h-5" />} label="Angebotssumme (€)"><input name="angebotssumme" type="number" step="0.01" value={projectData.angebotssumme || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass} autoFocus/></EditableInfoItem>
                        <EditableInfoItem icon={<ChartBarIcon className="w-5 h-5" />} label="Budget Stunden"><input name="budgetHours" type="number" step="0.5" value={projectData.budgetHours || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass}/></EditableInfoItem>
                        <EditableInfoItem icon={<CubeIcon className="w-5 h-5" />} label="Budget Material (€)"><input name="budgetMaterialCost" type="number" step="1" value={projectData.budgetMaterialCost || ''} onChange={handleDataChange(setProjectData)} className={commonInputClass}/></EditableInfoItem>
                    </div>
                );
            case 'employee-1':
                 return (
                     <div className="space-y-4">
                        <ProgressIndicator steps={2} current={1} />
                        <h4 className="font-bold text-lg text-center mt-4 mb-6">Schritt 1: Benutzerkonto erstellen</h4>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className={commonLabelClass}>Vorname*</label><input name="firstName" value={employeeData.firstName} onChange={handleDataChange(setEmployeeData)} required className={commonInputClass} autoFocus/></div>
                            <div><label className={commonLabelClass}>Nachname*</label><input name="lastName" value={employeeData.lastName} onChange={handleDataChange(setEmployeeData)} required className={commonInputClass}/></div>
                        </div>
                        <div><label className={commonLabelClass}>E-Mail-Adresse*</label><input name="email" type="email" value={employeeData.email} onChange={handleDataChange(setEmployeeData)} required className={commonInputClass}/></div>
                        <div><label className={commonLabelClass}>Passwort*</label><input name="password" type="password" value={employeeData.password} onChange={handleDataChange(setEmployeeData)} required placeholder="Mind. 6 Zeichen" className={commonInputClass}/></div>
                        <div><label className={commonLabelClass}>Rolle*</label><select name="roleId" value={employeeData.roleId} onChange={handleDataChange(setEmployeeData)} required className={commonInputClass}>{roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
                     </div>
                );
            case 'employee-2':
                 return (
                     <div className="space-y-4">
                        <ProgressIndicator steps={2} current={2} />
                        <h4 className="font-bold text-lg text-center mt-4 mb-6">Schritt 2: Profildetails (optional)</h4>
                        <div><label className={commonLabelClass}>Telefon</label><input name="phone" type="tel" value={employeeData.phone} onChange={handleDataChange(setEmployeeData)} className={commonInputClass} autoFocus/></div>
                        <div><label className={commonLabelClass}>Adresse</label><input name="address" value={employeeData.address} onChange={handleDataChange(setEmployeeData)} className={commonInputClass}/></div>
                        <div><label className={commonLabelClass}>Geburtstag</label><input name="birthday" type="date" value={employeeData.birthday} onChange={handleDataChange(setEmployeeData)} className={commonInputClass}/></div>
                        <div><label className={commonLabelClass}>Eintrittsdatum</label><input name="hireDate" type="date" value={employeeData.hireDate} onChange={handleDataChange(setEmployeeData)} className={commonInputClass}/></div>
                    </div>
                 );
            case 'success':
                return (
                    <div className="text-center">
                        <CheckCircleIcon className="w-16 h-16 text-green-500 mx-auto mb-4"/>
                        <h3 className="text-xl font-bold">Erfolgreich!</h3>
                        <p className="mt-2 text-slate-600 dark:text-slate-400">{successMessage}</p>
                    </div>
                );
        }
    }
    
    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4">
            <div className={`bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl p-0 relative flex flex-col max-h-[90vh] transition-all`} onClick={e => e.stopPropagation()}>
                <div className="flex-shrink-0 flex justify-between items-center p-6 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-700 dark:text-slate-200">Einrichtungs-Assistent</h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors -m-2 p-2" aria-label="Schließen">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>

                <div className="px-6 py-8 flex-grow overflow-y-auto">
                    {renderContent()}
                    {error && <p className="mt-4 text-sm text-red-500 text-center">{error}</p>}
                </div>

                <div className="flex-shrink-0 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50 p-6 border-t border-slate-200 dark:border-slate-700">
                    <div>
                        {step === 'project-2' && <button onClick={() => setStep('project-1')} className="px-4 py-2 text-sm font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700">Zurück</button>}
                        {step === 'project-3' && <button onClick={() => setStep('project-2')} className="px-4 py-2 text-sm font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700">Zurück</button>}
                        {step === 'project-4' && <button onClick={() => setStep('project-3')} className="px-4 py-2 text-sm font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700">Zurück</button>}
                        {step === 'project-5' && <button onClick={() => setStep('project-4')} className="px-4 py-2 text-sm font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700">Zurück</button>}
                        {step === 'employee-2' && <button onClick={() => setStep('employee-1')} className="px-4 py-2 text-sm font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700">Zurück</button>}
                        {(step.startsWith('project-') || step.startsWith('employee-')) && <button onClick={() => setStep('welcome')} className="px-4 py-2 text-sm font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700">Abbrechen</button>}
                    </div>
                    <div>
                         {step === 'project-1' && <button onClick={() => setStep('project-2')} className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">Weiter</button>}
                         {step === 'project-2' && <button onClick={() => setStep('project-3')} className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">Weiter</button>}
                         {step === 'project-3' && <button onClick={() => setStep('project-4')} className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">Weiter</button>}
                         {step === 'project-4' && <button onClick={canViewFinances ? () => setStep('project-5') : handleSaveProject} disabled={loading} className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600 disabled:opacity-50">{canViewFinances ? 'Weiter zum Budget' : 'Projekt speichern'}</button>}
                         {step === 'project-5' && <button onClick={handleSaveProject} disabled={loading} className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600 disabled:opacity-50">{loading ? 'Wird gespeichert...' : 'Projekt speichern'}</button>}
                         
                         {step === 'employee-1' && <button onClick={() => setStep('employee-2')} className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">Weiter</button>}
                         {step === 'employee-2' && <button onClick={handleSaveEmployee} disabled={loading} className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600 disabled:opacity-50">{loading ? 'Wird erstellt...' : 'Mitarbeiter erstellen'}</button>}

                         {step === 'success' && <button onClick={onClose} className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">Schließen</button>}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SetupAssistantModal;