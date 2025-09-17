import React, { useMemo, useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";
import type { Site, Assignment, Employee, SiteCategory, Photo, Tool, ProjectAppointment, AcceptanceProtocol, Material, MaterialEntry, PaintTone, AppointmentParticipant, Nachtrag, Plan, LVItem } from '../types';
import { CloseIcon, PencilIcon, BuildingOfficeIcon, TagIcon, PaletteIcon, CalendarIcon, UsersIcon, MapPinIcon, UserCircleIcon, PhoneIcon, EnvelopeIcon, InformationCircleIcon, CameraIcon, TrashIcon, PlusIcon, ClockIcon, CubeIcon, ChartBarIcon, ShareIcon, WrenchScrewdriverIcon, CalendarDaysIcon, ClipboardDocumentCheckIcon, LockClosedIcon, SparklesIcon, CheckCircleIcon, XCircleIcon, QuestionMarkCircleIcon, MapIcon, DocumentTextIcon, CloudArrowUpIcon } from './icons';
import DatePicker from './DatePicker';
import { dataService } from '../data/service';
import AcceptanceProtocolModal from './AcceptanceProtocolModal';
import { calculateAutomaticProjectHours } from './ReportsPage';

interface SiteProfileModalProps {
    site: Site;
    assignments: Assignment[];
    employees: Employee[];
    siteCategories: SiteCategory[];
    tools: Tool[];
    materials: Material[];
    onClose: () => void;
    onSave: (site: Site) => Promise<void>;
    onAddPhoto: (siteId: string, photoDataUrl: string, description: string) => Promise<void>;
    onDeletePhoto: (siteId: string, photoId: string) => Promise<void>;
    onUpdatePhotoDescription: (siteId: string, photoId: string, description: string) => Promise<void>;
    onAddAppointment: (siteId: string, appointmentData: Omit<ProjectAppointment, 'id' | 'siteId'>) => Promise<void>;
    onUpdateAppointment: (siteId: string, updatedAppointment: ProjectAppointment) => Promise<void>;
    onDeleteAppointment: (siteId: string, appointmentId: string) => Promise<void>;
    onAddAcceptanceProtocol: (siteId: string, protocolData: Omit<AcceptanceProtocol, 'id'|'siteId'>) => Promise<void>;
    onUpdateAcceptanceProtocol: (siteId: string, protocol: AcceptanceProtocol) => Promise<void>;
    onDeleteAcceptanceProtocol: (siteId: string, protocolId: string) => Promise<void>;
    onViewPlan: (plan: Plan) => void;
    onAddPlan: (siteId: string, file: File) => Promise<void>;
    onDeletePlan: (siteId: string, planId: string) => Promise<void>;
    onUpdateLV: (siteId: string, lvData: LVItem[]) => Promise<void>;
}

const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const parseAndFormatDate = (dateString?: string, options?: Intl.DateTimeFormatOptions) => {
    if (!dateString) return 'N/A';
    const [year, month, day] = dateString.split('-').map(Number);
    // Use local timezone for consistency
    const date = new Date(year, month - 1, day);
    if (isNaN(date.getTime())) return 'Ungültiges Datum';
    return date.toLocaleDateString('de-DE', options || { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const formatDateForDisplay = (dateString?: string): string => {
    if (!dateString) return '';
    const date = parseYYYYMMDDLocal(dateString);
    if (isNaN(date.getTime())) return "Ungültiges Datum";
    return date.toLocaleDateString('de-DE');
};

const parseYYYYMMDDLocal = (dateString: string): Date => {
    if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return new Date(NaN);
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
};

const CircularProgress: React.FC<{ percentage: number; size?: number; strokeWidth?: number; }> = ({ percentage, size = 80, strokeWidth = 8 }) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const cleanPercentage = isFinite(percentage) ? percentage : 0;
    const offset = circumference - (cleanPercentage / 100) * circumference;
    const isOverBudget = cleanPercentage > 100;
    const color = isOverBudget ? '#EF4444' : '#0ea5e9'; // red-500 or primary

    return (
        <div className="relative" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <circle
                    className="text-slate-200 dark:text-slate-700"
                    stroke="currentColor"
                    strokeWidth={strokeWidth}
                    fill="transparent"
                    r={radius}
                    cx={size / 2}
                    cy={size / 2}
                />
                <circle
                    className="transition-all duration-500"
                    stroke={color}
                    strokeWidth={strokeWidth}
                    fill="transparent"
                    r={radius}
                    cx={size / 2}
                    cy={size / 2}
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-xl font-bold" style={{ color }}>
                {Math.round(cleanPercentage)}%
            </span>
        </div>
    );
};


const InfoItem = ({ icon, label, value }: { icon: React.ReactNode, label: string, value?: string | React.ReactNode }) => (
    <div className="flex items-start gap-4">
        <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center text-slate-500 dark:text-slate-400 mt-1">{icon}</div>
        <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
            <div className="font-medium text-slate-800 dark:text-slate-100 break-words whitespace-pre-wrap">{value || <span className="text-slate-400 dark:text-slate-500 font-normal">Nicht angegeben</span>}</div>
        </div>
    </div>
);

const EditableInfoItem = ({ icon, label, children }: { icon: React.ReactNode, label: string, children: React.ReactNode }) => (
    <div>
        <label className="text-sm font-medium text-slate-600 dark:text-slate-300 flex items-center gap-2 mb-1.5">
            {icon}
            {label}
        </label>
        {children}
    </div>
);

const ProgressBar: React.FC<{value: number; max: number;}> = ({ value, max }) => {
    const percentage = max > 0 ? Math.min((value / max) * 100, 100) : 0;
    const isOverBudget = value > max;

    return (
        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2.5">
            <div
                className={`h-2.5 rounded-full ${isOverBudget ? 'bg-red-500' : 'bg-primary'}`}
                style={{ width: `${percentage}%` }}
            ></div>
        </div>
    )
}

const TabButton: React.FC<{
    label: string;
    icon: React.ReactNode;
    isActive: boolean;
    onClick: () => void;
}> = ({ label, icon, isActive, onClick }) => {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`flex-1 flex sm:flex-none sm:inline-flex items-center justify-center sm:justify-start gap-2 px-4 py-2 text-sm font-semibold rounded-t-lg border-b-2 transition-colors ${
                isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
        >
            {icon}
            <span className="hidden sm:inline">{label}</span>
        </button>
    );
};

interface AppointmentManagerProps {
    site: Site;
    employees: Employee[];
    onSave: (appointment: Omit<ProjectAppointment, 'id' | 'siteId'>) => Promise<void>;
    onUpdate: (appointment: ProjectAppointment) => Promise<void>;
    onDelete: (appointmentId: string) => Promise<void>;
}

const AppointmentManager: React.FC<AppointmentManagerProps> = ({ site, employees, onSave, onUpdate, onDelete }) => {
    const [editingAppointment, setEditingAppointment] = useState<Partial<ProjectAppointment> | null>(null);
    const [openDatePicker, setOpenDatePicker] = useState<boolean>(false);
  
    const handleSave = async () => {
      if (!editingAppointment || !editingAppointment.title || !editingAppointment.date || !editingAppointment.startTime) {
          alert("Titel, Datum und Startzeit sind erforderlich.");
          return;
      }
      if ('id' in editingAppointment && editingAppointment.id) {
          await onUpdate(editingAppointment as ProjectAppointment);
      } else {
          await onSave(editingAppointment as Omit<ProjectAppointment, 'id' | 'siteId'>);
      }
      setEditingAppointment(null);
    };
    
    const AppointmentForm = () => {
        const handleParticipantToggle = (employeeId: string) => {
             setEditingAppointment(p => {
                if (!p) return null;
                const currentParticipants = p.participants || [];
                const existingIndex = currentParticipants.findIndex(par => par.employeeId === employeeId);

                if (existingIndex > -1) {
                    return { ...p, participants: currentParticipants.filter(par => par.employeeId !== employeeId) };
                } else {
                    return { ...p, participants: [...currentParticipants, { employeeId, status: 'pending' }] };
                }
            });
        };

        return (
            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700 space-y-4 my-4">
              <h4 className="font-bold text-slate-800 dark:text-slate-100">{editingAppointment?.id ? 'Termin bearbeiten' : 'Neuer Termin'}</h4>
              <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Titel</label>
                  <input type="text" value={editingAppointment?.title || ''} onChange={e => setEditingAppointment(p => ({...p, title: e.target.value}))} className="w-full p-2 mt-1 bg-white dark:bg-slate-800 border rounded-md" placeholder="z.B. Baubesprechung"/>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="relative">
                      <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Datum</label>
                      <input type="text" readOnly value={formatDateForDisplay(editingAppointment?.date)} onClick={() => setOpenDatePicker(true)} className="w-full p-2 mt-1 bg-white dark:bg-slate-800 border rounded-md cursor-pointer"/>
                      {openDatePicker && <DatePicker targetDate={editingAppointment?.date || ''} onSelectDate={date => { setEditingAppointment(p => ({...p, date})); setOpenDatePicker(false); }} onClose={() => setOpenDatePicker(false)} />}
                  </div>
                  <div>
                       <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Startzeit</label>
                       <input type="time" value={editingAppointment?.startTime || ''} onChange={e => setEditingAppointment(p => ({...p, startTime: e.target.value}))} className="w-full p-2 mt-1 bg-white dark:bg-slate-800 border rounded-md"/>
                  </div>
                  <div>
                       <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Endzeit (optional)</label>
                       <input type="time" value={editingAppointment?.endTime || ''} onChange={e => setEditingAppointment(p => ({...p, endTime: e.target.value}))} className="w-full p-2 mt-1 bg-white dark:bg-slate-800 border rounded-md"/>
                  </div>
              </div>
               <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Teilnehmer (optional)</label>
                    <div className="mt-1 max-h-32 overflow-y-auto space-y-1 p-2 border rounded-md bg-white dark:bg-slate-800 dark:border-slate-600">
                        {employees.map(emp => (
                            <label key={emp.id} className="flex items-center gap-2 p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={(editingAppointment?.participants || []).some(p => p.employeeId === emp.id)}
                                    onChange={() => handleParticipantToggle(emp.id)}
                                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                                />
                                <span className="text-sm">{emp.firstName} {emp.lastName}</span>
                            </label>
                        ))}
                    </div>
                </div>
              <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Notizen</label>
                  <textarea value={editingAppointment?.notes || ''} onChange={e => setEditingAppointment(p => ({...p, notes: e.target.value}))} rows={2} className="w-full p-2 mt-1 bg-white dark:bg-slate-800 border rounded-md"/>
              </div>
              <div className="flex justify-end gap-2">
                  <button onClick={() => setEditingAppointment(null)} className="px-4 py-2 text-sm font-semibold rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">Abbrechen</button>
                  <button onClick={handleSave} className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">Speichern</button>
              </div>
            </div>
        );
    };
    
    const StatusIcon: React.FC<{status: AppointmentParticipant['status']}> = ({status}) => {
        switch(status) {
            case 'accepted': return <span title="Zugesagt"><CheckCircleIcon className="w-4 h-4 text-green-500"/></span>;
            case 'declined': return <span title="Abgesagt"><XCircleIcon className="w-4 h-4 text-red-500"/></span>;
            case 'pending': return <span title="Ausstehend"><QuestionMarkCircleIcon className="w-4 h-4 text-slate-400"/></span>;
            default: return null;
        }
    };
  
    return (
      <div>
          {editingAppointment && <AppointmentForm />}
          <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Geplante Termine</h3>
              {!editingAppointment && <button onClick={() => setEditingAppointment({ date: new Date().toISOString().split('T')[0] })} className="flex items-center gap-2 px-3 py-1.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600"><PlusIcon className="w-4 h-4"/> Neuer Termin</button>}
          </div>
          <div className="space-y-3 max-h-[50vh] overflow-y-auto">
              {(site.appointments || []).length === 0 && <p className="text-slate-500 italic text-center py-8">Keine Termine für dieses Projekt vorhanden.</p>}
              {[...(site.appointments || [])].sort((a,b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)).map(app => {
                    const participants = (app.participants || [])
                        .map(p => ({...p, employee: employees.find(e => e.id === p.employeeId)}))
                        .filter(p => p.employee);

                  return (
                    <div key={app.id} className="p-4 bg-slate-100 dark:bg-slate-700/50 rounded-lg group">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="font-bold text-slate-800 dark:text-slate-100">{app.title}</p>
                                <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">{formatDateForDisplay(app.date)} | {app.startTime}{app.endTime ? ` - ${app.endTime}` : ''} Uhr</p>
                            </div>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                 <button onClick={() => setEditingAppointment(app)} className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-600"><PencilIcon className="w-4 h-4"/></button>
                                 <button onClick={async () => window.confirm(`Soll der Termin "${app.title}" wirklich gelöscht werden?`) && await onDelete(app.id)} className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-600 text-red-500"><TrashIcon className="w-4 h-4"/></button>
                            </div>
                        </div>
                        {app.notes && <p className="text-sm mt-2 pt-2 border-t border-slate-200 dark:border-slate-600 italic">"{app.notes}"</p>}
                        {participants.length > 0 && (
                            <div className="text-xs mt-2 pt-2 border-t border-slate-200 dark:border-slate-600">
                                <strong className="text-slate-500">Teilnehmer:</strong>
                                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                                    {participants.map(p => (
                                        <div key={p.employeeId} className="flex items-center gap-1.5">
                                            <StatusIcon status={p.status} />
                                            <span>{p.employee?.firstName} {p.employee?.lastName}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                  )
              })}
          </div>
      </div>
    );
};

const MiniMap: React.FC<{ address?: string }> = ({ address }) => {
    if (!address) {
        return (
            <div className="w-full h-[200px] bg-slate-200 dark:bg-slate-700 rounded-lg flex items-center justify-center text-slate-500">
                Keine Adresse für Karte verfügbar
            </div>
        );
    }

    const encodedAddress = encodeURIComponent(address);
    const mapSrc = `https://maps.google.com/maps?q=${encodedAddress}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

    return (
        <div className="w-full h-[200px] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
            <iframe
                width="100%"
                height="100%"
                frameBorder="0"
                scrolling="no"
                marginHeight={0}
                marginWidth={0}
                src={mapSrc}
                title={`Karte für ${address}`}
                aria-label={`Karte für ${address}`}
            ></iframe>
        </div>
    );
};

const SiteProfileModal: React.FC<SiteProfileModalProps> = ({ site, assignments, employees, siteCategories, tools, materials, onClose, onSave, onAddPhoto, onDeletePhoto, onUpdatePhotoDescription, onAddAppointment, onUpdateAppointment, onDeleteAppointment, onAddAcceptanceProtocol, onUpdateAcceptanceProtocol, onDeleteAcceptanceProtocol, onViewPlan, onAddPlan, onDeletePlan, onUpdateLV }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedSite, setEditedSite] = useState<Site>(site);
    const [lightboxPhoto, setLightboxPhoto] = useState<Photo | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [activeTab, setActiveTab] = useState<'details' | 'controlling' | 'lv' | 'photos' | 'plans' | 'portal' | 'appointments' | 'acceptance_protocols'>('details');
    const [copySuccess, setCopySuccess] = useState('');
    const [protocolModalState, setProtocolModalState] = useState<{ isOpen: boolean; protocolId?: string }>({ isOpen: false });
    const [visible, setVisible] = useState(false);
    const [isAnalyzingInvoice, setIsAnalyzingInvoice] = useState(false);
    const [invoiceAnalysisError, setInvoiceAnalysisError] = useState<string | null>(null);
    const invoiceFileInputRef = useRef<HTMLInputElement>(null);
    const [newMaterialEntry, setNewMaterialEntry] = useState({ description: '', cost: '' });
    const [newNachtrag, setNewNachtrag] = useState({ description: '', amount: '' });
    const [isUploadingPlan, setIsUploadingPlan] = useState(false);
    const [isParsingGaeb, setIsParsingGaeb] = useState(false);
    const gaebFileInputRef = useRef<HTMLInputElement>(null);
    
    const canViewFinances = dataService.hasPermission('finances:view');
    const canWriteProjects = dataService.hasPermission('projects:write');
    
    const currentSite = isEditing ? editedSite : site;
    const totalActualMaterialCost = useMemo(() => {
        return (currentSite.actualMaterialEntries || []).reduce((sum, entry) => sum + entry.cost, 0);
    }, [currentSite.actualMaterialEntries]);

     useEffect(() => {
        const timer = setTimeout(() => setVisible(true), 10);
        return () => clearTimeout(timer);
    }, []);

    const handleClose = () => {
        setVisible(false);
        setTimeout(onClose, 200);
    };


    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        if (type === 'number') {
             setEditedSite(prev => ({ ...prev, [name]: value === '' ? undefined : parseFloat(value) }));
        } else {
            setEditedSite(prev => ({ ...prev, [name]: value }));
        }
    };
    
    const handlePaintToneChange = (index: number, field: 'area' | 'tone', value: string) => {
        setEditedSite(prev => {
            const newPaintTones = [...(prev.paintTones || [])];
            const currentTone = newPaintTones[index];
            newPaintTones[index] = { ...currentTone, [field]: value };
            return { ...prev, paintTones: newPaintTones };
        });
    };

    const handleAddPaintTone = () => {
        setEditedSite(prev => ({
            ...prev,
            paintTones: [...(prev.paintTones || []), { id: `pt-${Date.now()}`, area: '', tone: '' }],
        }));
    };

    const handleRemovePaintTone = (id: string) => {
        setEditedSite(prev => ({
            ...prev,
            paintTones: (prev.paintTones || []).filter(pt => pt.id !== id),
        }));
    };
    
    const handleAddNachtrag = () => {
        const amount = parseFloat(newNachtrag.amount.replace(',', '.'));
        if (newNachtrag.description.trim() && !isNaN(amount) && amount > 0) {
            const newEntry: Nachtrag = {
                id: `nachtrag-${Date.now()}`,
                description: newNachtrag.description.trim(),
                amount: amount,
            };
            setEditedSite(prev => ({
                ...prev,
                nachtraege: [...(prev.nachtraege || []), newEntry],
            }));
            setNewNachtrag({ description: '', amount: '' });
        }
    };

    const handleDeleteNachtrag = (id: string) => {
        setEditedSite(prev => ({
            ...prev,
            nachtraege: (prev.nachtraege || []).filter(entry => entry.id !== id),
        }));
    };


    const handleSave = async () => {
        // Filter out empty paint tones before saving
        const siteToSave = {
            ...editedSite,
            paintTones: (editedSite.paintTones || []).filter(pt => pt.area.trim() || pt.tone.trim()),
            nachtraege: (editedSite.nachtraege || []).filter(n => n.description.trim() || n.amount > 0),
        };
        await onSave(siteToSave);
        setIsEditing(false);
    };

    const handleCancel = () => {
        setEditedSite(site);
        setIsEditing(false);
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = async (event) => {
                if (event.target?.result) {
                    await onAddPhoto(site.id, event.target.result as string, file.name);
                }
            };
            reader.readAsDataURL(file);
        }
         // Reset file input to allow uploading the same file again
        e.target.value = '';
    };

    const handleAddMaterialEntry = () => {
        const cost = parseFloat(newMaterialEntry.cost.replace(',', '.'));
        if (newMaterialEntry.description.trim() && !isNaN(cost) && cost > 0) {
            const newEntry: MaterialEntry = {
                id: `entry-${Date.now()}`,
                description: newMaterialEntry.description.trim(),
                cost: cost,
            };
            setEditedSite(prev => ({
                ...prev,
                actualMaterialEntries: [...(prev.actualMaterialEntries || []), newEntry],
            }));
            setNewMaterialEntry({ description: '', cost: '' });
        }
    };

    const handleDeleteMaterialEntry = (id: string) => {
        setEditedSite(prev => ({
            ...prev,
            actualMaterialEntries: (prev.actualMaterialEntries || []).filter(entry => entry.id !== id),
        }));
    };

    const handleInvoiceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsAnalyzingInvoice(true);
        setInvoiceAnalysisError(null);

        try {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = async (event) => {
                if (!event.target?.result) {
                    setInvoiceAnalysisError('Datei konnte nicht gelesen werden.');
                    setIsAnalyzingInvoice(false);
                    return;
                }
                
                const base64Data = (event.target.result as string).split(',')[1];
                
                const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
                const imagePart = {
                    inlineData: {
                        mimeType: file.type,
                        data: base64Data,
                    },
                };
                const textPart = {
                    text: "Analysiere dieses Rechnungsbild und extrahiere nur den finalen Gesamtbetrag als einzelne Zahl (z.B. 123.45). Gib keine Währungssymbole, Texte oder andere Zeichen aus.",
                };
                
                const response = await ai.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: { parts: [imagePart, textPart] },
                });
                
                const amountText = response.text.trim().replace(',', '.').replace(/[^\d.]/g, '');
                const detectedAmount = parseFloat(amountText);

                if (isNaN(detectedAmount)) {
                    setInvoiceAnalysisError(`Konnte keinen gültigen Betrag aus dem Text "${response.text}" extrahieren.`);
                } else {
                    const newEntry: MaterialEntry = {
                        id: `entry-${Date.now()}`,
                        description: `Gescannte Rechnung vom ${new Date().toLocaleDateString('de-DE')}`,
                        cost: detectedAmount,
                    };
                    setEditedSite(prev => ({
                        ...prev,
                        actualMaterialEntries: [...(prev.actualMaterialEntries || []), newEntry],
                    }));
                }
                setIsAnalyzingInvoice(false);
            };
            reader.onerror = () => {
                 setInvoiceAnalysisError('Fehler beim Lesen der Datei.');
                 setIsAnalyzingInvoice(false);
            }

        } catch (err) {
            console.error("Gemini API error:", err);
            setInvoiceAnalysisError(err instanceof Error ? err.message : 'Ein Fehler ist aufgetreten.');
            setIsAnalyzingInvoice(false);
        } finally {
            if (e.target) e.target.value = '';
        }
    };

     const handleCopyLink = () => {
        const token = isEditing ? editedSite.customerPortal?.shareToken : site.customerPortal?.shareToken;
        if (!token) return;
        
        const link = `${window.location.origin}/?portal_token=${token}`;
        navigator.clipboard.writeText(link).then(() => {
            setCopySuccess('Link kopiert!');
            setTimeout(() => setCopySuccess(''), 2000);
        }, (err) => {
            setCopySuccess('Fehler beim Kopieren');
            console.error('Could not copy text: ', err);
        });
    };

    const handlePortalToggle = (enabled: boolean) => {
        const currentPortalState = editedSite.customerPortal || { enabled: false, shareToken: '' };
        if (enabled && !currentPortalState.shareToken) {
            currentPortalState.shareToken = crypto.randomUUID();
        }
        setEditedSite({
            ...editedSite,
            customerPortal: {
                ...currentPortalState,
                enabled: enabled
            }
        });
    }
    
    const handlePlanUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploadingPlan(true);
        try {
            await onAddPlan(site.id, file);
        } catch (error) {
            console.error("Plan upload failed:", error);
            alert("Fehler beim Hochladen des Plans.");
        } finally {
            setIsUploadingPlan(false);
            if (e.target) e.target.value = '';
        }
    };

    const parseGaebXml = (xmlString: string): LVItem[] => {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlString, "application/xml");
        const items: LVItem[] = [];

        // Check for parser errors, which can happen with non-XML GAEB formats
        const parserError = xmlDoc.querySelector("parsererror");
        if (parserError) {
            console.error("XML Parsing Error:", parserError.textContent);
            alert("Die Datei scheint keine gültige XML-Datei zu sein. Ältere GAEB-Formate (z.B. GAEB 90) werden nicht unterstützt.");
            return [];
        }
        
        const getChildText = (node: Element, tagName: string): string | undefined => {
            const lowerTagName = tagName.toLowerCase();
            for (const child of Array.from(node.children)) {
                if (child.tagName.toLowerCase() === lowerTagName) {
                    return child.textContent || undefined;
                }
            }
            return undefined;
        };

        // Try to find a valid container for the list of items
        const lvContainer = xmlDoc.querySelector("LVBereich") || xmlDoc.querySelector("LVC") || xmlDoc.querySelector("LV");
        if (!lvContainer) {
            console.warn("Could not find a valid LV container (LVBereich, LVC, or LV) in the GAEB file.");
            return [];
        }

        const parseNode = (node: Element, level: number) => {
            const tagName = node.tagName.toUpperCase();
            const isTitle = ['TITEL', 'LOS'].includes(tagName);
            const isPosition = tagName === 'POSITION';

            if (isTitle || isPosition) {
                const oz = node.getAttribute("OZ") || '';
                const shortText = getChildText(node, "Kurztext") || '';
                const longText = getChildText(node, "Langtext");
                const quantityText = getChildText(node, "Menge");
                const quantity = quantityText ? parseFloat(quantityText.replace(',', '.')) : undefined; // handle decimal comma
                const unit = getChildText(node, "Einheit") || undefined;
                const unitPriceText = getChildText(node, "EP");
                const unitPrice = unitPriceText ? parseFloat(unitPriceText.replace(',', '.')) : undefined;
                const totalPriceText = getChildText(node, "GP");
                const totalPrice = totalPriceText ? parseFloat(totalPriceText.replace(',', '.')) : undefined;

                if (!oz && !shortText) { // Skip empty/invalid nodes
                    return;
                }

                items.push({
                    id: `lvitem-${oz || Math.random()}`,
                    oz,
                    level,
                    isTitle,
                    shortText,
                    longText,
                    quantity,
                    unit,
                    unitPrice,
                    totalPrice
                });

                // Recursively parse children
                Array.from(node.children).forEach(child => {
                     const childTagName = child.tagName.toUpperCase();
                     if (['TITEL', 'LOS', 'POSITION'].includes(childTagName)) {
                        parseNode(child, level + 1);
                     }
                });
            }
        };

        Array.from(lvContainer.children).forEach(child => parseNode(child, 1));
        
        return items;
    };


    const handleGaebUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setIsParsingGaeb(true);
        try {
            const fileContent = await file.text();
            const parsedLV = parseGaebXml(fileContent);
            if(parsedLV.length === 0) {
                alert("Konnte kein gültiges Leistungsverzeichnis in der GAEB-Datei finden. Bitte prüfen Sie die Datei.");
            } else {
                 await onUpdateLV(site.id, parsedLV);
            }
        } catch (error) {
            console.error("GAEB parsing failed:", error);
            alert("Fehler beim Verarbeiten der GAEB-Datei.");
        } finally {
            setIsParsingGaeb(false);
             if (e.target) e.target.value = '';
        }
    };
    
    const LvTree = ({ items }: { items: LVItem[] }) => (
        <div className="space-y-1">
            {items.sort((a, b) => a.oz.localeCompare(b.oz, undefined, { numeric: true })).map(item => (
                <div key={item.id} style={{ marginLeft: `${(item.level - 1) * 1.5}rem` }} className={`p-2 rounded-md ${item.isTitle ? 'font-bold text-slate-800 dark:text-slate-100' : 'bg-slate-50 dark:bg-slate-700/50'}`}>
                    <div className="flex justify-between items-start">
                        <div className="flex-grow">
                             <span className="text-sm font-mono text-slate-500 mr-3">{item.oz}</span>
                             <span>{item.shortText}</span>
                        </div>
                        {!item.isTitle && item.quantity && (
                            <div className="text-right flex-shrink-0 ml-4">
                                <span className="font-semibold">{item.quantity.toLocaleString('de-DE')}</span>
                                <span className="ml-1 text-slate-500">{item.unit}</span>
                            </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );


    const siteCategory = useMemo(() => siteCategories.find(c => c.id === site.categoryId), [siteCategories, site]);
    
    const projectStartDate = useMemo(() => {
        const siteAssignments = assignments.filter(a => a.siteId === site.id);
        if (siteAssignments.length === 0) return null;
        return siteAssignments.reduce((earliest, current) => current.startDate < earliest ? current.startDate : earliest, siteAssignments[0].startDate);
    }, [assignments, site.id]);

    const employeesToday = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayStr = formatDateToYYYYMMDD(today);
        const employeeIds = new Set<string>();

        assignments.forEach(a => {
            if (a.siteId === site.id && a.type === 'assignment') {
                if (a.recurrence) {
                     const dayOfWeek = today.getDay();
                     if (todayStr >= a.startDate && (!a.recurrence.until || todayStr <= a.recurrence.until) && a.recurrence.daysOfWeek.includes(dayOfWeek) && !a.exceptionDates?.includes(todayStr)) {
                          employeeIds.add(a.employeeId);
                     }
                } else {
                    if (todayStr >= a.startDate && todayStr <= a.endDate) {
                        employeeIds.add(a.employeeId);
                    }
                }
            }
        });

        return employees.filter(e => employeeIds.has(e.id));
    }, [assignments, employees, site.id]);

    const toolsToday = useMemo(() => {
        const todayStr = formatDateToYYYYMMDD(new Date());
        const toolIds = new Set<string>();

        assignments.forEach(a => {
            if (a.siteId === site.id && a.type === 'assignment' && a.toolIds) {
                 if (a.recurrence) {
                     const today = new Date();
                     const dayOfWeek = today.getDay();
                     if (todayStr >= a.startDate && (!a.recurrence.until || todayStr <= a.recurrence.until) && a.recurrence.daysOfWeek.includes(dayOfWeek) && !a.exceptionDates?.includes(todayStr)) {
                          a.toolIds?.forEach(tid => toolIds.add(tid));
                     }
                } else {
                    if (todayStr >= a.startDate && todayStr <= a.endDate) {
                        a.toolIds?.forEach(tid => toolIds.add(tid));
                    }
                }
            }
        });

        return Array.from(toolIds)
            .map(id => tools.find(t => t.id === id))
            .filter((t): t is Tool => !!t);
    }, [assignments, site.id, tools]);


    const actualHours = useMemo(() => {
        return calculateAutomaticProjectHours(site, assignments);
    }, [assignments, site]);
    
    const hourPercentage = useMemo(() => {
        if (!site.budgetHours || site.budgetHours === 0) return 0;
        return (actualHours / site.budgetHours) * 100;
    }, [actualHours, site.budgetHours]);

    const totalNachtraege = useMemo(() => (currentSite.nachtraege || []).reduce((sum, n) => sum + n.amount, 0), [currentSite.nachtraege]);
    const totalAngebotssumme = (currentSite.angebotssumme || 0) + totalNachtraege;
    const projectManager = useMemo(() => employees.find(e => e.id === site.projectManagerId), [employees, site.projectManagerId]);
    
    return (
        <>
            <div className={`fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4 transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`} onClick={handleClose}>
                <div className={`bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-lg md:max-w-3xl lg:max-w-4xl relative flex flex-col max-h-[90vh] transition-all duration-200 ${visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`} onClick={e => e.stopPropagation()}>
                    
                    <div className="absolute top-4 right-4 flex gap-2 z-10">
                        {!isEditing && canWriteProjects && (
                             <button onClick={() => setIsEditing(true)} className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200 transition-colors" aria-label="Bearbeiten">
                                <PencilIcon className="w-5 h-5" />
                            </button>
                        )}
                        <button onClick={isEditing ? handleCancel : handleClose} className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200 transition-colors" aria-label="Schließen">
                            <CloseIcon className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="flex-shrink-0 pt-6 px-6 sm:pt-8 sm:px-8">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-lg flex-shrink-0 flex items-center justify-center" style={{ backgroundColor: isEditing ? editedSite.color : site.color }}>
                                <BuildingOfficeIcon className="w-7 h-7 text-white/90" />
                            </div>
                            <div>
                                {isEditing ? (
                                    <input type="text" name="name" value={editedSite.name} onChange={handleInputChange} className="text-2xl font-bold bg-transparent border-b-2 border-primary focus:outline-none w-full" />
                                ) : (
                                    <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">{site.name} {site.zipCode && <span className="text-lg text-slate-400 font-medium">({site.zipCode})</span>}</h2>
                                )}
                                <p className="text-slate-500 dark:text-slate-400">{siteCategory?.name || 'Ohne Kategorie'}</p>
                            </div>
                        </div>
                    </div>

                    <div className="flex-shrink-0 mt-4 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-700">
                        <nav className="flex flex-wrap -mb-px">
                            <TabButton label="Details" icon={<InformationCircleIcon className="w-5 h-5"/>} isActive={activeTab === 'details'} onClick={() => setActiveTab('details')} />
                            {canViewFinances && <TabButton label="Controlling" icon={<ChartBarIcon className="w-5 h-5" />} isActive={activeTab === 'controlling'} onClick={() => setActiveTab('controlling')} />}
                            <TabButton label="LV" icon={<DocumentTextIcon className="w-5 h-5"/>} isActive={activeTab === 'lv'} onClick={() => setActiveTab('lv')} />
                            <TabButton label="Fotos" icon={<CameraIcon className="w-5 h-5"/>} isActive={activeTab === 'photos'} onClick={() => setActiveTab('photos')} />
                            <TabButton label="Pläne" icon={<MapIcon className="w-5 h-5"/>} isActive={activeTab === 'plans'} onClick={() => setActiveTab('plans')} />
                            <TabButton label="Termine" icon={<CalendarDaysIcon className="w-5 h-5"/>} isActive={activeTab === 'appointments'} onClick={() => setActiveTab('appointments')} />
                             {canWriteProjects && <TabButton label="Abnahmen" icon={<ClipboardDocumentCheckIcon className="w-5 h-5"/>} isActive={activeTab === 'acceptance_protocols'} onClick={() => setActiveTab('acceptance_protocols')} />}
                            {canWriteProjects && <TabButton label="Kundenportal" icon={<ShareIcon className="w-5 h-5"/>} isActive={activeTab === 'portal'} onClick={() => setActiveTab('portal')} />}
                        </nav>
                    </div>

                    <div className="flex-grow overflow-y-auto px-6 sm:px-8 py-6">
                        {activeTab === 'details' && (
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                                <div className="space-y-6">
                                    <h3 className="text-sm font-semibold uppercase text-slate-400 dark:text-slate-500 tracking-wider">Projektdetails</h3>
                                    {isEditing ? (
                                        <div className="space-y-6">
                                            <EditableInfoItem icon={<TagIcon className="w-5 h-5" />} label="Kategorie"><select name="categoryId" value={editedSite.categoryId || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"><option value="">Keine Kategorie</option>{siteCategories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}</select></EditableInfoItem>
                                            <EditableInfoItem icon={<MapPinIcon className="w-5 h-5" />} label="Straße"><input name="address" type="text" value={editedSite.address || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<MapPinIcon className="w-5 h-5" />} label="PLZ*"><input name="zipCode" type="text" value={editedSite.zipCode || ''} onChange={handleInputChange} required className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<TagIcon className="w-5 h-5" />} label="Projekt-Nr."><input name="projectNumber" type="text" value={editedSite.projectNumber || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<TagIcon className="w-5 h-5" />} label="Kostenstelle"><input name="costCenter" type="text" value={editedSite.costCenter || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<PaletteIcon className="w-5 h-5" />} label="Farbtöne">
                                                <div className="space-y-2">
                                                    {(editedSite.paintTones || []).map((pt, index) => (
                                                        <div key={pt.id} className="flex items-center gap-2">
                                                            <input type="text" placeholder="Bereich (z.B. Wände)" value={pt.area} onChange={(e) => handlePaintToneChange(index, 'area', e.target.value)} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/>
                                                            <input type="text" placeholder="Farbton (z.B. RAL 9010)" value={pt.tone} onChange={(e) => handlePaintToneChange(index, 'tone', e.target.value)} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/>
                                                            <button type="button" onClick={() => handleRemovePaintTone(pt.id)} className="p-2 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-full"><TrashIcon className="w-4 h-4" /></button>
                                                        </div>
                                                    ))}
                                                    <button type="button" onClick={handleAddPaintTone} className="flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary-700 transition"><PlusIcon className="w-4 h-4" /> Farbton hinzufügen</button>
                                                </div>
                                            </EditableInfoItem>
                                            <EditableInfoItem icon={<LockClosedIcon className="w-5 h-5" />} label="Tresorcode"><input name="safeCode" type="text" value={editedSite.safeCode || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<div className="w-5 h-5 rounded-full" style={{backgroundColor: editedSite.color}} />} label="Farbe"><input name="color" type="color" value={editedSite.color} onChange={handleInputChange} className="w-full h-10 p-1 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer"/></EditableInfoItem>
                                        </div>
                                    ) : (
                                        <>
                                            <InfoItem icon={<MapPinIcon className="w-5 h-5" />} label="Adresse" value={`${site.address}, ${site.zipCode}`} />
                                            <InfoItem icon={<TagIcon className="w-5 h-5" />} label="Projekt-Nr." value={site.projectNumber} />
                                            <InfoItem icon={<TagIcon className="w-5 h-5" />} label="Kostenstelle" value={site.costCenter} />
                                            {site.address && <div className="my-4"><MiniMap address={`${site.address}, ${site.zipCode}`} /></div>}
                                            <InfoItem icon={<PaletteIcon className="w-5 h-5" />} label="Farbtöne" value={site.paintTones && site.paintTones.length > 0 ? (<ul className="list-disc list-inside space-y-1">{site.paintTones.map(pt => (<li key={pt.id}><span className="font-semibold">{pt.area}:</span> {pt.tone}</li>))}</ul>) : undefined}/>
                                            <InfoItem icon={<LockClosedIcon className="w-5 h-5" />} label="Tresorcode" value={site.safeCode} />
                                            <InfoItem icon={<CalendarIcon className="w-5 h-5" />} label="Projektstart" value={parseAndFormatDate(projectStartDate)} />
                                            <InfoItem icon={<UsersIcon className="w-5 h-5" />} label="Heute im Einsatz" value={employeesToday.length > 0 ? employeesToday.map(e => `${e.firstName} ${e.lastName}`).join(', ') : 'Niemand'} />
                                             <InfoItem icon={<WrenchScrewdriverIcon className="w-5 h-5" />} label="Werkzeuge vor Ort" value={toolsToday.length > 0 ? toolsToday.map(t => t.name).join(', ') : 'Keine'} />
                                        </>
                                    )}
                                </div>
                                <div className="space-y-6">
                                     <h3 className="text-sm font-semibold uppercase text-slate-400 dark:text-slate-500 tracking-wider">Auftraggeber</h3>
                                     {isEditing ? (
                                        <div className="space-y-6">
                                            <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Name"><input name="customerContactName" type="text" value={editedSite.customerContactName || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<PhoneIcon className="w-5 h-5" />} label="Telefon"><input name="customerContactPhone" type="tel" value={editedSite.customerContactPhone || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<EnvelopeIcon className="w-5 h-5" />} label="E-Mail"><input name="customerContactEmail" type="email" value={editedSite.customerContactEmail || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<InformationCircleIcon className="w-5 h-5" />} label="Notizen"><textarea name="customerNotes" value={editedSite.customerNotes || ''} onChange={handleInputChange} rows={3} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Bauherr"><input name="bauherr" type="text" value={editedSite.bauherr || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Bauleiter"><input name="bauleiter" type="text" value={editedSite.bauleiter || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Architekt"><input name="architekt" type="text" value={editedSite.architekt || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                        </div>
                                     ) : (
                                        <>
                                            <InfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Name" value={site.customerContactName} />
                                            <InfoItem icon={<PhoneIcon className="w-5 h-5" />} label="Telefon" value={site.customerContactPhone} />
                                            <InfoItem icon={<EnvelopeIcon className="w-5 h-5" />} label="E-Mail" value={site.customerContactEmail} />
                                            <InfoItem icon={<InformationCircleIcon className="w-5 h-5" />} label="Notizen" value={site.customerNotes} />
                                            <InfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Bauherr" value={site.bauherr} />
                                            <InfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Bauleiter" value={site.bauleiter} />
                                            <InfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Architekt" value={site.architekt} />
                                        </>
                                     )}
                                </div>
                             </div>
                        )}
                        {activeTab === 'controlling' && canViewFinances && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                                <div className="space-y-6">
                                    <h3 className="text-sm font-semibold uppercase text-slate-400 dark:text-slate-500 tracking-wider">SOLL vs. IST</h3>
                                    <div className="space-y-4 bg-slate-50 dark:bg-slate-700/50 p-4 rounded-lg">
                                        <div className="flex items-center gap-6">
                                            <CircularProgress percentage={hourPercentage} />
                                            <div>
                                                <p className="font-semibold text-lg">{actualHours.toFixed(1)} / {currentSite.budgetHours || 0} h</p>
                                                <p className="text-sm text-slate-500">Geleistete Stunden</p>
                                            </div>
                                        </div>
                                         <div>
                                            <div className="flex justify-between items-baseline mb-1"><p className="text-sm text-slate-500">Material</p><p className="font-semibold">{totalActualMaterialCost.toFixed(2)}€ / {(currentSite.budgetMaterialCost || 0).toFixed(2)}€</p></div>
                                            <ProgressBar value={totalActualMaterialCost} max={currentSite.budgetMaterialCost || 0} />
                                        </div>
                                    </div>
                                    <div className="border-t border-slate-200 dark:border-slate-700 pt-4 space-y-2">
                                        <InfoItem icon={<CubeIcon className="w-5 h-5" />} label="Angebotssumme" value={`${(currentSite.angebotssumme || 0).toFixed(2)}€`} />
                                        {currentSite.nachtraege && currentSite.nachtraege.length > 0 && (<InfoItem icon={<PlusIcon className="w-5 h-5" />} label="Nachträge" value={`${totalNachtraege.toFixed(2)}€`} />)}
                                        <InfoItem icon={<ChartBarIcon className="w-5 h-5" />} label="Gesamtsumme" value={<span className="font-bold">{`${totalAngebotssumme.toFixed(2)}€`}</span>} />
                                    </div>
                                </div>
                                <div className="space-y-6">
                                    <h3 className="text-sm font-semibold uppercase text-slate-400 dark:text-slate-500 tracking-wider">Kosten & Nachträge</h3>
                                    {isEditing ? (
                                        <div className="space-y-6">
                                            <EditableInfoItem icon={<CubeIcon className="w-5 h-5" />} label="Angebotssumme (€)"><input name="angebotssumme" type="number" step="0.01" value={editedSite.angebotssumme || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            <div className="grid grid-cols-2 gap-4">
                                                <EditableInfoItem icon={<ChartBarIcon className="w-5 h-5" />} label="Budget Stunden"><input name="budgetHours" type="number" step="0.5" value={editedSite.budgetHours || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                                <EditableInfoItem icon={<CubeIcon className="w-5 h-5" />} label="Budget Material (€)"><input name="budgetMaterialCost" type="number" step="1" value={editedSite.budgetMaterialCost || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                                            </div>
                                            <EditableInfoItem icon={<CubeIcon className="w-5 h-5" />} label="Erfasste Materialkosten">
                                                 <div className="space-y-2 max-h-32 overflow-y-auto pr-2 border rounded-md p-2 bg-slate-100/50 dark:bg-slate-700/20">
                                                    {(editedSite.actualMaterialEntries || []).map(entry => (
                                                        <div key={entry.id} className="flex items-center justify-between text-sm group">
                                                            <span className="truncate pr-2">{entry.description}</span>
                                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                                <span className="font-semibold">{entry.cost.toFixed(2)}€</span>
                                                                <button type="button" onClick={() => handleDeleteMaterialEntry(entry.id)} className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><TrashIcon className="w-4 h-4" /></button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                                <div className="flex gap-2 items-center pt-2 border-t border-slate-200 dark:border-slate-700/50 mt-2">
                                                    <input type="text" value={newMaterialEntry.description} onChange={e => setNewMaterialEntry(p => ({...p, description: e.target.value}))} placeholder="Beschreibung" className="flex-grow p-2 text-sm border rounded-md bg-white dark:bg-slate-800 dark:border-slate-600"/>
                                                    <input type="text" value={newMaterialEntry.cost} onChange={e => setNewMaterialEntry(p => ({...p, cost: e.target.value}))} placeholder="Betrag (€)" className="w-24 p-2 text-sm border rounded-md bg-white dark:bg-slate-800 dark:border-slate-600"/>
                                                    <button type="button" onClick={handleAddMaterialEntry} className="p-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-600 dark:hover:bg-slate-500 rounded-md"><PlusIcon className="w-4 h-4"/></button>
                                                </div>
                                            </EditableInfoItem>
                                            <EditableInfoItem icon={<PlusIcon className="w-5 h-5" />} label="Nachträge">
                                                <div className="space-y-2 max-h-32 overflow-y-auto pr-2 border rounded-md p-2 bg-slate-100/50 dark:bg-slate-700/20">
                                                     {(editedSite.nachtraege || []).map(entry => (
                                                        <div key={entry.id} className="flex items-center justify-between text-sm group">
                                                            <span className="truncate pr-2">{entry.description}</span>
                                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                                <span className="font-semibold">{entry.amount.toFixed(2)}€</span>
                                                                <button type="button" onClick={() => handleDeleteNachtrag(entry.id)} className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><TrashIcon className="w-4 h-4" /></button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                                <div className="flex gap-2 items-center pt-2 border-t border-slate-200 dark:border-slate-700/50 mt-2">
                                                    <input type="text" value={newNachtrag.description} onChange={e => setNewNachtrag(p => ({...p, description: e.target.value}))} placeholder="Beschreibung" className="flex-grow p-2 text-sm border rounded-md bg-white dark:bg-slate-800 dark:border-slate-600"/>
                                                    <input type="text" value={newNachtrag.amount} onChange={e => setNewNachtrag(p => ({...p, amount: e.target.value}))} placeholder="Betrag (€)" className="w-24 p-2 text-sm border rounded-md bg-white dark:bg-slate-800 dark:border-slate-600"/>
                                                    <button type="button" onClick={handleAddNachtrag} className="p-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-600 dark:hover:bg-slate-500 rounded-md"><PlusIcon className="w-4 h-4"/></button>
                                                </div>
                                            </EditableInfoItem>
                                        </div>
                                    ) : (
                                         <div className="space-y-4">
                                            <div>
                                                <h4 className="font-semibold mb-2">Erfasste Materialkosten</h4>
                                                <div className="space-y-2 max-h-32 overflow-y-auto pr-2 border rounded-md p-2 bg-slate-100/50 dark:bg-slate-700/20">
                                                    {(currentSite.actualMaterialEntries || []).map(entry => (
                                                        <div key={entry.id} className="flex justify-between text-sm"><span>{entry.description}</span> <span className="font-semibold">{entry.cost.toFixed(2)}€</span></div>
                                                    ))}
                                                     {(currentSite.actualMaterialEntries || []).length === 0 && <p className="text-xs text-slate-500 italic">Keine Kosten erfasst.</p>}
                                                </div>
                                            </div>
                                             <div>
                                                <h4 className="font-semibold mb-2">Nachträge</h4>
                                                 <div className="space-y-2 max-h-32 overflow-y-auto pr-2 border rounded-md p-2 bg-slate-100/50 dark:bg-slate-700/20">
                                                    {(currentSite.nachtraege || []).map(entry => (
                                                        <div key={entry.id} className="flex justify-between text-sm"><span>{entry.description}</span> <span className="font-semibold">{entry.amount.toFixed(2)}€</span></div>
                                                    ))}
                                                    {(currentSite.nachtraege || []).length === 0 && <p className="text-xs text-slate-500 italic">Keine Nachträge erfasst.</p>}
                                                </div>
                                            </div>
                                         </div>
                                    )}
                                </div>
                            </div>
                        )}
                        {activeTab === 'lv' && (
                            <div>
                                {(!site.leistungsverzeichnis || site.leistungsverzeichnis.length === 0) ? (
                                    <div className="text-center py-10">
                                        <DocumentTextIcon className="w-16 h-16 mx-auto text-slate-300 dark:text-slate-600"/>
                                        <h3 className="mt-4 text-lg font-semibold text-slate-700 dark:text-slate-200">Kein Leistungsverzeichnis</h3>
                                        <p className="mt-1 text-sm text-slate-500">Für dieses Projekt wurde noch kein LV importiert.</p>
                                        <div className="mt-6">
                                            <input type="file" ref={gaebFileInputRef} onChange={handleGaebUpload} accept=".gaeb,.xml,.d83,.p83,.x83" className="hidden"/>
                                            <button onClick={() => gaebFileInputRef.current?.click()} disabled={isParsingGaeb} className="flex items-center gap-2 mx-auto px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600 disabled:opacity-50">
                                                {isParsingGaeb ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <CloudArrowUpIcon className="w-5 h-5"/>}
                                                {isParsingGaeb ? 'Verarbeite...' : 'GAEB-Datei importieren'}
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <div className="flex justify-between items-center mb-4">
                                            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Leistungsverzeichnis</h3>
                                            <button onClick={() => onUpdateLV(site.id, [])} className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-900/50 rounded-full">
                                                <TrashIcon className="w-3 h-3"/> LV löschen
                                            </button>
                                        </div>
                                        <div className="max-h-[60vh] overflow-y-auto p-2 bg-slate-100 dark:bg-slate-900/50 rounded-lg">
                                            <LvTree items={site.leistungsverzeichnis} />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                        {activeTab === 'photos' && (
                             <div>
                                <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                     {(site.photos || []).map(photo => (
                                        <div key={photo.id} className="group relative">
                                            <img src={photo.url} alt={photo.description || 'Projektfoto'} onClick={() => setLightboxPhoto(photo)} className="w-full h-40 object-cover rounded-lg cursor-pointer group-hover:shadow-xl transition-shadow" />
                                            {canWriteProjects && <button onClick={() => onDeletePhoto(site.id, photo.id)} className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 hover:bg-red-500 transition-all"><TrashIcon className="w-4 h-4"/></button>}
                                        </div>
                                     ))}
                                     {canWriteProjects && (
                                         <button onClick={() => fileInputRef.current?.click()} className="w-full h-40 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg flex flex-col items-center justify-center text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700/50 hover:text-primary transition-colors">
                                             <CameraIcon className="w-8 h-8"/>
                                             <span className="text-sm font-semibold mt-2">Foto hinzufügen</span>
                                         </button>
                                     )}
                                </div>
                             </div>
                        )}
                        {activeTab === 'plans' && (
                            <div>
                                <input type="file" ref={fileInputRef} onChange={handlePlanUpload} accept=".pdf,.png,.jpg,.jpeg" className="hidden" />
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                    {(site.plans || []).map(plan => (
                                        <div key={plan.id} className="group relative">
                                            <div onClick={() => onViewPlan(plan)} className="w-full h-40 border-2 border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer group-hover:border-primary transition-colors flex flex-col items-center justify-center p-2 text-center">
                                                <DocumentTextIcon className="w-12 h-12 text-slate-400 mb-2"/>
                                                <p className="text-sm font-semibold truncate">{plan.name}</p>
                                            </div>
                                            {canWriteProjects && <button onClick={() => onDeletePlan(site.id, plan.id)} className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 hover:bg-red-500 transition-all"><TrashIcon className="w-4 h-4"/></button>}
                                        </div>
                                    ))}
                                    {canWriteProjects && (
                                         <button onClick={() => fileInputRef.current?.click()} disabled={isUploadingPlan} className="w-full h-40 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg flex flex-col items-center justify-center text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700/50 hover:text-primary transition-colors disabled:opacity-50">
                                            {isUploadingPlan ? <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div> : <CloudArrowUpIcon className="w-8 h-8"/>}
                                            <span className="text-sm font-semibold mt-2">{isUploadingPlan ? 'Lade hoch...' : 'Plan hochladen'}</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                        {activeTab === 'acceptance_protocols' && (
                           <div>
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Abnahmeprotokolle</h3>
                                    <button onClick={() => setProtocolModalState({ isOpen: true })} className="flex items-center gap-2 px-3 py-1.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600"><PlusIcon className="w-4 h-4"/> Neues Protokoll</button>
                                </div>
                                <div className="space-y-3 max-h-[50vh] overflow-y-auto">
                                    {(site.acceptanceProtocols || []).length === 0 && <p className="text-slate-500 italic text-center py-8">Keine Abnahmeprotokolle für dieses Projekt vorhanden.</p>}
                                    {[...(site.acceptanceProtocols || [])].sort((a, b) => b.date.localeCompare(a.date)).map(protocol => (
                                        <div key={protocol.id} onClick={() => setProtocolModalState({ isOpen: true, protocolId: protocol.id })} className="p-4 bg-slate-100 dark:bg-slate-700/50 rounded-lg group hover:shadow-md cursor-pointer transition-shadow">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <p className="font-bold text-slate-800 dark:text-slate-100">Protokoll vom {parseAndFormatDate(protocol.date)}</p>
                                                    <p className="text-sm text-slate-600 dark:text-slate-300">Kunde: {protocol.customerName || 'N/A'}</p>
                                                </div>
                                                <div className="flex gap-2 text-green-600 dark:text-green-400 font-semibold text-sm items-center">
                                                    {(protocol.customerSignatureUrl && protocol.employeeSignatureUrl) ? 'Abgeschlossen' : 'Offen'}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                           </div>
                        )}
                         {activeTab === 'appointments' && (
                            <AppointmentManager site={site} employees={employees} onSave={(data) => onAddAppointment(site.id, data)} onUpdate={(data) => onUpdateAppointment(site.id, data)} onDelete={(id) => onDeleteAppointment(site.id, id)} />
                        )}
                        {activeTab === 'portal' && canWriteProjects && (
                             <div>
                                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-2">Kundenportal</h3>
                                <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl mb-6">Aktivieren Sie das Kundenportal, um Ihrem Kunden einen schreibgeschützten Einblick in den Projektfortschritt, den Zeitplan und die Fotodokumentation zu geben.</p>

                                {isEditing ? (
                                     <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-700">
                                        <div className="flex items-center justify-between">
                                            <label htmlFor="portal-toggle" className="font-medium text-slate-800 dark:text-slate-100">Kundenportal für dieses Projekt aktivieren</label>
                                            <div onClick={() => handlePortalToggle(!editedSite.customerPortal?.enabled)} className={`relative inline-flex items-center h-6 rounded-full w-11 cursor-pointer transition-colors ${editedSite.customerPortal?.enabled ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600'}`}>
                                                <span className={`inline-block w-4 h-4 transform bg-white rounded-full transition-transform ${editedSite.customerPortal?.enabled ? 'translate-x-6' : 'translate-x-1'}`}/>
                                            </div>
                                        </div>
                                         {editedSite.customerPortal?.enabled && (
                                             <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                                                <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">Teilen Sie diesen privaten Link mit Ihrem Kunden:</p>
                                                <div className="relative">
                                                     <input type="text" readOnly value={`${window.location.origin}/?portal_token=${editedSite.customerPortal.shareToken}`} className="w-full p-2 bg-slate-200 dark:bg-slate-800 rounded-md font-mono text-xs pr-20"/>
                                                      <button type="button" onClick={handleCopyLink} className="absolute right-1 top-1/2 -translate-y-1/2 px-3 py-1 text-xs font-semibold rounded-md bg-slate-300 dark:bg-slate-600 hover:bg-slate-400 dark:hover:bg-slate-500">
                                                        {copySuccess || 'Kopieren'}
                                                      </button>
                                                </div>
                                             </div>
                                         )}
                                     </div>
                                ) : (
                                    <div className="p-4 rounded-lg bg-slate-100 dark:bg-slate-700/50 text-center">
                                         <p className="font-semibold text-slate-800 dark:text-slate-100">Portalstatus: <span className={site.customerPortal?.enabled ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>{site.customerPortal?.enabled ? 'Aktiv' : 'Inaktiv'}</span></p>
                                         <p className="text-sm text-slate-500 mt-1">Klicken Sie auf "Bearbeiten", um die Einstellungen zu ändern.</p>
                                    </div>
                                )}
                             </div>
                        )}
                    </div>
                     {isEditing && (
                        <div className="flex-shrink-0 flex justify-end gap-3 p-6 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
                            <button type="button" onClick={handleCancel} className="px-4 py-2 rounded-lg text-sm font-semibold transition-colors text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700">Abbrechen</button>
                            <button type="button" onClick={handleSave} className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-600 text-white font-bold transition-colors shadow-sm">Speichern</button>
                        </div>
                    )}
                </div>
            </div>
            {lightboxPhoto && (
                <div onClick={() => setLightboxPhoto(null)} className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <img src={lightboxPhoto.url} alt={lightboxPhoto.description} className="max-w-full max-h-full rounded-lg" />
                    {lightboxPhoto.description && <p className="absolute bottom-4 left-4 right-4 bg-black/50 text-white p-2 rounded-md text-center">{lightboxPhoto.description}</p>}
                </div>
            )}
            {protocolModalState.isOpen && (
                <AcceptanceProtocolModal
                    site={site}
                    protocol={site.acceptanceProtocols?.find(p => p.id === protocolModalState.protocolId)}
                    onClose={() => setProtocolModalState({ isOpen: false })}
                    onSave={onUpdateAcceptanceProtocol}
                    onAdd={onAddAcceptanceProtocol}
                    onDelete={onDeleteAcceptanceProtocol}
                />
            )}
        </>
    );
};

export default SiteProfileModal;