import React, { useState, useEffect } from 'react';
import { dataService } from '../data/service';
import { BuildingOfficeIcon } from './icons';
import SupabaseStatusCheck from './SupabaseStatusCheck';

const AuthPage: React.FC = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [rememberMe, setRememberMe] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    
    const [configCheckResult, setConfigCheckResult] = useState<{ dbSuccess: boolean; storageSuccess: boolean; message: string } | null>(null);
    const [isCheckingConfig, setIsCheckingConfig] = useState(true);

    useEffect(() => {
        const checkConfig = async () => {
            setIsCheckingConfig(true);
            const result = await dataService.checkSupabaseConnection();
            setConfigCheckResult(result);
            setIsCheckingConfig(false);
        };
        checkConfig();

        try {
            const rememberedEmail = localStorage.getItem('rememberedUser');
            if (rememberedEmail) {
                setEmail(rememberedEmail);
                setRememberMe(true);
            }
        } catch (e) {
            console.warn("Could not access localStorage for 'remember me' feature.");
        }
    }, []);


    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const result = await dataService.signInWithPassword(email, password);
            if (result.success) {
                try {
                    if (rememberMe) {
                        localStorage.setItem('rememberedUser', email);
                    } else {
                        localStorage.removeItem('rememberedUser');
                    }
                } catch (e) {
                     console.warn("Could not access localStorage for 'remember me' feature.");
                }
            } else if (result.error) {
                setError(result.error);
            }
        } catch (err: any) {
            console.error("Unhandled auth error:", err);
            setError(err.message || 'Ein unerwarteter Fehler ist aufgetreten.');
        }

        setLoading(false);
    };

    const renderContent = () => {
        let detailedError = null;
        if (error) {
            if (error.includes('Invalid login credentials')) {
                detailedError = (
                    <>
                        <p>Ungültige Anmeldedaten. Bitte überprüfen Sie E-Mail und Passwort.</p>
                        <p className="mt-2 text-xs text-left">
                            <b>Tipp für Admins:</b> Wenn Sie sicher sind, dass die Daten korrekt sind, prüfen Sie bitte in den Supabase-Einstellungen unter <code className="text-xs">Authentication → Providers</code>, ob der <b className="font-semibold">Email Provider</b> aktiviert ist.
                        </p>
                    </>
                );
            } else if (error.includes('Email not confirmed')) {
                detailedError = (
                    <>
                        <p className="font-semibold">Ihre E-Mail-Adresse wurde noch nicht bestätigt.</p>
                        <p className="mt-2 text-xs text-left">
                            Bitte prüfen Sie Ihr Postfach (und den Spam-Ordner) auf die Bestätigungs-E-Mail.
                            <br/><br/>
                            <b>Wenn Sie keine E-Mail erhalten haben:</b> Dies liegt oft an fehlenden SMTP-Einstellungen in Supabase. Der Administrator muss dies unter <b>Project Settings &gt; Authentication &gt; SMTP Settings</b> konfigurieren.
                        </p>
                    </>
                );
            } else {
                detailedError = <p>{error}</p>; // Fallback for other errors
            }
        }

        const inputClass = "mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-primary focus:border-primary";
        const labelClass = "block text-sm font-medium text-slate-700 dark:text-slate-300";

        return (
            <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl shadow-lg">
                <h2 className="text-2xl font-bold text-center mb-6">Anmelden</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="email" className={labelClass}>E-Mail-Adresse</label>
                        <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
                    </div>

                    <div>
                        <label htmlFor="password"  className={labelClass}>Passwort</label>
                        <input id="password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
                    </div>

                    <div className="flex items-center justify-between pt-2">
                        <div className="flex items-center">
                            <input id="remember-me" name="remember-me" type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary" />
                            <label htmlFor="remember-me" className="ml-2 block text-sm text-slate-900 dark:text-slate-300">Angemeldet bleiben</label>
                        </div>
                    </div>
                    
                    {error && (
                        <div className="bg-red-50 dark:bg-red-900/20 p-3 rounded-md text-sm text-red-700 dark:text-red-200 text-center">
                            {detailedError}
                        </div>
                    )}

                    <div>
                        <button type="submit" disabled={loading} className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-wait">
                            {loading ? 'Anmelden...' : 'Anmelden'}
                        </button>
                    </div>
                </form>
            </div>
        );
    };

    return (
        <div className="bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-200 min-h-screen flex flex-col items-center justify-center p-4 font-sans">
            <div className="w-full max-w-md mx-auto">
                <div className="flex justify-center items-center mb-6">
                    <BuildingOfficeIcon className="w-10 h-10 text-primary" />
                    <h1 className="ml-3 text-2xl font-bold">Personal-Planungstafel</h1>
                </div>

                <div className="mb-6">
                    {isCheckingConfig || !configCheckResult ? (
                        <SupabaseStatusCheck isLoading={true} result={null} />
                    ) : (
                        <SupabaseStatusCheck isLoading={false} result={configCheckResult} />
                    )}
                </div>

                {(!isCheckingConfig && configCheckResult?.dbSuccess) && renderContent()}
            </div>
        </div>
    );
};

export default AuthPage;
