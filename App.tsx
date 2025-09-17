import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import ManagementPage from './components/ManagementPage';
import PlanningBoard from './components/PlanningBoard';
import DashboardPage from './components/DashboardPage';
// FIX: Changed to default import as EditAssignmentModal now has a default export.
import EditAssignmentModal from './components/EditAssignmentModal';
import EmployeeProfileModal from './components/EmployeeProfileModal';
import SiteProfileModal from './components/SiteProfileModal';
import BirthdayToast from './components/BirthdayToast';
import ReportsPage from './components/ReportsPage';
import CustomerPortalPage from './components/CustomerPortalPage';
import ProjectsPage from './components/ProjectsPage';
import EmployeesPage from './components/EmployeesPage';
import AbsencesPage from './components/AbsencesPage';
import AuthPage from './components/AuthPage';
import ResourceBoard from './components/ResourceBoard';
import CustomersPage from './components/CustomersPage';
import { RequestVacationModal } from './components/RequestVacationModal';
import { ReportAbsenceModal } from './components/ReportAbsenceModal';
import FilterPopover from './components/FilterPopover';
import AddAppointmentModal from './components/AddAppointmentModal';
import PlanViewerModal from './components/PlanViewerModal';
import SetupAssistantModal from './components/SetupAssistantModal';
import { 
    ChevronLeftIcon, ChevronRightIcon, UsersIcon, ExclamationCircleIcon,
    CalendarDaysIcon, DocumentReportIcon, DownloadIcon, PrinterIcon,
    CloudArrowUpIcon, CloudCheckIcon, BriefcaseIcon, TagIcon, ArrowUturnLeftIcon,
    ArrowLeftOnRectangleIcon, HomeIcon, TruckIcon, HeartIcon, MagnifyingGlassIcon, FunnelIcon,
    BuildingOfficeIcon, WrenchScrewdriverIcon, ChartBarIcon, SparklesIcon, CakeIcon, ClipboardCheckIcon, PalmTreeIcon, LockClosedIcon
} from './components/icons';
import type { Assignment, Employee, Site, SyncStatus, VacationRequest, ActiveFilters, ProjectAppointment, Plan, LVItem, NewEmployeeData, Permission } from './types';
import { useSharedState } from './hooks/useSharedState';
import { dataService } from './data/service';

const SyncStatusIndicator: React.FC<{ status: SyncStatus }> = ({ status }) => {
    const statusInfo = {
        saving: { icon: CloudArrowUpIcon, text: 'Speichern...', color: 'text-sky-500', iconClass: 'animate-pulse' },
        saved: { icon: CloudCheckIcon, text: 'Gespeichert', color: 'text-green-500', iconClass: '' },
        error: { icon: ExclamationCircleIcon, text: 'Sync-Fehler', color: 'text-red-500', iconClass: '' },
    };
    
    const { icon: Icon, text, color, iconClass } = statusInfo[status];

    return (
        <div className={`flex items-center gap-2 text-sm font-medium ${color} transition-colors`}>
            <Icon className={`w-5 h-5 ${iconClass}`} />
            <span className="hidden sm:inline">{text}</span>
        </div>
    );
};

const ProjectFlyoutMenu: React.FC<{ sites: Site[] }> = ({ sites }) => {
    const handleDragStart = (e: React.DragEvent, siteId: string) => {
        const dragData = JSON.stringify({ type: 'site', id: siteId });
        e.dataTransfer.setData("application/json", dragData);
        e.dataTransfer.effectAllowed = 'copy';
    };

    const sortedSites = useMemo(() => [...sites].sort((a,b) => a.order - b.order), [sites]);

    return (
        <div className="absolute left-full top-0 ml-2 w-64 bg-white dark:bg-slate-800 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 p-2 z-50 animate-fade-in-fast">
            <h4 className="px-2 py-1 text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Projekte ziehen</h4>
            <div className="mt-1 space-y-1 max-h-[calc(100vh-200px)] overflow-y-auto">
                {sortedSites.map(site => {
                    return (
                        <div
                            key={site.id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, site.id)}
                            className="flex items-center gap-3 p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 cursor-grab active:cursor-grabbing"
                        >
                            <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: site.color }}></div>
                            <span className="text-sm truncate font-medium text-slate-700 dark:text-slate-200">
                                {site.name} {site.zipCode && <span className="text-slate-400">({site.zipCode})</span>}
                            </span>
                        </div>
                    );
                })}
            </div>
            <style>{`
                @keyframes fade-in-fast {
                    from { opacity: 0; transform: translateX(-5px); }
                    to { opacity: 1; transform: translateX(0); }
                }
                .animate-fade-in-fast {
                    animation: fade-in-fast 0.15s ease-out forwards;
                }
            `}</style>
        </div>
    );
};


const getWeekDates = (currentDate: Date, count: number): Date[] => {
    const startOfWeek = new Date(currentDate);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);

    const dates: Date[] = [];
    const cursor = new Date(startOfWeek);
    let addedDays = 0;
    // Loop a bit more than needed to ensure we get `count` weekdays
    for (let i = 0; addedDays < count && i < count * 2; i++) {
        const dayOfWeek = cursor.getDay();
        if (dayOfWeek !== 0 && dayOfWeek !== 6) {
            dates.push(new Date(cursor));
            addedDays++;
        }
        cursor.setDate(cursor.getDate() + 1);
    }
    return dates;
};

const getMonthDates = (currentDate: Date): Date[] => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const dates: Date[] = [];
    const date = new Date(year, month, 1);
    while (date.getMonth() === month) {
        const dayOfWeek = date.getDay();
        if (dayOfWeek !== 0 && dayOfWeek !== 6) {
            dates.push(new Date(date));
        }
        date.setDate(date.getDate() + 1);
    }
    return dates;
};

const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const parseYYYYMMDD = (dateString: string): Date => {
    if (!dateString) return new Date(NaN);
    const parts = dateString.split('-');
    if (parts.length !== 3) return new Date(NaN);
    const [year, month, day] = parts.map(Number);
    return new Date(year, month - 1, day);
};

type Page = 'dashboard' | 'planning' | 'employees' | 'projects' | 'customers' | 'resources' | 'management' | 'reports';
export type ManagementTab = 'employees' | 'company' | 'resources' | 'templates' | 'absences';

const App: React.FC = () => {
    const allState = useSharedState();
    const { isInitialized, initializationError, syncStatus, session, employees, sites, assignments, employeeGroups, siteCategories, specialEventTypes, vehicles, materials, checklistTemplates, tools, companyData, vacationRequests, roles, activityLog, chatMessages, canUndo, hasPermission, currentUser } = allState;
    
    const [page, setPage] = useState<Page>('dashboard');
    const [managementTab, setManagementTab] = useState<ManagementTab>('employees');

    const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
    const [boardView, setBoardView] = useState<'assignments' | 'utilization'>('assignments');
    const [currentDate, setCurrentDate] = useState(new Date());
    const [daysInWeekView, setDaysInWeekView] = useState(10);
    const [forceFiveDays, setForceFiveDays] = useState(false);
    const [editingState, setEditingState] = useState<{ id: string; date?: string } | null>(null);
    const [viewingEmployeeId, setViewingEmployeeId] = useState<string | null>(null);
    const [viewingProjectId, setViewingProjectId] = useState<string | null>(null);
    const [birthdayWishes, setBirthdayWishes] = useState<Employee[]>([]);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const [portalSite, setPortalSite] = useState<Site | null | 'not_found'>(null);
    const [isMobileView, setIsMobileView] = useState(window.innerWidth < 768);
    const [isRequestVacationModalOpen, setIsRequestVacationModalOpen] = useState(false);
    const [isReportAbsenceModalOpen, setIsReportAbsenceModalOpen] = useState(false);
    const [isProjectFlyoutVisible, setIsProjectFlyoutVisible] = useState(false);
    const [flyoutTimeoutId, setFlyoutTimeoutId] = useState<number | null>(null);

    const [searchTerm, setSearchTerm] = useState('');
    const [activeFilters, setActiveFilters] = useState<ActiveFilters>({ sites: [], qualifications: [] });
    const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);
    const filterButtonRef = useRef<HTMLButtonElement>(null);
    const [isSetupAssistantOpen, setIsSetupAssistantOpen] = useState(false);

    const [editingAppointment, setEditingAppointment] = useState<{ site: Site; appointment: ProjectAppointment } | null>(null);
    const [isAddAppointmentModalOpen, setIsAddAppointmentModalOpen] = useState(false);
    const [viewingPlanState, setViewingPlanState] = useState<{ site: Site, plan: Plan } | null>(null);

    const portalTokens = useMemo(() => {
        if (!sites) return '[]';
        const tokens = sites
            .filter(s => s.customerPortal?.enabled && s.customerPortal.shareToken)
            .map(s => s.customerPortal!.shareToken);
        return JSON.stringify(tokens); // A stable string representation
    }, [sites]);
    
    const handleProjectsMenuEnter = () => {
        if (page !== 'planning' || !hasPermission('projects:read')) return;
        if (flyoutTimeoutId) {
            clearTimeout(flyoutTimeoutId);
            setFlyoutTimeoutId(null);
        }
        setIsProjectFlyoutVisible(true);
    };

    const handleProjectsMenuLeave = () => {
        if (page !== 'planning') return;
        const id = window.setTimeout(() => {
            setIsProjectFlyoutVisible(false);
        }, 300);
        setFlyoutTimeoutId(id);
    };


    // --- Navigation Logic ---
    useEffect(() => {
        // This effect runs only ONCE on initialization to set the initial page from the URL.
        const handleUrl = () => {
            const params = new URLSearchParams(window.location.search);
    
            // Handle customer portal logic first, as it's a separate view state
            const portalToken = params.get('portal_token');
            if (portalToken) {
                const siteForPortal = sites.find(s => s.customerPortal?.enabled && s.customerPortal?.shareToken === portalToken);
                setPortalSite(siteForPortal || 'not_found');
                return; // Stop further processing if in portal view
            }
            setPortalSite(null); // Ensure portal is cleared if no token
    
            // Handle main app page navigation
            const pageParam = params.get('page');
            if (['dashboard', 'planning', 'employees', 'projects', 'customers', 'resources', 'management', 'reports'].includes(pageParam || '')) {
                setPage(pageParam as Page);
            } else {
                setPage('dashboard'); // Default to dashboard
            }
    
            // Set view mode and date for planning/resource pages
            if (['planning', 'resources'].includes(pageParam || '')) {
                const view = params.get('view');
                if (view === 'month' || view === 'week') setViewMode(view);
                
                const date = params.get('date');
                if (date) {
                    const parsedDate = new Date(date);
                    if (!isNaN(parsedDate.getTime())) setCurrentDate(parsedDate);
                }
            }
            if (pageParam === 'management') {
                const tabParam = params.get('tab');
                if (['employees', 'company', 'resources', 'templates', 'absences'].includes(tabParam || '')) {
                    setManagementTab(tabParam as ManagementTab);
                } else {
                    setManagementTab('employees');
                }
            }
        };

        if (isInitialized) {
            handleUrl();
        }

        // Listen for browser back/forward buttons
        window.addEventListener('popstate', handleUrl);
        return () => window.removeEventListener('popstate', handleUrl);
    }, [isInitialized, portalTokens]); // Depend on portalTokens (stable string) instead of sites object
    
    // This effect updates the URL when the state changes (e.g., page navigation)
    useEffect(() => {
        if (!isInitialized || portalSite) return;

        try {
            const currentParams = new URLSearchParams(window.location.search);
            const newParams = new URLSearchParams();

            newParams.set('page', page);
            if (['planning', 'resources'].includes(page)) {
                newParams.set('view', viewMode);
                newParams.set('date', currentDate.toISOString().split('T')[0]);
            }
            if (page === 'management') {
                newParams.set('tab', managementTab);
            }

            // Only push state if the search params have actually changed
            if (currentParams.toString() !== newParams.toString()) {
                // Construct a relative URL to avoid issues with blob: origins.
                const newRelativeUrl = `${window.location.pathname}?${newParams.toString()}`;
                window.history.pushState({ path: newRelativeUrl }, '', newRelativeUrl);
            }
        } catch (error) {
            console.warn("Could not update URL:", error);
        }
    }, [page, viewMode, currentDate, isInitialized, portalSite, managementTab]);
    
    useEffect(() => {
        const handleResize = () => {
            setIsMobileView(window.innerWidth < 768); // Tailwind 'md' breakpoint
            setForceFiveDays(false);
            if (window.innerWidth < 640) { // xs
                setDaysInWeekView(2);
            } else if (window.innerWidth < 768) { // sm
                setDaysInWeekView(3);
            } else if (window.innerWidth < 1024) { // md
                setDaysInWeekView(5);
            } else if (window.innerWidth < 1536) { // lg & xl
                setDaysInWeekView(10);
            } else { // 2xl
                setDaysInWeekView(15);
            }
        };
        window.addEventListener('resize', handleResize);
        handleResize();
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        if (!isInitialized) return;
        try {
            const today = new Date();
            const todayMMDD = (today.getMonth() + 1).toString().padStart(2, '0') + '-' + today.getDate().toString().padStart(2, '0');
            const birthdayPeople = employees.filter(emp => emp.birthday && emp.birthday.substring(5) === todayMMDD);
            
            if (birthdayPeople.length > 0) {
                const wishedToday = sessionStorage.getItem('birthdayWishedDay');
                if (wishedToday !== today.toISOString().split('T')[0]) {
                     setBirthdayWishes(birthdayPeople);
                     sessionStorage.setItem('birthdayWishedDay', today.toISOString().split('T')[0]);
                }
            }
        } catch (error) {
            console.warn("Could not access sessionStorage. Birthday toast feature may be disabled.", error);
        }
    }, [employees, isInitialized]);
    
    const dates = useMemo(() => {
        const days = forceFiveDays ? 5 : daysInWeekView;
        return viewMode === 'week' ? getWeekDates(currentDate, days) : getMonthDates(currentDate);
    }, [currentDate, viewMode, daysInWeekView, forceFiveDays]);

    const expandedAssignments = useMemo(() => {
        if (!dates?.length || !Array.isArray(assignments)) return [];

        const expanded: (Assignment & { originalId?: string; isRecurringInstance?: boolean })[] = [];
        const firstVisibleDate = formatDateToYYYYMMDD(dates[0]);
        const lastVisibleDate = formatDateToYYYYMMDD(dates[dates.length - 1]);

        for (const assignment of assignments) {
            if (!assignment || !assignment.id) continue;

            if (assignment.recurrence) {
                const { recurrence, startDate, exceptionDates } = assignment;
                if (!recurrence || !startDate || !Array.isArray(recurrence.daysOfWeek)) continue;
                
                let cursor = parseYYYYMMDD(firstVisibleDate);
                while (formatDateToYYYYMMDD(cursor) <= lastVisibleDate) {
                    const dateStr = formatDateToYYYYMMDD(cursor);
                     if (dateStr >= startDate && (!recurrence.until || dateStr <= recurrence.until) && !exceptionDates?.includes(dateStr) && recurrence.daysOfWeek.includes(cursor.getDay())) {
                         expanded.push({
                            ...assignment,
                            id: `${assignment.id}-${dateStr}`,
                            originalId: assignment.id,
                            startDate: dateStr,
                            endDate: dateStr,
                            isRecurringInstance: true,
                        });
                     }
                    cursor.setDate(cursor.getDate() + 1);
                }

            } else {
                if (!assignment.startDate || !assignment.endDate) continue;
                if (assignment.startDate <= lastVisibleDate && assignment.endDate >= firstVisibleDate) {
                    expanded.push(assignment);
                }
            }
        }
        return expanded;
    }, [assignments, dates]);

    const handlePrev = useCallback(() => {
        setForceFiveDays(false);
        setCurrentDate(current => {
            const newDate = new Date(current);
            if (viewMode === 'week') newDate.setDate(newDate.getDate() - 7);
            else { newDate.setDate(1); newDate.setMonth(newDate.getMonth() - 1); }
            return newDate;
        });
    }, [viewMode]);

    const handleNext = useCallback(() => {
        setForceFiveDays(false);
        setCurrentDate(current => {
            const newDate = new Date(current);
            if (viewMode === 'week') newDate.setDate(newDate.getDate() + 7);
            else { newDate.setDate(1); newDate.setMonth(newDate.getMonth() + 1); }
            return newDate;
        });
    }, [viewMode]);
    
    const handleTodayClick = useCallback(() => {
        if (isMobileView) {
            // On mobile, "Heute" should just go to the current week with the default mobile day view.
            setCurrentDate(new Date());
            setViewMode('week');
        } else {
            // On desktop, it can show a 5-day work week for clarity.
            setViewMode('week');
            setCurrentDate(new Date());
            setForceFiveDays(true);
        }
    }, [isMobileView]);


    const handleDownloadPdf = async () => {
        const boardElement = document.getElementById('planning-board-wrapper');
        const scrollContainer = boardElement?.parentElement as HTMLElement;
        if (!boardElement || !scrollContainer) {
            console.error("PDF export failed: planning board or its container not found.");
            return;
        }
        setIsDownloadingPdf(true);
    
        const originalContainerStyles = {
            height: scrollContainer.style.height,
            overflow: scrollContainer.style.overflow,
        };
        const originalBoardStyles = {
            height: boardElement.style.height,
            overflow: boardElement.style.overflow,
            width: boardElement.style.width,
        };

        // Temporarily modify styles to reveal all content for capture
        scrollContainer.style.height = 'auto';
        scrollContainer.style.overflow = 'visible';
        boardElement.style.height = 'auto';
        boardElement.style.overflow = 'visible';
        // Ensure full table width is captured
        boardElement.style.width = `${boardElement.scrollWidth}px`;
        
        await new Promise(resolve => setTimeout(resolve, 50));

        try {
            const canvas = await html2canvas(boardElement, {
                allowTaint: true,
                useCORS: true,
                scale: 2,
                backgroundColor: 'white',
            });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
            
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            const canvasWidth = canvas.width;
            const canvasHeight = canvas.height;
            const ratio = canvasWidth / pdfWidth;
            const canvasHeightInPdf = canvasHeight / ratio;
            
            let position = 0;
            pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, canvasHeightInPdf);
            let heightLeft = canvasHeightInPdf - pdfHeight;
            
            while (heightLeft > 0) {
                position -= pdfHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, canvasHeightInPdf);
                heightLeft -= pdfHeight;
            }

            pdf.save(`planungstafel_${new Date().toLocaleDateString('de-DE').replace(/\./g, '-')}.pdf`);
        } catch (err) {
            console.error("Error generating PDF:", err);
            alert("Beim Erstellen des PDFs ist ein Fehler aufgetreten.");
        } finally {
            // Restore original styles
            scrollContainer.style.height = originalContainerStyles.height;
            scrollContainer.style.overflow = originalContainerStyles.overflow;
            boardElement.style.height = originalBoardStyles.height;
            boardElement.style.overflow = originalBoardStyles.overflow;
            boardElement.style.width = originalBoardStyles.width;
            setIsDownloadingPdf(false);
        }
    };

    const handleStateUpdate = useCallback(async (action: Promise<any>, successCallback?: (result: any) => void) => {
        try {
            const result = await action;
            if (successCallback) {
                successCallback(result);
            }
        } catch (err: any) {
            console.error("State update failed:", err);
            alert(`Aktion fehlgeschlagen:\n\n${err.message}\n\nBitte versuchen Sie es erneut. Wenn der Fehler weiterhin auftritt, laden Sie die Seite neu.`);
        }
    }, []);

    const handleDeleteAssignment = useCallback(async (id: string, instanceDate?: string) => {
        await handleStateUpdate(
            dataService.deleteAssignment(id, instanceDate),
            () => setEditingState(null)
        );
    }, [handleStateUpdate]);

    const handleDropNewItem = useCallback(async (employeeId: string, date: string, item: { type: 'site'; id: string } | { type: 'new-special-event'; eventTypeId: string }) => {
        await handleStateUpdate(
            dataService.dropNewItem(employeeId, date, item)
        );
    }, [handleStateUpdate]);

    const handleUpdateAssignment = async (updatedAssignment: Assignment) => {
        await handleStateUpdate(
            dataService.updateAssignment(updatedAssignment),
            () => setEditingState(null)
        );
    };

    const handleAddVacationRequest = async (requestData: Omit<VacationRequest, 'id' | 'status'>) => {
        await handleStateUpdate(dataService.addVacationRequest(requestData), () => {
            setIsRequestVacationModalOpen(false);
            alert('Ihr Urlaubsantrag wurde zur Genehmigung eingereicht.');
        });
    };

    const handleReportAbsence = async (absenceTypeId: string, startDate: string, endDate: string, note?: string, startTime?: string, endTime?: string) => {
        await handleStateUpdate(dataService.reportAbsence(absenceTypeId, startDate, endDate, note, startTime, endTime), () => {
            setIsReportAbsenceModalOpen(false);
            alert('Ihre Abwesenheit wurde gemeldet und im Kalender eingetragen.');
        });
    };
    
    const handleSaveAppointment = async (
        siteId: string, 
        appointmentData: Omit<ProjectAppointment, 'id' | 'siteId'> | ProjectAppointment
    ) => {
        if ('id' in appointmentData) {
            await handleStateUpdate(dataService.updateProjectAppointment(siteId, appointmentData as ProjectAppointment));
        } else {
            await handleStateUpdate(dataService.addProjectAppointment(siteId, appointmentData as any));
        }
        setEditingAppointment(null);
        setIsAddAppointmentModalOpen(false);
    };

    const handleUpdateParticipantStatus = (siteId: string, appointmentId: string, status: 'accepted' | 'declined') => {
        handleStateUpdate(dataService.updateAppointmentParticipantStatus(siteId, appointmentId, status));
    };

    const editingAssignment = useMemo(() => editingState ? assignments.find(a => a.id === editingState.id) : null, [editingState, assignments]);
    const viewingEmployee = useMemo(() => viewingEmployeeId ? employees.find(e => e.id === viewingEmployeeId) : null, [viewingEmployeeId, employees]);
    const viewingProject = useMemo(() => viewingProjectId ? sites.find(s => s.id === viewingProjectId) : null, [viewingProjectId, sites]);
    
    const pageTitle = useMemo(() => ({
        dashboard: 'Dashboard',
        planning: 'Projekttafel',
        employees: 'Mitarbeiter',
        projects: 'Projekte & Kategorien',
        customers: 'Kunden',
        resources: 'Maschinen- & Werkzeugplanung',
        management: 'Verwaltung',
        reports: 'Berichte und Auswertungen',
    }[page]), [page]);

    if (!isInitialized) {
        return (
            <div className="w-full h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-500 font-semibold">Anwendung wird geladen...</p>
                </div>
            </div>
        );
    }

    if (initializationError) {
        return (
            <div className="w-full h-screen flex items-center justify-center bg-slate-100 dark:bg-red-950/20 p-4">
                <div className="max-w-2xl bg-white dark:bg-slate-800 rounded-lg shadow-2xl p-8 border border-red-300 dark:border-red-700">
                    <div className="flex items-center gap-4">
                        <ExclamationCircleIcon className="w-12 h-12 text-red-500 flex-shrink-0"/>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Verbindung zur Datenbank fehlgeschlagen</h1>
                            <p className="text-slate-600 dark:text-slate-300 mt-1">Die Anwendung konnte keine Verbindung zu Supabase herstellen. Bitte überprüfen Sie Ihre Konfiguration.</p>
                        </div>
                    </div>
                    <div className="mt-6 space-y-4 text-slate-700 dark:text-slate-200">
                        <p className="font-semibold">Mögliche Ursachen und Lösungen:</p>
                        <ul className="list-decimal list-inside space-y-2 pl-2">
                           <li><span className="font-semibold">Falsche Zugangsdaten:</span> Überprüfen Sie, ob `supabaseUrl` und `supabaseAnonKey` in der Datei `src/data/supabaseClient.ts` korrekt sind.</li>
                           <li><span className="font-semibold">Fehlende Datenbanktabelle:</span> Stellen Sie sicher, dass Sie die SQL-Befehle aus den Kommentaren in `src/data/supabaseClient.ts` ausgeführt haben, um die `app_state`-Tabelle zu erstellen.</li>
                           <li><span className="font-semibold">Row Level Security (RLS):</span> Überprüfen Sie, ob RLS für die `app_state`-Tabelle aktiviert und die "Allow authenticated access"-Richtlinie wie in `src/data/supabaseClient.ts` beschrieben erstellt wurde.</li>
                           <li><span className="font-semibold">Fehlender Storage Bucket:</span> Stellen Sie sicher, dass Sie einen öffentlichen Storage Bucket mit dem Namen `files` erstellt haben.</li>
                        </ul>
                         <details className="whitespace-pre-wrap bg-red-50 dark:bg-red-900/20 p-4 rounded-lg mt-4 border border-red-200 dark:border-red-700/50 cursor-pointer">
                            <summary className="font-semibold text-red-800 dark:text-red-200">Technische Fehlerdetails</summary>
                            <div className="mt-2 font-mono text-xs text-red-700 dark:text-red-300 overflow-auto">
                                {initializationError.message}
                            </div>
                        </details>
                        <p className="mt-4">Nachdem Sie diese Einstellungen überprüft haben, laden Sie die Seite bitte neu.</p>
                    </div>
                </div>
            </div>
        );
    }

     if (!session) {
        return <AuthPage />;
    }
    
    if (portalSite) {
        if (portalSite === 'not_found') {
             return (
                <div className="w-full h-screen flex items-center justify-center bg-slate-100">
                    <div className="text-center p-8 bg-white rounded-lg shadow-md">
                        <h1 className="text-2xl font-bold text-red-600">Portal nicht gefunden</h1>
                        <p className="mt-2 text-slate-600">Der Link zum Kundenportal ist ungültig oder abgelaufen.</p>
                    </div>
                </div>
            );
        }
        return <CustomerPortalPage site={portalSite} allAssignments={assignments} allEmployees={employees} />;
    }
    
    const PageContent = () => {
        const pagePermissions: Partial<Record<Page, Permission>> = {
            planning: 'projects:read',
            employees: 'employees:read',
            projects: 'projects:read',
            customers: 'customers:read',
            resources: 'resources:read',
            reports: 'reports:view',
            management: 'management:view-all'
        };

        const requiredPermission = pagePermissions[page];
        if (requiredPermission && !hasPermission(requiredPermission)) {
            return (
                <div className="flex-1 flex items-center justify-center p-8 text-center">
                    <div className="bg-white dark:bg-slate-800 p-8 rounded-lg shadow-sm">
                        <LockClosedIcon className="w-12 h-12 mx-auto text-slate-400" />
                        <h2 className="mt-4 text-xl font-bold">Zugriff verweigert</h2>
                        <p className="mt-2 text-slate-500">Sie haben keine Berechtigung, auf diese Seite zuzugreifen.</p>
                    </div>
                </div>
            );
        }
        
        if (page === 'dashboard') {
            return <div className="flex-1 overflow-y-auto"><DashboardPage 
                sites={sites} 
                assignments={assignments} 
                employees={employees} 
                activityLog={activityLog} 
                chatMessages={chatMessages} 
                materials={materials} 
                currentUser={currentUser} 
                hasPermission={hasPermission} 
                onViewProjectProfile={setViewingProjectId} 
                onSendMessage={(text, recipientId) => handleStateUpdate(dataService.addChatMessage(text, recipientId))}
                onDeleteMessage={(messageId) => handleStateUpdate(dataService.deleteChatMessage(messageId))}
                onUpdateEmployeeDashboardNotes={(employeeId, notes) => handleStateUpdate(dataService.updateEmployeeDashboardNotes(employeeId, notes))} 
                onAddAppointment={() => setIsAddAppointmentModalOpen(true)}
                onEditAppointment={(site, appointment) => setEditingAppointment({ site, appointment })}
                onUpdateParticipantStatus={handleUpdateParticipantStatus}
                /></div>;
        }
        if (page === 'planning') {
            return <div className="flex-1 p-2 sm:p-4 overflow-auto"><PlanningBoard 
                sites={sites}
                employees={employees}
                assignments={expandedAssignments} 
                dates={dates} 
                employeeGroups={employeeGroups}
                specialEventTypes={specialEventTypes}
                vehicles={vehicles}
                tools={tools}
                companyData={companyData}
                roles={roles}
                viewMode={viewMode}
                boardView={boardView}
                isMobileView={isMobileView} 
                searchTerm={searchTerm}
                activeFilters={activeFilters}
                onDropNewItem={handleDropNewItem} 
                onDeleteAssignment={handleDeleteAssignment} 
                onMoveAssignment={(assignmentId, newEmployeeId, newDate) => handleStateUpdate(dataService.moveAssignment(assignmentId, newEmployeeId, newDate))} 
                onResizeAssignment={(assignmentId, newEndDate) => handleStateUpdate(dataService.resizeAssignment(assignmentId, newEndDate))} 
                onResizeAssignmentStart={(assignmentId, newStartDate) => handleStateUpdate(dataService.resizeAssignmentStart(assignmentId, newStartDate))} 
                onEditAssignment={(id, date) => setEditingState({ id, date })}
                onViewEmployeeProfile={setViewingEmployeeId} 
                onReorderEmployees={(draggedId, targetId) => handleStateUpdate(dataService.reorderEmployees(draggedId, targetId))} 
                onMoveEmployeeToGroup={(employeeId, newGroupId) => handleStateUpdate(dataService.moveEmployeeToGroup(employeeId, newGroupId))} 
                onReorderEmployeeGroups={(draggedId, targetId) => handleStateUpdate(dataService.reorderEmployeeGroups(draggedId, targetId))} /></div>;
        }
        if (page === 'employees') {
            return <div className="flex-1 overflow-y-auto"><EmployeesPage
                employees={employees}
                roles={roles}
                employeeGroups={employeeGroups}
                vehicles={vehicles}
                onViewEmployeeProfile={setViewingEmployeeId}
                onAddEmployee={(data: NewEmployeeData) => handleStateUpdate(dataService.addEmployee(data))}
                /></div>;
        }
        if (page === 'projects') {
            return <div className="flex-1 overflow-y-auto"><ProjectsPage
                sites={sites}
                siteCategories={siteCategories}
                employees={employees}
                onAddSite={(siteData) => handleStateUpdate(dataService.addSite(siteData))}
                onUpdateSite={(site) => handleStateUpdate(dataService.updateSite(site))}
                onDeleteSite={(id) => handleStateUpdate(dataService.deleteSite(id))}
                onAddSiteCategory={(name) => handleStateUpdate(dataService.addSiteCategory(name))}
                onUpdateSiteCategory={(cat) => handleStateUpdate(dataService.updateSiteCategory(cat))}
                onDeleteSiteCategory={(id) => handleStateUpdate(dataService.deleteSiteCategory(id))}
                onReorderSiteCategories={(draggedId, targetId) => handleStateUpdate(dataService.reorderSiteCategories(draggedId, targetId))}
                onViewProjectProfile={setViewingProjectId}
                /></div>;
        }
        if (page === 'customers') {
            return <div className="flex-1 overflow-y-auto"><CustomersPage sites={sites} onViewProjectProfile={setViewingProjectId}/></div>;
        }
        if (page === 'resources') {
             return <div className="flex-1 p-2 sm:p-4 overflow-auto"><ResourceBoard
                sites={sites}
                employees={employees}
                assignments={expandedAssignments}
                dates={dates}
                vehicles={vehicles}
                tools={tools}
                companyData={companyData}
                viewMode={viewMode}
                isMobileView={isMobileView}
                onEditAssignment={(id, date) => setEditingState({ id, date })}
                /></div>;
        }
        if (page === 'management') {
            return <div className="flex-1 overflow-y-auto"><ManagementPage
                activeTab={managementTab}
                onTabChange={setManagementTab}
                employees={employees}
                employeeGroups={employeeGroups}
                vehicles={vehicles}
                materials={materials}
                checklistTemplates={checklistTemplates}
                tools={tools}
                companyData={companyData}
                vacationRequests={vacationRequests}
                roles={roles}
                sites={sites}
                siteCategories={siteCategories}
                specialEventTypes={specialEventTypes}
                onAddEmployee={(data) => handleStateUpdate(dataService.addEmployee(data))}
                onUpdateEmployee={async (data) => { await handleStateUpdate(dataService.updateEmployee(data)); }}
                onDeleteEmployee={(id) => handleStateUpdate(dataService.deleteEmployee(id))}
                onAddVehicle={(name, lp) => handleStateUpdate(dataService.addVehicle(name, lp))}
                onUpdateVehicle={(v) => handleStateUpdate(dataService.updateVehicle(v))}
                onDeleteVehicle={(id) => handleStateUpdate(dataService.deleteVehicle(id))}
                onAddMaterial={(name, unit, price) => handleStateUpdate(dataService.addMaterial(name, unit, price))}
                onUpdateMaterial={(m) => handleStateUpdate(dataService.updateMaterial(m))}
                onDeleteMaterial={(id) => handleStateUpdate(dataService.deleteMaterial(id))}
                onAddEmployeeGroup={(name) => handleStateUpdate(dataService.addEmployeeGroup(name))}
                onUpdateEmployeeGroup={(g) => handleStateUpdate(dataService.updateEmployeeGroup(g))}
                onDeleteEmployeeGroup={(id) => handleStateUpdate(dataService.deleteEmployeeGroup(id))}
                onReorderEmployeeGroups={(draggedId, targetId) => handleStateUpdate(dataService.reorderEmployeeGroups(draggedId, targetId))}
                onAddChecklistTemplate={(name) => handleStateUpdate(dataService.addChecklistTemplate(name))}
                onUpdateChecklistTemplate={(t) => handleStateUpdate(dataService.updateChecklistTemplate(t))}
                onDeleteChecklistTemplate={(id) => handleStateUpdate(dataService.deleteChecklistTemplate(id))}
                onAddTool={(name) => handleStateUpdate(dataService.addTool(name))}
                onUpdateTool={(t) => handleStateUpdate(dataService.updateTool(t))}
                onDeleteTool={(id) => handleStateUpdate(dataService.deleteTool(id))}
                onUpdateCompanyData={(data) => handleStateUpdate(dataService.updateCompanyData(data))}
                onApproveVacationRequest={(id) => handleStateUpdate(dataService.approveVacationRequest(id))}
                onRejectVacationRequest={(id, reason) => handleStateUpdate(dataService.rejectVacationRequest(id, reason))}
                onAddRole={(name) => handleStateUpdate(dataService.addRole(name))}
                onUpdateRole={(role) => handleStateUpdate(dataService.updateRole(role))}
                onDeleteRole={(id) => handleStateUpdate(dataService.deleteRole(id))}
                // FIX: Wrap state setter in an async function to match expected Promise return type.
                onViewEmployeeProfile={(employeeId) => { setViewingEmployeeId(employeeId); return Promise.resolve();}}
                onAddSite={(data) => handleStateUpdate(dataService.addSite(data))}
                onAddSpecialEventType={(name) => handleStateUpdate(dataService.addSpecialEventType(name))}
                onUpdateSpecialEventType={(eventType) => handleStateUpdate(dataService.updateSpecialEventType(eventType))}
                onDeleteSpecialEventType={(id) => handleStateUpdate(dataService.deleteSpecialEventType(id))}
                /></div>;
        }
        if (page === 'reports') {
            return <div className="flex-1 overflow-hidden"><ReportsPage
                employees={employees}
                sites={sites}
                assignments={assignments}
                materials={materials}
                specialEventTypes={specialEventTypes}
                vehicles={vehicles}
                tools={tools}
                companyData={companyData}
                employeeGroups={employeeGroups}
                /></div>;
        }
        return null;
    };

    const NavButton: React.FC<{ targetPage: Page, label: string, icon: React.ReactNode, onMouseEnter?: () => void, onMouseLeave?: () => void, children?: React.ReactNode }> = ({ targetPage, label, icon, onMouseEnter, onMouseLeave, children }) => {
        const isActive = page === targetPage;
        return (
            <div onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="relative">
                <button
                    onClick={() => setPage(targetPage)}
                    className={`flex items-center gap-3 w-full p-3 rounded-lg text-sm font-semibold transition-colors ${
                        isActive ? 'bg-primary-50 text-primary dark:bg-primary-900/40' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title={label}
                >
                    {icon}
                    <span className="hidden md:inline">{label}</span>
                </button>
                {children}
            </div>
        )
    };

    return (
        <div className="flex h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-50 font-sans">
            <aside className="w-16 md:w-64 bg-white dark:bg-slate-900 flex-shrink-0 flex flex-col p-2 md:p-4 gap-2 transition-all no-print">
                <div className="flex items-center gap-3 p-3 mb-4">
                    <CalendarDaysIcon className="w-8 h-8 text-primary flex-shrink-0" />
                    <span className="hidden md:inline text-lg font-bold">Planungstafel</span>
                </div>
                <NavButton targetPage="dashboard" label="Dashboard" icon={<HomeIcon className="w-6 h-6 flex-shrink-0" />} />
                {hasPermission('projects:read') && <NavButton targetPage="planning" label="Projekttafel" icon={<ClipboardCheckIcon className="w-6 h-6 flex-shrink-0" />} onMouseEnter={handleProjectsMenuEnter} onMouseLeave={handleProjectsMenuLeave}>
                    {isProjectFlyoutVisible && <ProjectFlyoutMenu sites={sites} />}
                </NavButton>}
                {hasPermission('employees:read') && <NavButton targetPage="employees" label="Mitarbeiter" icon={<UsersIcon className="w-6 h-6 flex-shrink-0" />} />}
                {hasPermission('projects:read') && <NavButton targetPage="projects" label="Projekte" icon={<BuildingOfficeIcon className="w-6 h-6 flex-shrink-0" />} />}
                {hasPermission('customers:read') && <NavButton targetPage="customers" label="Kunden" icon={<UsersIcon className="w-6 h-6 flex-shrink-0" />} />}
                {hasPermission('resources:read') && <NavButton targetPage="resources" label="Ressourcen" icon={<WrenchScrewdriverIcon className="w-6 h-6 flex-shrink-0" />} />}
                {hasPermission('reports:view') && <NavButton targetPage="reports" label="Berichte" icon={<DocumentReportIcon className="w-6 h-6 flex-shrink-0" />} />}
                
                <div className="my-2 border-t border-slate-200 dark:border-slate-800 -mx-2 md:-mx-4"></div>

                {hasPermission('absences:write') && (
                    <>
                        <button
                            onClick={() => setIsReportAbsenceModalOpen(true)}
                            className="flex items-center gap-3 w-full p-3 rounded-lg text-sm font-semibold transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Abwesenheit melden"
                        >
                            <HeartIcon className="w-6 h-6 flex-shrink-0 text-red-500" />
                            <span className="hidden md:inline">Abwesenheit melden</span>
                        </button>
                        <button
                            onClick={() => setIsRequestVacationModalOpen(true)}
                            className="flex items-center gap-3 w-full p-3 rounded-lg text-sm font-semibold transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Urlaub beantragen"
                        >
                            <PalmTreeIcon className="w-6 h-6 flex-shrink-0 text-green-500" />
                            <span className="hidden md:inline">Urlaub beantragen</span>
                        </button>
                    </>
                )}


                <div className="mt-auto">
                    {hasPermission('assistant:use') && (
                        <button
                            onClick={() => setIsSetupAssistantOpen(true)}
                            className={`flex items-center gap-3 w-full p-3 rounded-lg text-sm font-semibold transition-colors hover:bg-slate-100 dark:hover:bg-slate-800`}
                            title="Einrichtungsassistent"
                        >
                            <SparklesIcon className="w-6 h-6 flex-shrink-0" />
                            <span className="hidden md:inline">Einrichtungsassistent</span>
                        </button>
                    )}
                    {canUndo && <button onClick={() => dataService.undoLastAction()} className="flex items-center gap-3 w-full p-3 rounded-lg text-sm font-semibold transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowUturnLeftIcon className="w-6 h-6 flex-shrink-0" /> <span className="hidden md:inline">Rückgängig</span></button>}
                    {hasPermission('management:view-all') && <NavButton targetPage="management" label="Verwaltung" icon={<UsersIcon className="w-6 h-6 flex-shrink-0" />} />}
                    <button onClick={() => dataService.signOut()} className="flex items-center gap-3 w-full p-3 rounded-lg text-sm font-semibold transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowLeftOnRectangleIcon className="w-6 h-6 flex-shrink-0" /> <span className="hidden md:inline">Abmelden</span></button>
                </div>
            </aside>
            <div className="flex-1 flex flex-col overflow-hidden">
                 <header className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-sm px-4 py-3 flex-wrap gap-4 flex justify-between items-center border-b border-slate-200 dark:border-slate-800 no-print">
                    <h1 className="text-xl font-bold">{pageTitle}</h1>
                    <div className="flex items-center gap-2 sm:gap-4">
                        {page === 'planning' && !isMobileView && (
                            <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                                <button onClick={() => setBoardView('assignments')} className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors flex items-center gap-1.5 ${boardView === 'assignments' ? 'bg-white dark:bg-slate-700 shadow-sm text-primary' : ''}`}>
                                    <CalendarDaysIcon className="w-4 h-4" /> Einsätze
                                </button>
                                {hasPermission('finances:view') && (
                                <button onClick={() => setBoardView('utilization')} className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors flex items-center gap-1.5 ${boardView === 'utilization' ? 'bg-white dark:bg-slate-700 shadow-sm text-primary' : ''}`}>
                                    <ChartBarIcon className="w-4 h-4" /> Auslastung
                                </button>
                                )}
                            </div>
                        )}
                        {['planning', 'resources'].includes(page) && (
                            <>
                                <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                                    <button onClick={() => setViewMode('week')} className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors ${viewMode === 'week' ? 'bg-white dark:bg-slate-700 shadow-sm text-primary' : ''}`}>Woche</button>
                                    <button onClick={() => setViewMode('month')} className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors ${viewMode === 'month' ? 'bg-white dark:bg-slate-700 shadow-sm text-primary' : ''}`}>Monat</button>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button onClick={handlePrev} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"><ChevronLeftIcon className="w-5 h-5"/></button>
                                    <button onClick={handleTodayClick} className="px-4 py-1.5 text-sm font-semibold rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">Heute</button>
                                    <button onClick={handleNext} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"><ChevronRightIcon className="w-5 h-5"/></button>
                                </div>
                            </>
                        )}
                         {page === 'planning' && (
                            <div className="relative flex items-center gap-2 border-l pl-4 border-slate-200 dark:border-slate-700">
                                <div className="relative w-48">
                                    <MagnifyingGlassIcon className="w-5 h-5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2"/>
                                    <input type="text" placeholder="Mitarbeiter suchen..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full pl-8 pr-2 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-md border-transparent focus:ring-2 focus:ring-primary"/>
                                </div>
                                <button ref={filterButtonRef} onClick={() => setIsFilterPopoverOpen(p => !p)} className={`p-2 rounded-full relative ${activeFilters.sites.length > 0 || activeFilters.qualifications.length > 0 ? 'bg-primary-100 text-primary dark:bg-primary-900/50' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                                    <FunnelIcon className="w-5 h-5"/>
                                     {(activeFilters.sites.length > 0 || activeFilters.qualifications.length > 0) && <span className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full"></span>}
                                </button>
                            </div>
                         )}

                        <SyncStatusIndicator status={syncStatus} />
                    </div>
                </header>
                <main className="flex-1 overflow-hidden flex flex-col">
                    <PageContent />
                </main>
            </div>
            {/* --- Modals & Toasts --- */}
            {editingAssignment && (
                <EditAssignmentModal
                    assignment={editingAssignment}
                    instanceDate={editingState?.date}
                    employees={employees}
                    sites={sites}
                    vehicles={vehicles}
                    materials={materials}
                    tools={tools}
                    specialEventTypes={specialEventTypes}
                    checklistTemplates={checklistTemplates}
                    onClose={() => setEditingState(null)}
                    onSave={handleUpdateAssignment}
                    onDelete={handleDeleteAssignment}
                />
            )}
             {viewingEmployee && (
                <EmployeeProfileModal
                    employee={viewingEmployee}
                    assignments={assignments}
                    sites={sites}
                    employeeGroups={employeeGroups}
                    specialEventTypes={specialEventTypes}
                    vacationRequests={vacationRequests}
                    roles={roles}
                    vehicles={vehicles}
                    tools={tools}
                    companyData={companyData}
                    onClose={() => setViewingEmployeeId(null)}
                    onSave={async (emp) => { await handleStateUpdate(dataService.updateEmployee(emp)); }}
                />
            )}
            {viewingProject && (
                <SiteProfileModal
                    site={viewingProject}
                    assignments={assignments}
                    employees={employees}
                    siteCategories={siteCategories}
                    tools={tools}
                    materials={materials}
                    onClose={() => setViewingProjectId(null)}
                    onSave={(site) => handleStateUpdate(dataService.updateSite(site))}
                    onAddPhoto={(siteId, url, desc) => handleStateUpdate(dataService.addPhotoToSite(siteId, url, desc))}
                    onDeletePhoto={(siteId, photoId) => handleStateUpdate(dataService.deletePhotoFromSite(siteId, photoId))}
                    onUpdatePhotoDescription={(siteId, photoId, desc) => handleStateUpdate(dataService.updatePhotoDescription(siteId, photoId, desc))}
                    onAddAppointment={(siteId, data) => handleStateUpdate(dataService.addProjectAppointment(siteId, data))}
                    onUpdateAppointment={(siteId, data) => handleStateUpdate(dataService.updateProjectAppointment(siteId, data))}
                    onDeleteAppointment={(siteId, appointmentId) => handleStateUpdate(dataService.deleteProjectAppointment(siteId, appointmentId))}
                    onAddAcceptanceProtocol={(siteId, data) => handleStateUpdate(dataService.addAcceptanceProtocol(siteId, data))}
                    onUpdateAcceptanceProtocol={(siteId, data) => handleStateUpdate(dataService.updateAcceptanceProtocol(siteId, data))}
                    onDeleteAcceptanceProtocol={(siteId, protocolId) => handleStateUpdate(dataService.deleteAcceptanceProtocol(siteId, protocolId))}
                    onViewPlan={(plan) => setViewingPlanState({ site: viewingProject, plan })}
                    onAddPlan={(siteId, file) => handleStateUpdate(dataService.addPlanToSite(siteId, file))}
                    onDeletePlan={(siteId, planId) => handleStateUpdate(dataService.deletePlanFromSite(siteId, planId))}
                    onUpdateLV={(siteId, lvData) => handleStateUpdate(dataService.updateSiteLV(siteId, lvData))}
                />
            )}
            {viewingPlanState && (
                <PlanViewerModal
                    site={viewingPlanState.site}
                    plan={viewingPlanState.plan}
                    onClose={() => setViewingPlanState(null)}
                    onAddMarker={(...args) => handleStateUpdate(dataService.addMarkerToPlan(...args))}
                    onUpdateMarker={(...args) => handleStateUpdate(dataService.updateMarkerOnPlan(...args))}
                    onDeleteMarker={(...args) => handleStateUpdate(dataService.deleteMarkerFromPlan(...args))}
                    onAddPhotoToMarker={(...args) => handleStateUpdate(dataService.addPhotoToMarker(...args))}
                    onDeletePhotoFromMarker={(...args) => handleStateUpdate(dataService.deletePhotoFromMarker(...args))}
                />
            )}
            {birthdayWishes.length > 0 && <BirthdayToast employees={birthdayWishes} onClose={() => setBirthdayWishes([])} />}
            {isRequestVacationModalOpen && <RequestVacationModal currentUser={currentUser!} onClose={() => setIsRequestVacationModalOpen(false)} onAddVacationRequest={handleAddVacationRequest} />}
            {isReportAbsenceModalOpen && <ReportAbsenceModal currentUser={currentUser!} specialEventTypes={specialEventTypes} onClose={() => setIsReportAbsenceModalOpen(false)} onReportAbsence={handleReportAbsence} />}
            {isFilterPopoverOpen && <FilterPopover anchorElement={filterButtonRef.current} sites={sites} employees={employees} activeFilters={activeFilters} onApplyFilters={(f) => { setActiveFilters(f); setIsFilterPopoverOpen(false); }} onClose={() => setIsFilterPopoverOpen(false)} />}
            {isAddAppointmentModalOpen && (
                <AddAppointmentModal
                    sites={sites}
                    employees={employees}
                    onClose={() => setIsAddAppointmentModalOpen(false)}
                    onSave={handleSaveAppointment}
                />
            )}
            {editingAppointment && (
                <AddAppointmentModal
                    sites={sites}
                    employees={employees}
                    onClose={() => setEditingAppointment(null)}
                    onSave={handleSaveAppointment}
                    appointmentToEdit={editingAppointment.appointment}
                    siteOfAppointment={editingAppointment.site}
                />
            )}
            {isSetupAssistantOpen && (
                <SetupAssistantModal
                    onClose={() => setIsSetupAssistantOpen(false)}
                    onAddSite={(data) => handleStateUpdate(dataService.addSite(data))}
                    onAddEmployee={(data) => handleStateUpdate(dataService.addEmployee(data))}
                    siteCategories={siteCategories}
                    roles={roles}
                    employeeGroups={employeeGroups}
                    employees={employees}
                />
            )}
        </div>
    );
};

export default App;