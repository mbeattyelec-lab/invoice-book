/* Keeps a copy of the app itself so it opens with no signal. Holds no invoices. */
const C='invoice-book-v21',FILES=['./','store.js','jspdf.js','archivo.woff2','manifest.webmanifest','sparkies4-180.png','sparkies4-192.png','sparkies4-512.png','cable-calculator/','cable-calculator/logo.png','max-zs/','limits/','eicr/','circuits/','bathroom/'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('invoice-book-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(u.pathname.includes('/cable-calculator')||u.pathname.includes('/max-zs')||u.pathname.includes('/limits')||u.pathname.includes('/eicr')||u.pathname.includes('/circuits')||u.pathname.includes('/bathroom')){e.respondWith(caches.open(C).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request)));return} /* its own page, not the invoice app */
 e.respondWith(caches.open(C).then(async c=>await c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})||fetch(e.request)))});
