

// ===================================================================================
// !!! WICHTIGER HINWEIS: FUNKTION MUSS NEU BEREITGESTELLT WERDEN !!!
// ===================================================================================
// NACH JEDER ÄNDERUNG AN DIESER DATEI, FÜHREN SIE DEN FOLGENDEN BEFEHL AUS,
// UM DIE ÄNDERUNGEN AUF DEN SERVER ZU LADEN:
//
// supabase functions deploy send-weekly-plans --no-verify-jwt
//
// Andernfalls bleibt die alte, fehlerhafte Version auf dem Server aktiv!
// ===================================================================================

// Supabase-Funktion: supabase/functions/send-weekly-plans/index.ts (Version 2.0)
// ANLEITUNG:
// 1. E-Mail-Versanddienst (z.B. Brevo) einrichten:
//    - Erstellen Sie ein Konto und verifizieren Sie Ihre Absender-Domain/E-Mail.
// 2. API-Schlüssel als Secret in Supabase speichern (DRINGEND EMPFOHLEN):
//    - `supabase secrets set BREVO_API_KEY "Ihr-Brevo-API-Schlüssel-hier"`
// 3. Absender-E-Mail-Adresse als Secret speichern:
//    - `supabase secrets set SENDER_FROM_ADDRESS "ihre-verifizierte@email.de"`
// 4. Cron-Job in Supabase erstellen, um diese Funktion automatisch aufzurufen.
//    - Die Einstellungen (Tag/Uhrzeit) nehmen Sie auf der Verwaltungsseite in der App vor.
//    - Beispiel für jeden Freitag um 16:00 Uhr UTC:
//    - `supabase functions deploy send-weekly-plans --no-verify-jwt --schedule "0 16 * * 5"`

// FIX: Import `serve` from the Deno standard library and declare Deno env types to fix TypeScript errors.
import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

// Typdefinitionen, die denen aus der Frontend-App entsprechen sollten.
interface Employee { id: string; firstName: string; lastName: string; email?: string; }
interface Site { id: string; name: string; color?: string; address?: string; customerContactName?: string; customerContactPhone?: string; safeCode?: string; paintTones?: string; }
interface Assignment { id: string; employeeId: string; startDate: string; endDate: string; type: string; siteId?: string; startTime?: string; endTime?: string; note?: string; recurrence?: { daysOfWeek: number[], until?: string }; exceptionDates?: string[]; }
interface SpecialEventType { id: string; name: string; color?: string; }
interface CompanyData { name: string; emailAutomation?: { enabled: boolean; dayOfWeek: number; hour: number; } }
interface AppState { employees: Employee[]; sites: Site[]; assignments: Assignment[]; specialEventTypes: SpecialEventType[]; companyData: CompanyData; }


// Hilfsfunktionen zum Datums-Handling
const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};
const parseYYYYMMDD = (dateString: string): Date => {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day)); // Wichtig: UTC verwenden für Konsistenz auf dem Server
};

const getWeekNumber = (d: Date): number => {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return weekNo;
}

// Generiert den HTML-Code für den Wochenplan eines Mitarbeiters
const generatePlanForEmployeeHTML = (employee: Employee, weekStart: Date, appState: AppState): string => {
    const assignmentsInRange = ((): (Assignment & { date: string })[] => {
        const end = new Date(weekStart);
        end.setUTCDate(end.getUTCDate() + 6);
        const results: (Assignment & { date: string })[] = [];
        let cursor = new Date(weekStart);
        while (cursor <= end) {
            const dateStr = formatDateToYYYYMMDD(cursor);
            const dayOfWeek = cursor.getUTCDay();
            appState.assignments.forEach(a => {
                if (!a) return;
                if (a.recurrence) {
                    if (dateStr >= a.startDate && (!a.recurrence.until || dateStr <= a.recurrence.until) && !a.exceptionDates?.includes(dateStr) && a.recurrence.daysOfWeek.includes(dayOfWeek)) {
                        results.push({ ...a, date: dateStr });
                    }
                } else if (dateStr >= a.startDate && dateStr <= a.endDate) {
                    results.push({ ...a, date: dateStr });
                }
            });
            cursor.setUTCDate(cursor.getUTCDate() + 1);
        }
        return results;
    })();

    const employeeAssignments = assignmentsInRange.filter(a => a.employeeId === employee.id);
    const uniqueSiteIds = [...new Set(employeeAssignments.filter(a => a.type === 'assignment' && a.siteId).map(a => a.siteId!))];

    let planHTML = `
<div style="font-family: Arial, sans-serif; font-size: 14px; color: #333; line-height: 1.6;">
    <p>Hallo ${employee.firstName},</p>
    <p>hier ist dein Plan für die kommende Woche:</p>
    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
    `;
    
    // Teil 1: Tagesplan
    for (let i = 0; i < 5; i++) { // Montag bis Freitag
        const day = new Date(weekStart);
        day.setUTCDate(day.getUTCDate() + i);
        const dayAssignments = employeeAssignments.filter(a => a.date === formatDateToYYYYMMDD(day));
        
        const dayLabel = day.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
        planHTML += `<h3 style="margin-top: 20px; margin-bottom: 5px; color: #0ea5e9;">${dayLabel}</h3>`;

        if (dayAssignments.length === 0) {
            planHTML += `<p style="margin: 0 0 0 15px;">- Kein Einsatz geplant</p>`;
        } else {
            planHTML += `<ul style="margin: 0; padding-left: 20px;">`;
            dayAssignments.forEach(a => {
                if (a.type === 'assignment') {
                    const site = appState.sites.find(s => s.id === a.siteId);
                    let assignmentText = `<li><strong>Projekt: ${site?.name || 'Unbekanntes Projekt'}</strong>`;
                    if (a.startTime) {
                        assignmentText += ` (ab ${a.startTime} Uhr)`;
                    }
                    planHTML += `${assignmentText}</li>`;
                } else {
                    const eventType = appState.specialEventTypes.find(se => se.id === a.type);
                    planHTML += `<li>${eventType?.name || 'Sondertermin'}</li>`;
                }
            });
            planHTML += `</ul>`;
        }
    }

    // Teil 2: Projektdetails
    if (uniqueSiteIds.length > 0) {
        planHTML += `<hr style="margin-top: 25px; margin-bottom: 20px; border: none; border-top: 1px solid #eee;">`;
        planHTML += `<h2 style="color: #333; font-size: 18px;">Projektdetails:</h2>`;
        uniqueSiteIds.forEach(siteId => {
            const site = appState.sites.find(s => s.id === siteId);
            if (site) {
                const plz = site.address ? site.address.match(/\b(\d{5})\b/)?.[1] : null;
                planHTML += `<div style="margin-bottom: 15px; padding-left: 10px; border-left: 3px solid ${site.color || '#ccc'};">`;
                planHTML += `<h4 style="margin: 0 0 5px 0;">Projekt: ${site.name}${plz ? ` (${plz})` : ''}</h4>`;
                
                if (site.address) {
                    planHTML += `<p style="margin: 2px 0;"><strong style="color: #0284c7;">Adresse:</strong> ${site.address}</p>`;
                }
                if (site.customerContactName) {
                    planHTML += `<p style="margin: 2px 0;"><strong style="color: #0284c7;">Ansprechpartner:</strong> ${site.customerContactName}${site.customerContactPhone ? ` (${site.customerContactPhone})` : ''}</p>`;
                }
                if (site.safeCode) {
                    planHTML += `<p style="margin: 2px 0;"><strong style="color: #0284c7;">Schlüsselcode:</strong> ${site.safeCode}</p>`;
                }
                if (site.paintTones) {
                    planHTML += `<p style="margin: 2px 0;"><strong style="color: #0284c7;">Farbtöne:</strong> ${site.paintTones}</p>`;
                }

                planHTML += `</div>`;
            }
        });
    }

    planHTML += `<p>Viele Grüße,<br>Dein ${appState.companyData.name || 'Büro'}</p></div>`;
    return planHTML;
};


const sendEmail = async (to: string, from: string, subject: string, htmlContent: string) => {
    const apiKey = Deno.env.get('BREVO_API_KEY') || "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";

    if (!apiKey) {
      throw new Error("BREVO_API_KEY ist weder als Secret noch im Code gesetzt.");
    }
    
    console.log(`[v2.0] Versuche, eine E-Mail über Brevo an ${to} zu senden.`);
    
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'accept': 'application/json',
            'api-key': apiKey,
            'content-type': 'application/json',
        },
        body: JSON.stringify({
            sender: { email: from },
            to: [{ email: to }],
            subject: subject,
            htmlContent: htmlContent,
        }),
    });

    if (!res.ok) {
        const errorBody = await res.json();
        console.error(`[v2.0] E-Mail-Versand an ${to} fehlgeschlagen:`, errorBody);
        const errorMessage = errorBody?.message || JSON.stringify(errorBody);
        return { success: false, message: `Brevo API-Fehler: ${errorMessage}` };
    }

    const data = await res.json();
    return { success: true, message: `E-Mail an ${to} gesendet mit ID: ${data.messageId || 'N/A'}` };
};


// Die Hauptfunktion, die vom Supabase Cron-Job aufgerufen wird
serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
    };

    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        console.log("[v2.0] Funktion 'send-weekly-plans' gestartet.");
        const supabaseAdmin = createClient(
            Deno.env.get('CUSTOM_SUPABASE_URL') ?? '',
            Deno.env.get('CUSTOM_SUPABASE_SERVICE_ROLE_KEY') ?? ''
        );

        const { data, error } = await supabaseAdmin.from('app_state').select('data').eq('id', 1).single();
        if (error) throw error;
        const appState: AppState = data.data;

        const config = appState.companyData?.emailAutomation;
        if (!config || !config.enabled) {
            return new Response(JSON.stringify({ message: "[v2.0] E-Mail-Automatisierung ist deaktiviert." }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 200,
            });
        }
        
        const fromAddress = Deno.env.get('SENDER_FROM_ADDRESS') || 'johightowerjo@gmail.com';
        if (!fromAddress) {
            throw new Error("SENDER_FROM_ADDRESS ist weder als Secret noch im Code gesetzt.");
        }
        
        // Berechne den Start der NÄCHSTEN Woche (immer der kommende Montag)
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        const dayOfWeek = today.getUTCDay(); // 0=Sonntag, 1=Montag, ..., 6=Samstag
        // Tage bis zum nächsten Montag. Wenn heute Sonntag (0) ist, +1 Tag. Wenn heute Montag (1) ist, +7 Tage.
        const daysUntilNextMonday = (dayOfWeek === 0) ? 1 : (8 - dayOfWeek);
        
        const nextMonday = new Date(today);
        nextMonday.setUTCDate(today.getUTCDate() + daysUntilNextMonday);
        const weekStart = nextMonday; // Ist bereits UTC und auf 00:00:00 gesetzt

        const weekNumber = getWeekNumber(weekStart);
        const subject = `Ihr Wochenplan für KW ${weekNumber}`;

        const employeesToSend = appState.employees.filter(e => e.email && e.email.includes('@'));

        if (employeesToSend.length === 0) {
            return new Response(JSON.stringify({ message: "[v2.0] Keine Mitarbeiter mit E-Mail-Adressen gefunden." }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 200,
            });
        }
        
        console.log(`[v2.0] Bereite den Versand von ${employeesToSend.length} Wochenplänen für KW ${weekNumber} vor.`);

        const results = [];
        for (const employee of employeesToSend) {
            const planHtml = generatePlanForEmployeeHTML(employee, weekStart, appState);
            // Throttle requests to avoid hitting API rate limits (~5 req/sec)
            await new Promise(resolve => setTimeout(resolve, 200));
            const result = await sendEmail(employee.email!, fromAddress, subject, planHtml);
            results.push({ employee: `${employee.firstName} ${employee.lastName}`, ...result });
        }
        
        return new Response(JSON.stringify({ message: "[v2.0] Wochenpläne erfolgreich versendet.", results }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
        });

    } catch (error) {
        console.error('[v2.0] Fehler in der send-weekly-plans Funktion:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
        });
    }
});