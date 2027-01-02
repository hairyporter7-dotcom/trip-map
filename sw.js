const V="trip-v1.0.75A",ST="static-v1";
// 화면(index.html)은 버전마다 한 벌만 저장한다. 그림·지도 파일은 이름에 내용 표시가 있어 한 번 받으면 계속 쓴다.
const own=u=>u.origin===location.origin,fixed=u=>/\/(av|cos)\/|\/(land|qr|heic|pdf)[0-9]?-[0-9a-f]+\.|-v[0-9]+\.png$/.test(u.pathname),page=u=>/\/(index\.html)?$/.test(u.pathname);
const keep=async(name,req)=>{const c=await caches.open(name),m=await c.match(req);if(m)return m;const r=await fetch(req);if(r.ok)await c.put(req,r.clone());return r};
// 되는 폰에서는 이 코드를 깨우지 않고 저장본을 곧바로 연다
self.addEventListener("install",e=>{try{e.addRoutes&&e.addRoutes([{condition:{requestMode:"navigate",urlPattern:new URLPattern({pathname:new URL("./",self.location).pathname,baseURL:self.location.href})},source:{cacheName:V}}]).catch(()=>{})}catch(_){}
e.waitUntil((async()=>{const c=await caches.open(V),r=await fetch("./",{cache:"no-cache"});if(!r.ok)throw new Error("page");await c.put("./",r);
await Promise.all(["./manifest.webmanifest","./manifest-en.webmanifest"].map(f=>c.add(new Request(f,{cache:"no-cache"})).catch(()=>{})));await self.skipWaiting()})())});
self.addEventListener("activate",e=>e.waitUntil((async()=>{for(const k of await caches.keys())if((k.startsWith("trip-")&&k!==V)||k==="cos-v1"||k==="fig-v1"||k==="lib-v1")await caches.delete(k);await self.clients.claim()})()));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||!own(u)||u.pathname.includes("/ocr/")||u.pathname.includes("/lib/"))return;
if(e.request.mode==="navigate"&&page(u))return e.respondWith(caches.open(V).then(c=>c.match("./")).then(m=>m||fetch(e.request)));
if(fixed(u))return e.respondWith(keep(ST,e.request));
if(u.pathname.endsWith(".webmanifest"))return e.respondWith(keep(V,e.request));
e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open("etc-v1").then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
