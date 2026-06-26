const FEDAPAY_SECRET_KEY = Deno.env.get('FEDAPAY_SECRET_KEY')!;

const PLANS = {
  monthly: { amount: 10000, description: 'UrbanEye Premium — Mensuel' },
  yearly:  { amount: 100000, description: 'UrbanEye Premium — Annuel' },
};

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
    const { plan, userId, email, fullName } = await req.json();

    console.log('Requête reçue:', { plan, userId, email });
    console.log('Clé Fedapay présente:', !!FEDAPAY_SECRET_KEY);

    if (!plan || !userId || !email) {
      return new Response(JSON.stringify({ error: 'Paramètres manquants' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const planData = PLANS[plan as 'monthly' | 'yearly'] ?? PLANS.monthly;

    const body = {
      description: planData.description,
      amount: planData.amount,
      currency: { iso: 'XOF' },
      callback_url: 'https://urbaneye.app/payment-success',
      customer: {
        email,
        firstname: fullName?.split(' ')[0] ?? 'Client',
        lastname: fullName?.split(' ').slice(1).join(' ') ?? 'UrbanEye',
      },
    };

    console.log('Body envoyé à Fedapay:', JSON.stringify(body));

    const response = await fetch('https://sandbox-api.fedapay.com/v1/transactions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FEDAPAY_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const transaction = await response.json();
    console.log('Réponse Fedapay status:', response.status);
    console.log('Réponse Fedapay body:', JSON.stringify(transaction));

    if (!response.ok) {
      return new Response(JSON.stringify({ 
        error: transaction.message ?? JSON.stringify(transaction) 
      }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      });
    }

    const transactionId = transaction.v1_transaction?.id ?? transaction.transaction?.id ?? transaction.id;
    console.log('Transaction ID:', transactionId);

    const tokenResponse = await fetch(
      `https://sandbox-api.fedapay.com/v1/transactions/${transactionId}/token`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${FEDAPAY_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const tokenData = await tokenResponse.json();
    console.log('Token response:', JSON.stringify(tokenData));

    if (!tokenResponse.ok) {
      return new Response(JSON.stringify({ 
        error: tokenData.message ?? 'Impossible de générer le lien' 
      }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      });
    }

    const paymentUrl = tokenData.url ?? tokenData.payment_url ?? tokenData.token;

    return new Response(JSON.stringify({
      url: paymentUrl,
      transactionId,
    }), {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue';
    console.error('Erreur catch:', message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }
});