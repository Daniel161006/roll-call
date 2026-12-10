// Rolmo: guarda los errores de la página en este equipo y permite mandarlos a soporte por WhatsApp.
(function(){
  var KEY='rolmo_errores',WA='523141640508',MAX=20,vistos={},n=0;
  function leer(){try{return JSON.parse(localStorage.getItem(KEY))||[]}catch(e){return[]}}
  function guardar(l){try{localStorage.setItem(KEY,JSON.stringify(l.slice(-MAX)))}catch(e){}}
  function ignorar(m,src){m=String(m||'');return !m||/ResizeObserver loop|Script error\.?$|chrome-extension:|moz-extension:/.test(m+' '+(src||''))}
  function anotar(msg,det,src){if(ignorar(msg,src))return;var k=String(msg).slice(0,200);if(vistos[k]||n>=15)return;vistos[k]=1;n++;
    var l=leer();l.push({t:new Date().toISOString(),p:location.pathname.split('/').pop()||'index.html',m:String(msg).slice(0,300),d:String(det||'').slice(0,600)});guardar(l);
    try{window.dispatchEvent(new CustomEvent('rolmo-error',{detail:k}))}catch(e){}}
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
