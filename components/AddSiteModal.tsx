import React, { useState, useEffect } from 'react';
import type { Site, SiteCategory, PaintTone, Nachtrag, Employee } from '../types';
import { BuildingOfficeIcon, TagIcon, MapPinIcon, UserCircleIcon, PhoneIcon, EnvelopeIcon, InformationCircleIcon, ChartBarIcon, CubeIcon, CloseIcon, PaletteIcon, LockClosedIcon, PlusIcon, TrashIcon } from './icons';
import { PRESET_COLORS } from '../data/constants';
import { dataService } from '../data/service';

type NewSiteData = Omit<Site, 'id' | 'order' | 'customerPortal' | 'photos' | 'acceptanceProtocols' | 'appointments'>;

interface AddSiteModalProps {
    onClose: () => void;
    onSave: (siteData: NewSiteData) => Promise<void>;
    siteCategories: SiteCategory[];
    employees: Employee[];
}

const EditableInfoItem = ({ icon, label, children }: { icon: React.ReactNode, label: string, children: React.ReactNode }) => (
    <div>
        <label className="text-sm font-medium text-slate-600 dark:text-slate-300 flex items-center gap-2 mb-1.5">
            {icon}
            {label}
        </label>
        {children}
    </div>
);

const AddSiteModal: React.FC<AddSiteModalProps> = ({ onClose, onSave, siteCategories, employees }) => {
    const [formData, setFormData] = useState<Partial<NewSiteData>>({
        name: '',
        color: PRESET_COLORS[0],
        paintTones: [],
        nachtraege: [],
    });
    const [loading, setLoading] = useState(false);
    const [visible, setVisible] = useState(false);
    const canViewFinances = dataService.hasPermission('finances:view');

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
            setFormData(prev => ({ ...prev, [name]: value === '' ? undefined : parseFloat(value) }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handlePaintToneChange = (index: number, field: 'area' | 'tone', value: string) => {
        setFormData(prev => {
            const newPaintTones = [...(prev.paintTones || [])];
            const currentTone = newPaintTones[index] || { id: `pt-${Date.now()}-${index}`, area: '', tone: '' };
            newPaintTones[index] = { ...currentTone, [field]: value };
            return { ...prev, paintTones: newPaintTones };
        });
    };

    const handleAddPaintTone = () => {
        setFormData(prev => ({
            ...prev,
            paintTones: [...(prev.paintTones || []), { id: `pt-${Date.now()}`, area: '', tone: '' }],
        }));
    };

    const handleRemovePaintTone = (id: string) => {
        setFormData(prev => ({
            ...prev,
            paintTones: (prev.paintTones || []).filter(pt => pt.id !== id),
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.name || !formData.zipCode) {
            alert("Bitte geben Sie einen Projektnamen und eine Postleitzahl an.");
            return;
        }
        setLoading(true);
        const siteDataToSave = {
            ...formData,
            paintTones: (formData.paintTones || []).filter(pt => pt.area.trim() || pt.tone.trim()),
            nachtraege: (formData.nachtraege || []).filter(n => n.description.trim() || n.amount > 0),
        };
        await onSave(siteDataToSave as NewSiteData);
        setLoading(false);
        handleClose();
    };

    return (
        <div className={`fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4 transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`} onClick={handleClose}>
            <div className={`bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl p-0 relative flex flex-col max-h-[90vh] transition-all duration-200 ${visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`} onClick={e => e.stopPropagation()}>
                <div className="flex-shrink-0 flex justify-between items-start p-6 sm:p-8 border-b border-slate-200 dark:border-slate-700">
                    <div>
                        <h2 className="text-xl font-bold text-slate-700 dark:text-slate-200">Neues Projekt anlegen</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Füllen Sie die Projektdetails aus, um zu starten.</p>
                    </div>
                    <button onClick={handleClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors -mt-2 -mr-2 p-2" aria-label="Schließen">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>
                
                <form id="add-site-form" onSubmit={handleSubmit} className="flex-grow overflow-y-auto px-6 sm:px-8 py-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6">
                        {/* Left Column */}
                        <div className="space-y-6">
                             <h4 className="font-bold text-lg text-slate-700 dark:text-slate-200">Projektdetails</h4>
                            <EditableInfoItem icon={<BuildingOfficeIcon className="w-5 h-5" />} label="Projektname*"><input name="name" type="text" value={formData.name} onChange={handleInputChange} required className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium" /></EditableInfoItem>
                            <EditableInfoItem icon={<MapPinIcon className="w-5 h-5" />} label="Straße & Hausnummer"><input name="address" type="text" value={formData.address || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium" /></EditableInfoItem>
                            <EditableInfoItem icon={<MapPinIcon className="w-5 h-5" />} label="PLZ*"><input name="zipCode" type="text" value={formData.zipCode || ''} onChange={handleInputChange} required className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium" /></EditableInfoItem>
                            <EditableInfoItem icon={<TagIcon className="w-5 h-5" />} label="Projekt-Nr."><input name="projectNumber" type="text" value={formData.projectNumber || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium" /></EditableInfoItem>
                            <EditableInfoItem icon={<TagIcon className="w-5 h-5" />} label="Kostenstelle"><input name="costCenter" type="text" value={formData.costCenter || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium" /></EditableInfoItem>
                            <EditableInfoItem icon={<TagIcon className="w-5 h-5" />} label="Kategorie"><select name="categoryId" value={formData.categoryId || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"><option value="">Keine Kategorie</option>{siteCategories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}</select></EditableInfoItem>
                            <EditableInfoItem icon={<div className="w-5 h-5 rounded-full" style={{backgroundColor: formData.color}} />} label="Farbe"><input name="color" type="color" value={formData.color} onChange={handleInputChange} className="w-full h-10 p-1 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer" /></EditableInfoItem>
                        </div>
                        {/* Right Column */}
                        <div className="space-y-6">
                            <h4 className="font-bold text-lg text-slate-700 dark:text-slate-200">Auftraggeber</h4>
                            <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Name des Ansprechpartners"><input name="customerContactName" type="text" value={formData.customerContactName || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                            <EditableInfoItem icon={<PhoneIcon className="w-5 h-5" />} label="Telefon"><input name="customerContactPhone" type="tel" value={formData.customerContactPhone || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                            <EditableInfoItem icon={<EnvelopeIcon className="w-5 h-5" />} label="E-Mail"><input name="customerContactEmail" type="email" value={formData.customerContactEmail || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                            <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Bauherr"><input name="bauherr" type="text" value={formData.bauherr || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                            <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Bauleiter"><input name="bauleiter" type="text" value={formData.bauleiter || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                            <EditableInfoItem icon={<UserCircleIcon className="w-5 h-5" />} label="Architekt"><input name="architekt" type="text" value={formData.architekt || ''} onChange={handleInputChange} className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"/></EditableInfoItem>
                        </div>
                    </div>
                </form>

                <div className="flex-shrink-0 flex justify-end items-center gap-4 bg-slate-50 dark:bg-slate-900/50 p-6 sm:px-8 border-t border-slate-200 dark:border-slate-700">
                    <button type="button" onClick={handleClose} className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/50 rounded-lg transition-colors">Abbrechen</button>
                    <button type="submit" form="add-site-form" disabled={loading} className="px-6 py-2 bg-primary hover:bg-primary-600 text-white font-bold rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-wait">
                        {loading ? 'Wird erstellt...' : 'Projekt erstellen'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AddSiteModal;