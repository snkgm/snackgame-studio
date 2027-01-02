// @ts-nocheck
const E=k=>Deno.env.get(k)||"";
const SB=E("SUPABASE_URL"),SK=E("SUPABASE_SERVICE_ROLE_KEY")||JSON.parse(E("SUPABASE_SECRET_KEYS")||"{}").default||"",AK=E("SUPABASE_ANON_KEY"),CID="OC-AaK841uuhirf",SEC=()=>E("CANVA_CLIENT_SECRET").trim();
const API="https://api.canva.com/rest/v1/",SELF="https://rppsssqdcgrhbjcivsal.supabase.co/functions/v1/canva",APP="https://snkgm.github.io/snackgame-studio/",ORIGIN="https://snkgm.github.io";
const CORS={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization,apikey,content-type","Access-Control-Allow-Methods":"POST,GET,OPTIONS","Vary":"Origin"};
const FM={"post-4x5":[1080,1350],"post-3x4":[1080,1440],"post-1x1":[1080,1080],"story-9x16":[1080,1920]};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...CORS,"Content-Type":"application/json"}});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
class Err extends Error{constructor(m,s=400){super(m);this.s=s}}
const SH={apikey:SK,Authorization:"Bearer "+SK,"Content-Type":"application/json"};
async function rest(p,o={}){const r=await fetch(SB+"/rest/v1/"+p,{...o,headers:{...SH,Prefer:"return=representation"}});if(!r.ok)throw new Error("Base de datos "+r.status+": "+(await r.text()).slice(0,200));return r.status===204?null:r.json()}
const row=async()=>(await rest("canva_auth?id=eq.1"))[0];
const put=(p,q="")=>rest("canva_auth?id=eq.1"+q,{method:"PATCH",body:JSON.stringify(p)});
const b64=u=>btoa(String.fromCharCode(...u)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const rnd=n=>b64(crypto.getRandomValues(new Uint8Array(n)));
const sha=async b=>new Uint8Array(await crypto.subtle.digest("SHA-256",b));
async function grant(p){
  if(!SEC())throw new Err("Falta la clave secreta de Canva en Supabase",503);
  const r=await fetch(API+"oauth/token",{method:"POST",headers:{Authorization:"Basic "+btoa(CID+":"+SEC()),"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(p)});
  const j=await r.json().catch(()=>({}));
  if(!r.ok||!j.access_token){const e=new Err("Canva no autorizó la conexión ("+(j.error||j.code||r.status)+")",502);e.dead=r.status<500&&p.grant_type==="refresh_token"&&/invalid_grant/.test(j.error||j.code||"");throw e}
  await put({access_token:j.access_token,refresh_token:j.refresh_token,expires_at:new Date(Date.now()+(j.expires_in||14400)*1e3).toISOString(),lock_until:new Date().toISOString(),last_error:null});
  return j.access_token;
}
async function token(){
  for(let i=0;i<20;i++){
    const a=await row();if(!a?.refresh_token)throw new Err("Canva no está conectado",409);
    if(a.access_token&&new Date(a.expires_at)-Date.now()>3e5)return a.access_token;
    const now=new Date().toISOString(),got=await put({lock_until:new Date(Date.now()+3e4).toISOString()},"&lock_until=lte."+encodeURIComponent(now));
    if(got?.length)try{return await grant({grant_type:"refresh_token",refresh_token:got[0].refresh_token})}catch(e){await put(e.dead?{access_token:null,refresh_token:null,last_error:"Vuelve a conectar Canva"}:{lock_until:now});throw e}
    await sleep(1500);
  }
  throw new Err("Canva está ocupado, prueba en un minuto",503);
}
async function cv(path,o={}){
  const t=await token(),r=await fetch(API+path,{...o,headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"}}),j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Err(r.status===404?"No se encontró ese diseño en tu cuenta de Canva":r.status===403?"Tu cuenta de Canva no tiene acceso a ese diseño":r.status===429?"Demasiadas peticiones a Canva: espera un minuto":"Canva: "+(j.message||r.status),r.status===429?429:502);
  return j;
}
const okHost=h=>h==="canva.com"||h==="canva.link"||h.endsWith(".canva.com");
async function designId(url){
  let u;try{u=new URL(url)}catch{throw new Err("Enlace no válido")}
  for(let i=0;i<5;i++){
    if(u.protocol!=="https:"||!okHost(u.hostname))throw new Err("Ese enlace no es de Canva");
    const m=/\/design\/(D[\w-]{10})(\/|$)/.exec(u.pathname);if(m)return m[1];
    const r=await fetch(u,{redirect:"manual"}),l=r.headers.get("location");await r.body?.cancel();if(!l)break;u=new URL(l,u);
  }
  throw new Err("No reconozco ese enlace. Copia el de la barra del navegador con el diseño abierto (canva.com/design/…)");
}
const DID=/^D[\w-]{10}$/;
async function info(id){
  const d=(await cv("designs/"+id)).design,pages=[];
  for(let off=1;off<=500;off+=100){const it=(await cv(`designs/${id}/pages?offset=${off}&limit=100`)).items||[];pages.push(...it);if(it.length<100)break}
  return {design:id,title:d.title||"",updated_at:d.updated_at,pages:pages.map((p,i)=>({id:p.id||"",page:p.page_number||p.index||i+1,w:p.dimensions?.width||0,h:p.dimensions?.height||0,thumb:p.thumbnail?.url||""}))};
}
async function exportPages(id,pages,width){
  let j=(await cv("exports",{method:"POST",body:JSON.stringify({design_id:id,format:{type:"jpg",quality:92,width,pages}})})).job;
  for(let i=0;i<60&&j.status==="in_progress";i++){await sleep(1500);j=(await cv("exports/"+j.id)).job}
  if(j.status!=="success")throw new Err("Canva no pudo exportar las páginas"+(j.error?.message?": "+j.error.message:""),502);
  if((j.urls||[]).length!==pages.length)throw new Err("Canva devolvió un número distinto de páginas",502);
  return j.urls;
}
async function bytes(u){const r=await fetch(u);if(!r.ok)throw new Err("No se pudo descargar una página de Canva",502);return new Uint8Array(await r.arrayBuffer())}
async function store(path,b){
  const r=await fetch(`${SB}/storage/v1/object/studio/${path}`,{method:"POST",headers:{apikey:SK,Authorization:"Bearer "+SK,"Content-Type":"image/jpeg","x-upsert":"true"},body:b});
  if(!r.ok)throw new Error("No se pudo guardar una imagen: "+r.status);return `${SB}/storage/v1/object/public/studio/${path}`;
}
const TZ="Europe/Madrid";
const part=ms=>Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:TZ,hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"}).formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
const off=ms=>{const p=part(ms);return (Date.UTC(+p.year,p.month-1,+p.day,+p.hour,+p.minute,+p.second)-ms)/6e4};
const mad=(y,m,d,h,mi)=>{const g=Date.UTC(y,m-1,d,h,mi);let t=g-off(g)*6e4;return g-off(t)*6e4};
export function nextSlots(s,count,after){
  const [hh,mm]=(s.time||"09:00").split(":").map(Number),out=[],now=Date.now()+15*6e4;
  if(s.mode==="hours"||s.mode==="minutes"){
    const st=s.mode==="hours"?Math.max(1,+s.hours||6)*36e5:Math.max(1,+s.minutes||5)*6e4;let t=after+st;
    if(s.mode==="hours")while(t<now)t+=st;
    else if(t<now){const p=part(now);t=mad(+p.year,+p.month,+p.day,hh,mm);if(t<now)t=mad(+p.year,+p.month,+p.day+1,hh,mm)}
    for(let i=0;i<count;i++)out.push(t+i*st);return out;
  }
  const [y,m,d]=s.start.split("-").map(Number),min=Math.max(after+1,now),step=Math.max(1,+s.every||1),days=(s.days||[]).length?s.days:[0,1,2,3,4,5,6];
  for(let i=0;out.length<count&&i<5000;i++){
    const day=new Date(Date.UTC(y,m-1,d+i));if(s.mode==="weekdays"?!days.includes((day.getUTCDay()+6)%7):i%step)continue;
    const t=mad(day.getUTCFullYear(),day.getUTCMonth()+1,day.getUTCDate(),hh,mm);if(t>=min)out.push(t);
  }
  return out;
}
async function syncOne(c){
  const k=c.config.canva,fmt=c.formats[0],f=FM[fmt];if(!f)return "formato no admitido";
  const d=(await cv("designs/"+k.design)).design;if(k.updated_at&&d.updated_at===k.updated_at&&!k.retry)return "sin cambios";
  const D=await info(k.design);if(!D.pages.length||D.pages.some(p=>!p.id))return "Canva no identifica las páginas";
  const by=new Map(D.pages.map(p=>[p.id,p])),known=new Set(k.known||[]),r=f[0]/f[1],fits=p=>!p.w||Math.abs(p.w/p.h-r)/r<=.03;
  const posts=await rest(`posts?campaign_id=eq.${c.id}&select=id,title,status,scheduled_at,caption,assets,thumb_url,item_id&order=scheduled_at.asc`),items=await rest(`campaign_items?campaign_id=eq.${c.id}&select=id,pos,status&order=pos.asc`);
  const soon=Date.now()+10*6e4,live=posts.filter(p=>["scheduled","review"].includes(p.status)&&!p.assets?.meta?.published&&!p.assets?.meta?.publishing_at&&(p.status==="review"||new Date(p.scheduled_at)>soon)&&p.assets?.meta?.pageIds?.length);
  let fresh=D.pages.filter(p=>!known.has(p.id)&&fits(p));const single=k.how==="carousel"&&fmt!=="story-9x16",plan=new Map();
  for(const p of live)plan.set(p.id,p.assets.meta.pageIds.filter(i=>by.has(i)));
  if(single){
    const p=live[0];
    if(p){let ids=plan.get(p.id);const add=fresh.slice(0,Math.max(0,10-ids.length));ids=[...ids,...add.map(x=>x.id)];if(add.length)ids.sort((a,b)=>by.get(a).page-by.get(b).page);plan.set(p.id,ids);}
    fresh=[];
  }
  const per=fmt==="story-9x16"?1:Math.min(10,Math.max(1,k.per||1)),groups=[],seq=(k.order==="last"?[...fresh].reverse():[...fresh]).map(p=>p.id),srt=a=>a.sort((x,y)=>by.get(x).page-by.get(y).page);
  // Con varias páginas por publicación, lo nuevo completa antes la última de la cola si le faltan páginas.
  const tail=!single&&per>1&&seq.length?[...live].reverse().find(p=>plan.get(p.id).length):null;
  if(tail&&tail.id===live[live.length-1].id){const ids=plan.get(tail.id);if(ids.length<per)plan.set(tail.id,srt([...ids,...seq.splice(0,per-ids.length)]))}
  while(seq.length)groups.push(srt(seq.splice(0,per)));
  const label=a=>a.length>1?`Carrusel · páginas ${a.map(i=>by.get(i).page).join(", ")}`:`Página ${by.get(a[0]).page}`,isAuto=t=>/^(Carrusel · páginas [\d, ]+|Carrusel nuevo · \d+ páginas|Página \d+|Página nueva · \w+)$/.test(t||"");
  const need=[...new Set([...[...plan.values()].flat(),...groups.flat()])],img=new Map();
  if(need.length){
    const pg=need.map(i=>by.get(i).page).sort((a,b)=>a-b),big=await exportPages(k.design,pg,f[0]),sm=await exportPages(k.design,pg,360);
    const ord=pg.map(n=>D.pages.find(p=>p.page===n).id);
    for(let i=0;i<ord.length;i++){const b=await bytes(big[i]),h=b64(await sha(b)).slice(0,16).replace(/[-_]/g,"x");img.set(ord[i],{h,b:null,url:await store(`ready/${c.id}/c-${ord[i]}-${h}.jpg`,b),th:await store(`thumbs/r-${c.id}-c-${ord[i]}-${h}.jpg`,await bytes(sm[i]))})}
  }
  let upd=0,gone=0;
  for(const p of live){
    const ids=plan.get(p.id),flt=`posts?id=eq.${p.id}&status=in.(scheduled,review)&updated_at=not.is.null`;
    if(!ids.length){await rest(flt,{method:"PATCH",body:JSON.stringify({status:"cancelled"})});await rest(`campaign_items?id=eq.${p.item_id}`,{method:"PATCH",body:JSON.stringify({status:"cancelled"})});gone++;continue}
    const finals=ids.map(i=>img.get(i).url);if(JSON.stringify(finals)===JSON.stringify(p.assets.finals))continue;
    const ren=isAuto(p.title)&&ids.length!==p.assets.meta.pageIds.length;
    const nm=(await rest(`posts?id=eq.${p.id}&select=status,assets`))[0];if(!nm||!["scheduled","review"].includes(nm.status)||nm.assets?.meta?.publishing_at||nm.assets?.meta?.published)continue;
    await rest(flt,{method:"PATCH",body:JSON.stringify({thumb_url:img.get(ids[0]).th,assets:{...nm.assets,finals,order:ids.map((_,i)=>i+1),meta:{...nm.assets.meta,pageIds:ids,pages:ids.map(i=>by.get(i).page)}},...(ren?{title:label(ids).slice(0,60)}:{})})});
    if(ren)await rest(`campaign_items?id=eq.${p.item_id}`,{method:"PATCH",body:JSON.stringify({name:label(ids).slice(0,60),subtitle:ids.length>1?`${ids.length} imágenes`:""})});upd++;
  }
  if(groups.length){
    const last=Math.max(0,...posts.filter(p=>p.status!=="cancelled"&&p.scheduled_at).map(p=>+new Date(p.scheduled_at))),ds=nextSlots(c.schedule,groups.length,last),pos=Math.max(0,...items.map(i=>i.pos));
    const ref=[...posts].reverse().find(p=>p.assets?.ig&&p.status!=="cancelled"),story=fmt==="story-9x16",cap=story?"":(k.caption||""),ig={mode:"prueba",loc:true,alt:"",collab:"",...(ref?.assets.ig||{})};ig.alt="";if(ig.mode==="publicar"&&!story&&!cap)ig.mode="prueba";
    const I=[],P=[];
    groups.forEach((g,n)=>{const iid=crypto.randomUUID(),pid=crypto.randomUUID(),at=new Date(ds[n]).toISOString(),nm=label(g).slice(0,60);
      I.push({id:iid,campaign_id:c.id,pos:pos+n+1,name:nm,url:"",subtitle:g.length>1?`${g.length} imágenes`:"",status:"scheduled",scheduled_at:at,post_ids:[pid]});
      P.push({id:pid,title:nm,status:"scheduled",scheduled_at:at,type_id:c.type_id,category_id:c.category_id,format:fmt,data:{},thumb_url:img.get(g[0]).th,campaign_id:c.id,item_id:iid,caption:cap,assets:{finals:g.map(i=>img.get(i).url),order:g.map((_,i)=>i+1),meta:{prepared:true,published:false,ready:true,pageIds:g,pages:g.map(i=>by.get(i).page)},ig}})});
    await rest("campaign_items",{method:"POST",body:JSON.stringify(I)});await rest("posts",{method:"POST",body:JSON.stringify(P)});
  }
  const cur=(await rest(`campaigns?id=eq.${c.id}&select=config`))[0].config;
  await rest(`campaigns?id=eq.${c.id}`,{method:"PATCH",body:JSON.stringify({config:{...cur,canva:{...cur.canva,known:[...new Set([...(k.known||[]),...D.pages.map(p=>p.id)])],updated_at:d.updated_at,synced_at:new Date().toISOString(),last:`${groups.length} nuevas · ${upd} actualizadas · ${gone} retiradas`}}})});
  return `${groups.length} nuevas, ${upd} actualizadas, ${gone} retiradas`;
}
const due=k=>!k.checked_at||Date.now()-new Date(k.checked_at)>=Math.max(1,+k.every||12)*36e5-6e4;
async function checked(id){const c=(await rest(`campaigns?id=eq.${id}&select=config`))[0].config;await rest(`campaigns?id=eq.${id}`,{method:"PATCH",body:JSON.stringify({config:{...c,canva:{...c.canva,checked_at:new Date().toISOString()}}})})}
async function sync(only){
  const cs=(await rest("campaigns?status=in.(running,paused)&config->>kind=eq.ready&select=*")).filter(c=>(only||c.status==="running")&&(only||c.config?.canva?.sync)&&DID.test(c.config?.canva?.design||"")&&(only?c.id===only:due(c.config.canva))),out={};let err=null;
  for(const c of cs)try{out[c.id]=await syncOne(c);await checked(c.id)}catch(e){out[c.id]="Error: "+e.message;err=e.message}
  await put({last_sync:new Date().toISOString(),last_error:err});return out;
}
async function owner(req){
  const a=req.headers.get("authorization")||"";if(!a.startsWith("Bearer "))throw new Err("Inicia sesión en el Studio",401);
  const r=await fetch(SB+"/rest/v1/rpc/is_owner",{method:"POST",headers:{apikey:req.headers.get("apikey")||AK,Authorization:a,"Content-Type":"application/json"},body:"{}"});
  if(!r.ok||(await r.json())!==true)throw new Err("Inicia sesión en el Studio",401);
}
async function handle(req){
  const u=new URL(req.url);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:CORS});
  if(req.method==="GET"){
    const back=q=>new Response(null,{status:302,headers:{Location:APP+"?canva="+q+"#/automatizaciones/canva"}}),st=u.searchParams.get("state"),code=u.searchParams.get("code"),a=await row();
    if(!st||!a?.state||st!==a.state||Date.now()-new Date(a.state_at)>6e5)return back("caducado");
    await put({state:null,verifier:null});if(!code)return back("cancelado");
    try{await grant({grant_type:"authorization_code",code,code_verifier:a.verifier,redirect_uri:SELF});return back("ok")}catch(e){console.error(e.message);return back("error")}
  }
  if(req.method!=="POST")throw new Err("No permitido",405);
  const b=await req.json().catch(()=>({})),ck=req.headers.get("x-cron-key");
  if(ck){const a=await row();if(b.action!=="sync"||ck!==a.cron_key)throw new Err("No autorizado",401);if(!a.refresh_token)return J({ok:false});const p=sync();globalThis.EdgeRuntime?.waitUntil?EdgeRuntime.waitUntil(p.catch(e=>console.error(e.message))):await p;return J({ok:true})}
  await owner(req);
  if(b.action==="status"){const a=await row();return J({connected:!!a?.refresh_token,secret:!!SEC(),last_sync:a?.last_sync,last_error:a?.last_error})}
  if(b.action==="start"){
    if(!SEC())throw new Err("Falta la clave secreta de Canva en Supabase",503);
    const state=rnd(32),verifier=rnd(64);await put({state,verifier,state_at:new Date().toISOString()});
    return J({url:"https://www.canva.com/api/oauth/authorize?"+new URLSearchParams({code_challenge:b64(await sha(new TextEncoder().encode(verifier))),code_challenge_method:"S256",scope:"design:content:read design:meta:read",response_type:"code",client_id:CID,state,redirect_uri:SELF})});
  }
  if(b.action==="load")return J(await info(await designId(String(b.url||""))));
  if(b.action==="export"){
    const pages=[...new Set((b.pages||[]).map(Number))].filter(n=>Number.isInteger(n)&&n>0).sort((x,y)=>x-y);
    if(!DID.test(b.design||"")||!pages.length||pages.length>200)throw new Err("Páginas no válidas");
    const urls=await exportPages(b.design,pages,1080);return J({pages:pages.map((p,i)=>({page:p,url:urls[i]}))});
  }
  if(b.action==="image"){
    let x;try{x=new URL(b.url)}catch{throw new Err("Imagen no válida")}
    if(x.protocol!=="https:"||!okHost(x.hostname))throw new Err("Imagen no válida");
    const r=await fetch(x,{redirect:"error"});if(!r.ok)throw new Err("No se pudo descargar una página de Canva",502);
    return new Response(r.body,{headers:{...CORS,"Content-Type":"image/jpeg"}});
  }
  if(b.action==="sync")return J(await sync(typeof b.id==="string"?b.id:null));
  throw new Err("Acción desconocida");
}
if(!globalThis.__TEST)Deno.serve(async req=>{try{return await handle(req)}catch(e){if(!e.s)console.error(e.message);return J({error:e.s?e.message:"Error interno al hablar con Canva"},e.s||500)}});
export {handle,syncOne};
