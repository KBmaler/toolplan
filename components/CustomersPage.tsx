import React, { useState, useMemo } from 'react';
import type { Site } from '../types';
import { UsersIcon, MagnifyingGlassIcon, EnvelopeIcon, PhoneIcon } from './icons';

interface Customer {
    name: string;
    phone?: string;
    email?: string;
    projects: { id: string; name: string }[];
}

interface CustomersPageProps {
    sites: Site[];
    onViewProjectProfile: (siteId: string) => void;
}

const CustomersPage: React.FC<CustomersPageProps> = ({ sites, onViewProjectProfile }) => {
    const [searchTerm, setSearchTerm] = useState('');

    const customers = useMemo(() => {
        const customerMap = new Map<string, Customer>();

        sites.forEach(site => {
            if (site.customerContactName) {
                if (!customerMap.has(site.customerContactName)) {
                    customerMap.set(site.customerContactName, {
                        name: site.customerContactName,
                        phone: site.customerContactPhone,
                        email: site.customerContactEmail,
                        projects: [],
                    });
                }
                customerMap.get(site.customerContactName)!.projects.push({ id: site.id, name: site.name });
            }
        });

        return Array.from(customerMap.values()).sort((a, b) => a.name.localeCompare(b.name));
    }, [sites]);
    
    const filteredCustomers = useMemo(() => {
        const lowercasedSearchTerm = searchTerm.toLowerCase();
        if (!lowercasedSearchTerm) return customers;
        return customers.filter(customer =>
            customer.name.toLowerCase().includes(lowercasedSearchTerm) ||
            customer.email?.toLowerCase().includes(lowercasedSearchTerm) ||
            customer.projects.some(p => p.name.toLowerCase().includes(lowercasedSearchTerm))
        );
    }, [customers, searchTerm]);

    return (
        <div className="p-4 sm:p-6 lg:p-8 h-full flex flex-col bg-slate-50 dark:bg-slate-950">
            <header className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Kundenübersicht</h2>
                    <p className="mt-1 text-md text-slate-600 dark:text-slate-400">Eine Liste aller Kunden basierend auf den Projektdaten.</p>
                </div>
                <div className="relative flex-grow sm:flex-grow-0">
                    <MagnifyingGlassIcon className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"/>
                    <input
                        type="text"
                        placeholder="Kunden oder Projekt suchen..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full sm:w-64 pl-10 pr-4 py-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-primary focus:outline-none"
                    />
                </div>
            </header>
            
            <div className="flex-grow overflow-auto">
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-500 dark:text-slate-400 uppercase bg-slate-50 dark:bg-slate-700/50">
                            <tr>
                                <th className="p-4 w-1/3">Kunde</th>
                                <th className="p-4 w-1/3">Kontakt</th>
                                <th className="p-4 w-1/3">Zugeordnete Projekte</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                            {filteredCustomers.map(customer => (
                                <tr key={customer.name}>
                                    <td className="p-4 align-top font-medium text-slate-800 dark:text-slate-100">{customer.name}</td>
                                    <td className="p-4 align-top">
                                        {customer.email && <div className="flex items-center gap-2 mb-1"><EnvelopeIcon className="w-4 h-4 text-slate-400 flex-shrink-0" /> <span className="truncate">{customer.email}</span></div>}
                                        {customer.phone && <div className="flex items-center gap-2"><PhoneIcon className="w-4 h-4 text-slate-400 flex-shrink-0" /> {customer.phone}</div>}
                                    </td>
                                    <td className="p-4 align-top">
                                        <div className="flex flex-col items-start gap-1">
                                            {customer.projects.map(project => (
                                                <button key={project.id} onClick={() => onViewProjectProfile(project.id)} className="text-primary hover:underline text-left">
                                                    {project.name}
                                                </button>
                                            ))}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                     {filteredCustomers.length === 0 && (
                        <div className="text-center p-8 text-slate-500">
                            Keine Kunden gefunden.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CustomersPage;
