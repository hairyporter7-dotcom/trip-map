const V="trip-v1.0.53A",C="cos-v1",COS="./cos-index.js?v=b7a42e3d86",F=["./","./index.html","./manifest.webmanifest","./land.bin","./qr-c5749c2591.js","./av-549471b9fe.js","./manifest-en.webmanifest","./icon-192-v4.png","./icon-512-v4.png","./apple-touch-icon-v4.png"];
// 앱 파일은 저장해 둔 것을 바로 쓰고, 새 버전은 뒤에서 받아 둔다. 여행 자료(lib)는 늘 새로 확인한다.
const S=new Set(F.map(f=>new URL(f,self.location).pathname));
const cos=req=>caches.open(C).then(c=>c.match(req).then(m=>m||fetch(req).then(async r=>{if(r.ok){for(const k of await c.keys())await c.delete(k);await c.put(req,r.clone())}return r}).catch(()=>c.match(req,{ignoreSearch:true}))));
self.addEventListener("install",e=>e.waitUntil(Promise.all([caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:"reload"})))),cos(new Request(COS))]).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("trip-")&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.includes("/ocr/"))return;
if(u.pathname.endsWith("/cos-index.js"))return e.respondWith(cos(e.request));
if(u.pathname.includes("/cos/"))return e.respondWith(caches.open("fig-v1").then(c=>c.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}))));
const net=()=>fetch(e.request,{cache:"no-cache"}).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}));
if(!S.has(u.pathname))return e.respondWith(net());
const p=caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true}));
e.respondWith(p.then(m=>m||net()));if(e.request.mode==="navigate")e.waitUntil(p.then(m=>m&&net()))});
