import React, { useState } from 'react';
import type { Site, SiteCategory, Employee } from '../types';
import { BriefcaseIcon, EyeIcon, PlusIcon, TrashIcon } from './icons';
import { ManagementCard, DraggableList, AddItemForm, EditableName } from './ManagementComponents';
import { dataService } from '../data/service';
import AddSiteModal from './AddSiteModal';

interface ProjectsPageProps {
    sites: Site[];
    siteCategories: SiteCategory[];
    employees: Employee[];
    onAddSite: (siteData: Omit<Site, 'id' | 'order' | 'customerPortal' | 'photos' | 'acceptanceProtocols' | 'appointments'>) => Promise<void>;
    onUpdateSite: (site: Site) => Promise<void>;
    onDeleteSite: (id: string) => Promise<void>;
    onAddSiteCategory: (name: string) => Promise<void>;
    onUpdateSiteCategory: (category: SiteCategory) => Promise<void>;
    onDeleteSiteCategory: (id: string) => Promise<void>;
    onReorderSiteCategories: (draggedId: string, targetId: string) => Promise<void>;
    onViewProjectProfile: (siteId: string) => void;
}

const extractPLZ = (address?: string): string | null => {
    if (!address) return null;
    const match = address.match(/\b(\d{5})\b/);
    return match ? match[1] : null;
};


const ProjectsPage: React.FC<ProjectsPageProps> = ({
    sites,
    siteCategories,
    employees,
    onAddSite,
    onUpdateSite,
    onDeleteSite,
    onAddSiteCategory,
    onUpdateSiteCategory,
    onDeleteSiteCategory,
    onReorderSiteCategories,
    onViewProjectProfile
}) => {
    const canWrite = dataService.hasPermission('projects:write');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    const handleSaveNewSite = async (siteData: Omit<Site, 'id' | 'order' | 'customerPortal' | 'photos' | 'acceptanceProtocols' | 'appointments'>) => {
        await onAddSite(siteData);
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8">
            <ManagementCard title="Projekte & Kategorien" icon={<BriefcaseIcon className="w-6 h-6" />}>
                <DraggableList
                    items={siteCategories}
                    onUpdate={canWrite ? onUpdateSiteCategory : async () => {}}
                    onDelete={canWrite ? onDeleteSiteCategory : async () => {}}
                    onReorder={canWrite ? onReorderSiteCategories : undefined}
                />
                {canWrite && <AddItemForm onAdd={onAddSiteCategory} placeholder="Neue Kategorie..." buttonText="Kategorie hinzufügen" />}

                <div className="mt-6 border-t pt-6 dark:border-slate-700">
                    <DraggableList
                        items={sites}
                        onUpdate={canWrite ? onUpdateSite : async () => {}}
                        onDelete={canWrite ? onDeleteSite : async () => {}}
                    >
                        {(site) => {
                             const plz = extractPLZ(site.address);
                             return (
                             <div className="flex items-center justify-between w-full cursor-pointer" onClick={() => onViewProjectProfile(site.id)}>
                                <div className="flex items-center gap-3">
                                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: site.color }}></div>
                                    <div>
                                        <div className="flex items-baseline gap-2">
                                            {canWrite ? (
                                                <div onClick={e => e.stopPropagation()}>
                                                    <EditableName item={site} onUpdate={onUpdateSite} />
                                                </div>
                                            ) : (
                                                <p className="font-medium text-slate-700 dark:text-slate-200">{site.name}</p>
                                            )}
                                            {plz && <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">({plz})</span>}
                                        </div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                            {siteCategories.find(c => c.id === site.categoryId)?.name || 'Ohne Kategorie'}
                                        </div>
                                    </div>
                                </div>
                                 <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                     {canWrite && (
                                         <button onClick={(e) => {
                                             e.stopPropagation();
                                             if (window.confirm(`Sind Sie sicher, dass Sie das Projekt "${site.name}" löschen möchten? Alle zugehörigen Einträge in der Planung werden ebenfalls entfernt.`)) {
                                                onDeleteSite(site.id);
                                             }
                                         }} className="p-1 text-slate-400 hover:text-red-500" title="Projekt löschen">
                                            <TrashIcon className="w-5 h-5"/>
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}}
                    </DraggableList>
                     {canWrite && (
                        <div className="flex flex-wrap gap-2 items-end mt-4">
                            <button onClick={() => setIsAddModalOpen(true)} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">
                                <PlusIcon className="w-4 h-4" />
                                Projekt hinzufügen
                            </button>
                        </div>
                     )}
                </div>
            </ManagementCard>
            {isAddModalOpen && (
                <AddSiteModal 
                    onClose={() => setIsAddModalOpen(false)}
                    onSave={handleSaveNewSite}
                    siteCategories={siteCategories}
                    employees={employees}
                />
            )}
        </div>
    );
};

export default ProjectsPage;