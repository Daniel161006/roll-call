// Recibe avisos de Mercado Pago. No confía en el aviso: consulta el estado real de la suscripción en Mercado Pago.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default; } catch { return ''; } })();
const db = createClient(SB_URL, KEY, { auth: { persistSession: false } });
const MAPA: Record<string, string> = { authorized: 'activa', paused: 'pausada', cancelled: 'cancelada' };

Deno.serve(async (req) => {
  try {
    const MP = Deno.env.get('MP_ACCESS_TOKEN');
    if (!MP) return new Response('sin configurar', { status: 200 });
    const url = new URL(req.url);
    let body: any = {};
    try { body = await req.json(); } catch { /* algunos avisos vienen sin cuerpo */ }
    const tipo = body.type || body.topic || url.searchParams.get('type') || url.searchParams.get('topic') || '';
    const id = body?.data?.id || url.searchParams.get('data.id') || url.searchParams.get('id');
    if (!id || !String(tipo).includes('preapproval')) return new Response('ignorado', { status: 200 });
    const r = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(String(id))}`, { headers: { Authorization: `Bearer ${MP}` } });
    if (!r.ok) return new Response('no encontrado', { status: 200 });
    const p = await r.json();
    const empresa = p.external_reference;
    if (!empresa) return new Response('sin referencia', { status: 200 });
    const upd: Record<string, unknown> = { mp_status: p.status, mp_preapproval_id: p.id };
    if (MAPA[p.status]) upd.estado = MAPA[p.status];
    if (p.auto_recurring?.transaction_amount) upd.monto_mensual = p.auto_recurring.transaction_amount;
    // Las cuentas de cortesía (pruebas del dueño de Rolmo) no cambian por avisos de pago
    await db.from('empresas').update(upd).eq('id', empresa).neq('estado', 'cortesia');
    return new Response('ok', { status: 200 });
  } catch (_e) {
    return new Response('error', { status: 200 });
  }
});
