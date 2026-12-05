# Rolmo · Checador de asistencia (versión en internet)

- `index.html` — página de venta con registro y prueba gratis de 14 días.
- `app.html` — el checador (tablet o computadora en la entrada) y la administración.
- `campo.html` — checada desde el celular con cara + GPS para trabajadores de campo.
- `privacidad.html` — aviso de privacidad (completar responsable, domicilio y correo).
- `lib/`, `modelos/` — reconocimiento facial y conexión a la nube (se guardan en el equipo para funcionar sin internet).
- `supabase/functions/` — copia del código de las funciones del servidor (ya publicadas).

Base de datos: proyecto Supabase `checador-saas` (organización Solarbay).
Precio: $99 + $12 por empleado activo al mes. Prueba: 14 días + 7 de gracia.

## Pendientes para salir a vender
1. Publicar esta carpeta en GitHub Pages (u otro hosting con https).
2. Supabase → Authentication → URL Configuration: poner la dirección de la página como Site URL y agregar `.../app.html` en Redirect URLs.
3. Supabase → Authentication → Emails: configurar un servicio de correo propio (SMTP), porque el correo incluido manda muy pocos mensajes por hora. O desactivar «Confirm email» para que entren sin confirmar.
4. Mercado Pago: crear la cuenta de vendedor, copiar el Access Token de producción y guardarlo en Supabase como secreto `MP_ACCESS_TOKEN`. En Mercado Pago → Webhooks, poner la URL `https://czldxhrtwtyoexavgdgm.supabase.co/functions/v1/mp-webhook` con el evento de suscripciones (preapproval).
5. Aviso de privacidad y WhatsApp: listos.
6. Pasar Supabase a plan Pro (USD 25/mes) cuando haya clientes reales (el gratis se pausa tras 7 días sin uso).
