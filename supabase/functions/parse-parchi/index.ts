// Supabase Edge Function: parse-parchi
// Calls Gemini Vision API (gemini-4-hydrogen) via REST/SDK on the server side only.
// Never mutates ledger or stock until human confirms in the app.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SYSTEM_PROMPT = `You are a strict accounting and inventory OCR extractor for multi-business operations (Chakki, Godam, Merch/Market Ledger, Dukaan, or custom businesses).
Read the attached image (parchi, receipt, khata slip, or stock/counter photo).
Return ONLY valid JSON matching this exact structure (no markdown fences, no extra prose):
{
  "suggested_business_code": "chakki | godam | merch | dukaan | custom | null",
  "suggested_entry_type": "sale | purchase | expense | khata_receive | khata_give | stock_in | stock_out | adjustment",
  "party_name": "string or null",
  "amount": 0,
  "payment_method": "cash | bank | wallet | udhaar | none",
  "items": [
    { "name": "string", "qty": 0, "unit": "kg", "rate": 0, "amount": 0 }
  ],
  "reason_note": "string summarizing who, what, how, why",
  "confidence": 0.0
}
If a field is unreadable, set it to null or 0 and lower confidence.`;

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: authData, error: authErr } = await supabase.auth.getUser();
    if (authErr || !authData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }

    const body = await req.json();
    const imageBase64 = String(body.imageBase64 ?? '').replace(/^data:image\/\w+;base64,/, '');
    const mimeType = String(body.mimeType ?? 'image/jpeg');
    if (!imageBase64 || imageBase64.length > 6_000_000) {
      return new Response(JSON.stringify({ error: 'Invalid or oversized image' }), { status: 400 });
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    const model = Deno.env.get('GEMINI_VISION_MODEL') || 'gemini-4-hydrogen';
    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), { status: 500 });
    }

    const resp = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        model,
        system_instruction: SYSTEM_PROMPT,
        input: [
          {
            type: 'text',
            text: `Language context: ${body.language ?? 'rom_ur'}. Business hint: ${body.businessCode ?? 'unknown'}. Extract parchi JSON.`,
          },
          { type: 'image', data: imageBase64, mime_type: mimeType },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return new Response(JSON.stringify({ error: 'Gemini API error', details: errText }), { status: 502 });
    }

    const interaction = await resp.json();
    const outputs = interaction?.outputs ?? interaction?.steps ?? [];
    const textChunk = JSON.stringify(outputs);
    const jsonMatch = interaction?.output_text ?? textChunk;
    const parsed = typeof jsonMatch === 'string' ? JSON.parse(jsonMatch) : jsonMatch;

    return new Response(JSON.stringify({ parsed, requires_confirmation: true }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), { status: 500 });
  }
});
