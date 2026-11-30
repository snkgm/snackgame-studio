import {withHeadless} from "./headless.js?v=20261130g";
import {fmtById} from "../app/formats.js?v=20261130g";
import {BG_DEFAULT} from "../img/background.js?v=20261130g";
import {FLOOR_DEFAULT} from "../img/fx.js?v=20261130g";
import {applyPfx} from "../editor/photofx.js?v=20261130g";
import {safeOf} from "./skeleton.js?v=20261130g";
import {store} from "../app/store.js?v=20261130g";
import {db} from "../app/db.js?v=20261130g";
export const FM="story-9x16";
const SAMPLE={name:"Inosuke Hashibira",collection:"Demon Slayer",hashtag:"#FunkoPOPs!",web:"snackgame.es"};
export const IDEAS=[
 {n:1,name:"El protagonista del día",t:"HOY LE TOCA A...",s:"{name} tiene todo para convertirse en tu próxima adquisición."},
 {n:2,name:"Un pequeño capricho",t:"TE MERECES ESTE CAPRICHO",s:"No necesitas una excusa para llevarte {name}."},
 {n:3,name:"Fíjate en los detalles",t:"MIRA ESTO DE CERCA",s:"Los detalles de {name} merecen mucho más que una mirada rápida."},
 {n:4,name:"Tu próxima incorporación",t:"¿LE HACES UN HUECO?",s:"{name} podría ser la próxima incorporación de tu colección."},
 {n:5,name:"El antojo del día",t:"HOY SE ANTOJA ALGO DE ESTO",s:"{name} está esperando a que lo pruebes."},
 {n:6,name:"Regalo encontrado",t:"ESTO QUEDA BIEN ENVUELTO",s:"Si buscas un regalo para alguien fan de {collection}, aquí tienes una idea.",alt:"Si buscas un regalo para un fan, aquí tienes una idea."},
 {n:7,name:"No es cualquier producto",t:"ESTO TIENE SU ENCANTO",s:"{name} es de esas cosas que llaman la atención sin pedir permiso."},
 {n:8,name:"El personaje de hoy",t:"EL PERSONAJE DE HOY ES...",s:"{name}, directamente desde {collection}.",alt:"{name}, directamente desde su universo."},
 {n:9,name:"Directamente desde tu universo favorito",t:"UN TROZO DE {collection} EN TU ESTANTERÍA",talt:"UN TROZO DE TU UNIVERSO EN TU ESTANTERÍA",s:"Este artículo lleva tu fandom directamente a casa."},
 {n:10,name:"Para verdaderos fans",t:"SI CONOCES A {name}, SABES",s:"Un imprescindible para quienes siguen {collection}.",alt:"Un imprescindible para los verdaderos fans."},
 {n:11,name:"Tu universo, tu colección",t:"TU FANDOM NO SE QUEDA EN LA PANTALLA",s:"Descubre este artículo de {collection} y llévate un pedacito de su universo.",alt:"Descubre este artículo y llévate un pedacito de su universo."},
 {n:12,name:"La colección continúa",t:"¿CUÁL TE FALTA?",s:"Una nueva pieza de {collection} para seguir completando tu colección.",alt:"Una nueva pieza para seguir completando tu colección."},
 {n:13,name:"Un clásico nunca falla",t:"HAY PERSONAJES QUE NO PASAN DE MODA",s:"{name} sigue teniendo un sitio especial entre los fans."},
 {n:14,name:"Adivina quién es",t:"¿RECONOCES A ESTE PERSONAJE?",s:"Una pista: pertenece al universo de {collection}.",alt:"Una pista: seguro que lo has visto en tus universos favoritos.",silhouette:true},
 {n:15,name:"Vista de cerca",t:"¿SABES QUIÉN ES SOLO POR ESTE DETALLE?",s:"Un primer plano de {name}."},
 {n:16,name:"El factor sorpresa",t:"NUNCA SABES QUÉ TE PUEDE TOCAR",s:"Cada sobre, caja o paquete puede guardar una sorpresa."},
 {n:17,name:"Esto tiene historia",t:"UN PRODUCTO, MIL HISTORIAS",s:"¿Qué recuerdos te trae {collection}?",alt:"¿Qué recuerdos te trae {name}?"},
 {n:18,name:"Esto está en SnackGame",t:"SÍ, LO TENEMOS EN TIENDA",s:"{name} te espera en SnackGame, Palacio de Hielo."},
 {n:19,name:"Un vistazo a lo que tenemos",t:"Y ESTO ES SOLO UNA PARTE",s:"Funkos, figuras, cartas, juguetes y mucho más por descubrir."},
 {n:20,name:"Tu próximo descubrimiento",t:"PUEDE QUE NO SUPIERAS QUE LO NECESITABAS",s:"Descubre {name} y muchos más en nuestra sección En tienda de SnackGame.es."},
 {n:21,name:"El plan de hoy",t:"UNA PARADA PARA LOS FANS",s:"Estamos en C.C. Palacio de Hielo, Planta 1. Ven a descubrir tu próximo favorito."}
];
export const typeNameOf=i=>"Historia "+String(i.n).padStart(2,"0")+" · "+i.name;
const tok=s=>(s.match(/\{(\w+)\}/)||[])[1]||"";
function txt(ed,{text,alt,name,top,props,rule}){
  const f=tok(text),o=ed.addText({text,name,field:f||undefined,top,props});
  if(f){o.set("pattern",text);rule={...rule,...(alt?{alt}:{})}}
  o.set("rule",rule);return o;
}
export async function buildStory(idea){
  const fmt=fmtById(FM);
  return withHeadless(async ed=>{
    const s=safeOf(FM);
    await ed.loadData(null,fmt);ed.tplMode=true;
    ed.cfg={bg:{...BG_DEFAULT},product:{removeBg:true},safe:{...s},msym:{h:true,v:true},mshow:1};
    ed.palette=["#3b2f8f","#8f2f6a","#ffb400"];ed.product=SAMPLE;
    await ed.applyBg();
    const W=ed.W,H=ed.H,mx=s.l,top=s.t,bot=H-s.b,tw=W-mx*2,y0=top+Math.round(H*.045);
    ed.addText({text:"#Hashtag",name:"Hashtag",field:"hashtag",top:y0,props:{width:tw,fontSize:37,fontWeight:700,fontFamily:"Montserrat"}}).set("rule",{color:"contrast"});
    const T=txt(ed,{text:idea.t,alt:idea.talt,name:"Título",top:y0+60,props:{width:tw,fontSize:140,fontWeight:400,fontFamily:"Anton",lineHeight:.95},rule:{fit:true,max:140,maxH:300,upper:true,color:"contrast"}});
    const S=txt(ed,{text:idea.s,alt:idea.alt,name:"Subtítulo",top:y0+60+300+16,props:{width:tw,fontSize:51,fontWeight:700,fontFamily:"Montserrat",fontStyle:"italic"},rule:{fit:true,max:51,maxH:190,min:28,color:"accent"}});
    ed.addText({text:"Snackgame.es",name:"Dirección web",role:"web",top:bot-70,props:{width:tw,fontSize:48,fontWeight:400,fontFamily:"Anton"}}).set({rule:{color:"contrast"},shadow:null});
    const c=document.createElement("canvas");c.width=400;c.height=520;const x=c.getContext("2d");
    const g=x.createLinearGradient(0,0,0,520);g.addColorStop(0,"#ffffff");g.addColorStop(1,"#cfcfe0");x.fillStyle=g;x.beginPath();x.roundRect(40,10,320,500,48);x.fill();
    const o=await ed.setProductImage(c.toDataURL("image/png"),{place:false});
    o.set("rule",{...ed.ruleOf(o),cy:.633,maxW:.9,maxH:.297,shadow:false,floor:{...FLOOR_DEFAULT,blur:42}});
    if(idea.silhouette){o.pfx={duo:100,duoA:"#000000",duoB:"#000000"};applyPfx(o)}
    ed.placeProduct(o);o.set("name","Producto (ejemplo)");
    ed.applyFields();
    S.set("top",Math.round(T.top+T.getScaledHeight()+32));S.setCoords();ed.applyFields();
    return {data:{...ed.toData(),sample:SAMPLE},blob:await ed.thumbBlob()};
  });
}
export async function seedStories(progress=()=>{}){
  if(!store.loaded)await store.load();
  let made=0,upd=0;
  for(const idea of IDEAS){
    const nm=typeNameOf(idea);progress(idea.n,IDEAS.length,nm);
    let ty=store.types.find(t=>t.name===nm);if(!ty)ty=await store.addLookup("post_types",nm);
    const {data,blob}=await buildStory(idea);
    const ex=store.templates.find(t=>t.type_id===ty.id&&t.format===FM);
    const id=ex?ex.id:crypto.randomUUID();let thumb=ex?ex.thumb_url:null;
    try{thumb=await db.upload(`thumbs/t-${id}.jpg`,blob)}catch{}
    if(ex){await store.patchTemplate(id,{data,thumb_url:thumb,format:FM});upd++}
    else{await store.createTemplate({id,name:nm,type_id:ty.id,category_id:null,format:FM,data,thumb_url:thumb,is_default:false});made++}
  }
  return {made,upd};
}
