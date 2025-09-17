import React, { useState, useEffect, useRef, FC } from 'react';
import type { Employee, Site, Assignment, CompanyData } from '../types';
import { ReportContainer } from './ReportsPage';
import SignaturePad, { SignaturePadRef } from './SignaturePad';
import { dataService } from '../data/service';

interface DailyWageReportProps {
    employees: Employee[];
    sites: Site[];
    assignments: Assignment[];
    companyData: CompanyData;
    onBack: () => void;
}

interface ReportState {
    client: string;
    street: string;
    city: string;
    project: string;
    workDescription: string;
    materials: { qty: string; unit: string; desc: string }[];
    machines: { desc: string }[];
    employeeName: string;
    employeeHours: string;
    contractorName: string;
    customerName: string;
}

const getHoursFromAssignment = (assignment: Assignment): number => {
    if (assignment.timeEntries && assignment.timeEntries.length > 0) {
        return assignment.timeEntries.reduce((acc, te) => {
            if (te.endTime) {
                const durationMs = new Date(te.endTime).getTime() - new Date(te.startTime).getTime();
                return acc + (durationMs / (1000 * 60 * 60));
            } return acc;
        }, 0);
    }
    if (assignment.startTime && assignment.endTime) {
        const start = new Date(`1970-01-01T${assignment.startTime}`);
        const end = new Date(`1970-01-01T${assignment.endTime}`);
        if (end > start) return (end.getTime() - start.getTime()) / (1000 * 60 * 60);
    } 
    return 8; // Default
}

const FormInput: FC<{ value: string; onChange: (val: string) => void; className?: string; placeholder?: string }> = ({ value, onChange, className, placeholder }) => (
    <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className={`bg-transparent focus:outline-none w-full h-full ${className}`}
    />
);

const DailyWageReport: FC<DailyWageReportProps> = ({ employees, sites, assignments, companyData, onBack }) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const [selectedDate, setSelectedDate] = useState(todayStr);
    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(employees[0]?.id || '');
    const [reportData, setReportData] = useState<ReportState>({
        client: '', street: '', city: '', project: '', workDescription: '',
        materials: Array(6).fill({ qty: '', unit: '', desc: '' }),
        machines: Array(6).fill({ desc: '' }),
        employeeName: '', employeeHours: '',
        contractorName: dataService.getCurrentUser()?.firstName + ' ' + dataService.getCurrentUser()?.lastName || '',
        customerName: '',
    });

    const contractorSignatureRef = useRef<SignaturePadRef>(null);
    const clientSignatureRef = useRef<SignaturePadRef>(null);

    useEffect(() => {
        if (!selectedEmployeeId || !selectedDate) return;

        const assignmentsOnDate = assignments.filter(a => 
            a.employeeId === selectedEmployeeId && 
            a.startDate <= selectedDate && 
            a.endDate >= selectedDate &&
            !(a.exceptionDates || []).includes(selectedDate)
        );

        if (assignmentsOnDate.length > 0) {
            const mainAssignment = assignmentsOnDate[0];
            const site = sites.find(s => s.id === mainAssignment.siteId);
            const employee = employees.find(e => e.id === selectedEmployeeId);
            
            const totalHours = assignmentsOnDate.reduce((sum, a) => sum + getHoursFromAssignment(a), 0);
            const workNotes = assignmentsOnDate.map(a => a.note || '').filter(Boolean).join('\n');
            const workTasks = assignmentsOnDate.flatMap(a => a.tasks || []).map(t => `- ${t.text}${t.completed ? ' (erledigt)' : ''}`).join('\n');

            const addressParts = site?.address?.split(',') || [];
            const street = addressParts[0] || '';
            const city = addressParts.slice(1).join(',').trim();

            setReportData(prev => ({
                ...prev,
                client: site?.customerContactName || site?.name || '',
                street: street,
                city: city,
                project: site?.name || 'Allgemeine Arbeiten',
                employeeName: employee ? `${employee.firstName} ${employee.lastName}` : '',
                employeeHours: totalHours > 0 ? totalHours.toFixed(2).replace('.', ',') : '',
                workDescription: [workNotes, workTasks].filter(Boolean).join('\n\n'),
                customerName: site?.customerContactName || '',
            }));
        } else {
             const employee = employees.find(e => e.id === selectedEmployeeId);
            setReportData({
                client: '', street: '', city: '', project: '', workDescription: '',
                materials: Array(6).fill({ qty: '', unit: '', desc: '' }),
                machines: Array(6).fill({ desc: '' }),
                employeeName: employee ? `${employee.firstName} ${employee.lastName}` : '',
                employeeHours: '',
                contractorName: dataService.getCurrentUser()?.firstName + ' ' + dataService.getCurrentUser()?.lastName || '',
                customerName: '',
            });
        }

    }, [selectedDate, selectedEmployeeId, assignments, sites, employees, companyData]);
    
    const handleDataChange = <K extends keyof ReportState>(key: K, value: ReportState[K]) => {
        setReportData(prev => ({ ...prev, [key]: value }));
    };
    
    const handleTableChange = (type: 'materials' | 'machines', index: number, field: string, value: string) => {
        const currentTable = [...reportData[type]] as any[];
        currentTable[index] = { ...currentTable[index], [field]: value };
        handleDataChange(type, currentTable as any);
    };

    const formattedDate = new Date(selectedDate).toLocaleDateString('de-DE');

    return (
        <ReportContainer title="Tagelohnnachweis" onBack={onBack} noPadding>
             <div className="bg-slate-100 dark:bg-slate-900 p-4 sm:p-8 print:p-0 print:bg-transparent">
                <style>{`
                    .a4-page-container {
                        width: 100%;
                        max-width: 210mm;
                        min-height: 297mm;
                        box-sizing: border-box;
                    }
                    @media print {
                        .a4-page-container {
                           margin: 0;
                           box-shadow: none;
                           border: none;
                           max-width: 100%;
                           min-height: 100%;
                        }
                    }
                    .form-field {
                        background-color: #E5E7EB; /* bg-gray-200 */
                        padding: 0 4px;
                    }
                    .form-field > input {
                        background: transparent;
                        outline: none;
                        width: 100%;
                        height: 100%;
                    }
                `}</style>
                <div className="no-print mb-6 flex flex-col md:flex-row gap-4 bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm">
                    <div>
                        <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Datum</label>
                        <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="w-full p-2 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600" />
                    </div>
                    <div>
                        <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Mitarbeiter</label>
                        <select value={selectedEmployeeId} onChange={e => setSelectedEmployeeId(e.target.value)} className="w-full p-2.5 border rounded-md bg-slate-100 dark:bg-slate-700 dark:border-slate-600">
                            {employees.map(e => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
                        </select>
                    </div>
                </div>
                
                 <div className="print-only mb-4 text-center">
                    <h1 className="text-2xl font-bold">{companyData.name}</h1>
                    <p className="text-lg">Tagelohnnachweis</p>
                </div>

                <div className="a4-page-container bg-white shadow-lg mx-auto p-8 font-sans text-black border border-gray-400 flex flex-col gap-2">
                    <header className="flex justify-between items-start pb-2 border-b-2 border-black print:hidden">
                        <div>
                            {/* Placeholder for a logo if available */}
                            <h2 className="text-xl font-bold">{companyData.name}</h2>
                            <p className="text-sm">Malereibetrieb</p>
                        </div>
                        <div className="text-right">
                            <h1 className="text-3xl font-bold tracking-wide">Tagelohnnachweis</h1>
                        </div>
                    </header>
                    
                    <section className="text-[10px] space-y-1">
                         <div className="grid grid-cols-[1fr_2fr_1fr_2fr] items-center gap-x-2">
                            <strong className="font-bold">Auftraggeber:</strong><div className="form-field"><FormInput value={reportData.client} onChange={v => handleDataChange('client', v)} /></div>
                            <strong className="font-bold">Ort:</strong><div className="form-field"><FormInput value={reportData.city} onChange={v => handleDataChange('city', v)} /></div>
                         </div>
                         <div className="grid grid-cols-[1fr_2fr_1fr_2fr] items-center gap-x-2">
                            <strong className="font-bold">Straße:</strong><div className="form-field"><FormInput value={reportData.street} onChange={v => handleDataChange('street', v)} /></div>
                            <strong className="font-bold">Datum:</strong><div className="form-field font-semibold">{formattedDate}</div>
                         </div>
                         <div className="grid grid-cols-[1fr_5.2fr] items-center gap-x-2">
                             <strong className="font-bold">Baumaßnahme:</strong><div className="form-field"><FormInput value={reportData.project} onChange={v => handleDataChange('project', v)} /></div>
                         </div>
                    </section>

                    <section className="border-t border-b border-black py-1">
                        <p className="text-[9px]">
                            Hiermit wird {companyData.name} beauftragt, die unten aufgeführten Lohnarbeiten durchzuführen und im Stundenlohn zu den vereinbarten Stundensätzen, zuzüglich dem verbrauchten Material, gegenüber dem o.g. Rechnungsempfänger abzurechnen.
                        </p>
                    </section>

                    <section className="border-2 border-black p-1 flex-grow flex flex-col">
                        <strong className="font-bold text-xs">Ausführungsbericht:</strong>
                        <textarea value={reportData.workDescription} onChange={e => handleDataChange('workDescription', e.target.value)} className="w-full flex-grow bg-transparent text-sm resize-none focus:outline-none"/>
                    </section>
                    
                    <section className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                            <strong className="font-bold">Materialverbrauch:</strong>
                            <table className="w-full border-collapse border border-black text-[10px]">
                                <thead><tr><th className="border border-black p-0.5 w-1/6">Menge</th><th className="border border-black p-0.5 w-1/6">Einheit</th><th className="border border-black p-0.5">Bezeichnung</th></tr></thead>
                                <tbody>
                                    {reportData.materials.map((m, i) => (
                                        <tr key={i}><td className="border border-black"><input type="text" value={m.qty} onChange={e => handleTableChange('materials', i, 'qty', e.target.value)} className="w-full bg-transparent p-0.5 h-4"/></td><td className="border border-black"><input type="text" value={m.unit} onChange={e => handleTableChange('materials', i, 'unit', e.target.value)} className="w-full bg-transparent p-0.5 h-4"/></td><td className="border border-black"><input type="text" value={m.desc} onChange={e => handleTableChange('materials', i, 'desc', e.target.value)} className="w-full bg-transparent p-0.5 h-4"/></td></tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div>
                            <strong className="font-bold">Baumaschinen / Gerüste:</strong>
                            <table className="w-full border-collapse border border-black text-[10px]">
                                <tbody>
                                    {reportData.machines.map((m, i) => (<tr key={i}><td className="border border-black"><input type="text" value={m.desc} onChange={e => handleTableChange('machines', i, 'desc', e.target.value)} className="w-full bg-transparent p-0.5 h-4"/></td></tr>))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className="text-xs">
                        <table className="w-full border-collapse border border-black text-[10px]">
                            <thead><tr><th className="border border-black p-0.5">Mitarbeiter Vor- und Zuname:</th><th className="border border-black p-0.5 w-1/4">Std. gesamt:</th></tr></thead>
                            <tbody>
                                <tr><td className="border border-black h-4"><input type="text" value={reportData.employeeName} onChange={e => handleDataChange('employeeName', e.target.value)} className="w-full bg-transparent p-0.5"/></td><td className="border border-black"><input type="text" value={reportData.employeeHours} onChange={e => handleDataChange('employeeHours', e.target.value)} className="w-full bg-transparent p-0.5 text-center font-bold"/></td></tr>
                            </tbody>
                        </table>
                    </section>
                    
                    <footer className="mt-auto pt-2 border-t border-black text-xs">
                        <p className="font-bold">Leistung anerkannt und bestätigt:</p>
                        <div className="mt-2 grid grid-cols-3 gap-4">
                            <div><strong className="font-bold">Datum:</strong><div className="bg-gray-200 px-1 mt-1 h-5 flex items-center">{formattedDate}</div></div>
                            <div className="flex flex-col"><strong className="font-bold">Auftragnehmer:</strong><div className="bg-gray-200 mt-1 flex-grow min-h-[50px]"><SignaturePad ref={contractorSignatureRef} width={200} height={50} /></div><input type="text" value={reportData.contractorName} onChange={e => handleDataChange('contractorName', e.target.value)} className="w-full bg-gray-200 px-1 mt-1"/></div>
                            <div className="flex flex-col"><strong className="font-bold">Auftraggeber:</strong><div className="bg-gray-200 mt-1 flex-grow min-h-[50px]"><SignaturePad ref={clientSignatureRef} width={200} height={50} /></div><input type="text" value={reportData.customerName} onChange={e => handleDataChange('customerName', e.target.value)} className="w-full bg-gray-200 px-1 mt-1"/></div>
                        </div>
                    </footer>
                </div>
            </div>
        </ReportContainer>
    );
};

export default DailyWageReport;