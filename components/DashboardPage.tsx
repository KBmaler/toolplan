import React, { useState, useMemo, useEffect, useRef, FC } from 'react';
import type { Site, Assignment, Employee, ActivityLog, ChatMessage, ProjectAppointment, DashboardNote, Material, AppointmentParticipant } from '../types';
import { HomeIcon, ListBulletIcon, BriefcaseIcon, CalendarDaysIcon, ChatBubbleLeftEllipsisIcon, PaperAirplaneIcon, UserCircleIcon, CakeIcon, CheckBadgeIcon, PlusIcon, TrashIcon, ChartBarIcon, CubeIcon, XMarkIcon, PencilIcon, CheckCircleIcon, XCircleIcon, QuestionMarkCircleIcon } from './icons';
import { dataService } from '../data/service';
import { calculateAutomaticProjectHours } from './ReportsPage';
import AddAppointmentModal from './AddAppointmentModal';


// --- HELPER FUNCTIONS ---
const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};
const parseYYYYMMDD = (dateString: string): Date => {
    if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return new Date(NaN);
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
};

const timeSince = (date: Date): string => {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return `vor ${Math.floor(interval)} Jahren`;
    interval = seconds / 2592000;
    if (interval > 1) return `vor ${Math.floor(interval)} Monaten`;
    interval = seconds / 86400;
    if (interval > 1) return `vor ${Math.floor(interval)} Tagen`;
    interval = seconds / 3600;
    if (interval > 1) return `vor ${Math.floor(interval)} Stunden`;
    interval = seconds / 60;
    if (interval > 1) return `vor ${Math.floor(interval)} Minuten`;
    return 'gerade eben';
}

// --- WIDGET COMPONENTS ---
const DashboardCard: FC<{ title: string; icon: React.ReactNode; children: React.ReactNode; className?: string, headerContent?: React.ReactNode }> = ({ title, icon, children, className, headerContent }) => (
    <div className={`bg-white dark:bg-slate-800 rounded-xl shadow-sm flex flex-col ${className}`}>
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-3">
                <div className="text-primary">{icon}</div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{title}</h3>
            </div>
            {headerContent}
        </div>
        <div className="p-4 flex-grow overflow-hidden">
            {children}
        </div>
    </div>
);

const FinancialOverviewWidget: FC<{ sites: Site[]; assignments: Assignment[], onViewProjectProfile: (id: string) => void }> = ({ sites, assignments, onViewProjectProfile }) => {
    
    const projectsData = useMemo(() => {
        return sites.map(site => {
            const actualHours = calculateAutomaticProjectHours(site, assignments);
            const actualMaterialCost = (site.actualMaterialEntries || []).reduce((sum, entry) => sum + entry.cost, 0);

            return {
                site,
                actualHours,
                actualMaterialCost,
            };
        }).filter(p => p.site.budgetHours || p.site.budgetMaterialCost); // Nur Projekte mit Budget anzeigen
    }, [sites, assignments]);
    
     const ProgressBar: React.FC<{value: number; max: number;}> = ({ value, max }) => {
        const percentage = max > 0 ? Math.min((value / max) * 100, 100) : 0;
        const isOverBudget = value > max;

        return (
            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2.5" title={`${percentage.toFixed(0)}% Auslastung`}>
                <div
                    className={`h-2.5 rounded-full ${isOverBudget ? 'bg-red-500' : 'bg-primary'}`}
                    style={{ width: `${percentage}%` }}
                ></div>
            </div>
        )
    }

    if (projectsData.length === 0) {
        return (
             <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-6 text-center text-slate-500">
                <p>Für aktive Projekte wurden noch keine Budgets hinterlegt.</p>
                <p className="text-sm mt-1">Sie können Budgets im Profil eines Projekts auf der Seite "Projekte" festlegen.</p>
            </div>
        )
    }

    return (
         <DashboardCard title="Finanzübersicht" icon={<ChartBarIcon className="w-6 h-6"/>}>
            <div className="max-h-64 overflow-y-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="text-left text-slate-500 dark:text-slate-400">
                            <th className="p-2 w-1/3">Projekt</th>
                            <th className="p-2 w-1/3">Stundenbudget</th>
                            <th className="p-2 w-1/3">Materialbudget</th>
                        </tr>
                    </thead>
                    <tbody>
                        {projectsData.map(({ site, actualHours, actualMaterialCost }) => (
                            <tr key={site.id} className="border-t border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer" onClick={() => onViewProjectProfile(site.id)}>
                                <td className="p-2 font-semibold">{site.name}</td>
                                <td className="p-2">
                                    <div className="flex justify-between items-baseline text-xs mb-1">
                                        <span>{actualHours.toFixed(1)}h / {site.budgetHours || 0}h</span>
                                        <span className={`${actualHours > (site.budgetHours || 0) ? 'font-bold text-red-500' : ''}`}>
                                            {site.budgetHours ? ((actualHours / site.budgetHours) * 100).toFixed(0) : '0'}%
                                        </span>
                                    </div>
                                    <ProgressBar value={actualHours} max={site.budgetHours || 0} />
                                </td>
                                 <td className="p-2">
                                    <div className="flex justify-between items-baseline text-xs mb-1">
                                        <span>{actualMaterialCost.toFixed(2)}€ / {(site.budgetMaterialCost || 0).toFixed(2)}€</span>
                                        <span className={`${actualMaterialCost > (site.budgetMaterialCost || 0) ? 'font-bold text-red-500' : ''}`}>
                                            {site.budgetMaterialCost ? ((actualMaterialCost / site.budgetMaterialCost) * 100).toFixed(0) : '0'}%
                                        </span>
                                    </div>
                                    <ProgressBar value={actualMaterialCost} max={site.budgetMaterialCost || 0} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </DashboardCard>
    )
}


const MyTasksWidget: FC<{
    notes: DashboardNote[];
    onUpdateNotes: (notes: DashboardNote[]) => void;
}> = ({ notes, onUpdateNotes }) => {
    const [newNoteText, setNewNoteText] = useState('');

    const handleAddNote = () => {
        if (newNoteText.trim() === '') return;
        const newNote: DashboardNote = {
            id: `note-${Date.now()}`,
            text: newNoteText.trim(),
            completed: false,
        };
        onUpdateNotes([...notes, newNote]);
        setNewNoteText('');
    };

    const handleToggleNote = (id: string) => {
        const updatedNotes = notes.map(note =>
            note.id === id ? { ...note, completed: !note.completed } : note
        );
        onUpdateNotes(updatedNotes);
    };

    const handleDeleteNote = (id: string) => {
        const updatedNotes = notes.filter(note => note.id !== id);
        onUpdateNotes(updatedNotes);
    };

    return (
        <div className="h-full flex flex-col">
            <div className="flex-grow overflow-y-auto space-y-2 pr-2 -mr-2">
                {notes.length > 0 ? (
                    notes.map(note => (
                        <div key={note.id} className="flex items-center gap-2 group">
                            <input
                                type="checkbox"
                                checked={note.completed}
                                onChange={() => handleToggleNote(note.id)}
                                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary flex-shrink-0"
                            />
                            <span className={`flex-grow text-sm ${note.completed ? 'line-through text-slate-500' : 'text-slate-700 dark:text-slate-200'}`}>
                                {note.text}
                            </span>
                            <button onClick={() => handleDeleteNote(note.id)} className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                                <TrashIcon className="w-4 h-4" />
                            </button>
                        </div>
                    ))
                ) : (
                    <p className="text-center text-slate-500 italic py-4">Keine Aufgaben vorhanden.</p>
                )}
            </div>
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center gap-2">
                 <input
                    type="text"
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddNote()}
                    placeholder="Neue Aufgabe..."
                    className="flex-grow p-2 bg-slate-100 dark:bg-slate-700 rounded-lg border-transparent focus:border-primary focus:ring-primary text-sm"
                />
                <button onClick={handleAddNote} className="p-2 bg-primary text-white rounded-lg hover:bg-primary-600 transition-colors flex-shrink-0">
                    <PlusIcon className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
};

const NewsWidget: FC<{ log: ActivityLog[] }> = ({ log }) => {
    const absenceLogs = useMemo(() => {
        return log.filter(entry => 
            entry.details.includes('gemeldet') || entry.details.includes('Urlaubsantrag')
        );
    }, [log]);

    return (
         <div className="h-full overflow-y-auto pr-2 -mr-2">
            <ul className="space-y-4">
                {absenceLogs.map(entry => {
                    const isSickness = entry.details.toLowerCase().includes('krank');
                    return (
                    <li key={entry.id} className={`flex items-start gap-3 p-3 rounded-lg ${isSickness ? 'bg-amber-100/70 dark:bg-amber-900/40 border-l-4 border-amber-400' : ''}`}>
                        <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                            <UserCircleIcon className="w-5 h-5 text-slate-500" />
                        </div>
                        <div>
                            <p className="text-sm text-slate-700 dark:text-slate-200">
                                <span className="font-semibold">{entry.authorName}</span> {entry.details}
                            </p>
                            <p className="text-xs text-slate-500">{timeSince(new Date(entry.timestamp))}</p>
                        </div>
                    </li>
                    )
                })}
                {absenceLogs.length === 0 && <p className="text-center text-slate-500 italic py-8">Keine aktuellen Meldungen.</p>}
            </ul>
        </div>
    );
};

const ActivityLogWidget: FC<{ log: ActivityLog[] }> = ({ log }) => {
    return (
        <div className="h-full overflow-y-auto pr-2 -mr-2">
            <ul className="space-y-4">
                {log.slice(0, 20).map(entry => (
                    <li key={entry.id} className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                            <UserCircleIcon className="w-5 h-5 text-slate-500" />
                        </div>
                        <div>
                            <p className="text-sm text-slate-700 dark:text-slate-200">
                                <span className="font-semibold">{entry.authorName}</span> {entry.details}
                            </p>
                            <p className="text-xs text-slate-500">{timeSince(new Date(entry.timestamp))}</p>
                        </div>
                    </li>
                ))}
                {log.length === 0 && <p className="text-center text-slate-500 italic py-8">Keine Aktivitäten aufgezeichnet.</p>}
            </ul>
        </div>
    );
};

const UpcomingAppointmentsWidget: FC<{ 
    sites: Site[], 
    employees: Employee[],
    currentUser: Employee | null,
    hasPermission: (p: any) => boolean,
    onAddAppointment: () => void,
    onEditAppointment: (site: Site, appointment: ProjectAppointment) => void,
    onUpdateParticipantStatus: (siteId: string, appointmentId: string, status: 'accepted' | 'declined') => void,
}> = (props) => {
    const { sites, employees, currentUser, hasPermission, onAddAppointment, onEditAppointment, onUpdateParticipantStatus } = props;

    const upcomingAppointments = useMemo(() => {
        const today = formatDateToYYYYMMDD(new Date());
        return sites
            .flatMap(s => (s.appointments || []).map(a => ({ ...a, siteName: s.name, siteColor: s.color })))
            .filter(a => a.date >= today)
            .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
            .slice(0, 10);
    }, [sites]);
    
    const StatusIcon: React.FC<{status: AppointmentParticipant['status']}> = ({status}) => {
        switch(status) {
            case 'accepted': return <span title="Zugesagt"><CheckCircleIcon className="w-4 h-4 text-green-500"/></span>;
            case 'declined': return <span title="Abgesagt"><XCircleIcon className="w-4 h-4 text-red-500"/></span>;
            case 'pending': return <span title="Ausstehend"><QuestionMarkCircleIcon className="w-4 h-4 text-slate-400"/></span>;
            default: return null;
        }
    };

    return (
        <div className="h-full overflow-y-auto">
             {upcomingAppointments.length > 0 ? (
                <ul className="space-y-4">
                    {upcomingAppointments.map(app => {
                        const site = sites.find(s => s.id === app.siteId);
                        const currentUserParticipant = app.participants?.find(p => p.employeeId === currentUser?.id);
                        const allParticipants = (app.participants || []).map(p => {
                            const emp = employees.find(e => e.id === p.employeeId);
                            return emp ? {...p, name: `${emp.firstName} ${emp.lastName}`} : null;
                        }).filter(Boolean);

                        return (
                        <li key={app.id} className="flex items-start gap-3 relative group">
                            <div className="flex flex-col items-center flex-shrink-0">
                                <span className="font-bold text-sm text-primary">{parseYYYYMMDD(app.date).toLocaleDateString('de-DE', { day: '2-digit' })}</span>
                                <span className="text-xs text-slate-500">{parseYYYYMMDD(app.date).toLocaleDateString('de-DE', { month: 'short' })}</span>
                            </div>
                            <div className="flex-grow pl-3 border-l-2 border-slate-200 dark:border-slate-700">
                                <p className="font-semibold text-slate-700 dark:text-slate-200">{app.title}</p>
                                <div className="flex items-center gap-2 text-xs text-slate-500">
                                    <div className="w-2 h-2 rounded-full" style={{backgroundColor: app.siteColor}}></div>
                                    <span>{app.siteName}</span>
                                    <span>•</span>
                                    <span>{app.startTime} Uhr</span>
                                </div>
                                {allParticipants.length > 0 && (
                                    <div className="text-xs mt-2 pt-2 border-t border-slate-200 dark:border-slate-600">
                                        <div className="flex flex-wrap gap-x-3 gap-y-1">
                                            {allParticipants.map(p => (
                                                <div key={p.employeeId} className="flex items-center gap-1.5" title={`${p.name} (${p.status})`}>
                                                    <StatusIcon status={p.status} />
                                                    <span>{p.name}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {currentUserParticipant?.status === 'pending' && (
                                    <div className="flex items-center gap-2 mt-3">
                                        <button onClick={() => onUpdateParticipantStatus(app.siteId, app.id, 'accepted')} className="px-2 py-1 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 rounded-md">Zusagen</button>
                                        <button onClick={() => onUpdateParticipantStatus(app.siteId, app.id, 'declined')} className="px-2 py-1 text-xs font-semibold text-white bg-red-500 hover:bg-red-600 rounded-md">Absagen</button>
                                    </div>
                                )}
                            </div>
                            {hasPermission('projects:write') && site && (
                                 <button onClick={() => onEditAppointment(site, app)} className="absolute top-0 right-0 p-1 rounded-full bg-white/50 dark:bg-slate-700/50 hover:bg-white dark:hover:bg-slate-700 transition-colors" title="Termin bearbeiten">
                                    <PencilIcon className="w-4 h-4 text-slate-500"/>
                                </button>
                            )}
                        </li>
                        );
                    })}
                </ul>
            ) : <p className="text-center text-slate-500 italic py-8">Keine anstehenden Termine.</p>}
        </div>
    );
};

const ActiveProjectsWidget: FC<{ sites: Site[], assignments: Assignment[], employees: Employee[], onViewProjectProfile: (id: string) => void }> = ({ sites, assignments, employees, onViewProjectProfile }) => {
    const activeProjects = useMemo(() => {
        const todayStr = formatDateToYYYYMMDD(new Date());
        const activeSiteIds = new Set<string>();
        assignments.forEach(a => {
            if (a.siteId && a.type === 'assignment' && todayStr >= a.startDate && todayStr <= a.endDate) {
                activeSiteIds.add(a.siteId);
            }
        });
        return sites.filter(s => activeSiteIds.has(s.id));
    }, [sites, assignments]);

    return (
        <div className="h-full overflow-y-auto">
             {activeProjects.length > 0 ? (
                <ul className="space-y-3">
                   {activeProjects.map(site => (
                       <li key={site.id} onClick={() => onViewProjectProfile(site.id)} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/50 cursor-pointer">
                           <div className="w-8 h-8 rounded-md flex-shrink-0" style={{backgroundColor: site.color}}></div>
                           <div className="flex-grow">
                               <p className="font-semibold text-slate-700 dark:text-slate-200">{site.name}</p>
                               <p className="text-xs text-slate-500">{site.address}</p>
                           </div>
                       </li>
                   ))}
                </ul>
            ) : <p className="text-center text-slate-500 italic py-8">Heute keine aktiven Projekte.</p>}
        </div>
    );
}

const ChatWidget: FC<{ messages: ChatMessage[], employees: Employee[], currentUser: Employee | null, onSendMessage: (text: string, recipientId?: string) => Promise<void>, onDeleteMessage: (messageId: string) => Promise<void> }> = ({ messages, employees, currentUser, onSendMessage, onDeleteMessage }) => {
    const [newMessage, setNewMessage] = useState('');
    const [recipientId, setRecipientId] = useState('all');
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    useEffect(scrollToBottom, [messages]);

    const handleSend = async () => {
        if (newMessage.trim()) {
            await onSendMessage(newMessage.trim(), recipientId === 'all' ? undefined : recipientId);
            setNewMessage('');
        }
    };

    const filteredMessages = useMemo(() => {
        if (recipientId === 'all') {
            return messages.filter(m => !m.recipientId);
        }
        return messages.filter(m =>
            (m.authorId === currentUser?.id && m.recipientId === recipientId) ||
            (m.authorId === recipientId && m.recipientId === currentUser?.id)
        );
    }, [messages, recipientId, currentUser]);

    return (
        <div className="h-full flex flex-col">
            <div className="flex-grow overflow-y-auto space-y-4 pr-2 -mr-2">
                {filteredMessages.slice().reverse().map(msg => {
                    const isCurrentUser = msg.authorId === currentUser?.id;
                    return (
                        <div key={msg.id} className={`flex items-end gap-2 group ${isCurrentUser ? 'justify-end' : 'justify-start'}`}>
                            {isCurrentUser && 
                                <button onClick={() => onDeleteMessage(msg.id)} className="mb-2 p-1 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <TrashIcon className="w-4 h-4" />
                                </button>
                            }
                            {!isCurrentUser && (
                                <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-600 flex items-center justify-center flex-shrink-0 overflow-hidden">
                                     {msg.authorPhotoUrl ? <img src={msg.authorPhotoUrl} alt={msg.authorName} className="w-full h-full object-cover" /> : <UserCircleIcon className="w-5 h-5 text-slate-500" />}
                                </div>
                            )}
                            <div className={`max-w-xs md:max-w-sm lg:max-w-xs p-3 rounded-2xl ${isCurrentUser ? 'bg-primary text-white rounded-br-none' : 'bg-slate-200 dark:bg-slate-700 rounded-bl-none'}`}>
                                {!isCurrentUser && <p className="text-xs font-bold text-primary-600 dark:text-primary-400 mb-1">{msg.authorName}</p>}
                                <p className="text-sm break-words">{msg.text}</p>
                                <p className={`text-xs mt-1 ${isCurrentUser ? 'text-primary-200' : 'text-slate-500'} text-right`}>{new Date(msg.timestamp).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</p>
                            </div>
                        </div>
                    );
                })}
                <div ref={messagesEndRef} />
            </div>
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center gap-2">
                <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="Nachricht schreiben..."
                    className="flex-grow p-2 bg-slate-100 dark:bg-slate-700 rounded-lg border-transparent focus:border-primary focus:ring-primary"
                />
                 <select value={recipientId} onChange={e => setRecipientId(e.target.value)} className="bg-slate-100 dark:bg-slate-700 rounded-lg p-2 text-sm border-transparent focus:border-primary focus:ring-primary">
                    <option value="all">Alle</option>
                    {employees.filter(e => e.id !== currentUser?.id).map(e => (
                        <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>
                    ))}
                </select>
                <button onClick={handleSend} className="p-2 bg-primary text-white rounded-lg hover:bg-primary-600 transition-colors">
                    <PaperAirplaneIcon className="w-5 h-5" />
                </button>
            </div>
        </div>
    );
};

const BirthdaysWidget: FC<{ employees: Employee[] }> = ({ employees }) => {
    const upcomingBirthdays = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        return employees
            .filter(e => e.birthday)
            .map(e => {
                const birthDate = parseYYYYMMDD(e.birthday!);
                if (isNaN(birthDate.getTime())) return null;

                const thisYearBirthday = new Date(today.getFullYear(), birthDate.getMonth(), birthDate.getDate());
                
                if (thisYearBirthday < today) {
                    thisYearBirthday.setFullYear(today.getFullYear() + 1);
                }

                const diffTime = thisYearBirthday.getTime() - today.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                
                if (diffDays >= 0 && diffDays <= 7) {
                    return {
                        employee: e,
                        birthdayDate: thisYearBirthday,
                        daysUntil: diffDays,
                    };
                }
                return null;
            })
            .filter((item): item is NonNullable<typeof item> => item !== null)
            .sort((a, b) => a.daysUntil - b.daysUntil);

    }, [employees]);

    const getDaysUntilText = (days: number) => {
        if (days === 0) return <span className="font-bold text-primary">Heute!</span>;
        if (days === 1) return "in 1 Tag";
        return `in ${days} Tagen`;
    };

    return (
        <div className="h-full overflow-y-auto">
            {upcomingBirthdays.length > 0 ? (
                <ul className="space-y-3">
                    {upcomingBirthdays.map(({ employee, birthdayDate, daysUntil }) => (
                        <li key={employee.id} className="flex items-center gap-3">
                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center overflow-hidden">
                                {employee.photoUrl ? (
                                     <img src={employee.photoUrl} alt={employee.firstName} className="w-full h-full object-cover" />
                                ) : (
                                    <UserCircleIcon className="w-5 h-5 text-slate-500" />
                                )}
                            </div>
                            <div className="flex-grow">
                                <p className="font-semibold text-slate-700 dark:text-slate-200">{employee.firstName} {employee.lastName}</p>
                                <p className="text-xs text-slate-500">
                                    {birthdayDate.toLocaleDateString('de-DE', { day: '2-digit', month: 'long' })}
                                </p>
                            </div>
                            <div className="text-sm text-slate-600 dark:text-slate-300 text-right">
                                {getDaysUntilText(daysUntil)}
                            </div>
                        </li>
                    ))}
                </ul>
            ) : <p className="text-center text-slate-500 italic py-8">Keine Geburtstage in den nächsten 7 Tagen.</p>}
        </div>
    );
};


// --- MAIN PAGE COMPONENT ---
interface DashboardPageProps {
    sites: Site[];
    assignments: Assignment[];
    employees: Employee[];
    activityLog: ActivityLog[];
    chatMessages: ChatMessage[];
    materials: Material[];
    currentUser: Employee | null;
    hasPermission: (permission: any) => boolean;
    onViewProjectProfile: (siteId: string) => void;
    onSendMessage: (text: string, recipientId?: string) => Promise<void>;
    onUpdateEmployeeDashboardNotes: (employeeId: string, notes: DashboardNote[]) => Promise<void>;
    onDeleteMessage: (messageId: string) => Promise<void>;
    onAddAppointment: () => void;
    onEditAppointment: (site: Site, appointment: ProjectAppointment) => void;
    onUpdateParticipantStatus: (siteId: string, appointmentId: string, status: 'accepted' | 'declined') => void;
}

const DashboardPage: React.FC<DashboardPageProps> = (props) => {
    const { currentUser, onUpdateEmployeeDashboardNotes, hasPermission, sites, employees, onAddAppointment } = props;
    const [isAddAppointmentModalOpen, setIsAddAppointmentModalOpen] = useState(false);

    const handleUpdateNotes = (newNotes: DashboardNote[]) => {
        if (currentUser) {
            onUpdateEmployeeDashboardNotes(currentUser.id, newNotes);
        }
    };
    
    const handleAddAppointment = async (siteId: string, appointmentData: Omit<ProjectAppointment, 'id' | 'siteId'>) => {
        // This is now handled in App.tsx
        // await onAddAppointment(siteId, appointmentData);
        setIsAddAppointmentModalOpen(false);
    }

    return (
        <div className="p-4 sm:p-6 lg:p-8 bg-slate-50 dark:bg-slate-950 h-full overflow-y-auto">
            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">
                Willkommen zurück, {currentUser?.firstName || 'Benutzer'}!
            </h2>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                
                {/* Left Column */}
                <div className="lg:col-span-2 xl:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6 auto-rows-min">
                    
                    {hasPermission('finances:view') && (
                        <div className="md:col-span-2">
                             <FinancialOverviewWidget sites={props.sites} assignments={props.assignments} onViewProjectProfile={props.onViewProjectProfile} />
                        </div>
                    )}
                                        
                    <DashboardCard title="Heutige Projekte" icon={<BriefcaseIcon className="w-6 h-6"/>} className="min-h-[250px]">
                         <ActiveProjectsWidget {...props} />
                    </DashboardCard>
                    
                     <DashboardCard title="Neuigkeiten" icon={<CheckBadgeIcon className="w-6 h-6"/>} className="min-h-[250px]">
                         <NewsWidget log={props.activityLog} />
                    </DashboardCard>

                    <DashboardCard title="Letzte Änderungen" icon={<ListBulletIcon className="w-6 h-6"/>} className="h-96">
                        <ActivityLogWidget log={props.activityLog.filter(entry => !entry.details.includes('gemeldet') && !entry.details.includes('Urlaubsantrag'))} />
                    </DashboardCard>

                    <DashboardCard 
                        title="Anstehende Termine" 
                        icon={<CalendarDaysIcon className="w-6 h-6"/>} 
                        className="h-96"
                        headerContent={
                            <button onClick={onAddAppointment} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors" title="Neuer Termin">
                                <PlusIcon className="w-5 h-5"/>
                            </button>
                        }
                    >
                         <UpcomingAppointmentsWidget {...props} />
                    </DashboardCard>

                </div>

                {/* Right Column (Sidebar) */}
                <div className="lg:col-span-1 xl:col-span-1 flex flex-col gap-6">
                    <DashboardCard title="Meine Aufgaben" icon={<CheckBadgeIcon className="w-6 h-6"/>} className="h-[300px]">
                        <MyTasksWidget notes={currentUser?.dashboardNotes || []} onUpdateNotes={handleUpdateNotes} />
                    </DashboardCard>
                    <DashboardCard title="Team-Chat" icon={<ChatBubbleLeftEllipsisIcon className="w-6 h-6"/>} className="h-96">
                        <ChatWidget messages={props.chatMessages} employees={props.employees} currentUser={props.currentUser} onSendMessage={props.onSendMessage} onDeleteMessage={props.onDeleteMessage} />
                    </DashboardCard>
                    <DashboardCard title="Geburtstage" icon={<CakeIcon className="w-6 h-6"/>}>
                        <BirthdaysWidget employees={props.employees} />
                   </DashboardCard>
                </div>
            </div>
        </div>
    );
};

export default DashboardPage;