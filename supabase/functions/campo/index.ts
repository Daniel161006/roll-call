// Checada desde el celular para trabajadores de campo.
// Se autentica con un enlace personal (token) que genera el administrador; aquí se valida todo del lado del servidor.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default; } catch { return ''; } })();
const db = createClient(SB_URL, KEY, { auth: { persistSession: false } });
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
async function sha(t: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
function distM(a: number, b: number, c: number, d: number) { const R = 6371000, r = Math.PI / 180; const x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
const TZ = 'America/Mexico_City';
const fechaMX = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(ms));
const addDia = (f: string, n: number) => { const [y, m, d] = f.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
// Horario de un día: el cambio guardado para esa fecha o, si no hay, el horario normal
function horarioDe(datos: any, f: string): { des?: boolean; in?: string; out?: string; cam?: boolean } {
  const t = datos?.turnos?.[f]; if (t) return t.des ? { des: true } : { in: t.in, out: t.out, cam: true };
  return datos?.hin ? { in: datos.hin, out: datos.hout } : {};
}
const esDesc = (x: unknown) => Array.isArray(x) && x.length === 128 && x.every((v) => typeof v === 'number' && isFinite(v) && Math.abs(v) < 2);
const minutosMX = (ms: number) => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms)).split(':').map(Number); return p[0] * 60 + p[1]; };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const body = await req.json();
    const tok = String(body.token || '');
    if (tok.length < 20) return json({ error: 'Enlace no válido. Pide uno nuevo a tu encargado.' }, 401);
    const th = await sha(tok);
    const { data: acc } = await db.from('accesos_campo').select('*').eq('token_hash', th).eq('activo', true).maybeSingle();
    if (!acc) return json({ error: 'Este enlace ya no es válido. Pide uno nuevo a tu encargado.' }, 401);
    const { data: emp } = await db.from('empleados').select('datos,activo').eq('empresa_id', acc.empresa_id).eq('id', acc.empleado_id).maybeSingle();
    if (!emp || !emp.activo) return json({ error: 'Tu usuario está dado de baja. Avisa a tu encargado.' }, 403);
    const { data: em } = await db.from('empresas').select('nombre,estado,prueba_hasta,config').eq('id', acc.empresa_id).single();
    const cfg = (em?.config || {}) as Record<string, any>;
    const campo = (emp.datos?.campo || {}) as Record<string, any>;
    const zonas = Array.isArray(cfg.zonas) ? cfg.zonas : [];
    const thr = +cfg.thr || 0.5;
    const { data: ult } = await db.from('registros').select('tipo,ts').eq('empresa_id', acc.empresa_id).eq('empleado_id', acc.empleado_id).eq('anulado', false).order('ts', { ascending: false }).limit(1).maybeSingle();

    const modo = String(campo.modo || 'libre');
    const tieneCara = Array.isArray(emp.datos.desc) && emp.datos.desc.length > 0;
    const puedeEnrolar = !!campo.enrolar || !tieneCara;

    if (body.accion === 'perfil') {
      await db.from('accesos_campo').update({ ultimo_uso: new Date().toISOString() }).eq('token_hash', th);
      const hoy = fechaMX(Date.now());
      const horario = Array.from({ length: 14 }, (_, i) => { const f = addDia(hoy, i); return { f, ...horarioDe(emp.datos, f) }; });
      const { data: pend } = await db.from('caras_pendientes').select('creado').eq('empresa_id', acc.empresa_id).eq('empleado_id', acc.empleado_id).maybeSingle();
      return json({ empleado: { nom: emp.datos.nom, desc: [...(emp.datos.desc || []), ...(emp.datos.recent || [])], foto: emp.datos.foto || null },
        empresa: { nombre: em?.nombre, logo: cfg.logo || null, c1: cfg.c1 || null }, modo, zonas, ultimo: ult, thr, horario,
        cara: tieneCara, enrolar: puedeEnrolar, pendiente: pend ? pend.creado : null, tol: +(cfg.tol ?? 10) });
    }

    // Registrar su cara desde el celular: queda pendiente hasta que el encargado la apruebe viendo la foto y la ubicación
    if (body.accion === 'enrolar') {
      if (!puedeEnrolar) return json({ error: 'Tu encargado no activó el registro de cara desde el celular.' }, 403);
      if (body.acepto !== true) return json({ error: 'Para registrar tu cara debes aceptar el aviso de privacidad.' }, 400);
      const descs = Array.isArray(body.descs) ? body.descs : [];
      if (descs.length < 3 || descs.length > 8 || !descs.every(esDesc)) return json({ error: 'No se pudo leer bien tu cara. Intenta otra vez con buena luz.' }, 400);
      const foto = typeof body.foto === 'string' && body.foto.startsWith('data:image/jpeg') && body.foto.length < 80000 ? body.foto : null;
      if (!foto) return json({ error: 'Falta la foto. Intenta otra vez.' }, 400);
      const lat = +body.lat, lng = +body.lng, prec = +body.precision || 0;
      if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return json({ error: 'No se recibió tu ubicación. Activa el GPS.' }, 400);
      const { error } = await db.from('caras_pendientes').upsert({ empresa_id: acc.empresa_id, empleado_id: acc.empleado_id, descs, foto, lat, lng, precision_m: prec, creado: new Date().toISOString(), consentimiento: { v: '1', ts: Date.now() } }, { onConflict: 'empresa_id,empleado_id' });
      if (error) return json({ error: 'No se pudo guardar: ' + error.message }, 500);
      return json({ ok: true });
    }

    if (body.accion === 'registrar') {
      const tipo = String(body.tipo);
      if (!['entrada', 'salida'].includes(tipo)) return json({ error: 'Tipo no válido' }, 400);
      if (modo === 'consulta') return json({ error: 'Tu enlace solo sirve para ver tu horario. Checa en la tablet de tu trabajo.' }, 403);
      if (!tieneCara) return json({ error: 'Primero registra tu cara y espera a que tu encargado la apruebe.' }, 403);
      const lat = +body.lat, lng = +body.lng, prec = +body.precision || 0;
      if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return json({ error: 'No se recibió tu ubicación. Activa el GPS.' }, 400);
      const vig = ['activa', 'cortesia'].includes(em?.estado) || (['prueba', 'pausada'].includes(em?.estado) && new Date(em!.prueba_hasta).getTime() + 7 * 864e5 > Date.now());
      if (!vig) return json({ error: 'La suscripción de la empresa está vencida. Avisa a tu encargado.' }, 402);
      if (!(+body.dist < thr)) return json({ error: 'No se confirmó tu cara. Intenta otra vez con buena luz.' }, 403);
      // Si el celular no tenía señal, se usa la hora real en que checó (máximo 72 h antes) y se marca para revisar
      let now = Date.now(), sinRed = false;
      if (body.offline && isFinite(+body.ts) && +body.ts <= now + 120000 && +body.ts >= now - 72 * 36e5) { now = +body.ts; sinRed = true; }
      const T = 18 * 36e5;
      const rec = ult && now - new Date(ult.ts).getTime() < T ? ult : null;
      let zona: string | null = null, zd: number | null = null;
      for (const z of zonas) { const d = distM(lat, lng, +z.lat, +z.lng); if (zd === null || d < zd) { zd = d; if (d <= (+z.radio || 150) + Math.min(prec, 100)) zona = String(z.nombre || 'Lugar de trabajo'); } }
      if (modo === 'zona' && !zona) return json({ error: `Estás fuera de tu lugar de trabajo${zd !== null ? ` (a ${Math.round(zd)} m)` : ''}. Acércate e intenta otra vez.` }, 403);
      const alerta: string[] = [];
      if (prec > 200) alerta.push('Ubicación poco precisa');
      if (tipo === 'salida' && !rec) alerta.push('Salida sin entrada');
      if (sinRed) alerta.push('Registrado sin internet');
      const id = crypto.randomUUID(), ts = new Date(now).toISOString(), fecha = fechaMX(now);
      let retardo = false;
      const hd = horarioDe(emp.datos, fecha);
      if (tipo === 'entrada' && hd.in) {
        const { count } = await db.from('registros').select('id', { count: 'exact', head: true }).eq('empresa_id', acc.empresa_id).eq('empleado_id', acc.empleado_id).eq('fecha', fecha).eq('tipo', 'entrada').eq('anulado', false);
        if (!count) { const [h, m] = String(hd.in).split(':').map(Number); retardo = minutosMX(now) > h * 60 + m + (+(cfg.tol ?? 10)); }
      }
      const orig = { ts: now, tipo, empId: acc.empleado_id, metodo: 'Campo (GPS)', creado: Date.now() };
      const sello = await sha(JSON.stringify([id, orig, 'campo']));
      const datos = { id, empId: acc.empleado_id, num: emp.datos.num || '', nom: emp.datos.nom, tipo, ts: now, fecha, metodo: 'Campo (GPS)',
        foto: typeof body.foto === 'string' && body.foto.startsWith('data:image/') && body.foto.length < 60000 ? body.foto : null,
        retardo, alerta: alerta.join(' · '), nota: zona ? `Lugar: ${zona}` : `Ubicación: ${lat.toFixed(5)}, ${lng.toFixed(5)} (±${Math.round(prec)} m)`,
        lat, lng, precision: prec, dist: +(+body.dist).toFixed(3), orig, h: sello, prev: 'campo', seq: 0, sync: true };
      // La revisión final (doble toque, entrada/salida repetida) y el guardado ocurren juntos en la base de datos
      const { data: res, error } = await db.rpc('registrar_atomico', { p_empresa: acc.empresa_id, p_empleado: acc.empleado_id, p_id: id, p_tipo: tipo, p_ts: ts, p_fecha: fecha, p_sello: sello, p_datos: datos, p_lat: lat, p_lng: lng, p_prec: prec });
      if (error) return json({ error: 'No se pudo guardar: ' + error.message }, 500);
      if (res !== 'ok') return json({ error: res }, 409);
      return json({ ok: true, tipo, ts: now, nombre: emp.datos.nom, retardo, zona });
    }
    return json({ error: 'Acción no válida' }, 400);
  } catch (e) {
    return json({ error: 'Error del servidor: ' + ((e as Error)?.message || e) }, 500);
  }
});
