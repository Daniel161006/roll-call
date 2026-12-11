// Rolmo: guarda los errores de la página en este equipo y permite mandarlos a soporte por WhatsApp.
(function(){
  var KEY='rolmo_errores',WA='523141640508',MAX=20,vistos={},n=0;
  function leer(){try{return JSON.parse(localStorage.getItem(KEY))||[]}catch(e){return[]}}
  function guardar(l){try{localStorage.setItem(KEY,JSON.stringify(l.slice(-MAX)))}catch(e){}}
  function ignorar(m,src){m=String(m||'');return !m||/ResizeObserver loop|Script error\.?$|chrome-extension:|moz-extension:/.test(m+' '+(src||''))}
  function anotar(msg,det,src){if(ignorar(msg,src))return;var k=String(msg).slice(0,200);if(vistos[k]||n>=15)return;vistos[k]=1;n++;
    var l=leer();l.push({t:new Date().toISOString(),p:location.pathname.split('/').pop()||'index.html',m:String(msg).slice(0,300),d:String(det||'').slice(0,600)});guardar(l);subir(l[l.length-1]);
    try{window.dispatchEvent(new CustomEvent('rolmo-error',{detail:k}))}catch(e){}}
  var SB='https://czldxhrtwtyoexavgdgm.supabase.co/rest/v1/errores',PK='sb_publishable_sjYFPcAT1MtbJic8QUeCvA_yANMJzeI';
  function subir(x){try{if(!navigator.onLine)return;var emp=window.__rolmoEmp;if(!emp){try{emp=(JSON.parse(localStorage.getItem('ck_emp'))||{}).id}catch(e){}}
    fetch(SB,{method:'POST',keepalive:true,headers:{apikey:PK,Authorization:'Bearer '+PK,'Content-Type':'application/json',Prefer:'return=minimal'},
      body:JSON.stringify({empresa_id:/^[0-9a-f-]{36}$/.test(emp||'')?emp:null,pagina:x.p.slice(0,100),mensaje:x.m.slice(0,400),detalle:x.d.slice(0,800),equipo:equipo().slice(0,200)})}).catch(function(){})}catch(e){}}
  window.addEventListener('error',function(e){anotar(e.message,(e.filename||'')+':'+(e.lineno||'')+' '+(e.error&&e.error.stack||''),e.filename)});
  window.addEventListener('unhandledrejection',function(e){var r=e.reason;anotar(r&&r.message||r,r&&r.stack||'')});
  function equipo(){var u=navigator.userAgent,os=/iPhone|iPad/.test(u)?'iPhone/iPad':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':'Otro',
    nav=/Edg\//.test(u)?'Edge':/CriOS|Chrome\//.test(u)?'Chrome':/Firefox|FxiOS/.test(u)?'Firefox':/Safari/.test(u)?'Safari':'Otro';return os+' · '+nav+' · pantalla '+screen.width+'×'+screen.height}
  window.Rolmo=window.Rolmo||{};
  window.Rolmo.errores=leer;
  window.Rolmo.reportar=function(extra){var l=leer().slice(-5),t='Hola, quiero reportar un problema en Rolmo.\n'+(extra?extra+'\n':'')+'\n¿Qué pasó?: \n\nEquipo: '+equipo()+'\nPágina: '+(location.pathname.split('/').pop()||'index.html')+'\nFecha: '+new Date().toLocaleString('es-MX');
    if(l.length)t+='\n\nErrores registrados:\n'+l.map(function(x){return '- '+new Date(x.t).toLocaleString('es-MX')+' ('+x.p+'): '+x.m}).join('\n');
    window.open('https://wa.me/'+WA+'?text='+encodeURIComponent(t),'_blank')};
})();
