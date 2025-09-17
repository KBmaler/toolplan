import React, { useState, useEffect } from 'react';
import type { Employee, Role, EmployeeGroup } from '../types';
import { CloseIcon, ExclamationCircleIcon, ClipboardIcon, CheckIcon } from './icons';
import { QualificationsInput } from './ManagementComponents';
import { dataService } from '../data/service';

type NewEmployeeData = Omit<Employee, 'id' | 'order' | 'pushSubscriptions' | 'dashboardNotes'> & { password: string };

interface AddEmployeeModalProps {
    onClose: () => void;
    onAddEmployee: (employeeData: NewEmployeeData) => Promise<void>;
    roles: Role[];
    employeeGroups: EmployeeGroup[];
}

// --- Reusable Code Block with Copy Button ---
const CodeBlock: React.FC<{ command: string; }> = ({ command }) => {
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(command.trim()).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }).catch(err => {
            console.error('Failed to copy command: ', err);
        });
    };

    return (
        <div className="relative bg-slate-900/80 text-white p-3 pr-10 rounded-md my-1 group font-mono">
            <pre className="text-[11px] whitespace-pre-wrap break-all"><code>{command.trim()}</code></pre>
            <button 
                onClick={handleCopy}
                title="Befehl kopieren"
                className="absolute top-2 right-2 p-1.5 bg-white/10 rounded-md opacity-50 group-hover:opacity-100 focus:opacity-100 transition-opacity"
            >
                {copied ? <CheckIcon className="w-4 h-4 text-green-400" /> : <ClipboardIcon className="w-4 h-4 text-white/70" />}
            </button>
        </div>
    );
};

const commonInputClass = "w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary";
const commonLabelClass = "text-sm font-medium text-slate-600 dark:text-slate-300 mb-1 block";

type CheckStatus = 'checking' | 'success' | 'error';

const AddEmployeeModal: React.FC<AddEmployeeModalProps> = ({ onClose, onAddEmployee, roles, employeeGroups }) => {
    
    const [checkStatus, setCheckStatus] = useState<CheckStatus>('checking');
    const [checkError, setCheckError] = useState<string | null>(null);
    const [visible, setVisible] = useState(false);

    const initialRoleId = roles.find(r => r.name.toLowerCase() === 'mitarbeiter')?.id || roles[0]?.id || '';
    
    const [formData, setFormData] = useState<Partial<NewEmployeeData>>({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        phone: '',
        address: '',
        birthday: '',
        groupId: '',
        qualifications: [],
        hourlyRate: undefined,
        roleId: initialRoleId,
        apprenticeshipStartDate: '',
        hireDate: '',
    });
    
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    const canViewFinances = dataService.hasPermission('finances:view');

    useEffect(() => {
        const timer = setTimeout(() => setVisible(true), 10);
        return () => clearTimeout(timer);
    }, []);

    const handleClose = () => {
        setVisible(false);
        setTimeout(onClose, 200);
    };


    useEffect(() => {
        const runCheck = async () => {
            try {
                await dataService.checkAdminFunctionality();
                setCheckStatus('success');
            } catch (err: any) {
                setCheckError(err.message || 'Ein unbekannter Konfigurationsfehler ist aufgetreten.');
                setCheckStatus('error');
            }
        };
        runCheck();
    }, []);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!formData.firstName || !formData.lastName || !formData.email || !formData.password || !formData.roleId) {
            setError("Vorname, Nachname, E-Mail, Passwort und Rolle sind Pflichtfelder.");
            return;
        }
        if (formData.password.length < 6) {
             setError("Das Passwort muss mindestens 6 Zeichen lang sein.");
             return;
        }

        setLoading(true);
        const employeeData: NewEmployeeData = {
            ...formData,
            firstName: formData.firstName,
            lastName: formData.lastName,
            email: formData.email,
            password: formData.password,
            roleId: formData.roleId
        } as NewEmployeeData;

        try {
            await onAddEmployee(employeeData);
            handleClose();
        } catch (err: any) {
            setError(err.message || 'Ein unbekannter Fehler ist aufgetreten.');
        } finally {
            setLoading(false);
        }
    };
    
    const renderContent = () => {
        if (checkStatus === 'checking') {
            return (
                <div className="flex flex-col items-center justify-center p-8 text-center h-64">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="mt-4 font-semibold text-slate-600 dark:text-slate-300">Prüfe Server-Konfiguration...</p>
                </div>
            );
        }
        
        if (checkStatus === 'error') {
            const isSecretError = checkError?.includes('Secret');

            let solution = null;
            if (isSecretError) {
                 solution = (
                    <div className="mt-4 text-sm">
                        <p className="font-bold">Lösung:</p>
                        <p>Die häufigste Ursache sind fehlende Admin-Rechte für die Server-Funktion. Bitte führen Sie die folgenden Befehle im Terminal aus (ersetzen Sie die Platzhalter durch Ihre echten Daten aus den Supabase-Projekteinstellungen):</p>
                        <CodeBlock command='supabase secrets set CUSTOM_SUPABASE_URL="Ihre-Projekt-URL-hier-einfügen"' />
                        <CodeBlock command='supabase secrets set CUSTOM_SUPABASE_SERVICE_ROLE_KEY="Ihr-Service-Role-Key-hier-einfügen"' />
                        <p className="font-bold mt-2">Wichtig:</p>
                        <p>Nachdem Sie die Secrets gesetzt haben, müssen Sie die Funktion neu bereitstellen, damit die Änderungen wirksam werden:</p>
                        <CodeBlock command='supabase functions deploy manage-user --no-verify-jwt' />
                    </div>
                );
            }

            return (
                 <div className="overflow-y-auto px-6 sm:px-8 py-6">
                    <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg border border-red-200 dark:border-red-700 text-red-800 dark:text-red-200">
                        <div className="flex items-center gap-3">
                            <ExclamationCircleIcon className="w-6 h-6 flex-shrink-0"/>
                            <h3 className="text-lg font-bold">Server-Konfigurationsfehler</h3>
                        </div>
                        <p className="mt-3 text-sm">Das Hinzufügen von Mitarbeitern ist derzeit nicht möglich, da die Server-Konfiguration unvollständig oder veraltet ist.</p>
                        <div className="mt-3 pt-3 border-t border-red-200/50 dark:border-red-700/50 text-xs font-mono whitespace-pre-wrap">{checkError}</div>
                        {solution}
                        <p className="mt-4 text-sm">Eine vollständige Anleitung finden Sie in den Kommentaren der Datei <code className="text-xs bg-red-100 dark:bg-red-800 p-1 rounded">data/supabaseClient.ts</code>.</p>
                    </div>
                </div>
            );
        }

        return (
            <form id="add-employee-form" onSubmit={handleSubmit} className="flex-grow overflow-y-auto px-6 sm:px-8 py-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    {/* Core Info */}
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="firstName" className={commonLabelClass}>Vorname*</label>
                                <input id="firstName" name="firstName" type="text" value={formData.firstName} onChange={handleInputChange} className={commonInputClass} required/>
                            </div>
                            <div>
                                <label htmlFor="lastName" className={commonLabelClass}>Nachname*</label>
                                <input id="lastName" name="lastName" type="text" value={formData.lastName} onChange={handleInputChange} className={commonInputClass} required/>
                            </div>
                        </div>
                        <div>
                            <label htmlFor="email" className={commonLabelClass}>E-Mail-Adresse*</label>
                            <input id="email" name="email" type="email" value={formData.email} onChange={handleInputChange} className={commonInputClass} required/>
                        </div>
                         <div>
                            <label htmlFor="password" className={commonLabelClass}>Initiales Passwort*</label>
                            <input id="password" name="password" type="password" value={formData.password} onChange={handleInputChange} className={commonInputClass} required placeholder="Mind. 6 Zeichen"/>
                        </div>
                    </div>
                    {/* Profile Info */}
                    <div className="space-y-4">
                        <div>
                            <label htmlFor="roleId" className={commonLabelClass}>Rolle*</label>
                            <select id="roleId" name="roleId" value={formData.roleId} onChange={handleInputChange} className={commonInputClass} required>
                                {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="groupId" className={commonLabelClass}>Gruppe</label>
                            <select id="groupId" name="groupId" value={formData.groupId || ''} onChange={handleInputChange} className={commonInputClass}>
                                <option value="">Keine Gruppe</option>
                                {employeeGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                            </select>
                        </div>
                         <div>
                            <label className={commonLabelClass}>Qualifikationen</label>
                            <QualificationsInput value={formData.qualifications || []} onChange={quals => setFormData(p => ({...p, qualifications: quals}))} />
                         </div>
                    </div>
                </div>
                 <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                      <div>
                        <label htmlFor="phone" className={commonLabelClass}>Telefon</label>
                        <input id="phone" name="phone" type="tel" value={formData.phone || ''} onChange={handleInputChange} className={commonInputClass}/>
                    </div>
                     <div>
                        <label htmlFor="birthday" className={commonLabelClass}>Geburtstag</label>
                        <input id="birthday" name="birthday" type="date" value={formData.birthday || ''} onChange={handleInputChange} className={commonInputClass}/>
                    </div>
                    <div className="md:col-span-2">
                        <label htmlFor="address" className={commonLabelClass}>Adresse</label>
                        <input id="address" name="address" type="text" value={formData.address || ''} onChange={handleInputChange} className={commonInputClass}/>
                    </div>
                    <div>
                        <label htmlFor="hireDate" className={commonLabelClass}>Eintrittsdatum</label>
                        <input id="hireDate" name="hireDate" type="date" value={formData.hireDate || ''} onChange={handleInputChange} className={commonInputClass}/>
                    </div>
                     {canViewFinances && (
                        <div>
                            <label htmlFor="hourlyRate" className={commonLabelClass}>Stundensatz (€)</label>
                            <input id="hourlyRate" name="hourlyRate" type="number" value={formData.hourlyRate || ''} onChange={e => setFormData(p => ({...p, hourlyRate: e.target.value ? parseFloat(e.target.value) : undefined}))} step="0.01" min="0" className={commonInputClass}/>
                        </div>
                    )}
                     <div>
                        <label htmlFor="apprenticeshipStartDate" className={commonLabelClass}>Start der Ausbildung</label>
                        <input id="apprenticeshipStartDate" name="apprenticeshipStartDate" type="date" value={formData.apprenticeshipStartDate || ''} onChange={handleInputChange} className={commonInputClass}/>
                    </div>
                </div>

                {error && (
                    <div className="mt-6 bg-red-50 dark:bg-red-900/20 p-4 rounded-lg border border-red-200 dark:border-red-700 text-red-800 dark:text-red-200 text-sm">
                        <p className="font-bold">Erstellung fehlgeschlagen</p>
                        <div className="whitespace-pre-wrap mt-2 font-mono text-xs">{error}</div>
                    </div>
                )}
            </form>
        );
    };
    
    return (
        <div className={`fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4 transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`} onClick={handleClose}>
            <div className={`bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl p-0 relative flex flex-col max-h-[90vh] transition-all duration-200 ${visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`} onClick={e => e.stopPropagation()}>
                <div className="flex-shrink-0 flex justify-between items-start p-6 sm:p-8 border-b border-slate-200 dark:border-slate-700">
                    <div>
                        <h2 className="text-xl font-bold text-slate-700 dark:text-slate-200">Neuen Mitarbeiter hinzufügen</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Geben Sie die Daten ein, um einen neuen Benutzer-Account zu erstellen.</p>
                    </div>
                    <button onClick={handleClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors -mt-2 -mr-2 p-2" aria-label="Schließen">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>

                {renderContent()}

                {checkStatus === 'success' && (
                    <div className="flex-shrink-0 flex justify-end items-center gap-4 bg-slate-50 dark:bg-slate-900/50 p-6 sm:px-8 border-t border-slate-200 dark:border-slate-700">
                        <button type="button" onClick={handleClose} className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/50 rounded-lg transition-colors">Abbrechen</button>
                        <button type="submit" form="add-employee-form" disabled={loading} className="px-6 py-2 bg-primary hover:bg-primary-600 text-white font-bold rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-wait">
                            {loading ? 'Wird erstellt...' : 'Mitarbeiter erstellen'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AddEmployeeModal;