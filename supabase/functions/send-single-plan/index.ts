

// ===================================================================================
// !!! WICHTIGER HINWEIS: FUNKTION MUSS NEU BEREITGESTELLT WERDEN !!!
// ===================================================================================
// NACH JEDER ÄNDERUNG AN DIESER DATEI, FÜHREN SIE DEN FOLGENDEN BEFEHL AUS,
// UM DIE ÄNDERUNGEN AUF DEN SERVER ZU LADEN:
//
// supabase functions deploy send-single-plan --no-verify-jwt
//
// Andernfalls bleibt die alte, fehlerhafte Version auf dem Server aktiv!
// ===================================================================================

// supabase/functions/send-single-plan/index.ts (Version 2.0)
// ANLEITUNG:
// Diese Funktion wird für den manuellen Einzelversand von der "Berichte"-Seite aus verwendet.
// BENÖTIGTE SECRETS (DRINGEND EMPFOHLEN):
// `supabase secrets set BREVO_API_KEY "Ihr-Brevo-API-Schlüssel-hier"`
// `supabase secrets set SENDER_FROM_ADDRESS "ihre-verifizierte@email.de"`

// FIX: Import `serve` from the Deno standard library and declare Deno env types to fix TypeScript errors.
import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

// Payload for the request body
interface RequestPayload {
  employeeId: string;
  subject: string;
  body: string; // Wird jetzt als HTML-Inhalt erwartet
}

// Type for the employee data
interface Employee { id: string; firstName: string; lastName: string; email?: string; }
interface AppState { employees: Employee[]; }


const sendEmail = async (to: string, from: string, subject: string, htmlContent: string) => {
    // Bevorzugt den API-Schlüssel aus den Supabase Secrets.
    // Der hartcodierte Schlüssel dient als Fallback für einfache Tests.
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
            htmlContent: htmlContent, // SENDET ALS HTML
        }),
    });

    if (!res.ok) {
        const errorBody = await res.json();
        console.error(`[v2.0] E-Mail-Versand an ${to} fehlgeschlagen:`, errorBody);
        // Brevo gibt oft hilfreiche Fehlermeldungen zurück, die wir weitergeben
        const errorMessage = errorBody?.message || JSON.stringify(errorBody);
        return { success: false, message: `Brevo API-Fehler: ${errorMessage}` };
    }

    const data = await res.json();
    return { success: true, message: `E-Mail an ${to} gesendet mit ID: ${data.messageId || 'N/A'}` };
};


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
        const { employeeId, subject, body } = (await req.json()) as RequestPayload;
        if (!employeeId || !subject || !body) {
            throw new Error('employeeId, subject und body sind erforderlich.');
        }

        const supabaseAdmin = createClient(
            Deno.env.get('CUSTOM_SUPABASE_URL') ?? '',
            Deno.env.get('CUSTOM_SUPABASE_SERVICE_ROLE_KEY') ?? ''
        );

        const { data, error: fetchError } = await supabaseAdmin.from('app_state').select('data').eq('id', 1).single();
        if (fetchError) throw fetchError;
        const appState = data?.data as AppState | undefined;
        
        const employee = appState?.employees.find(e => e.id === employeeId);
        if (!employee || !employee.email) {
            throw new Error(`Mitarbeiter mit ID ${employeeId} nicht gefunden oder keine E-Mail-Adresse hinterlegt.`);
        }

        const fromAddress = Deno.env.get('SENDER_FROM_ADDRESS') || 'johightowerjo@gmail.com';
        if (!fromAddress) {
             throw new Error("Die Absenderadresse ist auf dem Server nicht konfiguriert (SENDER_FROM_ADDRESS fehlt).");
        }

        const result = await sendEmail(employee.email, fromAddress, subject, body);

        if (!result.success) {
            throw new Error(result.message);
        }

        return new Response(JSON.stringify({ success: true, message: result.message }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
        });
    } catch (error) {
        console.error('[v2.0] Fehler in der send-single-plan Funktion:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
        });
    }
});