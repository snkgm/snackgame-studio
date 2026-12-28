import {store} from "./store.js?v=20261228d";
import {mountCenter} from "../center/center.js?v=20261228d";
import {mountSettings} from "../center/settings.js?v=20261228d";
import {mountEditor} from "../editor/editorView.js?v=20261228d";
import {mountTemplates} from "../center/templates.js?v=20261228d";
import {mountAutomations,mountCampaign} from "../center/automations.js?v=20261228e";
import {mountCampaignNew} from "../center/campaignNew.js?v=20261228d";
import {mountReadyNew} from "../center/readyNew.js?v=20261228f";
import {CONFIG} from "./config.js?v=20261228d";
import {auth} from "./auth.js?v=20261228d";
import {closeMenu} from "./ui.js?v=20261228d";
import {initNotify} from "./notify.js?v=20261228d";
import {initTips} from "./tips.js?v=20261228d";
initTips();
let view=document.getElementById("view");
let cleanup=null,token=0;
let lastHash=location.hash;
async function route(){
  const nh=location.hash;
  if(window.__leaveGuard&&nh!==lastHash&&window.__leaveGuard(()=>{lastHash="";window.__leaveGuard=null;location.hash=nh})){history.replaceState(null,"",lastHash||"#/");return}
  lastHash=nh;
  const my=++token;
  cleanup?.();cleanup=null;closeMenu();const fresh=view.cloneNode(false);view.replaceWith(fresh);view=fresh;
  const [a,id,id2]=location.hash.replace(/^#\/?/,"").split("/");
  const ed=a==="editor"||a==="plantilla",mob=matchMedia("(max-width:720px)").matches;
  if(ed&&mob){document.body.classList.remove("is-editor");document.querySelectorAll("[data-nav]").forEach(n=>n.classList.remove("is-on"));
    view.innerHTML='<div class="mnote"><h1>Editor solo en ordenador</h1><p class="hint">Editar imágenes y plantillas desde el móvil está desactivado para evitar errores. Desde aquí puedes revisar, programar y seguir tus publicaciones.</p><a class="btn btn--accent" href="#/">Volver a publicaciones</a></div>';return}
  document.body.classList.toggle("is-editor",ed);
  document.querySelectorAll("[data-nav]").forEach(n=>n.classList.toggle("is-on",n.dataset.nav===(a||"")));
  let c;
  if(a==="editor"&&id&&((store.post(id)||{}).assets||{}).meta?.ready){document.body.classList.remove("is-editor");const rp=store.post(id);view.innerHTML=`<div class="mnote"><h1>Imagen de Canva</h1><p class="hint">Esta publicación es una imagen terminada: se edita en Canva. Aquí puedes cambiar su fecha, descripción y modo desde la lista.</p><a class="btn btn--accent" href="#/automatizaciones${rp.campaign_id?"/"+rp.campaign_id:""}">Ir a la lista</a></div>`;c=()=>{}}
  else if(a==="editor"&&id){store.flush();c=await mountEditor(view,id,{from:id2})}
  else if(a==="plantilla"&&id){store.flush();c=await mountEditor(view,id,{template:true})}
  else if(a==="plantillas"&&id==="canva")c=mountReadyNew(view,{tpl:true});
  else if(a==="plantillas")c=mountTemplates(view);
  else if(a==="automatizaciones"&&id==="nueva")c=mountCampaignNew(view,id2);
  else if(a==="automatizaciones"&&(id==="canva"||id==="imagenes"))c=mountReadyNew(view);
  else if(a==="automatizaciones"&&id)c=mountCampaign(view,id);
  else if(a==="automatizaciones")c=mountAutomations(view);
  else if(a==="ajustes")c=mountSettings(view);
  else c=mountCenter(view);
  if(my!==token){c?.();return}
  cleanup=c;
}
function gate(){
  const f=document.createElement("form");f.className="login";
  f.innerHTML=`<div class="login__box"><h1>Snack<span>Game</span> Studio</h1><div class="field"><label for="lg-e">Email</label><input class="input" id="lg-e" type="email" autocomplete="username" required></div><div class="field"><label for="lg-p">Contraseña</label><input class="input" id="lg-p" type="password" autocomplete="current-password" required></div><input class="hp" id="lg-w" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><div id="lg-cf"></div><p class="login__err" id="lg-m" role="alert"></p><button class="btn btn--accent">Entrar</button></div>`;
  document.body.appendChild(f);f.querySelector("#lg-e").focus();
  let cf="";
  if(CONFIG.TURNSTILE_SITEKEY){const sc=document.createElement("script");sc.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";sc.onload=()=>window.turnstile.render("#lg-cf",{sitekey:CONFIG.TURNSTILE_SITEKEY,theme:"dark",callback:t=>{cf=t}});document.head.appendChild(sc)}
  f.onsubmit=async e=>{e.preventDefault();if(f.querySelector("#lg-w").value)return;if(CONFIG.TURNSTILE_SITEKEY&&!cf){f.querySelector("#lg-m").textContent="Completa la verificación";return}const b=f.querySelector("button");b.disabled=true;try{await auth.login(f.querySelector("#lg-e").value.trim(),f.querySelector("#lg-p").value,cf);f.remove();start()}catch(er){f.querySelector("#lg-m").textContent=er.message;b.disabled=false;f.querySelector("#lg-p").value="";if(window.turnstile){cf="";try{window.turnstile.reset()}catch{}}}};
}
function start(){
  const lo=document.getElementById("logout");if(lo&&auth.ok()){lo.hidden=false;lo.onclick=()=>auth.logout()}
  addEventListener("hashchange",route);route();initNotify();
}
auth.ok()||!CONFIG.AUTH_REQUIRED?start():gate();
