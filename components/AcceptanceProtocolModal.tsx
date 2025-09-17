import React, { useState, useRef } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import type { Site, AcceptanceProtocol } from '../types';
import { CloseIcon, PencilSwooshIcon, TrashIcon, DownloadIcon } from './icons';
import SignaturePad, { SignaturePadRef } from './SignaturePad';

interface AcceptanceProtocolModalProps {
    site: Site;
    protocol?: AcceptanceProtocol;
    onClose: () => void;
    onSave: (siteId: string, protocol: AcceptanceProtocol) => Promise<void>;
    onAdd: (siteId: string, protocolData: Omit<AcceptanceProtocol, 'id' | 'siteId'>) => Promise<void>;
    onDelete: (siteId: string, protocolId: string) => Promise<void>;
}

const AcceptanceProtocolModal: React.FC<AcceptanceProtocolModalProps> = ({
    site,
    protocol,
    onClose,
    onSave,
    onAdd,
    onDelete
}) => {
    const [formData, setFormData] = useState<Partial<AcceptanceProtocol>>({
        ...protocol,
        date: protocol?.date || new Date().toISOString().split('T')[0],
    });
    const [isDownloading, setIsDownloading] = useState(false);

    const employeeSignatureRef = useRef<SignaturePadRef>(null);
    const customerSignatureRef = useRef<SignaturePadRef>(null);
    const printableRef = useRef<HTMLDivElement>(null);

    const handleSave = async () => {
        const employeeSignatureUrl = employeeSignatureRef.current?.getSignature();
        const customerSignatureUrl = customerSignatureRef.current?.getSignature();

        const updatedProtocolData = {
            ...formData,
            // Only update signature if a new one was drawn
            employeeSignatureUrl: employeeSignatureUrl || formData.employeeSignatureUrl,
            customerSignatureUrl: customerSignatureUrl || formData.customerSignatureUrl,
        };

        if (protocol?.id) {
            await onSave(site.id, updatedProtocolData as AcceptanceProtocol);
        } else {
            await onAdd(site.id, updatedProtocolData as Omit<AcceptanceProtocol, 'id' | 'siteId'>);
        }
        onClose();
    };

    const handleDelete = async () => {
        if (protocol?.id && window.confirm("Möchten Sie dieses Protokoll wirklich löschen?")) {
            await onDelete(site.id, protocol.id);
            onClose();
        }
    };
    
    const handleDownloadPdf = async () => {
        const element = printableRef.current;
        if (!element) return;
        setIsDownloading(true);

        const scrollContainer = element.parentElement as HTMLElement | null;
        if (!scrollContainer) {
            setIsDownloading(false);
            return;
        }

        const originalStyles = {
            overflowY: scrollContainer.style.overflowY,
            height: scrollContainer.style.height,
        };
        scrollContainer.style.overflowY = 'visible';
        scrollContainer.style.height = 'auto';

        await new Promise(resolve => setTimeout(resolve, 50));
        
        try {
            const canvas = await html2canvas(element, { scale: 2, backgroundColor: 'white' });
            const imgData = canvas.toDataURL('image/png');
            
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const imgProps = pdf.getImageProperties(imgData);
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
            
            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`abnahmeprotokoll_${site.name}_${formData.date}.pdf`);
        } catch (e) {
            console.error("PDF generation error:", e);
            alert("PDF konnte nicht erstellt werden.");
        } finally {
            scrollContainer.style.overflowY = originalStyles.overflowY;
            scrollContainer.style.height = originalStyles.height;
            setIsDownloading(false);
        }
    };

    const commonInputClass = "w-full p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg";
    const commonLabelClass = "text-sm font-medium text-slate-600 dark:text-slate-300 mb-1 block";

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-3xl p-0 relative flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
                <div className="flex-shrink-0 flex justify-between items-start p-6 sm:p-8 border-b border-slate-200 dark:border-slate-700">
                    <div>
                        <h2 className="text-xl font-bold text-slate-700 dark:text-slate-200">Abnahmeprotokoll</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">für Projekt: {site.name}</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors -mt-2 -mr-2 p-2" aria-label="Schließen">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>
                
                <div className="flex-grow overflow-y-auto">
                     <div className="px-6 sm:px-8 py-6" ref={printableRef}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                            <div>
                                <label htmlFor="protocolDate" className={commonLabelClass}>Datum</label>
                                <input id="protocolDate" type="date" value={formData.date || ''} onChange={e => setFormData(p => ({...p, date: e.target.value}))} className={commonInputClass} />
                            </div>
                            <div>
                                <label htmlFor="customerName" className={commonLabelClass}>Kundenname</label>
                                <input id="customerName" type="text" value={formData.customerName || ''} onChange={e => setFormData(p => ({...p, customerName: e.target.value}))} className={commonInputClass} />
                            </div>
                        </div>
                        
                        <div>
                            <label htmlFor="protocolNotes" className={commonLabelClass}>Anmerkungen & Restarbeiten</label>
                            <textarea id="protocolNotes" rows={5} value={formData.notes || ''} onChange={e => setFormData(p => ({...p, notes: e.target.value}))} className={commonInputClass}></textarea>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                            <div>
                                <label className={commonLabelClass}>Unterschrift Mitarbeiter</label>
                                <SignaturePad ref={employeeSignatureRef} width={350} height={150} initialDataUrl={formData.employeeSignatureUrl} />
                                <button type="button" onClick={() => employeeSignatureRef.current?.clear()} className="text-xs text-slate-500 hover:text-red-500 mt-1 no-print">Löschen</button>
                            </div>
                             <div>
                                <label className={commonLabelClass}>Unterschrift Kunde</label>
                                <SignaturePad ref={customerSignatureRef} width={350} height={150} initialDataUrl={formData.customerSignatureUrl} />
                                <button type="button" onClick={() => customerSignatureRef.current?.clear()} className="text-xs text-slate-500 hover:text-red-500 mt-1 no-print">Löschen</button>
                            </div>
                        </div>
                     </div>
                </div>

                <div className="flex-shrink-0 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50 p-6 sm:px-8 border-t border-slate-200 dark:border-slate-700">
                     <div className="flex items-center gap-2">
                        {protocol?.id && <button type="button" onClick={handleDelete} className="px-3 py-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-lg flex items-center gap-2"><TrashIcon className="w-4 h-4" /></button>}
                         <button type="button" onClick={handleDownloadPdf} disabled={isDownloading} className="px-3 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/50 rounded-lg flex items-center gap-2 disabled:opacity-50">
                            {isDownloading ? 'Lade...' : <DownloadIcon className="w-4 h-4" />}
                         </button>
                     </div>
                    <div className="flex items-center gap-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/50 rounded-lg">Abbrechen</button>
                        <button type="button" onClick={handleSave} className="px-6 py-2 bg-primary hover:bg-primary-600 text-white font-bold rounded-lg shadow-sm">Speichern</button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AcceptanceProtocolModal;