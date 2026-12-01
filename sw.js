const V='hanzi-v19',D='hanzi-data',SHELL=['./','index.html','style.css','app.js','manifest.webmanifest','icons/icon-192.png','vendor/hanzi-writer.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!==D).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  const r=e.request;
  const u=new URL(r.url);
  if(r.method==='GET'&&(u.hostname==='cdn.jsdelivr.net'||u.hostname==='unpkg.com')){ // données de tracé & dictionnaire pinyin : cache d'abord, conservés hors ligne
    e.respondWith(caches.open(D).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}))));return}
  if(r.method!=='GET'||u.origin!==location.origin)return;
  const cn=/\/decks\/.+\.(csv|json)$/i.test(u.pathname)?D:V;
  e.respondWith(fetch(r,{cache:'no-cache'}).then(res=>{
    if(res.ok){const cp=res.clone();caches.open(cn).then(c=>c.put(r,cp));return res}
    return caches.open(cn).then(c=>c.match(r,{ignoreSearch:true})).then(m=>m||res);
  }).catch(()=>caches.open(cn).then(c=>c.match(r,{ignoreSearch:true})).then(m=>m||caches.match(r,{ignoreSearch:true}))));
});
