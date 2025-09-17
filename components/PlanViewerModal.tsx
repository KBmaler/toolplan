// This is a new file: components/PlanViewerModal.tsx
import React, { useState, useRef, useEffect, FC } from 'react';
import ReactDOM from 'react-dom';
import type { Site, Plan, PlanMarker, Photo } from '../types';
import { CloseIcon, MapPinIcon, ExclamationTriangleIcon, InformationCircleIcon, PlusIcon, TrashIcon, CameraIcon, CheckCircleIcon, ClockIcon } from './icons';

interface PlanViewerModalProps {
    site: Site;
    plan: Plan;
    onClose: () => void;
    onAddMarker: (siteId: string, planId: string, markerData: Omit<PlanMarker, 'id' | 'authorId' | 'authorName' | 'createdAt' | 'photos'>) => Promise<void>;
    onUpdateMarker: (siteId: string, planId: string, updatedMarker: PlanMarker) => Promise<void>;
    onDeleteMarker: (siteId: string, planId: string, markerId: string) => Promise<void>;
    onAddPhotoToMarker: (siteId: string, planId: string, markerId: string, photoDataUrl: string) => Promise<void>;
    onDeletePhotoFromMarker: (siteId: string, planId: string, markerId: string, photoId: string) => Promise<void>;
}

const PlanViewerModal: FC<PlanViewerModalProps> = ({ site, plan, onClose, ...dataActions }) => {
    const [activeTool, setActiveTool] = useState<PlanMarker['type'] | null>(null);
    const [editingMarker, setEditingMarker] = useState<Partial<PlanMarker> | null>(null);
    const planContainerRef = useRef<HTMLDivElement>(null);
    const photoInputRef = useRef<HTMLInputElement>(null);

    const handlePlanClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!activeTool) return;

        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        
        setEditingMarker({ x, y, type: activeTool, status: 'open', text: '' });
        setActiveTool(null);
    };

    const handleMarkerSave = async () => {
        if (!editingMarker) return;
        const { id, x, y, type, text, status } = editingMarker;

        if (id) { // Existing marker
            await dataActions.onUpdateMarker(site.id, plan.id, editingMarker as PlanMarker);
        } else { // New marker
            await dataActions.onAddMarker(site.id, plan.id, { x: x!, y: y!, type: type!, text: text || '', status: status || 'open' });
        }
        setEditingMarker(null);
    };
    
    const handleMarkerDelete = async (markerId: string) => {
        if (window.confirm("Sind Sie sicher, dass Sie diese Markierung löschen möchten?")) {
            await dataActions.onDeleteMarker(site.id, plan.id, markerId);
            setEditingMarker(null);
        }
    };
    
    const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file && editingMarker?.id) {
            const reader = new FileReader();
            reader.onload = async (event) => {
                if (event.target?.result) {
                    await dataActions.onAddPhotoToMarker(site.id, plan.id, editingMarker.id!, event.target.result as string);
                    // Optimistically update local state for immediate feedback
                    const newPhoto: Photo = { id: `photo-${Date.now()}`, url: event.target.result as string };
                    setEditingMarker(p => p ? { ...p, photos: [...(p.photos || []), newPhoto] } : null);
                }
            };
            reader.readAsDataURL(file);
        }
    };

    const MarkerIcon: FC<{ type: PlanMarker['type'] }> = ({ type }) => {
        switch (type) {
            case 'defect': return <ExclamationTriangleIcon className="w-5 h-5" />;
            case 'extra_work': return <PlusIcon className="w-5 h-5" />;
            case 'info': return <InformationCircleIcon className="w-5 h-5" />;
            default: return null;
        }
    };

    const MarkerPin: FC<{ marker: PlanMarker }> = ({ marker }) => {
        const colors = {
            defect: 'bg-red-500',
            extra_work: 'bg-green-500',
            info: 'bg-blue-500',
        };
        const statusColors = {
            open: 'ring-white',
            in_progress: 'ring-yellow-400',
            done: 'ring-green-400'
        };
        return (
            <button
                style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-full w-8 h-8 rounded-full flex items-center justify-center text-white shadow-lg transform transition-transform hover:scale-110 ring-4 ${colors[marker.type]} ${statusColors[marker.status]}`}
                onClick={(e) => { e.stopPropagation(); setEditingMarker(marker); }}
                title={marker.text}
            >
                <MarkerIcon type={marker.type} />
            </button>
        );
    };

    const isPdf = plan.url.toLowerCase().endsWith('.pdf');

    return ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex flex-col p-4" onClick={() => setEditingMarker(null)}>
            <header className="flex-shrink-0 flex items-center justify-between text-white pb-4">
                <h2 className="text-xl font-bold">Plan: {plan.name}</h2>
                <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10"><CloseIcon /></button>
            </header>
            <main className="flex-grow flex items-center justify-center relative">
                <div ref={planContainerRef} onClick={handlePlanClick} className="relative w-full h-full max-w-full max-h-full bg-slate-700 shadow-2xl cursor-crosshair">
                     {isPdf ? (
                        <iframe src={plan.url} className="w-full h-full" title={plan.name} />
                    ) : (
                        <img src={plan.url} alt={plan.name} className="w-full h-full object-contain" />
                    )}
                    {(plan.markers || []).map(marker => <MarkerPin key={marker.id} marker={marker} />)}
                </div>
            </main>
            <footer className="flex-shrink-0 flex items-center justify-center gap-4 pt-4">
                {['defect', 'extra_work', 'info'].map((type) => {
                    const colors = { defect: 'bg-red-500 hover:bg-red-600', extra_work: 'bg-green-500 hover:bg-green-600', info: 'bg-blue-500 hover:bg-blue-600' };
                    const labels = { defect: 'Mangel', extra_work: 'Mehraufwand', info: 'Info' };
                    return (
                        <button
                            key={type}
                            onClick={() => setActiveTool(prev => prev === type ? null : type as PlanMarker['type'])}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-white font-semibold transition-all shadow-md ${colors[type as keyof typeof colors]} ${activeTool === type ? 'ring-4 ring-white' : ''}`}
                        >
                            <MarkerIcon type={type as PlanMarker['type']} /> {labels[type as keyof typeof labels]}
                        </button>
                    )
                })}
            </footer>
            
            {editingMarker && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-slate-800 w-full max-w-sm rounded-xl shadow-2xl p-4 animate-fade-in-up" onClick={e => e.stopPropagation()}>
                    <h3 className="font-bold mb-3">Markierung {editingMarker.id ? 'bearbeiten' : 'hinzufügen'}</h3>
                    <textarea value={editingMarker.text || ''} onChange={e => setEditingMarker(p => p ? { ...p, text: e.target.value } : null)} placeholder="Beschreibung..." rows={3} className="w-full p-2 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600 mb-2"/>
                    <div className="flex gap-2 mb-4">
                        {(['open', 'in_progress', 'done'] as PlanMarker['status'][]).map(status => (
                             <button key={status} onClick={() => setEditingMarker(p => p ? { ...p, status } : null)} className={`px-3 py-1 text-xs rounded-full ${editingMarker.status === status ? 'bg-primary text-white' : 'bg-slate-200 dark:bg-slate-700'}`}>
                                { {open: 'Offen', in_progress: 'In Arbeit', done: 'Erledigt'}[status] }
                             </button>
                        ))}
                    </div>
                     {editingMarker.id && (
                        <div>
                            <label className="text-sm font-semibold">Fotos</label>
                            <div className="flex flex-wrap gap-2 mt-2">
                                {(editingMarker.photos || []).map(photo => (
                                    <div key={photo.id} className="relative group">
                                        <img src={photo.url} className="w-16 h-16 object-cover rounded"/>
                                        <button onClick={() => dataActions.onDeletePhotoFromMarker(site.id, plan.id, editingMarker.id!, photo.id)} className="absolute top-0 right-0 bg-black/50 text-white p-0.5 rounded-full opacity-0 group-hover:opacity-100"><TrashIcon className="w-3 h-3"/></button>
                                    </div>
                                ))}
                                <button onClick={() => photoInputRef.current?.click()} className="w-16 h-16 bg-slate-100 dark:bg-slate-700 rounded flex items-center justify-center text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600"><CameraIcon className="w-6 h-6"/></button>
                                <input type="file" ref={photoInputRef} className="hidden" accept="image/*" capture="environment" onChange={handlePhotoUpload}/>
                            </div>
                        </div>
                    )}
                    <div className="flex justify-between items-center mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                        {editingMarker.id ? <button onClick={() => handleMarkerDelete(editingMarker.id!)} className="px-3 py-1 text-sm text-red-600 hover:bg-red-100 rounded-lg"><TrashIcon className="w-4 h-4 inline-block -mt-1 mr-1"/> Löschen</button> : <div/>}
                        <div className="flex gap-2">
                             <button onClick={() => setEditingMarker(null)} className="px-4 py-2 text-sm rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">Abbrechen</button>
                             <button onClick={handleMarkerSave} className="px-4 py-2 text-sm text-white bg-primary rounded-lg">Speichern</button>
                        </div>
                    </div>
                </div>
            )}
        </div>,
        document.body
    );
};

export default PlanViewerModal;
