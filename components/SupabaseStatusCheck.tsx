import React, { useState } from 'react';
import { CheckCircleIcon, ExclamationCircleIcon, ClipboardIcon, CheckIcon } from './icons';

interface SupabaseStatusCheckProps {
    isLoading: boolean;
    result: { dbSuccess: boolean; storageSuccess: boolean; message: string } | null;
}

// --- Reusable Code Block with Copy Button ---
const CodeBlock: React.FC<{ command: string; }> = ({ command }) => {
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(command.trim()).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }).catch(err => {
            console.error('Failed to copy command: ', err);
        });
    };

    return (
        <div className="relative bg-slate-900/80 text-white p-4 pr-12 rounded-md my-2 group font-mono mt-3">
            <pre className="text-[12px] whitespace-pre-wrap break-all"><code>{command.trim()}</code></pre>
            <button 
                onClick={handleCopy}
                title="Befehl kopieren"
                className="absolute top-2 right-2 p-2 bg-white/10 rounded-md opacity-50 group-hover:opacity-100 focus:opacity-100 transition-opacity"
            >
                {copied ? <CheckIcon className="w-4 h-4 text-green-400" /> : <ClipboardIcon className="w-4 h-4 text-white/70" />}
            </button>
        </div>
    );
};

const getFixSuggestion = (message: string): React.ReactNode | null => {
    const tableNotFoundSql = `
-- 1. Haupttabelle für den gesamten App-Zustand erstellen
CREATE TABLE IF NOT EXISTS public.app_state (
  id bigint PRIMARY KEY,
  data jsonb,
  updated_at timestamptz DEFAULT now()
);

-- 2. Row Level Security (RLS) für die Tabelle aktivieren
ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;

-- 3. RLS-Richtlinie erstellen, die authentifizierten Benutzern Zugriff gewährt
-- Diese Richtlinie stellt sicher, dass nur eingeloggte Benutzer Daten lesen/schreiben können.
DROP POLICY IF EXISTS "Allow authenticated access" ON public.app_state;
CREATE POLICY "Allow authenticated access" ON public.app_state
  FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- 4. Eine Standardzeile einfügen, falls noch keine vorhanden ist
INSERT INTO public.app_state (id, data) VALUES (1, '{}'::jsonb) ON CONFLICT (id) DO NOTHING;
    `;
    
    const rlsPolicySql = `
-- Diese Richtlinie stellt sicher, dass nur eingeloggte Benutzer Daten lesen/schreiben können.
DROP POLICY IF EXISTS "Allow authenticated access" ON public.app_state;
CREATE POLICY "Allow authenticated access" ON public.app_state
  FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');
    `;

    if (message.includes("'app_state'-Tabelle wurde nicht gefunden")) {
        return (
            <div>
                <p className="font-semibold mt-3">Lösung:</p>
                <p>Kopieren Sie das folgende SQL-Skript und führen Sie es im <strong>SQL Editor</strong> Ihres Supabase-Projekts aus, um die Datenbank korrekt einzurichten.</p>
                <CodeBlock command={tableNotFoundSql} />
            </div>
        );
    }

    if (message.includes("RLS-Richtlinien")) {
         return (
            <div>
                <p className="font-semibold mt-3">Lösung:</p>
                <p>Der Datenbankzugriff wird wahrscheinlich durch eine fehlende Sicherheitsregel (RLS) blockiert. Führen Sie dieses SQL-Skript im <strong>SQL Editor</strong> Ihres Supabase-Projekts aus.</p>
                <CodeBlock command={rlsPolicySql} />
            </div>
        );
    }
    
    if (message.includes("Storage Bucket 'files' wurde nicht gefunden")) {
         return (
            <div>
                <p className="font-semibold mt-3">Lösung:</p>
                <ol className="list-decimal list-inside space-y-1 mt-1">
                    <li>Gehen Sie in Ihrem Supabase-Dashboard zu <strong>Storage</strong>.</li>
                    <li>Klicken Sie auf <strong>"Create bucket"</strong>.</li>
                    <li>Geben Sie als Bucket-Namen exakt <strong><code>files</code></strong> ein.</li>
                    <li>Aktivieren Sie die Option <strong>"Public bucket"</strong>.</li>
                    <li>Klicken Sie auf <strong>"Create bucket"</strong>, um den Vorgang abzuschließen.</li>
                </ol>
            </div>
        );
    }

    return null;
}


const SupabaseStatusCheck: React.FC<SupabaseStatusCheckProps> = ({ isLoading, result }) => {
    if (isLoading) {
        return (
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl shadow-lg text-center flex items-center justify-center gap-3">
                <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                <p className="text-slate-600 dark:text-slate-300 font-semibold">Prüfe Verbindung zu Supabase...</p>
            </div>
        );
    }

    if (!result) return null;

    const fixSuggestion = getFixSuggestion(result.message);

    if (!result.dbSuccess) {
        return (
            <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-xl shadow-lg border border-red-200 dark:border-red-700">
                <div className="flex items-center gap-3">
                    <ExclamationCircleIcon className="w-6 h-6 text-red-600 dark:text-red-400 flex-shrink-0"/>
                    <h3 className="text-lg font-bold text-red-800 dark:text-red-200">Datenbank-Fehler</h3>
                </div>
                <div className="mt-3 text-red-700 dark:text-red-300 space-y-1 text-sm">
                    <p>{result.message}</p>
                    {fixSuggestion}
                </div>
            </div>
        );
    }

    if (!result.storageSuccess) {
        return (
            <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-xl shadow-lg border border-amber-200 dark:border-amber-700">
                <div className="flex items-center gap-3">
                    <ExclamationCircleIcon className="w-6 h-6 text-amber-600 dark:text-amber-400 flex-shrink-0"/>
                    <h3 className="text-lg font-bold text-amber-800 dark:text-amber-200">Storage-Warnung</h3>
                </div>
                <div className="mt-3 text-amber-700 dark:text-amber-300 space-y-1 text-sm">
                    <p>{result.message}</p>
                    {fixSuggestion}
                    <p className="pt-2 border-t border-amber-200 dark:border-amber-600">Sie können sich trotzdem anmelden, aber einige Funktionen wie der Foto-Upload könnten fehlschlagen.</p>
                </div>
            </div>
        )
    }

    return (
        <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-xl shadow-lg border border-green-200 dark:border-green-700">
            <div className="flex items-center gap-3">
                <CheckCircleIcon className="w-6 h-6 text-green-600 dark:text-green-400 flex-shrink-0"/>
                <div>
                    <h3 className="text-lg font-bold text-green-800 dark:text-green-200">Verbindung OK</h3>
                    <p className="mt-1 text-green-700 dark:text-green-300 text-sm">Verbindung zur Datenbank und zum Storage erfolgreich.</p>
                </div>
            </div>
        </div>
    );
};

export default SupabaseStatusCheck;
