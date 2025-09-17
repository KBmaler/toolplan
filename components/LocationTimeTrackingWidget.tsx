import React, { useState, useEffect, useMemo } from 'react';
import type { Assignment, Employee, Site } from '../types';
import { MapPinIcon, PlayIcon, StopIcon, ExclamationCircleIcon } from './icons';
import { dataService } from '../data/service';

const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};

function getDistanceFromLatLonInM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3; // metres
  const φ1 = lat1 * Math.PI/180; // φ, λ in radians
  const φ2 = lat2 * Math.PI/180;
  const Δφ = (lat2-lat1) * Math.PI/180;
  const Δλ = (lon2-lon1) * Math.PI/180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c; // in metres
}

interface LocationTimeTrackingWidgetProps {
    assignments: Assignment[];
    sites: Site[];
    currentUser: Employee | null;
}

type Status = 'idle' | 'checking' | 'permission_denied' | 'success' | 'error';

export const LocationTimeTrackingWidget: React.FC<LocationTimeTrackingWidgetProps> = ({ assignments, sites, currentUser }) => {
    const [status, setStatus] = useState<Status>('idle');
    const [distance, setDistance] = useState<number | null>(null);
    const [errorMsg, setErrorMsg] = useState('');

    const currentAssignmentInfo = useMemo(() => {
        if (!currentUser) return null;

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayStr = formatDateToYYYYMMDD(today);

        // Check for direct, non-recurring assignments first
        const directAssignment = assignments.find(a => 
            !a.recurrence &&
            a.employeeId === currentUser.id &&
            a.type === 'assignment' &&
            todayStr >= a.startDate &&
            todayStr <= a.endDate
        );
        
        if (directAssignment) {
            const site = sites.find(s => s.id === directAssignment.siteId);
            if (!site) return null;
            const runningTimeEntry = (directAssignment.timeEntries || []).find(te => !te.endTime);
            return { assignment: directAssignment, site, runningTimeEntry };
        }

        // Check for recurring assignments
        const recurringAssignment = assignments.find(a => {
            if (!a.recurrence || a.employeeId !== currentUser.id || a.type !== 'assignment') return false;
            
            const { recurrence, startDate, exceptionDates } = a;
            const dayOfWeek = today.getDay();

            const isAfterStart = todayStr >= startDate;
            const isBeforeUntil = !recurrence.until || todayStr <= recurrence.until;
            const isCorrectDayOfWeek = recurrence.daysOfWeek.includes(dayOfWeek);
            const isNotAnException = !(exceptionDates || []).includes(todayStr);

            return isAfterStart && isBeforeUntil && isCorrectDayOfWeek && isNotAnException;
        });

        if (recurringAssignment) {
            const site = sites.find(s => s.id === recurringAssignment.siteId);
            if (!site) return null;
            const runningTimeEntry = (recurringAssignment.timeEntries || []).find(te => !te.endTime);
            return { assignment: recurringAssignment, site, runningTimeEntry };
        }

        return null;
    }, [assignments, sites, currentUser]);

    const handleLocationCheck = () => {
        if (!('geolocation' in navigator)) {
            setStatus('error');
            setErrorMsg('Geolocation wird von diesem Browser nicht unterstützt.');
            return;
        }

        setStatus('checking');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                if (currentAssignmentInfo && currentAssignmentInfo.site.latitude && currentAssignmentInfo.site.longitude) {
                    const dist = getDistanceFromLatLonInM(latitude, longitude, currentAssignmentInfo.site.latitude, currentAssignmentInfo.site.longitude);
                    setDistance(dist);
                }
                setStatus('success');
            },
            (error) => {
                if (error.code === error.PERMISSION_DENIED) {
                    setStatus('permission_denied');
                } else {
                    setStatus('error');
                    setErrorMsg(`Standortfehler: ${error.message}`);
                }
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    };

    const handleStartTime = () => {
        if (currentAssignmentInfo) {
            dataService.startTimeTrackingForAssignment(currentAssignmentInfo.assignment.id);
        }
    };
    
    const handleStopTime = () => {
        if (currentAssignmentInfo) {
            dataService.stopTimeTrackingForAssignment(currentAssignmentInfo.assignment.id);
        }
    };

    const renderContent = () => {
        if (!currentAssignmentInfo) {
            return <p className="text-sm text-center text-slate-500">Heute kein Einsatz geplant.</p>;
        }

        const { site, runningTimeEntry } = currentAssignmentInfo;
        
        if (runningTimeEntry) {
             return (
                <div className="flex flex-col items-center gap-4">
                    <p className="font-semibold text-center">Zeiterfassung für <span className="text-primary">{site.name}</span> läuft...</p>
                    <button onClick={handleStopTime} className="w-full flex items-center justify-center gap-2 px-4 py-3 text-lg font-bold text-white bg-red-500 rounded-lg hover:bg-red-600 shadow-lg">
                        <StopIcon className="w-6 h-6"/> Stoppen
                    </button>
                </div>
            );
        }
        
        switch (status) {
            case 'idle':
                return <button onClick={handleLocationCheck} className="w-full flex items-center justify-center gap-2 px-4 py-3 font-semibold text-white bg-primary rounded-lg hover:bg-primary-600">Standort-Check für Zeiterfassung</button>;
            case 'checking':
                return <p className="text-sm text-center">Standort wird ermittelt...</p>;
            case 'permission_denied':
                return <p className="text-sm text-center text-amber-600">Standortzugriff verweigert. Bitte in den Browsereinstellungen freigeben.</p>;
            case 'error':
                 return <p className="text-sm text-center text-red-600">{errorMsg}</p>;
            case 'success':
                if (!site.latitude || !site.longitude) {
                    return <p className="text-sm text-center">Für Baustelle "{site.name}" sind keine Koordinaten hinterlegt.</p>;
                }
                if (distance === null) {
                    return <p className="text-sm text-center">Distanz konnte nicht berechnet werden.</p>;
                }
                const isInRange = distance < 250; // 250m threshold
                return (
                    <div className="flex flex-col items-center gap-4">
                        <p className="font-semibold text-center">
                            {isInRange ? "Sie sind in der Nähe der Baustelle:" : "Entfernung zur Baustelle:"}
                            <br/>
                            <span className="text-primary">{site.name} ({distance > 1000 ? `${(distance/1000).toFixed(1)} km` : `${Math.round(distance)} m`})</span>
                        </p>
                        <button disabled={!isInRange} onClick={handleStartTime} className="w-full flex items-center justify-center gap-2 px-4 py-3 text-lg font-bold text-white bg-green-500 rounded-lg hover:bg-green-600 shadow-lg disabled:bg-slate-400 disabled:cursor-not-allowed">
                           <PlayIcon className="w-6 h-6"/> Starten
                        </button>
                    </div>
                );
        }
    };

    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-4">
             <div className="flex items-center gap-3 mb-4">
                <div className="text-primary"><MapPinIcon className="w-6 h-6"/></div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Standort-Zeiterfassung</h3>
            </div>
            {renderContent()}
        </div>
    );
};