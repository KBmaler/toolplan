// FIX: Import `serve` from the Deno standard library and declare Deno env types locally to fix TypeScript errors.
import { serve } from "https://deno.land/std/http/server.ts";
// The Deno global is provided by the Supabase Edge Runtime.
// This declaration is a workaround for TypeScript environments that don't
// have the Deno types loaded, which is typically handled by a tsconfig.json.
declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};


// supabase/functions/send-push-notification/index.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import * as webpush from 'https://esm.sh/web-push@3.6.7';

// Typ-Definition für die erwarteten Daten im Request-Body
interface RequestPayload {
  employeeId: string;
  payload: {
    title: string;
    body: string;
    [key: string]: any; // Erlaubt weitere optionale Daten
  };
}

interface PushSubscriptionJSON {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

// Typ-Definition für die Mitarbeiter-Daten aus der Datenbank
interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  pushSubscriptions?: PushSubscriptionJSON[];
}

// Typ-Definition für den gesamten App-Zustand in der DB
interface AppState {
    employees: Employee[];
    [key: string]: any; // Andere Teile des App-Zustands
}


serve(async (req) => {
  // 1. Standardkonforme CORS-Header für alle Anfragen definieren.
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };

  // 2. Browser-Preflight-Anfrage (OPTIONS) robust mit 200 OK beantworten.
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // 3. Request-Body auslesen und validieren
    const { employeeId, payload } = (await req.json()) as RequestPayload;
    if (!employeeId || !payload) {
      throw new Error('employeeId und payload sind erforderlich.');
    }

    // 4. Supabase-Client mit Admin-Rechten initialisieren
    const supabaseAdmin = createClient(
      Deno.env.get('CUSTOM_SUPABASE_URL') ?? '',
      Deno.env.get('CUSTOM_SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // 5. Mitarbeiterdaten und dessen Push-Subscriptions aus der Datenbank abrufen
    const { data: appStateData, error: fetchError } = await supabaseAdmin
      .from('app_state')
      .select('data')
      .eq('id', 1)
      .single();

    if (fetchError) throw fetchError;
    
    const appState = appStateData?.data as AppState | undefined;
    if (!appState || !appState.employees) {
      throw new Error('Gültiger App-Status oder Mitarbeiterdaten konnten nicht abgerufen werden.');
    }
    
    const allEmployees: Employee[] = appState.employees;
    const employee = allEmployees.find(e => e.id === employeeId);

    if (!employee || !employee.pushSubscriptions || employee.pushSubscriptions.length === 0) {
      return new Response(JSON.stringify({ message: `Keine Push-Abonnements für Mitarbeiter ${employeeId}` }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    }
    
    // 6. VAPID-Details aus den Secrets laden
    const vapidKeys = {
      publicKey: Deno.env.get('VAPID_PUBLIC_KEY')!,
      privateKey: Deno.env.get('VAPID_PRIVATE_KEY')!,
    };
    const vapidSubject = Deno.env.get('VAPID_SUBJECT')!;
    
    if (!vapidKeys.publicKey || !vapidKeys.privateKey || !vapidSubject) {
        console.error('VAPID keys or subject not found in environment variables.');
        throw new Error('Serverkonfigurationsfehler: VAPID-Details fehlen.');
    }

    // 7. Push-Nachrichten an alle Subscriptions des Mitarbeiters senden
    const sendPromises = employee.pushSubscriptions.map(sub =>
      webpush.sendNotification(sub, JSON.stringify(payload), {
        vapidDetails: {
          subject: vapidSubject,
          ...vapidKeys,
        },
      }).catch(err => {
          console.error(`Fehler beim Senden der Benachrichtigung an ${sub.endpoint}:`, err);
          // Fehlerobjekt anreichern, um den Endpoint bei der Fehlerbehandlung zu kennen
          return { ...err, endpoint: sub.endpoint, isError: true };
      })
    );
    
    const results = await Promise.allSettled(sendPromises);
    const successfulSends: any[] = [];
    const failedSends: any[] = [];
    
    // 8. Ungültige/Abgelaufene Subscriptions identifizieren
    const expiredEndpoints: string[] = [];
    results.forEach(result => {
        if (result.status === 'fulfilled' && !result.value?.isError) {
             successfulSends.push(result.value);
             // 410 Gone = Subscription ist abgelaufen und sollte entfernt werden.
             if (result.value?.statusCode === 410) {
                 expiredEndpoints.push(result.value.endpoint);
             }
        } else {
             const errorValue = result.status === 'rejected' ? result.reason : result.value;
             failedSends.push(errorValue);
             if (errorValue?.statusCode === 410) {
                 expiredEndpoints.push(errorValue.endpoint);
             }
        }
    });

    if (failedSends.length > 0) {
        console.warn(`${failedSends.length} Benachrichtigungen konnten nicht gesendet werden.`);
    }

    if (expiredEndpoints.length > 0) {
        console.log(`Entferne ${expiredEndpoints.length} abgelaufene Endpunkte.`);
        const updatedEmployees = allEmployees.map(e => {
            if (e.id === employeeId && e.pushSubscriptions) {
                return {
                    ...e,
                    pushSubscriptions: e.pushSubscriptions.filter(sub => !expiredEndpoints.includes(sub.endpoint))
                };
            }
            return e;
        });

        const { error: updateError } = await supabaseAdmin
          .from('app_state')
          .update({ data: { ...appState, employees: updatedEmployees } })
          .eq('id', 1);
        
        if (updateError) {
            console.error("Fehler beim Aktualisieren der Mitarbeiterdaten nach Entfernen der abgelaufenen Abonnements:", updateError);
        }
    }

    return new Response(JSON.stringify({ success: true, successfulSends: successfulSends.length, failedSends: failedSends.length }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error) {
    console.error('Fehler in der send-push-notification Funktion:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});