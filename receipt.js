// 영수증 인식: 사진은 폰 안에서만 처리한다 (PP-OCRv5 + onnxruntime-web)
(()=>{const DIR="ocr/",CACHE="ocr-v1";let ready=null;
const get=async(f,say)=>{const url=new URL(DIR+f,location.href).href;let c=null;try{c=await caches.open(CACHE)}catch(_){}let r=c&&await c.match(url);if(!r){r=await fetch(url);if(!r.ok)throw Error(f);if(c)try{await c.put(url,r.clone())}catch(_){}}return r.arrayBuffer()};
async function load(say){if(!window.ort)await new Promise((ok,no)=>{const s=document.createElement("script");s.src=DIR+"ort.wasm.min.js";s.onload=ok;s.onerror=no;document.head.append(s)});
ort.env.wasm.numThreads=1;const files=["ort-wasm-simd-threaded.wasm","det.ort","rec.onnx","ko.onnx","dict.txt","ko.txt"],buf=[];
for(let i=0;i<files.length;i++){say("인식 도구 받는 중 "+(i+1)+"/"+files.length+" (처음 한 번, 약 46MB)");buf.push(await get(files[i]))}
ort.env.wasm.wasmBinary=buf[0];ort.env.wasm.wasmPaths=new URL(DIR,location.href).href;
const make=b=>ort.InferenceSession.create(new Uint8Array(b),{executionProviders:["wasm"]}),lines=b=>{const a=new TextDecoder().decode(b).split("\n").map(x=>x.replace(/\r$/,""));if(a[a.length-1]==="")a.pop();return["",...a," "]};
return{det:await make(buf[1]),rec:await make(buf[2]),ko:await make(buf[3]),dict:new TextDecoder().decode(buf[4]).split("\n"),kod:lines(buf[5])}}
const canvas=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};
function tensor(c,mean,std){const{width:w,height:h}=c,p=c.getContext("2d",{willReadFrequently:true}).getImageData(0,0,w,h).data,d=new Float32Array(3*w*h);for(let k=0;k<3;k++)for(let i=0,n=w*h;i<n;i++)d[k*n+i]=(p[i*4+2-k]/255-mean[k])/std[k];return new ort.Tensor("float32",d,[1,3,h,w])}
async function boxes(m,img){const s=Math.min(1,1280/Math.max(img.width,img.height)),w=Math.max(32,Math.round(img.width*s/32)*32),h=Math.max(32,Math.round(img.height*s/32)*32),c=canvas(w,h);c.getContext("2d").drawImage(img,0,0,w,h);
const out=(await m.det.run({[m.det.inputNames[0]]:tensor(c,[.485,.456,.406],[.229,.224,.225])}))[m.det.outputNames[0]].data,seen=new Uint8Array(w*h),st=new Int32Array(w*h),res=[];
for(let i=0;i<w*h;i++){if(seen[i]||out[i]<.3)continue;let top=0,x0=w,y0=h,x1=0,y1=0,n=0,sum=0;st[top++]=i;seen[i]=1;while(top){const q=st[--top],x=q%w,y=q/w|0;n++;sum+=out[q];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(const r of[x>0?q-1:-1,x<w-1?q+1:-1,q-w,q+w])if(r>=0&&r<w*h&&!seen[r]&&out[r]>=.3){seen[r]=1;st[top++]=r}}
const bw=x1-x0+1,bh=y1-y0+1;if(bh<5||bw<5||sum/n<.6)continue;const e=bw*bh*1.6/(2*(bw+bh)),fx=img.width/w,fy=img.height/h,X=Math.max(0,(x0-e)*fx),Y=Math.max(0,(y0-e)*fy);res.push({x:X,y:Y,w:Math.min(img.width,(x1+1+e)*fx)-X,h:Math.min(img.height,(y1+1+e)*fy)-Y})}
return res.sort((a,b)=>a.y-b.y).slice(0,140)}
async function read(sess,dict,t){const o=(await sess.run({[sess.inputNames[0]]:t}))[sess.outputNames[0]],[,T,C]=o.dims,d=o.data;let s="",last=0,sum=0,n=0;for(let i=0;i<T;i++){let k=0,v=d[i*C];for(let j=1;j<C;j++)if(d[i*C+j]>v){v=d[i*C+j];k=j}if(k&&k!==last){s+=dict[k]||"";sum+=v;n++}last=k}return{s:s.trim(),p:n?sum/n:0}}
async function ocr(img,say){ready=ready||load(say).catch(e=>{ready=null;throw e});const m=await ready;say("글자 찾는 중…");const bs=await boxes(m,img),out=[];
for(let i=0;i<bs.length;i++){const b=bs[i];if(i%5===0){say("읽는 중 "+(i+1)+"/"+bs.length);await new Promise(r=>setTimeout(r))}const w=Math.min(1600,Math.max(16,Math.ceil(48*b.w/b.h))),W=Math.max(320,Math.ceil(w/32)*32),c=canvas(W,48),x=c.getContext("2d");x.fillStyle="rgb(128,128,128)";x.fillRect(0,0,W,48);x.drawImage(img,b.x,b.y,b.w,b.h,0,0,w,48);const t=tensor(c,[.5,.5,.5],[.5,.5,.5]),a=await read(m.rec,m.dict,t),k=await read(m.ko,m.kod,t),r=/[가-힣]/.test(k.s)&&k.p>a.p-.12?k:a;if(r.s&&r.p>.5)out.push({...b,text:r.s})}
const rows=[];out.sort((a,b)=>a.y+a.h/2-b.y-b.h/2).forEach(o=>{const c=o.y+o.h/2,r=rows[rows.length-1];if(r&&Math.abs(c-r.c)<o.h*.5){r.a.push(o);r.c=(r.c*(r.a.length-1)+c)/r.a.length}else rows.push({c,a:[o]})});
return rows.map(r=>r.a.sort((a,b)=>a.x-b.x).map(o=>o.text).join(" "))}
// 읽은 줄에서 날짜·가게·금액·통화·분류를 고른다
function parse(rows,code){const all=rows.join("\n"),nums=s=>(s.replace(/(\d)\s*[,，]\s*(\d{3})(?!\d)/g,"$1$2").match(/(?<![\d.:\/-])\d{1,7}(\.\d{1,2})?(?![\d.:\/%-])/g)||[]).map(Number).filter(n=>n>0&&n<1e7);
const currency=/[ぁ-ヿ]|円|消費税|合計/.test(all)?"JPY":/[가-힣]/.test(all)?"KRW":/元|支付|实付|微信|合计|商户/.test(all)?"CNY":/¥|￥/.test(all)?(code||"CNY"):/₩/.test(all)?"KRW":(code||"KRW");
const KEY=[/(합\s*계|총\s*(결제|합계)?\s*금?\s*액|결제\s*(금\s*액|요청)|받을\s*금액|お?会計|合\s*計|合计|实付|应付|支付金额|total)/i,/(승인\s*금액|판매\s*금액|計|金额|금\s*액)/],SKIP=/(小\s*計|소\s*계|小计|subtotal|부가세|과\s*세|면\s*세|消費税|内税|외税|税|거스름|받은\s*(돈|금)|お預|預り|お釣|釣り|找零|할인|割引|优惠|수량|点数)/i;
let amount=0;for(const k of KEY){for(let i=0;i<rows.length&&!amount;i++){const r=rows[i];if(!k.test(r)||SKIP.test(r))continue;const v=nums(r);const nx=v.length?v:nums(rows[i+1]||"");if(nx.length)amount=Math.max(...nx)}if(amount)break}
if(!amount){const c=[];rows.forEach(r=>{if(SKIP.test(r))return;const m=r.replace(/[,，]/g,"").match(/(?:[¥￥₩]\s*-?|^\s*-)(\d+(\.\d{1,2})?)|(\d+(\.\d{1,2})?)\s*(?:円|원|元)/g);if(m)m.forEach(x=>c.push(+x.replace(/[^\d.]/g,"")));else if(/\d[,，]\d{3}/.test(r))c.push(...nums(r).filter(n=>n>=100))});if(c.length)amount=Math.max(...c)}
const d=all.match(/(20\d\d)\s*[-.\/年년]\s*(\d{1,2})\s*[-.\/月월]\s*(\d{1,2})/),date=d?d[1]+"-"+d[2].padStart(2,"0")+"-"+d[3].padStart(2,"0"):"";
const store=(rows.find(r=>/[A-Za-z가-힣ぁ-ヿ一-鿿]{2}/.test(r)&&!/^\s*[<〈‹]|Services|Payments|账单详情|支付成功|交易成功/i.test(r)&&!/(영\s*수\s*증|領\s*収|レシート|小票|账单|20\d\d|TEL|전화|電話|사업자|대표|주소)/i.test(r))||"").slice(0,30);
const cat=[["교통",/택시|タクシー|滴滴|出行|버스|バス|KTX|지하철|地铁|駅|船|ターミナル|주유|항공/i],["숙박",/호텔|ホテル|酒店|宾馆|旅館|모텔|펜션|게스트/i],["입장·체험",/입장|入場|门票|온천|温泉|体験|체험|박물관|公园/],["식비",/식당|국밥|갈비|카페|커피|치킨|ラーメン|食堂|寿司|居酒屋|カフェ|珈琲|餐|饭|面|咖啡|奶茶|焼肉|うどん|そば|음식|주점|맥주|ビール/]].find(([,re])=>re.test(all));
return{date,store,amount,currency,cat:cat?cat[0]:"쇼핑·기타"}}
window.Receipt={async scan(file,code,say){const img=await createImageBitmap(file,{imageOrientation:"from-image"}),rows=await ocr(img,say);return{rows,...parse(rows,code)}},parse}})();
