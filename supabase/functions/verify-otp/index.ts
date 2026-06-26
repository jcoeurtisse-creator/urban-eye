import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const otpStore: Record<string, { code: string; expires: number }> = {};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  try {
    const { phone, code } = await req.json();

    if (!phone || !code) {
      return new Response(JSON.stringify({ error: 'Téléphone et code requis' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      });
    }

    const stored = otpStore[phone];

    if (!stored) {
      return new Response(JSON.stringify({ error: 'Aucun code envoyé pour ce numéro' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      });
    }

    if (Date.now() > stored.expires) {
      delete otpStore[phone];
      return new Response(JSON.stringify({ error: 'Code expiré, demandez un nouveau code' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      });
    }

    if (stored.code !== code) {
      return new Response(JSON.stringify({ error: 'Code incorrect' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      });
    }

    delete otpStore[phone];

    // Créer ou connecter l'utilisateur via Supabase Admin
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Chercher si l'utilisateur existe déjà
    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    const existing = existingUsers?.users?.find(u => u.phone === phone);

    let userId: string;

    if (existing) {
      userId = existing.id;
    } else {
      // Créer l'utilisateur avec le numéro de téléphone
      const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
        phone,
        phone_confirm: true,
      });
      if (createError) throw createError;
      userId = newUser.user!.id;
    }

    // Générer un token de session
    const { data: session, error: sessionError } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: `${phone.replace('+', '')}@phone.urbaneye.app`,
    });

    if (sessionError) throw sessionError;

    return new Response(JSON.stringify({
      success: true,
      userId,
      link: session.properties?.action_link,
    }), {
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }
});
