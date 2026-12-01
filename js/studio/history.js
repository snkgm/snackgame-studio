import {db} from "../app/db.js?v=20261201l";
export const REPEAT_DAYS=60;
const DAY=864e5,norm=s=>String(s||"").toLowerCase().replace(/\s+/g," ").trim();
export const handleOf=u=>{const m=/\/products\/([^/?#]+)/.exec(u||"");return m?m[1].replace(/\.json$/,""):""};
const fetchPub=()=>db.list("posts","select=id,title,product_id,thumb_url,updated_at,campaign_id,meta:assets->meta&status=eq.published&order=updated_at.desc&limit=2000");
export async function loadUploads(){
  const rows=await fetchPub(),map=new Map();
  for(const p of rows){
    const m=p.meta||{},at=new Date(m.published_at||p.updated_at).getTime(),name=String(p.title||"").replace(/ · [^·]+$/,""),pk=p.product_id||norm(name),cid=p.campaign_id||(m.list&&m.list.id)||"",gk=cid||"-",k=gk+"|"+pk,e=map.get(k);
    if(!e)map.set(k,{gk,cid:p.campaign_id||"",gname:(m.list&&m.list.name)||"",handle:p.product_id||"",name,thumb:p.thumb_url,at,n:1});
    else{e.n++;if(at>e.at){e.at=at;e.thumb=p.thumb_url||e.thumb}if(!e.gname&&m.list)e.gname=m.list.name||""}
  }
  return [...map.values()];
}
export async function loadHistory(){
  const rows=await fetchPub();
  const map=new Map();
  for(const p of rows){
    const m=p.meta||{},at=new Date(m.published_at||p.updated_at).getTime(),name=String(p.title||"").replace(/ · [^·]+$/,""),key=p.product_id||norm(name),e=map.get(key);
    if(!e)map.set(key,{key,handle:p.product_id||"",nk:norm(name),name,thumb:p.thumb_url,at,n:1});
    else{e.n++;if(at>e.at){e.at=at;e.thumb=p.thumb_url||e.thumb}}
  }
  return [...map.values()].sort((a,b)=>b.at-a.at);
}
export async function loadScheduled(){
  const rows=await db.list("campaign_items",`select=name,url,scheduled_at&status=eq.scheduled&scheduled_at=gte.${new Date().toISOString()}`);
  return rows.map(r=>({handle:handleOf(r.url),nk:norm(r.name),at:new Date(r.scheduled_at).getTime(),name:r.name}));
}
export const daysSince=at=>Math.floor((Date.now()-at)/DAY);
export function ago(at){
  const d=daysSince(at);
  if(d<=0)return"hoy";if(d===1)return"ayer";if(d<=REPEAT_DAYS)return`hace ${d} días`;
  if(d<365){const m=Math.max(2,Math.round(d/30));return`hace ${m} meses`}
  const y=Math.floor(d/365);return`hace ${y} año${y>1?"s":""}`;
}
const same=(e,r)=>e.handle&&r.handle?e.handle===r.handle:!!e.nk&&e.nk===norm(r.name);
export function repeatNote(H,S,r,rows){
  const handle=handleOf(r.url),own={handle,name:r.name},out=[];
  const e=(H||[]).find(x=>same(x,own));
  if(e&&daysSince(e.at)<=REPEAT_DAYS)out.push(`Ya subido ${ago(e.at)}`);
  const s=(S||[]).find(x=>same(x,own));
  if(s)out.push(`Ya programado el ${new Date(s.at).toLocaleDateString("es-ES",{timeZone:"Europe/Madrid",day:"numeric",month:"short"})}`);
  if(rows){const i=rows.indexOf(r);if(rows.some((o,j)=>j<i&&same({handle:handleOf(o.url),nk:norm(o.name)},own)))out.push("Repetido en esta lista")}
  return out;
}
