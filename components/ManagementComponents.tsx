import React, { useState, KeyboardEvent, useRef, useEffect } from 'react';
import { PlusIcon, TrashIcon, GripVerticalIcon, CloseIcon } from './icons';

export const QualificationsInput = ({ value, onChange }: { value: string[], onChange: (newValue: string[]) => void }) => {
    const [inputValue, setInputValue] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    const handleAdd = () => {
        const newQual = inputValue.trim();
        if (newQual && !value.includes(newQual)) {
            onChange([...value, newQual]);
        }
        setInputValue('');
    };

    const handleRemove = (qualToRemove: string) => {
        onChange(value.filter(q => q !== qualToRemove));
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            handleAdd();
        }
    };
    
    return (
        <div className="w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg flex flex-wrap items-center gap-2" onClick={() => inputRef.current?.focus()}>
            {value.map(qual => (
                <span key={qual} className="flex items-center gap-1.5 bg-primary/20 text-primary-800 dark:bg-primary/30 dark:text-primary-200 text-sm font-medium px-2 py-1 rounded-full">
                    {qual}
                    <button type="button" onClick={() => handleRemove(qual)} className="text-primary-700 dark:text-primary-200/80 hover:text-red-500 dark:hover:text-red-400">
                        <CloseIcon className="w-3 h-3" />
                    </button>
                </span>
            ))}
            <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={handleAdd}
                placeholder="Fähigkeit hinzufügen..."
                className="flex-grow bg-transparent focus:outline-none min-w-[120px]"
            />
        </div>
    );
};

export const DraggableList = <T extends { id: string; name: string; }>({ items, onUpdate, onDelete, onReorder, children }: {
    items: T[],
    onUpdate: (item: T) => void,
    onDelete: (id: string) => void,
    onReorder?: (draggedId: string, targetId: string) => Promise<void>,
    children?: (item: T) => React.ReactNode;
}) => {
    
    const handleDragStart = (e: React.DragEvent<HTMLDivElement>, id: string) => {
        if (!onReorder) return;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('application/json', JSON.stringify({id}));
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        if (!onReorder) return;
        e.preventDefault();
        e.currentTarget.classList.add('dragging-over');
    }

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        if (!onReorder) return;
        e.currentTarget.classList.remove('dragging-over');
    }

    const handleDrop = async (e: React.DragEvent<HTMLDivElement>, targetId: string) => {
        if (!onReorder) return;
        e.preventDefault();
        e.currentTarget.classList.remove('dragging-over');

        const dataString = e.dataTransfer.getData('application/json');
        if (!dataString) return;
        
        try {
            const data = JSON.parse(dataString);
            const draggedId = data.id;

            if (draggedId && draggedId !== targetId) {
                await onReorder(draggedId, targetId);
            }
        } catch (error) {
            console.error('Failed to parse draggable list drop data:', error);
        }
    };
    
    return (
        <div className="space-y-2">
             <style>{`
                .dragging-over {
                    outline: 2px dashed #0ea5e9;
                }
            `}</style>
            {items.map((item) => (
                <div 
                    key={item.id}
                    draggable={!!onReorder}
                    onDragStart={(e) => handleDragStart(e, item.id)}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, item.id)}
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 group transition-all"
                >
                    <div className="flex items-center gap-2 flex-grow">
                        {onReorder && <GripVerticalIcon className="w-5 h-5 text-slate-400 cursor-grab" />}
                        {children ? children(item) : (
                             <p className="font-medium text-slate-700 dark:text-slate-200">{item.name}</p>
                        )}
                    </div>
                    <button onClick={() => onDelete(item.id)} className="text-slate-400 hover:text-red-500 dark:hover:text-red-400 p-1 opacity-0 group-hover:opacity-100 transition-opacity" aria-label="Löschen" title="Löschen">
                        <TrashIcon className="w-4 h-4" />
                    </button>
                </div>
            ))}
        </div>
    );
};

export const AddItemForm: React.FC<{
    onAdd: (name: string, arg2?: string) => Promise<void>;
    placeholder: string;
    buttonText: string;
    arg2Name?: string;
    arg2Placeholder?: string;
    arg2Required?: boolean;
}> = ({ onAdd, placeholder, buttonText, arg2Name, arg2Placeholder, arg2Required }) => {
    const [name, setName] = useState('');
    const [arg2, setArg2] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (name.trim()) {
            await onAdd(name.trim(), arg2Name && arg2.trim() ? arg2.trim() : undefined);
            setName('');
            setArg2('');
        }
    };

    return (
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-2 items-end mt-4">
            <div className="flex-grow min-w-[150px]">
                <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={placeholder}
                    className="w-full p-2 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                />
            </div>
            {arg2Name && (
                <div className="flex-grow min-w-[150px]">
                    <input
                        type="text"
                        value={arg2}
                        onChange={(e) => setArg2(e.target.value)}
                        placeholder={arg2Placeholder}
                        className="w-full p-2 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-primary"
                        required={arg2Required}
                    />
                </div>
            )}
            <button type="submit" className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">
                <PlusIcon className="w-4 h-4" />
                {buttonText}
            </button>
        </form>
    );
};

export const ManagementCard: React.FC<{
    title: string;
    icon: React.ReactNode;
    children: React.ReactNode;
}> = ({ title, icon, children }) => {
    return (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-3">
                <div className="bg-primary-100 dark:bg-primary-900/50 p-2 rounded-lg text-primary">{icon}</div>
                {title}
            </h3>
            {children}
        </div>
    );
}

export const EditableName = <T extends { id: string; name: string; }>({ item, onUpdate }: {
    item: T,
    onUpdate: (item: T) => void,
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [name, setName] = useState(item.name);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isEditing) {
            inputRef.current?.focus();
            inputRef.current?.select();
        }
    }, [isEditing]);

    const handleSave = () => {
        if (name.trim() && name.trim() !== item.name) {
            onUpdate({ ...item, name: name.trim() });
        }
        setIsEditing(false);
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            handleSave();
        } else if (e.key === 'Escape') {
            setName(item.name);
            setIsEditing(false);
        }
    };

    if (isEditing) {
        return (
            <input
                ref={inputRef}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={handleSave}
                onKeyDown={handleKeyDown}
                className="font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 p-1 rounded-md -m-1 focus:outline-none focus:ring-2 focus:ring-primary"
            />
        );
    }

    return (
        <p onClick={() => setIsEditing(true)} className="font-medium text-slate-700 dark:text-slate-200 group-hover:text-primary transition-colors cursor-pointer p-1 -m-1 rounded-md">
            {item.name}
        </p>
    );
};