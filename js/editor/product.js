import {modal,toast,esc} from "../app/ui.js?v=20261201l";
import {cutoutFor,uploadOriginal} from "../img/matting.js?v=20261201l";
import {extractPalette} from "../img/color.js?v=20261201l";
import {store} from "../app/store.js?v=20261201l";
import {fetchProduct} from "../studio/gallery.js?v=20261201l";
import {productSearchHtml,bindProductSearch} from "../studio/productSearch.js?v=20261201l";
const img=u=>new Promise((res,rej)=>{const i=new Image();i.crossOrigin="anonymous";i.onload=()=>res(i);i.onerror=()=>rej(new Error("No se pudo cargar la imagen"));i.src=u});
export async function applyProductImage(ed,{orig,blob,remove,method,tol,holes,force,target,slot=1},onProgress){
  const isProd=!target||target.role==="product",n=target?(target.slot||1):slot;
  const rm=remove??(!ed.cfg.product||ed.cfg.product.removeBg!==false);
  const url=rm?await cutoutFor(orig,{blob,onProgress,method,tol,holes,force}):orig;
  if(!isProd){await ed.replaceImage(target,url,{orig});ed.canvas.setActiveObject(target);ed.commit();return target}
  const had=!!ed.productLayer(n);
  const o=await ed.setProductImage(url,{orig,slot:n,target});
  if(!had&&!(o.rule&&o.rule.floor))ed.autoFloor(o);
  if(n===1){ed.palette=extractPalette(await img(url));if(ed.cfg.bg&&ed.cfg.bg.mode==="auto")await ed.applyBg();else ed.applyColorRules()}
  ed.canvas.setActiveObject(o);ed.applyFields();ed.commit();return o;
}
export async function restoreOriginal(ed,o){
  const u=o.orig||o.getSrc();
  if(o.role==="product"){await ed.setProductImage(u,{orig:o.orig,slot:o.slot||1,target:o})}else await ed.replaceImage(o,u,{orig:o.orig});
  ed.commit();
}
export function openProductPicker(ed,afterApply,{slot=1}={}){
  let pick=null,gal=null,sel=[0];const MX=slot>1?1:2;
  const m=modal(slot>1?"Producto "+slot:"Producto",productSearchHtml(),{ok:"Usar este producto",wide:true,onOk:async()=>{
    if(!pick)throw new Error("Elige un producto o sube una imagen");
    const t=toast("Preparando producto…",{ms:600000});
    try{
      let orig=pick.product.image;const extra=pick.extra;
      if(pick.blob)orig=await uploadOriginal(pick.blob);
      const say=msg=>{t.querySelector("span").textContent=msg};
      if(slot>1){await applyProductImage(ed,{orig,blob:pick.blob,slot,target:ed.productLayer(slot)||undefined},say);afterApply?.();t.close();toast("Producto "+slot+" aplicado");return}
      const {image,preview,...fields}=pick.product;
      const pp=store.presetFor(pick.product);
      ed.product={...ed.product,...fields,...(pp?pp.fields:{}),image:orig};
      if(pp&&pp.bg){ed.cfg.bg={...ed.bgCfg,...pp.bg};await ed.applyBg()}
      const p1=await applyProductImage(ed,{orig,blob:pick.blob,slot:1},say);
      if(extra){
        ed.product.image2=extra;
        try{await applyProductImage(ed,{orig:extra,slot:2},say)}catch{await ed.setProductImage(extra,{orig:extra,slot:2});ed.commit()}
        ed.canvas.setActiveObject(p1);ed.canvas.requestRenderAll();
      }
      afterApply?.();t.close();toast(extra?"Producto aplicado con 2 imágenes":"Producto aplicado");
    }catch(e){t.close();throw e}
  }});
  const root=m.el.querySelector(".psearch"),th=(u,w=160)=>{try{const x=new URL(u);x.searchParams.set("width",w);return x.toString()}catch{return u}};
  root.insertAdjacentHTML("afterbegin",`<div class="row"><input class="input" id="pu" placeholder="Pega un enlace de snackgame.es/products/…" autocomplete="off"><button class="btn" type="button" data-pu>Cargar enlace</button></div>`);
  root.insertAdjacentHTML("beforeend",`<div class="pgal" id="pg" hidden></div>`);
  const G=root.querySelector("#pg"),box=root.querySelector("#ps-s");
  const upd=()=>{if(!gal)return;const a=sel.map(i=>gal.images[i]).filter(Boolean);
    pick={product:{...gal.product,image:a[0]?.src||gal.product.image},extra:a[1]?.src||null,blob:null};
    G.querySelectorAll(".pg").forEach((b,i)=>{const k=sel.indexOf(i);b.classList.toggle("is-on",k>=0);b.dataset.n=k>=0?k+1:""});
    box.hidden=false;box.innerHTML=`<img src="${esc(th(pick.product.image,96))}" alt=""><div><b>${esc(pick.product.name)}</b><span>${esc([pick.product.price,pick.product.collection].filter(Boolean).join(" · "))}${pick.extra?" · 2 imágenes":""}</span></div>`};
  async function loadGal(url){
    G.hidden=false;G.innerHTML='<div class="hint">Leyendo la ficha…</div>';
    try{gal=await fetchProduct(url);sel=gal.images.length?[0]:[];
      G.innerHTML=`<div class="hint">${slot>1?"Elige la imagen del producto "+slot:"Elige 1 o 2 imágenes (la 1.ª es el producto 1, la 2.ª el producto 2)"}</div><div class="pg__r">${gal.images.map((im,i)=>`<button type="button" class="pg" data-i="${i}"><img src="${esc(th(im.src))}" alt="" loading="lazy"></button>`).join("")}</div>`;upd()}
    catch(e){gal=null;G.innerHTML=`<div class="hint">${esc(e.message)}</div>`}
  }
  G.addEventListener("click",e=>{const b=e.target.closest(".pg");if(!b)return;const i=+b.dataset.i,k=sel.indexOf(i);
    if(k>=0){if(sel.length>1)sel.splice(k,1)}else if(sel.length<MX)sel.push(i);else sel[MX-1]=i;upd()});
  const go=()=>{const v=root.querySelector("#pu").value.trim();if(v)loadGal(v)};
  root.querySelector("[data-pu]").onclick=go;root.querySelector("#pu").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();go()}});
  root.querySelector("#pu").addEventListener("paste",()=>setTimeout(go,50));
  bindProductSearch(m.el,p=>{pick=p;gal=null;G.hidden=true;if(p.product&&p.product.handle)loadGal("https://snackgame.es/products/"+p.product.handle)});
}
