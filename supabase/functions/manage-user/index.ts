// supabase/functions/manage-user/index.ts
// FIX: Import `serve` from the Deno standard library and declare Deno env types to fix TypeScript errors.
import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

// Diese Funktion führt eine Selbstprüfung der Serverkonfiguration durch.
async function runHealthCheck() {
  const issues: string[] = [];

  // 1. Überprüfen, ob die notwendigen Secrets vorhanden sind.
  const supabaseUrl = Deno.env.get('CUSTOM_SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('CUSTOM_SUPABASE_SERVICE_ROLE_KEY');
  
  if (!supabaseUrl) {
    issues.push('Das Secret `CUSTOM_SUPABASE_URL` fehlt in der Edge Function Konfiguration.');
  }
  if (!serviceRoleKey) {
    issues.push('Das Secret `CUSTOM_SUPABASE_SERVICE_ROLE_KEY` fehlt. Dieser Schlüssel ist für Admin-Aktionen erforderlich.');
  }
  
  if (issues.length > 0) {
    return { ok: false, issues };
  }

  // 2. Initialisieren des Admin-Clients und Überprüfen der Verbindung.
  const supabaseAdmin = createClient(supabaseUrl!, serviceRoleKey!);
  try {
    const { error } = await supabaseAdmin.from('app_state').select('id').limit(1);
    if (error) {
      issues.push(`Datenbankverbindung mit Admin-Rechten fehlgeschlagen: ${error.message}`);
    }
  } catch (e) {
    issues.push(`Generischer Fehler bei der Datenbankverbindung: ${e.message}`);
  }
  
  return { ok: issues.length === 0, issues };
}

async function createUser(payload: any, supabaseAdmin: any) {
  const { email, password, user_metadata } = payload;

  if (!email || !password || !user_metadata || !user_metadata.full_name) {
    throw { status: 400, message: 'Für "create" sind `email`, `password` und `user_metadata` (mit `full_name`) erforderlich.' };
  }

  // 1. Proaktive Prüfung und Bereinigung archivierter Benutzer
  const { data: existingUser, error: selectError } = await supabaseAdmin
      .from('users')
      .schema('auth')
      .eq('email', email)
      .maybeSingle();
    
  if (selectError) {
    throw { status: 500, message: `Fehler bei der Überprüfung, ob der Benutzer bereits existiert: ${selectError.message}` };
  }
  
  if (existingUser) {
    if (existingUser.deleted_at) { // User is soft-deleted/archived
      console.log(`Archivierter Benutzer mit E-Mail ${email} gefunden. Wird permanent gelöscht.`);
      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(existingUser.id, false); // hard delete
      if (deleteError) {
        throw { status: 500, message: `Konnte den archivierten Benutzer nicht löschen. Dies verhindert die Neuanlage. Fehler: ${deleteError.message}` };
      }
    } else { // User is active
      throw { status: 409, message: 'Ein aktiver Benutzer mit dieser E-Mail-Adresse existiert bereits.' };
    }
  }
  
  // 2. Jetzt den neuen Benutzer erstellen
  const { data, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    user_metadata,
    email_confirm: true, // Dies ist entscheidend, damit Admins Benutzer erstellen können.
  });

  if (createError) {
    // 3. Detaillierte Fehleranalyse
    if (createError.message.includes('User already registered')) {
      const detailedMessage = `Ein Benutzer mit dieser E-Mail-Adresse wurde bereits registriert. Dies kann passieren, wenn ein Benutzer gelöscht und später mit derselben E-Mail neu angelegt wird.\n\n**Lösung:**\n1. Öffnen Sie Ihr Supabase-Dashboard.\n2. Gehen Sie zu "Authentication" -> "Users".\n3. Suchen Sie nach: ${email}\n4. Falls Sie einen Eintrag finden, klicken Sie (...) und wählen Sie "Delete user permanently".`
      throw { status: 409, message: detailedMessage };
    }
    if (createError.message.includes('Email confirmations are disabled')) {
      throw { status: 400, message: 'Benutzererstellung fehlgeschlagen. \n\n**Lösung:** In den Supabase-Projekteinstellungen unter "Authentication" -> "Providers" -> "Email" muss der Schalter "Confirm email" aktiviert sein.' };
    }
     // Da der DB-Trigger entfernt wurde, ist dieser Fehler nicht mehr relevant, wird aber zur Sicherheit beibehalten.
    if (createError.message.includes('Database error creating new user')) {
       const detailedMessage = `Ein interner Datenbankfehler ist aufgetreten. Dies passiert häufig, wenn ein veralteter Datenbank-Trigger 'on_auth_user_created' noch existiert und fehlschlägt.\n\n**Lösung:** Löschen Sie den Trigger 'on_auth_user_created' und die Funktion 'handle_new_user' aus Ihrer Datenbank, da diese nicht mehr benötigt werden.`;
       throw { status: 500, message: detailedMessage };
    }
    // All other Supabase errors
    throw createError;
  }
  
  if (!data?.user) {
      throw new Error('Benutzererstellung fehlgeschlagen, ohne dass Supabase einen spezifischen Fehler gemeldet hat.');
  }

  // Return only the user object on success
  return data.user;
}


async function updateUser(payload: any, supabaseAdmin: any) {
    const { userId, updateData } = payload;
    if (!userId || !updateData) {
        throw { status: 400, message: 'Für "update" sind userId und updateData erforderlich.' };
    }
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(userId, updateData);
    if (error) throw error;
    return { success: true, message: `Benutzer ${userId} aktualisiert.`, user: data.user };
}

async function deleteUser(payload: any, supabaseAdmin: any) {
    const { userId } = payload;
    if (!userId) {
        throw { status: 400, message: 'Für "delete" ist eine userId erforderlich.' };
    }
    const { data, error } = await supabaseAdmin.auth.admin.deleteUser(userId, false);
    if (error) throw error;
    return { success: true, message: `Benutzer ${userId} permanent gelöscht.` };
}


serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (req.method === 'GET') {
      const { ok, issues } = await runHealthCheck();
      if (!ok) throw { status: 400, message: issues.join('\n') };
      return new Response(JSON.stringify({ success: true, message: 'Server-Konfiguration ist korrekt.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    if (req.method !== 'POST') throw { status: 405, message: 'Method Not Allowed' };

    const { action, payload } = await req.json();
    
    const supabaseUrl = Deno.env.get('CUSTOM_SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('CUSTOM_SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
        throw { status: 500, message: 'Server-Konfiguration unvollständig: Secrets für CUSTOM_SUPABASE_URL oder CUSTOM_SUPABASE_SERVICE_ROLE_KEY fehlen.' };
    }
    
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    let result;
    switch (action?.trim()) {
      case 'create': result = await createUser(payload, supabaseAdmin); break;
      case 'update': result = await updateUser(payload, supabaseAdmin); break;
      case 'delete': result = await deleteUser(payload, supabaseAdmin); break;
      default: throw { status: 400, message: `Unbekannte Aktion: '${action}'.` };
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: action === 'create' ? 201 : 200,
    });

  } catch (error) {
    const status = error.status || 500;
    const message = typeof error.message === 'string' ? error.message : 'Ein serverseitiger Fehler ist aufgetreten.';
    console.error(`Fehler in manage-user Funktion (Status ${status}):`, message);
    
    return new Response(JSON.stringify({ error: message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: status,
    });
  }
});