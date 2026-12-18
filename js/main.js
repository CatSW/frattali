// Punto di ingresso: inserisce la guida (frammento HTML) e poi carica l'applicazione.
const mount=document.getElementById('guida-mount');
if(mount){
  const r=await fetch(new URL('../fragments/guida.html',import.meta.url));
  if(!r.ok)throw new Error('guida: '+r.status);
  mount.outerHTML=await r.text();
}
await import('./app.js');
