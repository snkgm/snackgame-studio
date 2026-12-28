import {CONFIG} from "./config.js?v=20261228d";
import {auth} from "./auth.js?v=20261228d";
import {db} from "./db.js?v=20261228d";
async function call(body,blob){
  await auth.fresh();
  let r;try{r=await fetch(CONFIG.SUPABASE_URL+"/functions/v1/canva",{method:"POST",headers:db.H,body:JSON.stringify(body)})}catch{throw new Error("No se pudo hablar con la conexión de Canva")}
  if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||"Error de Canva "+r.status);
  return blob?r.blob():r.json();
}
export const canva={
  status:()=>call({action:"status"}),
  connect:async()=>{location.href=(await call({action:"start"})).url},
  load:url=>call({action:"load",url}),
  exportPages:async(design,pages)=>(await call({action:"export",design,pages})).pages,
  image:url=>call({action:"image",url},true),
  sync:id=>call({action:"sync",id})
};
