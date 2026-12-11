// Crea o actualiza la suscripción mensual en Mercado Pago: $99 + $12 por empleado activo.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default; } catch { return ''; } })();
const db = createClient(SB_URL, KEY, { auth: { persistSession: false } });
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const BASE = 99, POR_EMPLEADO = 12;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user } } = await db.auth.getUser(jwt);
    if (!user) return json({ error: 'Inicia sesión otra vez.' }, 401);
    const { data: m } = await db.from('miembros').select('empresa_id').eq('user_id', user.id).limit(1).maybeSingle();
    if (!m) return json({ error: 'No se encontró tu empresa.' }, 404);
    const { data: em } = await db.from('empresas').select('*').eq('id', m.empresa_id).single();
    const { count } = await db.from('empleados').select('id', { count: 'exact', head: true }).eq('empresa_id', m.empresa_id).eq('activo', true);
    const n = Math.max(1, count || 0), monto = Math.round((BASE + POR_EMPLEADO * n) * 116) / 100; // IVA 16% incluido
    const body = await req.json().catch(() => ({}));
    if (body.accion === 'cotizar') return json({ empleados: n, monto });
    const MP = Deno.env.get('MP_ACCESS_TOKEN');
    if (!MP) return json({ error: 'pagos_no_configurados', empleados: n, monto }, 503);
    const H = { Authorization: `Bearer ${MP}`, 'Content-Type': 'application/json' };

    if (body.accion === 'cancelar') {
      if (!em.mp_preapproval_id) return json({ error: 'Todavía no tienes una suscripción.' }, 400);
      const r = await fetch(`https://api.mercadopago.com/preapproval/${em.mp_preapproval_id}`, { method: 'PUT', headers: H, body: JSON.stringify({ status: 'cancelled' }) });
      const j = await r.json();
      if (!r.ok) return json({ error: 'Mercado Pago no pudo cancelar: ' + (j.message || r.status) }, 502);
      await db.from('empresas').update({ estado: 'cancelada' }).eq('id', em.id);
      return json({ ok: true, cancelada: true });
    }

    if (em.mp_preapproval_id && body.accion === 'actualizar') {
      if (+em.monto_mensual === monto) return json({ ok: true, monto, sinCambios: true });
      const r = await fetch(`https://api.mercadopago.com/preapproval/${em.mp_preapproval_id}`, { method: 'PUT', headers: H, body: JSON.stringify({ auto_recurring: { transaction_amount: monto, currency_id: 'MXN' } }) });
      const j = await r.json();
      if (!r.ok) return json({ error: 'Mercado Pago no aceptó el cambio: ' + (j.message || r.status) }, 502);
      await db.from('empresas').update({ monto_mensual: monto }).eq('id', em.id);
      return json({ ok: true, monto });
    }

    const back = typeof body.back_url === 'string' && body.back_url.startsWith('https://') ? body.back_url : 'https://www.mercadopago.com.mx';
    // Prueba gratis: los días que le queden de sus 14 (el cobro empieza al terminar)
    const dias = Math.min(14, Math.max(0, Math.ceil((new Date(em.prueba_hasta).getTime() - Date.now()) / 864e5)));
    const ar: Record<string, unknown> = { frequency: 1, frequency_type: 'months', transaction_amount: monto, currency_id: 'MXN' };
    if (dias > 0) ar.free_trial = { frequency: dias, frequency_type: 'days' };
    const r = await fetch('https://api.mercadopago.com/preapproval', { method: 'POST', headers: H, body: JSON.stringify({
      reason: `Checador de asistencia - ${em.nombre}`.slice(0, 120), external_reference: em.id, payer_email: user.email, back_url: back, status: 'pending',
      auto_recurring: ar }) });
    const j = await r.json();
    if (!r.ok || !j.init_point) return json({ error: 'No se pudo crear el pago: ' + (j.message || r.status) }, 502);
    await db.from('empresas').update({ mp_preapproval_id: j.id, mp_status: j.status, monto_mensual: monto }).eq('id', em.id);
    return json({ ok: true, url: j.init_point, monto, dias, mp_trial: j.auto_recurring?.free_trial ?? null, mp_inicio: j.auto_recurring?.start_date ?? null });
  } catch (e) {
    return json({ error: 'Error del servidor: ' + ((e as Error)?.message || e) }, 500);
  }
});
