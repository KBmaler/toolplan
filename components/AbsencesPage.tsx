import React from 'react';
import type { SpecialEventTypeDefinition } from '../types';
import { TagIcon } from './icons';
import { ManagementCard, DraggableList, AddItemForm, EditableName } from './ManagementComponents';
import { SPECIAL_EVENT_ICONS } from '../data/constants';
import { dataService } from '../data/service';

interface AbsencesPageProps {
    specialEventTypes: SpecialEventTypeDefinition[];
    onAddSpecialEventType: (name: string) => Promise<void>;
    onUpdateSpecialEventType: (eventType: SpecialEventTypeDefinition) => Promise<void>;
    onDeleteSpecialEventType: (id: string) => Promise<void>;
}

const AbsencesPage: React.FC<AbsencesPageProps> = ({
    specialEventTypes,
    onAddSpecialEventType,
    onUpdateSpecialEventType,
    onDeleteSpecialEventType
}) => {
    const canWrite = dataService.hasPermission('absences:write');
    return (
        <div className="p-4 sm:p-6 lg:p-8">
            <ManagementCard title="Abwesenheiten" icon={<TagIcon className="w-6 h-6" />}>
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
                {canWrite && <AddItemForm onAdd={onAddSpecialEventType} placeholder="Neue Abwesenheit..." buttonText="Hinzufügen" />}
            </ManagementCard>
        </div>
    );
};

export default AbsencesPage;
