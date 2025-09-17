

import React, { useEffect, useState } from 'react';
import type { Employee } from '../types';
import { CakeIcon, CloseIcon } from './icons';

interface BirthdayToastProps {
    employees: Employee[];
    onClose: () => void;
}

const BirthdayToast: React.FC<BirthdayToastProps> = ({ employees, onClose }) => {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        setVisible(true); // Trigger animation on mount
        const timer = setTimeout(() => {
            handleClose();
        }, 10000); // Auto-close after 10 seconds

        return () => clearTimeout(timer);
    }, []);

    const handleClose = () => {
        setVisible(false);
        setTimeout(onClose, 300); // Allow time for exit animation
    };
    
    const employeeNames = employees.map(e => `${e.firstName} ${e.lastName}`).join(', ');

    return (
        <>
            <div 
                className={`fixed bottom-5 right-5 w-full max-w-sm bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 p-4 transform transition-all duration-300 ease-in-out ${visible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}`}
                role="alert"
                aria-live="assertive"
                style={{ zIndex: 100 }}
            >
                <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-12 h-12 rounded-full bg-pink-100 dark:bg-pink-900/50 flex items-center justify-center">
                        <CakeIcon className="w-7 h-7 text-pink-500 dark:text-pink-400" />
                    </div>
                    <div className="flex-grow">
                        <p className="font-bold text-slate-800 dark:text-slate-100">Herzlichen Glückwunsch!</p>
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                            Alles Gute zum Geburtstag an {employeeNames}!
                        </p>
                    </div>
                     <button 
                        onClick={handleClose} 
                        className="p-1.5 -mt-1 -mr-1 rounded-full text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        aria-label="Benachrichtigung schließen"
                     >
                        <CloseIcon className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </>
    );
};

export default BirthdayToast;