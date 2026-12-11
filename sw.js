// Guarda la app en el equipo para que abra y funcione aunque no haya internet.
const V='rolmo-v23';
const BASE=['./','index.html','app.html','campo.html','privacidad.html','terminos.html','i18n.js','errores.js','icono.svg','icono-192.png','icono-512.png','manifest.webmanifest','manifest-campo.webmanifest',
  'lib/face-api.js','lib/supabase.js',
  'modelos/tiny_face_detector_model-weights_manifest.json','modelos/tiny_face_detector_model.bin',
  'modelos/face_landmark_68_model-weights_manifest.json','modelos/face_landmark_68_model.bin',
  'modelos/face_recognition_model-weights_manifest.json','modelos/face_recognition_model.bin'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(BASE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return; // la nube (Supabase) y Mercado Pago van directo
  const pesado=/\/(lib|modelos)\//.test(u.pathname);
  if(pesado){e.respondWith(caches.match(r).then(c=>c||fetch(r).then(res=>{const cp=res.clone();caches.open(V).then(x=>x.put(r,cp));return res})));return}
  // Páginas: primero internet (para recibir mejoras), si no hay, la copia guardada
  e.respondWith(fetch(r,{cache:"no-cache"}).then(res=>{const cp=res.clone();caches.open(V).then(x=>x.put(r,cp));return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(c=>c||caches.match('app.html'))))});
