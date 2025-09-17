import React, { useState, useRef } from 'react';
import ReactDOM from 'react-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import type { Employee, Site, Assignment, CompanyData, Vehicle, Tool } from '../types';
import DispatchOrderPDFView from './DispatchOrderPDFView';
import { CloseIcon, DownloadIcon, PaperAirplaneIcon, CheckCircleIcon, XCircleIcon } from './icons';
import { dataService } from '../data/service';

interface DispatchOrderModalProps {
    employee: Employee;
    assignment: Assignment;
    date: string;
    sites: Site[];
    companyData: CompanyData;
    vehicles: Vehicle[];
    tools: Tool[];
    onClose: () => void;
}

type EmailStatus = 'idle' | 'sending' | 'success' | 'error';

const DispatchOrderModal: React.FC<DispatchOrderModalProps> = ({ employee, assignment, date, sites, companyData, vehicles, tools, onClose }) => {
    const [isDownloading, setIsDownloading] = useState(false);
    const [emailStatus, setEmailStatus] = useState<EmailStatus>('idle');
    const [emailError, setEmailError] = useState('');
    const pdfRef = useRef<HTMLDivElement>(null);

    const site = sites.find(s => s.id === assignment.siteId);

    const handleDownloadPdf = async () => {
        if (!pdfRef.current) return;
        setIsDownloading(true);

        try {
            const canvas = await html2canvas(pdfRef.current, { scale: 2, useCORS: true, backgroundColor: 'white' });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const imgProps = pdf.getImageProperties(imgData);
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`Einsatzplan_${site?.name || 'Allgemein'}_${date}.pdf`);
        } catch (error) {
            console.error("PDF generation failed:", error);
            alert("PDF konnte nicht erstellt werden.");
        } finally {
            setIsDownloading(false);
        }
    };
    
    const createEmailHtml = (): string => {
        const vehicle = vehicles.find(v => v.id === assignment.vehicleId);
        const assignedTools = (assignment.toolIds || []).map(id => tools.find(t => t.id === id)?.name).filter(Boolean);

        const styles = `
            <style>
                body { font-family: Arial, sans-serif; font-size: 12px; color: #333; }
                .container { border: 1px solid #eee; padding: 20px; max-width: 800px; margin: auto; }
                h1 { color: #0ea5e9; font-size: 24px; }
                h2 { border-bottom: 2px solid #0ea5e9; padding-bottom: 5px; font-size: 16px; margin-top: 20px; }
                table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
                th, td { text-align: left; padding: 8px; border: 1px solid #ddd; }
                th { background-color: #f2f2f2; }
                ul { padding-left: 20px; margin: 5px 0; }
            </style>
        `;
        
        let body = `<div class="container">`;
        body += `<h1>Einsatzplan für den ${new Date(date).toLocaleDateString('de-DE')}</h1>`;
        
        body += `<h2>Übersicht</h2>`;
        body += `<table>
            <tr><th>Mitarbeiter</th><td>${employee.firstName} ${employee.lastName}</td></tr>
            <tr><th>Projekt</th><td>${site?.name || 'N/A'}</td></tr>
            <tr><th>Adresse</th><td>${site?.address || 'N/A'}</td></tr>
            <tr><th>Ansprechpartner</th><td>${site?.customerContactName || 'N/A'} ${site?.customerContactPhone ? `(${site?.customerContactPhone})` : ''}</td></tr>
            <tr><th>Zeit</th><td>${assignment.startTime || 'N/A'} - ${assignment.endTime || 'N/A'}</td></tr>
        </table>`;

        if (assignment.tasks && assignment.tasks.length > 0) {
            body += `<h2>Aufgaben</h2><ul>`;
            assignment.tasks.forEach(task => { body += `<li>${task.text}</li>`; });
            body += `</ul>`;
        }
        
        body += `<h2>Ausrüstung & Besonderheiten</h2><table>`;
        if (vehicle) {
            body += `<tr><th>Fahrzeug</th><td>${vehicle.name} (${vehicle.licensePlate})</td></tr>`;
        }
        if (assignedTools.length > 0) {
            body += `<tr><th>Werkzeuge</th><td>${assignedTools.join(', ')}</td></tr>`;
        }
        if (site?.safeCode) {
            body += `<tr><th>Tresorcode</th><td>${site.safeCode}</td></tr>`;
        }
        if (assignment.note) {
            body += `<tr><th>Notiz</th><td>${assignment.note}</td></tr>`;
        }
        body += `</table>`;

        body += `<p>Viel Erfolg!</p><p>Dein ${companyData.name}</p></div>`;

        return `<html><head>${styles}</head><body>${body}</body></html>`;
    };

    const handleSendEmail = async () => {
        if (!employee.email) {
            setEmailStatus('error');
            setEmailError('Mitarbeiter hat keine E-Mail-Adresse hinterlegt.');
            return;
        }

        setEmailStatus('sending');
        setEmailError('');

        const subject = `Einsatzplan: ${site?.name || 'Allgemein'} am ${new Date(date).toLocaleDateString('de-DE')}`;
        const htmlBody = createEmailHtml();
        
        const result = await dataService.sendSinglePlan(employee.id, subject, htmlBody);

        if (result.success) {
            setEmailStatus('success');
            setTimeout(() => setEmailStatus('idle'), 3000);
        } else {
            setEmailStatus('error');
            setEmailError(result.error || 'Unbekannter Fehler beim Senden.');
        }
    };

    const EmailButtonContent = () => {
        switch (emailStatus) {
            case 'sending': return <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"></div>;
            case 'success': return <CheckCircleIcon className="w-5 h-5 text-green-500" />;
            case 'error': return <XCircleIcon className="w-5 h-5 text-red-500" />;
            default: return <><PaperAirplaneIcon className="w-5 h-5" /><span className="hidden sm:inline">Per E-Mail senden</span></>;
        }
    };
    
    if (!site) return null; // Should not happen if button is shown correctly

    return ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl p-0 relative flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
                <div className="flex-shrink-0 flex justify-between items-start p-6 sm:p-8 border-b border-slate-200 dark:border-slate-700">
                    <div>
                        <h2 className="text-xl font-bold text-slate-700 dark:text-slate-200">Einsatzplan Vorschau</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">für {site.name} am {new Date(date).toLocaleDateString('de-DE')}</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors -mt-2 -mr-2 p-2" aria-label="Schließen">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-grow overflow-y-auto bg-slate-200 dark:bg-slate-900 p-4 sm:p-8">
                     <div ref={pdfRef} className="mx-auto" style={{ width: '210mm' }}>
                         <DispatchOrderPDFView
                             employee={employee}
                             assignment={assignment}
                             date={date}
                             site={site}
                             companyData={companyData}
                             vehicles={vehicles}
                             tools={tools}
                         />
                     </div>
                </div>
                
                 <div className="flex-shrink-0 flex flex-col sm:flex-row justify-between items-center bg-slate-50 dark:bg-slate-900/50 p-6 sm:px-8 border-t border-slate-200 dark:border-slate-700 gap-4">
                     <div className="flex-grow">
                         {emailStatus === 'error' && <p className="text-xs text-red-500 text-center sm:text-left">{emailError}</p>}
                     </div>
                    <div className="flex items-center gap-4">
                        <button type="button" onClick={handleDownloadPdf} disabled={isDownloading} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600/50 transition-colors disabled:opacity-50">
                            <DownloadIcon className="w-5 h-5"/>
                            <span className="hidden sm:inline">{isDownloading ? 'Wird erstellt...' : 'PDF Herunterladen'}</span>
                        </button>
                        <button type="button" onClick={handleSendEmail} disabled={emailStatus === 'sending' || emailStatus === 'success'} className="flex items-center justify-center gap-2 px-4 py-2 w-48 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-70 disabled:cursor-not-allowed">
                            <EmailButtonContent />
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default DispatchOrderModal;
