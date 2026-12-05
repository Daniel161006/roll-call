/* Traducción español / inglés de las páginas públicas.
   Uso: I18N.start({ 'Texto en español': 'English text', ... }, botonOpcional)
   Traduce cada texto visible y los atributos placeholder/alt/title/aria-label/content
   cuyo texto (sin espacios a los lados) esté en el diccionario. */
(function(){
  const KEY='rolmo_idioma';
  const ATTRS=['placeholder','alt','title','aria-label'];
  let dict={},lang='es';const subs=[];
  function guardado(){try{return localStorage.getItem(KEY)}catch(e){return null}}
  function guardar(v){try{localStorage.setItem(KEY,v)}catch(e){}}
  function inicial(){
    const q=new URLSearchParams(location.search).get('lang');
    if(q==='en'||q==='es')return q;
    const g=guardado();if(g==='en'||g==='es')return g;
    return 'es'; // por omisión español (clientes en México)
  }
  function trad(s){const k=s.trim();if(!k)return s;const en=dict[k];if(!en)return s;
    const a=s.match(/^\s*/)[0],b=s.match(/\s*$/)[0];return a+en+b}
  function aplicar(){
    document.documentElement.lang=lang==='en'?'en':'es';
    const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode(n){
      const p=n.parentNode&&n.parentNode.nodeName;return p==='SCRIPT'||p==='STYLE'?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}});
    let n;while((n=w.nextNode())){
      if(n.__es===undefined){if(!dict[n.nodeValue.trim()])continue;n.__es=n.nodeValue}
      n.nodeValue=lang==='en'?trad(n.__es):n.__es}
    document.querySelectorAll('['+ATTRS.join('],[')+'],meta[name=description]').forEach(el=>{
      el.__es=el.__es||{};for(const a of ATTRS.concat(el.tagName==='META'?['content']:[])){
        if(!el.hasAttribute(a))continue;if(el.__es[a]===undefined)el.__es[a]=el.getAttribute(a);
        el.setAttribute(a,lang==='en'?trad(el.__es[a]):el.__es[a])}});
    if(document.__esTitle===undefined)document.__esTitle=document.title;
    document.title=lang==='en'?trad(document.__esTitle):document.__esTitle;
    document.querySelectorAll('.btnIdioma').forEach(b=>{b.textContent=lang==='en'?'ES':'EN';
      b.setAttribute('aria-label',lang==='en'?'Ver en español':'View in English');b.title=b.getAttribute('aria-label')});
    subs.forEach(f=>{try{f(lang)}catch(e){console.error(e)}});
  }
  window.I18N={
    start(d){dict=d||{};lang=inicial();
      document.querySelectorAll('.btnIdioma').forEach(b=>b.onclick=()=>{lang=lang==='en'?'es':'en';guardar(lang);aplicar()});
      aplicar()},
    get lang(){return lang},
    /* t('español','english') devuelve el texto en el idioma actual */
    t(es,en){return lang==='en'&&en!==undefined?en:es},
    onChange(f){subs.push(f)}
  };
})();
