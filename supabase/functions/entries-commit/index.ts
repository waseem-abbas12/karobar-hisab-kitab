// Supabase Edge Function: entries-commit
// Validates user permissions and delegates atomic mutation to commit_ledger_entry RPC.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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
    const { data, error } = await supabase.rpc('commit_ledger_entry', {
      p_org_id: body.org_id,
      p_business_id: body.business_id,
      p_party_id: body.party_id ?? null,
      p_schedule_id: body.schedule_id ?? null,
      p_created_by: authData.user.id,
      p_entry_type: body.entry_type,
      p_amount: Number(body.amount ?? 0),
      p_profit_impact: Number(body.profit_impact ?? 0),
      p_payment_method: body.payment_method ?? 'cash',
      p_reason_note: body.reason_note ?? null,
      p_source_type: body.source_type ?? 'manual',
      p_receipt_image_url: body.receipt_image_url ?? null,
      p_custom_fields: body.custom_fields ?? {},
      p_items: body.items ?? [],
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }

    return new Response(JSON.stringify({ ok: true, result: data }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), { status: 500 });
  }
});
