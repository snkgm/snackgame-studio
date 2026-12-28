import {store} from "../app/store.js?v=20261228d";
import {db} from "../app/db.js?v=20261228d";
import {fmtById} from "../app/formats.js?v=20261228d";
import {I} from "../app/icons.js?v=20261228d";
import {esc,toast} from "../app/ui.js?v=20261228d";
import {CONFIG} from "../app/config.js?v=20261228d";
import {canva} from "../app/canva.js?v=20261228d";
import {withHeadless} from "../studio/headless.js?v=20261228d";
import {buildSkeleton} from "../studio/skeleton.js?v=20261228d";
import {schedBody,schedClick,schedChange} from "./schedUi.js?v=20261228d";
import {scheduleDates,fmtMadrid} from "../studio/schedule.js?v=20261228d";
const pad=n=>String(n).padStart(2,"0"),RF=["post-4x5","post-3x4","post-1x1"],MAX=10,EVERY=[[1,"1 h"],[3,"3 h"],[6,"6 h"],[12,"12 h"],[24,"24 h"]],IGD={mode:"prueba",loc:true,alt:"",collab:""};
const stem=n=>String(n||"").replace(/\.[^.]+$/,"").replace(/\s+/g," ").trim();
const blobOf=(c,q)=>new Promise(r=>c.toBlob(r,"image/jpeg",q));
async function bitmap(file){try{return await createImageBitmap(file,{imageOrientation:"from-image"})}catch{return await createImageBitmap(file)}}
async function toJpeg(file,f){
  const bmp=await bitmap(file),c=document.createElement("canvas");c.width=f.w;c.height=f.h;
  const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,f.w,f.h);x.imageSmoothingQuality="high";
  const s=Math.max(f.w/bmp.width,f.h/bmp.height),w=bmp.width*s,h=bmp.height*s;x.drawImage(bmp,(f.w-w)/2,(f.h-h)/2,w,h);bmp.close();
  const t=document.createElement("canvas");t.width=360;t.height=Math.round(360*f.h/f.w);t.getContext("2d").drawImage(c,0,0,t.width,t.height);
  return {blob:await blobOf(c,.92),thumb:await blobOf(t,.8)};
}
async function pool(n,tasks){let i=0;await Promise.all(Array.from({length:Math.min(n,tasks.length)},async()=>{while(i<tasks.length){const k=i++;await tasks[k]()}}))}
const isCanva=u=>/^https:\/\/((www\.)?canva\.com\/(design|d)\/|canva\.link\/)[\w-]+/i.test(u.trim());
const capOf=g=>(g.find(p=>p.cap&&p.cap.trim())||g[0]).cap||"",tags=t=>(t.match(/#[\p{L}\d_]+/gu)||[]).length;
const capMsg=t=>tags(t)>5?`Máximo 5 hashtags: tienes ${tags(t)}`:t.trim()?`${tags(t)} de 5 hashtags`:"Sin descripción no se podrá publicar";
export async function createReady(o){
  const {groups,fmt,how="single",sched,typeId=null,catId=null,url="",link=null,order="first",onProgress=()=>{}}=o,f=fmtById(fmt);
  if(!groups.length)throw new Error("Sin páginas");
  const ds=scheduleDates({...sched},groups.length);if(ds.length<groups.length)throw new Error("Elige algún día de la semana");
  const name=(o.name||"").trim()||"Diseño de Canva",camp=await db.insert("campaigns",{name,type_id:typeId,category_id:catId,formats:[fmt],images_per_post:Math.max(...groups.map(g=>g.length)),templates:{},schedule:{...sched,tz:"Europe/Madrid"},config:{kind:"ready",how,order,canva:url?{url,...(link||{sync:false}),how,order}:null},status:"running",started_at:new Date().toISOString()});
  try{
    const all=groups.flat();let done=0;
    await pool(3,all.map(p=>async()=>{const r=await toJpeg(p.file,f);p.url=await db.upload(`ready/${camp.id}/${fmt}-p${p.page}.jpg`,r.blob);p.th=await db.upload(`thumbs/r-${camp.id}-p${p.page}.jpg`,r.thumb);onProgress(++done,all.length)}));
    const items=[],posts=[];
    groups.forEach((g,k)=>{
      const iid=crypto.randomUUID(),pid=crypto.randomUUID(),nm=g.length>1?(groups.length>1?`Carrusel · páginas ${g.map(p=>p.page).join(", ")}`:name).slice(0,60):(stem(g[0].name)||`Página ${g[0].page}`).slice(0,60);
      items.push({id:iid,campaign_id:camp.id,pos:k+1,name:nm,url:"",subtitle:g.length>1?`${g.length} imágenes`:"",status:"scheduled",scheduled_at:ds[k],post_ids:[pid]});
      posts.push({id:pid,title:nm,status:"scheduled",scheduled_at:ds[k],type_id:typeId,category_id:catId,template_id:null,format:fmt,group_id:null,data:{},product:null,thumb_url:g[0].th,campaign_id:camp.id,item_id:iid,caption:fmt==="story-9x16"?"":capOf(g).trim(),assets:{finals:g.map(p=>p.url),order:g.map((_,j)=>j+1),meta:{prepared:true,published:false,ready:true,pages:g.map(p=>p.page),...(g.every(p=>p.id)?{pageIds:g.map(p=>p.id)}:{})},ig:{...IGD}}});
    });
    await db.bulk("campaign_items",items);await db.bulk("posts",posts);
    store.load?.().catch(()=>{});
    return camp;
  }catch(e){
    try{await fetch(`${db.REST}posts?campaign_id=eq.${camp.id}`,{method:"DELETE",headers:db.H});await fetch(`${db.REST}campaigns?id=eq.${camp.id}`,{method:"DELETE",headers:db.H})}catch{}
    throw e;
  }
}
export async function createTemplates(o){
  const {pages,fmt,typeId=null,catId=null,url="",onProgress=()=>{}}=o,f=fmtById(fmt),base=store.resolveTemplate(typeId,catId,fmt);
  const src=(base&&(await db.get("templates",base.id)).data)||await buildSkeleton(fmt),out=[];let n=0;
  for(const p of pages){
    const r=await toJpeg(p.file,f),k=Date.now().toString(36)+(n++),bg=await db.upload(`tplbg/${k}.jpg`,r.blob);
    const {data,thumb}=await withHeadless(async ed=>{
      await ed.loadData(JSON.parse(JSON.stringify(src)),f);ed.tplMode=true;
      const m=ed.slides?ed.slides.length:1;
      for(let i=0;i<m;i++){if(i)await ed.gotoSlide(i);await ed.applyBg({mode:"image",img:bg,imgFit:"cover",credit:""})}
      if(m>1)await ed.gotoSlide(0);
      const thumb=await ed.thumbBlob();return {data:ed.toData(),thumb};
    });
    data.cfg={...(data.cfg||{}),canva:{url,page:p.page}};
    const th=await db.upload(`tplbg/t-${k}.jpg`,thumb),nm=(o.name?`${o.name.trim()} · ${p.page}`:stem(p.name)||`Canva ${p.page}`).slice(0,60);
    out.push(await store.createTemplate({name:nm,type_id:typeId,category_id:catId,format:fmt,data,thumb_url:th,is_default:false}));
    try{await db.insert("backgrounds",{name:nm,tag:"Canva",url:bg})}catch{}
    onProgress(n,pages.length);
  }
  store.load?.().catch(()=>{});return out;
}
export function mountReadyNew(root,{tpl=false}={}){
  const d=new Date();d.setDate(d.getDate()+1);
  const S={kind:"post",ratio:"post-4x5",how:"single",order:"last",per:1,pages:[],name:"",url:"",sync:false,every:12,busy:false,prog:"",conn:null,design:null,loading:false,
    typeId:(store.types.find(t=>t.name==="Diario")||{}).id||"",catId:(store.cats.find(c=>c.name==="Funkos")||{}).id||"",
    sched:{mode:"interval",days:[0,2,4],every:1,hours:12,minutes:5,time:"09:00",start:`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}};
  root.innerHTML=`<div class="auto"><a class="btn btn--sm auto__back" href="#/${tpl?"plantillas":"automatizaciones"}">${I["arrow-left"]}<span>${tpl?"Plantillas":"Automatizaciones"}</span></a><h1 class="auto__h">${tpl?"Plantilla desde Canva":"Traer de Canva"}</h1><div id="blocks" class="auto__blocks"></div></div>`;
  const B=root.querySelector("#blocks"),story=()=>S.kind==="story",fmt=()=>story()?"story-9x16":S.ratio,one=()=>!tpl&&S.how==="carousel"&&!story(),run=()=>!tpl&&S.how==="carousel"&&story();
  const opts=(a,v)=>`<option value="">—</option>`+a.map(t=>`<option value="${t.id}"${t.id===v?" selected":""}>${esc(t.name)}</option>`).join("");
  const on=()=>S.pages.filter(p=>p.on),pl=(n,a,b)=>`${n} ${n===1?a:b}`;
  const seg=(k,list,cur)=>`<div class="seg">${list.map(([v,l])=>`<button type="button" data-${k}="${v}" class="${String(cur)===String(v)?"is-on":""}" aria-pressed="${String(cur)===String(v)}">${l}</button>`).join("")}</div>`;
  function natural(){
    const a=on();if(!a.length)return[];
    if(one())return[a.slice(0,MAX)];
    if(tpl||story())return a.map(p=>[p]);
    const g=[];a.forEach((p,i)=>{const j=S.per?i%S.per!==0:p.join,l=g[g.length-1];if(l&&j&&l.length<MAX)l.push(p);else g.push([p])});return g;
  }
  const groups=()=>{const g=natural();return S.order==="last"&&!one()?g.reverse():g};
  const sch=()=>one()?{...S.sched,mode:"interval",every:1}:run()?{...S.sched,mode:"minutes"}:S.sched;
  const cap=()=>{if(one()){let n=0;S.pages.forEach(p=>{if(p.on&&++n>MAX)p.on=false})}};
  const chk=()=>{const f=fmtById(fmt()),r=f.w/f.h;S.pages.forEach(x=>{x.warn=Math.abs(x.w/x.h-r)/r>.03?(x.w/x.h>r?"Se cortarían los lados":"Se cortaría arriba y abajo"):""})};
  const LB={"post-4x5":"4:5 vertical","post-3x4":"3:4 vertical","post-1x1":"1:1 cuadrada","story-9x16":"9:16 historia"};
  const best=()=>{const a=on().filter(p=>p.w&&p.h);if(!a.length)return null;const n=new Map();a.forEach(p=>{const id=[...RF,"story-9x16"].find(k=>{const f=fmtById(k),r=f.w/f.h;return Math.abs(p.w/p.h-r)/r<=.03});if(id)n.set(id,(n.get(id)||0)+1)});return [...n].sort((x,y)=>y[1]-x[1])[0]?.[0]||null};
  const auto=()=>{const b=best();if(b&&!story()&&RF.includes(b))S.ratio=b;chk()};
  function render(){
    S.pages.forEach((p,i)=>p.page=p.src||i+1);
    const f=fmtById(fmt()),G=groups(),A=on(),ds=!tpl&&G.length?scheduleDates({...sch()},G.length):[],past=ds.length&&new Date(ds[0])<new Date(),bad=S.url.trim()&&!isCanva(S.url);
    const free=!tpl&&!one()&&!story(),num=new Map(),first=new Set();G.forEach((g,i)=>g.forEach((p,j)=>{num.set(p,one()?j+1:i+1);if(!j)first.add(p)}));
    const cards=S.pages.map((x,i)=>`<div class="rdy__c${x.on?" is-on":""}" style="--ar:${f.w}/${f.h}"><button type="button" class="rdy__p" data-tg="${i}" aria-pressed="${x.on}" aria-label="Página ${i+1}: ${x.on?"quitar":"usar"}" title="${x.on?"Quitar esta página":"Usar esta página"}"><img src="${x.thumb}" alt=""><i>${x.on?I.check:""}</i></button><small title="${esc(x.name)}"><b>Página ${x.page}</b></small><small class="${x.warn&&x.on?"over":"hint"}">${!x.on?"No se usa":x.warn||(tpl?"Una plantilla":one()?`Imagen ${num.get(x)}`:`${story()?"Historia":"Publicación"} ${num.get(x)}`)}</small>${free&&x.on&&x!==A[0]?`<button type="button" class="btn btn--sm" data-jn="${i}">${first.has(x)?"Unir a la anterior":"Separar"}</button>`:""}<div class="rdy__a"><button type="button" class="btn btn--sm" data-mv="${i}:-1"${i?"":" disabled"} aria-label="Mover la página ${i+1} antes">←</button><button type="button" class="btn btn--sm" data-mv="${i}:1"${i<S.pages.length-1?"":" disabled"} aria-label="Mover la página ${i+1} después">→</button></div></div>`).join("");
    let k=0;const blk=(h,b)=>`<section class="blk"><h2><span>${++k}</span>${h}</h2>${b}</section>`;
    const dt=`<div class="row2"><div class="field"><label for="sd">Día</label><input class="input" type="date" id="sd" value="${S.sched.start}"></div><div class="field"><label for="st">${run()?"Hora de la primera":"Hora"} (Europa/Madrid)</label><input class="input" type="time" id="st" value="${S.sched.time}"></div></div>`;
    const what=story()?["historia","historias"]:["publicación","publicaciones"];
    const sum=!A.length?"Aún no hay páginas elegidas.":tpl?`${pl(A.length,"plantilla nueva","plantillas nuevas")}.`:one()?`1 ${A.length>1?`carrusel de ${A.length} imágenes`:"publicación"}${ds[0]?` · ${fmtMadrid(ds[0])}`:""}`:`${pl(A.length,"página","páginas")} → ${pl(G.length,...what)}${ds.length?` · ${ds.length>1?`del ${fmtMadrid(ds[0])} al ${fmtMadrid(ds[ds.length-1])}`:fmtMadrid(ds[0])}`:""}`;
    B.innerHTML=blk(tpl?"Para qué es la plantilla":"Qué vas a crear",`${seg("kind",[["post","Publicación"],["story","Historia"]],S.kind)}${story()?`<p class="hint">Vertical 9:16 · ${f.w}×${f.h}.</p>`:`<div class="field"><label>Proporción</label>${seg("fmt",RF.map(id=>[id,LB[id]]),S.ratio)}</div>${S.ratio==="post-3x4"&&!tpl?`<p class="hint">No está comprobado que Instagram acepte 3:4 desde el Studio. Si da error, usa 4:5.</p>`:""}`}`)
+(tpl?"":blk("Cómo se usan las páginas",`${seg("how",[["carousel","Carrusel"],["single",story()?"Historias separadas":"Publicaciones separadas"]],S.how)}<p class="hint">${one()?"Todas las páginas del diseño forman una sola publicación.":run()?"Las historias no tienen carrusel: salen todas el mismo día, una detrás de otra.":story()?"Cada página es una historia, con la frecuencia que elijas.":"Cada página es una publicación. También puedes juntar varias páginas en una para hacer carrusel."}</p>${free?`<div class="field"><label>Páginas por publicación</label>${seg("per",[1,2,3,4,5,6,7,8,9,10].map(n=>[n,n]),S.per)}</div>${S.per?"":`<p class="hint">Agrupadas a mano.</p>`}`:""}`))
+blk("Diseño de Canva",`<div class="field"><label for="rl">Enlace del diseño</label><input class="input" id="rl" type="url" value="${esc(S.url)}" placeholder="https://www.canva.com/design/…" spellcheck="false" autocomplete="off"></div><p class="hint over" id="rle"${bad?"":" hidden"}>Ese enlace no es de un diseño de Canva.</p>
<div class="bar">${S.conn===true?`<button type="button" class="btn btn--accent" id="ld"${S.loading||!S.url.trim()?" disabled":""}>${S.loading?"Cargando páginas…":S.design?"Volver a cargar":"Cargar páginas"}</button>`:S.conn===false?`<button type="button" class="btn btn--accent" id="cn">Conectar con Canva</button>`:""}</div>${S.conn===null?`<p class="hint">Comprobando la conexión con Canva…</p>`:S.conn==="err"?`<p class="hint over">${esc(S.cerr)}</p>`:""}
<details class="rdy__m"${S.conn==="err"?" open":""}><summary>O sube las páginas a mano</summary><label class="rdy__drop" id="drop" for="rf"><b>Arrastra aquí las páginas del diseño</b><span class="hint">En Canva: Compartir → Descargar → JPG o PNG. Subidas a mano no se actualizan solas.</span></label></details><input type="file" id="rf" accept="image/*" multiple hidden>
${one()&&S.pages.length>MAX?`<p class="rdy__n" role="status">El diseño tiene ${S.pages.length} páginas e Instagram admite ${MAX} por carrusel. Se usan ${A.length}: pulsa una página para quitarla y otra para ponerla en su lugar.</p>`:""}
${(()=>{const w=A.filter(p=>p.warn).length;if(!w)return"";const b=best();return `<div class="rdy__n rdy__w" role="status"><span>${w===A.length?"Tus páginas no tienen":pl(w,"página no tiene","páginas no tienen")} la proporción ${LB[fmt()]}: ${(A.find(p=>p.warn).warn).toLowerCase()} de la imagen.${b&&b!==fmt()?` Tu diseño es ${LB[b]}.`:""}</span>${b&&b!==fmt()?`<button type="button" class="btn btn--accent" data-fix="${b}">Usar ${LB[b]}</button>`:""}</div>`})()}
${cards?`<div class="rdy__h"><b>${A.length} de ${S.pages.length} elegidas</b><button type="button" class="btn btn--sm" data-clr>Vaciar</button></div><div class="rdy__g">${cards}</div>`:""}
${tpl?"":`<label class="pubsw${S.sync&&canSync()?" is-on":""}"><input type="checkbox" id="rs"${S.sync&&canSync()?" checked":""}${canSync()?"":" disabled"}><i></i><span>Actualizar desde el mismo diseño<small>${canSync()?S.sync?`Revisa el diseño cada ${S.every} h`:"Desactivado":S.design?"Antes corrige la proporción de las páginas":"Carga antes las páginas desde el enlace"}</small></span></label>${S.sync&&canSync()?`<div class="field"><label>Revisar cada</label>${seg("ev",EVERY,S.every)}</div>`:""}`}`)
+(tpl||one()?"":blk("Orden de salida",`${seg("ord",[["first","La página 1 sale primero"],["last","La página 1 sale la última"]],S.order)}<p class="hint">${S.order==="last"?"Empieza por la última página del diseño. Lo nuevo que pongas arriba queda al final de la cola.":"Empieza por la página 1 del diseño."}</p>`))
+(tpl?"":blk("Frecuencia y horario",(one()?dt:run()?`<div class="field"><label>Minutos entre historias</label>${seg("gap",[5,10,15,30,60].map(n=>[n,n]),S.sched.minutes)}</div>${dt}`:schedBody(S.sched))+(past?`<p class="hint over">La primera fecha ya ha pasado.</p>`:"")+(run()&&ds.length>1&&day(ds[0])!==day(ds[ds.length-1])?`<p class="hint over">Las últimas pasan al día siguiente. Empieza antes o reduce los minutos.</p>`:"")))
+blk("Tipo y categoría",`<div class="row2"><div class="field"><label for="rt">Tipo</label><select class="select" id="rt">${opts(store.types,S.typeId)}</select></div><div class="field"><label for="rc">Categoría</label><select class="select" id="rc">${opts(store.cats,S.catId)}</select></div></div>${tpl?`<p class="hint">Cada página queda de fondo y el Studio pone encima el producto y los textos.</p>`:""}`)
+(tpl||story()||!G.length?"":blk(G.length>1?"Descripción de cada publicación":"Descripción",`<p class="hint">${G.length>1?"En orden de salida. ":""}También puedes escribirlas o cambiarlas después en la lista.${S.sync&&canSync()?" Las páginas nuevas que lleguen de Canva se quedan en Prueba hasta que escribas la suya.":""}</p><div class="rdy__l">${G.map((g,n)=>{const t=capOf(g),x=S.pages.indexOf(g[0]);return `<div class="rdy__d"><img src="${g[0].thumb}" alt="" style="--ar:${f.w}/${f.h}"><div class="field"><label for="cp${x}">Publicación ${n+1} · página${g.length>1?"s":""} ${g.map(p=>p.page).join(", ")}${ds[n]?` · ${fmtMadrid(ds[n])}`:""}</label><textarea class="input area" id="cp${x}" data-cp="${x}" rows="4" maxlength="2200" placeholder="Texto y hasta 5 hashtags">${esc(t)}</textarea><small class="${tags(t)>5||!t.trim()?"over":"hint"}">${capMsg(t)}</small></div></div>`}).join("")}</div>`))
+blk("Nombre",`<div class="field"><label for="rn">${tpl?"Nombre de la plantilla":"Nombre de la lista"}</label><input class="input" id="rn" value="${esc(S.name)}" placeholder="${tpl?"Plantilla de Canva":"Diseño de Canva"}"></div>`)
+`<section class="blk blk--sum"><h2>Resumen</h2><p>${esc(sum)}</p><div class="bar"><button type="button" class="btn btn--accent" id="go"${A.length&&!S.busy&&!bad?"":" disabled"}>${S.busy?esc(S.prog||"Procesando…"):tpl?"Crear plantillas":"Subir y programar"}</button></div>${tpl?"":`<p class="hint">Se crea en modo Prueba: no se publica nada hasta que lo actives en la lista.</p>`}</section>`;
  }
  const canSync=()=>!!(S.design&&S.pages.length&&S.pages.every(p=>p.id)&&!on().some(p=>p.warn));
  async function load(){
    S.loading=true;render();
    try{const d=await canva.load(S.url.trim());if(!d.pages.length)throw new Error("Ese diseño no tiene páginas");
      const same=S.design&&S.design.id===d.design,old=new Map(same?S.pages.map(p=>[p.id,p]):[]);
      S.design={id:d.design,updated_at:d.updated_at};if(!S.name)S.name=d.title;
      S.pages=d.pages.map(p=>({id:p.id,src:p.page,name:"",w:p.w||4,h:p.h||5,thumb:p.thumb,warn:"",on:old.get(p.id)?.on??(!same||!one()),join:old.get(p.id)?.join||false,cap:old.get(p.id)?.cap||""}));cap();same?chk():auto();S.sync=!tpl&&canSync()&&(!same||S.sync)}
    catch(e){toast(e.message,{kind:"err"})}
    S.loading=false;render();
  }
  async function fetchPages(ps){
    const need=ps.filter(p=>!p.file);if(!need.length)return;
    S.prog="Exportando de Canva…";render();
    const urls=new Map((await canva.exportPages(S.design.id,need.map(p=>p.src))).map(x=>[x.page,x.url]));let n=0;
    await pool(3,need.map(p=>async()=>{p.file=await canva.image(urls.get(p.src));S.prog=`Descargando ${++n}/${need.length}…`;const g=B.querySelector("#go");if(g)g.textContent=S.prog}));
  }
  const day=iso=>new Date(iso).toLocaleDateString("sv",{timeZone:"Europe/Madrid"});
  async function addFiles(list){
    const fs=[...list].filter(x=>/^image\//.test(x.type)||/\.(png|jpe?g|webp)$/i.test(x.name));if(!fs.length)return toast("Elige imágenes PNG o JPG",{kind:"err"});
    fs.sort((a,b)=>a.name.localeCompare(b.name,"es",{numeric:true,sensitivity:"base"}));
    const was=S.design?0:S.pages.length;
    for(const file of fs){
      try{const bmp=await bitmap(file),t=document.createElement("canvas");t.width=240;t.height=Math.round(240*bmp.height/bmp.width);t.getContext("2d").drawImage(bmp,0,0,t.width,t.height);const w=bmp.width,h=bmp.height;bmp.close();
        if(S.design){S.design=null;S.pages=[];S.sync=false}S.pages.push({file,name:file.name,w,h,thumb:t.toDataURL("image/jpeg",.7),warn:"",on:true,join:false,cap:""})}
      catch{toast("No se pudo leer «"+file.name+"»",{kind:"err"})}
    }
    cap();was?chk():auto();render();
  }
  const fix=()=>{if(!S.per)return;const st=new Set(natural().map(g=>g[0]));S.pages.forEach(p=>p.join=p.on&&!st.has(p));S.per=0};
  B.addEventListener("click",e=>{
    const t=e.target.closest("button");if(!t||S.busy)return;const D=t.dataset;
    if(D.kind){S.kind=D.kind;cap();chk()}
    else if(D.fix){if(D.fix==="story-9x16")S.kind="story";else{S.kind="post";S.ratio=D.fix}cap();chk();if(!tpl&&canSync())S.sync=true}
    else if(D.fmt){S.ratio=D.fmt;chk()}
    else if(D.how){if(D.how!==S.how){const was=one();S.how=D.how;S.order=D.how==="carousel"?"first":"last";if(was)S.pages.forEach(p=>p.on=true)}cap()}
    else if(D.ord)S.order=D.ord;
    else if(D.ev)S.every=+D.ev;
    else if(D.per)S.per=+D.per;
    else if(D.gap)S.sched.minutes=+D.gap;
    else if(D.tg){const p=S.pages[+D.tg];if(!p.on&&one()&&on().length>=MAX)return toast(`Máximo ${MAX} por carrusel: quita otra página antes`,{kind:"err"});p.on=!p.on}
    else if(D.jn){const p=S.pages[+D.jn];fix();const g=natural(),i=g.findIndex(x=>x[0]===p);if(i>0){if(g[i-1].length+g[i].length>MAX)return toast(`Máximo ${MAX} imágenes por carrusel`,{kind:"err"}),render();p.join=true}else p.join=false}
    else if(D.mv){const [i,dr]=D.mv.split(":").map(Number),j=i+dr;if(j<0||j>=S.pages.length)return;[S.pages[i],S.pages[j]]=[S.pages[j],S.pages[i]]}
    else if(D.clr!==undefined){S.pages=[];S.design=null;S.sync=false}
    else if(t.id==="ld")return load();
    else if(t.id==="cn"){t.disabled=true;t.textContent="Abriendo Canva…";return canva.connect().catch(er=>{toast(er.message,{kind:"err"});render()})}
    else if(t.id==="go")return go();
    else if(!schedClick(S.sched,t))return;
    render();
  });
  B.addEventListener("change",e=>{const t=e.target;
    if(t.id==="rf"){addFiles(t.files);t.value="";return}
    if(t.id==="rl"){render();if(S.conn===true&&!S.loading&&isCanva(S.url)&&S.url!==S.lastUrl){S.lastUrl=S.url;load()}return}
    if(t.id==="rt"){S.typeId=t.value;return}
    if(t.id==="rc"){S.catId=t.value;return}
    if(t.id==="rs"){S.sync=t.checked;render();return}
    if(schedChange(S.sched,t))render();
  });
  B.addEventListener("input",e=>{const t=e.target;if(t.id==="rn")S.name=t.value;else if(t.dataset.cp){const pg=S.pages[+t.dataset.cp],g=natural().find(x=>x[0]===pg)||[pg];g.forEach(p=>p.cap="");pg.cap=t.value;const m=t.nextElementSibling;m.textContent=capMsg(t.value);m.className=tags(t.value)>5||!t.value.trim()?"over":"hint"}else if(t.id==="rl")S.url=t.value});
  B.addEventListener("dragover",e=>{const z=e.target.closest("#drop");if(z){e.preventDefault();z.classList.add("is-over")}});
  B.addEventListener("dragleave",e=>{e.target.closest("#drop")?.classList.remove("is-over")});
  B.addEventListener("drop",e=>{const z=e.target.closest("#drop");if(z){e.preventDefault();z.classList.remove("is-over");addFiles(e.dataTransfer.files)}});
  async function go(){
    if(!on().length)return;
    if(!tpl&&!story()){const bad=groups().findIndex(g=>tags(capOf(g))>5);if(bad>=0)return toast(`La publicación ${bad+1} tiene más de 5 hashtags`,{kind:"err"})}
    S.busy=true;S.prog="Procesando…";render();
    const onProgress=(a,b)=>{S.prog=`Subiendo ${a}/${b}…`;const g=B.querySelector("#go");if(g)g.textContent=S.prog},c={fmt:fmt(),typeId:S.typeId||null,catId:S.catId||null,url:S.url.trim(),name:S.name,onProgress};
    try{
      await fetchPages(on());
      if(tpl){const r=await createTemplates({...c,pages:on()});toast(r.length>1?`${r.length} plantillas creadas`:"Plantilla creada");location.hash=r.length>1?"#/plantillas":`#/plantilla/${r[0].id}`}
      else{const r=await createReady({...c,groups:groups(),how:S.how,order:one()?"first":S.order,sched:{...sch()},link:S.design?{sync:S.sync&&canSync(),every:S.every,checked_at:new Date().toISOString(),design:S.design.id,updated_at:S.design.updated_at,known:S.pages.map(p=>p.id),per:S.per||1}:null});toast("Lista creada en modo Prueba");location.hash=`#/automatizaciones/${r.id}`}
    }catch(er){toast(er.message||String(er),{kind:"err"});S.busy=false;render()}
  }
  render();
  const q=new URLSearchParams(location.search).get("canva");
  if(q){history.replaceState(null,"",location.pathname+location.hash);toast({ok:"Canva conectado",cancelado:"Conexión cancelada",caducado:"La autorización caducó: inténtalo otra vez"}[q]||"Canva no aceptó la conexión",q==="ok"?{}:{kind:"err"})}
  canva.status().then(s=>{S.conn=s.connected;if(!s.connected&&!s.secret){S.conn="err";S.cerr="Falta guardar la clave secreta de Canva en Supabase."}}).catch(e=>{S.conn="err";S.cerr=e.message}).finally(()=>{if(!S.busy)render()});
  return ()=>{};
}
