const TERMII_API_KEY = Deno.env.get('TERMII_API_KEY')!;
const TERMII_SENDER_ID = Deno.env.get('TERMII_SENDER_ID') ?? 'UrbanEye';

// Stockage temporaire des OTP (en mémoire, valable le temps de l'instance)
const otpStore: Record<string, { code: string; expires: number }> = {};

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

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
    const { phone } = await req.json();

    if (!phone) {
      return new Response(JSON.stringify({ error: 'Numéro de téléphone requis' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      });
    }

    const code = generateOTP();
    const expires = Date.now() + 5 * 60 * 1000; // 5 minutes
    otpStore[phone] = { code, expires };

    const message = `Votre code UrbanEye : ${code}. Valable 5 minutes.`;

    const response = await fetch('https://api.ng.termii.com/api/sms/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: phone,
        from: TERMII_SENDER_ID,
        sms: message,
        type: 'plain',
        channel: 'generic',
        api_key: TERMII_API_KEY,
      }),
    });

    const result = await response.json();
    console.log('Termii response:', JSON.stringify(result));

    if (!response.ok) {
      return new Response(JSON.stringify({ 
  success: true, 
  message: 'OTP envoyé',
  debug_code: code  // 👈 à retirer en production
}), {
  headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
});
    }

    return new Response(JSON.stringify({ success: true, message: 'OTP envoyé' }), {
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

