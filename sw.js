const V="trip-v1.0.47A",F=["./","./index.html","./costumes.js","./manifest.webmanifest","./manifest-en.webmanifest","./splash.mp4","./icon-192-v4.png","./icon-512-v4.png","./apple-touch-icon-v4.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("trip-")&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.includes("/ocr/"))return;
if(u.pathname.endsWith("/splash.mp4")){if(!e.request.headers.has("range"))e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request)));return}
e.respondWith(fetch(e.request,{cache:"no-cache"}).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
