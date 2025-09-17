import React, { useState, useMemo, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import type { Site, Employee } from '../types';
import { BriefcaseIcon, CheckBadgeIcon, CloseIcon } from './icons';
import type { ActiveFilters } from '../types';


interface FilterPopoverProps {
  sites: Site[];
  employees: Employee[];
  activeFilters: ActiveFilters;
  onApplyFilters: (filters: ActiveFilters) => void;
  onClose: () => void;
  anchorElement: HTMLElement | null;
}

const FilterPopover: React.FC<FilterPopoverProps> = ({ sites, employees, activeFilters, onApplyFilters, onClose, anchorElement }) => {
    const [localFilters, setLocalFilters] = useState(activeFilters);
    const popoverRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [onClose]);

    const allQualifications = useMemo(() => {
        const qualSet = new Set<string>();
        employees.forEach(e => {
            (e.qualifications || []).forEach(q => qualSet.add(q));
        });
        return Array.from(qualSet).sort();
    }, [employees]);
    
    const handleToggle = (type: 'sites' | 'qualifications', value: string) => {
        setLocalFilters(prev => {
            const current = new Set(prev[type]);
            if (current.has(value)) {
                current.delete(value);
            } else {
                current.add(value);
            }
            return { ...prev, [type]: Array.from(current) };
        });
    };

    const handleApply = () => {
        onApplyFilters(localFilters);
    };

    const handleClear = () => {
        const cleared = { sites: [], qualifications: [] };
        setLocalFilters(cleared);
        onApplyFilters(cleared);
    };
    
    const popoverStyle: React.CSSProperties = useMemo(() => {
        if (!anchorElement) return { display: 'none' };
        const rect = anchorElement.getBoundingClientRect();
        return {
            position: 'absolute',
            top: `${rect.bottom + 8}px`,
            right: `${window.innerWidth - rect.right - rect.width}px`,
            zIndex: 50,
        };
    }, [anchorElement]);
    
    if (!anchorElement) return null;

    return ReactDOM.createPortal(
        <div ref={popoverRef} style={popoverStyle} className="w-80 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col animate-fade-in-up">
            <div className="flex items-center justify-between p-3 border-b border-slate-200 dark:border-slate-700/50">
                 <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Planung filtern</h3>
                 <button onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><CloseIcon className="w-4 h-4"/></button>
            </div>
            <div className="overflow-y-auto max-h-80 text-sm p-3 space-y-4">
                <div>
                    <h4 className="px-2 py-1 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-2"><BriefcaseIcon className="w-4 h-4"/> Projekte</h4>
                    <div className="mt-2 space-y-1">
                        {sites.map(site => (
                            <label key={site.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                                <input type="checkbox" checked={localFilters.sites.includes(site.id)} onChange={() => handleToggle('sites', site.id)} className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"/>
                                <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: site.color }}></div>
                                <span className="text-slate-700 dark:text-slate-200">{site.name}</span>
                            </label>
                        ))}
                    </div>
                </div>
                 <div>
                    <h4 className="px-2 py-1 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-2"><CheckBadgeIcon className="w-4 h-4"/> Qualifikationen</h4>
                    <div className="mt-2 space-y-1">
                        {allQualifications.map(qual => (
                            <label key={qual} className="flex items-center gap-3 p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                                <input type="checkbox" checked={localFilters.qualifications.includes(qual)} onChange={() => handleToggle('qualifications', qual)} className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"/>
                                <span className="text-slate-700 dark:text-slate-200">{qual}</span>
                            </label>
                        ))}
                    </div>
                </div>
            </div>
            <div className="p-3 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                 <button onClick={handleClear} className="px-4 py-2 text-sm font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700">Filter löschen</button>
                 <button onClick={handleApply} className="px-5 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">Anwenden</button>
            </div>
            <style>{`
                @keyframes fade-in-up {
                    from { opacity: 0; transform: translateY(-5px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in-up {
                    animation: fade-in-up 0.15s ease-out forwards;
                }
            `}</style>
        </div>,
        document.body
    );
};

export default FilterPopover;