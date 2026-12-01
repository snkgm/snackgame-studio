import {withHeadless} from "./headless.js?v=20261201d";
import {buildSkeleton} from "./skeleton.js?v=20261201d";
import {fmtById} from "../app/formats.js?v=20261201d";
import {cutoutFor} from "../img/matting.js?v=20261201d";
import {extractPalette} from "../img/color.js?v=20261201d";
const loadImg=u=>new Promise((res,rej)=>{const i=new Image();i.crossOrigin="anonymous";i.onload=()=>res(i);i.onerror=()=>rej(new Error("No se pudo cargar la imagen del producto"));i.src=u});
export async function composePost({tplData,fmtId,product,names,blob,onProgress,cutUrl,bgOverride}){
  const fmt=fmtById(fmtId);
  const data=tplData||await buildSkeleton(fmtId,names);
  return withHeadless(async ed=>{
    await ed.loadData(JSON.parse(JSON.stringify(data)),fmt);
    ed.product={...(product||{})};
    if(bgOverride)ed.cfg.bg={...ed.bgCfg,...bgOverride};
    const orig=product&&product.image;let prodUrl=null,palette=null;
    if(orig){
      const rm=!ed.cfg.product||ed.cfg.product.removeBg!==false;
      prodUrl=cutUrl||(rm?await cutoutFor(orig,{blob,onProgress}):orig);
      palette=extractPalette(await loadImg(prodUrl));
    }
    const n=ed.slides?ed.slides.length:1;
    for(let i=0;i<n;i++){
      if(i>0)await ed.gotoSlide(i);
      if(prodUrl&&(ed.productLayer()||!ed.slides))await ed.setProductImage(prodUrl,{orig});
      if(palette)ed.palette=palette;
      if(ed.cfg.bg&&(ed.cfg.bg.mode==="auto"||bgOverride))await ed.applyBg();else ed.applyColorRules();
      ed.applyFields();
    }
    if(ed.slides)await ed.gotoSlide(0);
    const thumb=await ed.thumbBlob();
    return {data:ed.toData(),product:ed.product,thumb,cutUrl:prodUrl};
  });
}
const grp=(a,n)=>{const g=[];for(let i=0;i<a.length;i+=n)g.push(a.slice(i,i+n));return g};
export async function composeMulti({tplData,fmtId,product,names,cutUrls:allCuts,origs:allOrigs,bgOverride,onStage}){
  const fmt={...fmtById(fmtId)};
  let base=tplData||await buildSkeleton(fmtId,names);
  const c0=base.slides&&base.slides.length?base.slides[0]:base.c;
  const per=Math.max(1,...((c0&&c0.objects)||[]).filter(o=>o.role==="product").map(o=>o.slot||1));
  const ord=base.cfg&&base.cfg.photoOrder,sw=g=>ord&&g.length>1&&ord.length===g.length?ord.map(i=>g[i-1]).filter(Boolean):g;
  const cutUrls=grp(allCuts,per).map(sw),origs=allOrigs&&grp(allOrigs,per).map(sw),multi=cutUrls.length>1;
  const ts=multi&&base.slides&&base.slides.length>1?base.slides:null;
  base={...base,c:multi?undefined:c0,slides:multi?(ts?ts.slice(0,cutUrls.length):[c0]):undefined};
  if(multi)fmt.slides=true;
  return withHeadless(async ed=>{
    await ed.loadData(JSON.parse(JSON.stringify(base)),fmt);
    ed.product={...(product||{})};
    if(bgOverride)ed.cfg.bg={...ed.bgCfg,...bgOverride};
    onStage?.("analyzing");
    ed.palette=extractPalette(await loadImg(cutUrls[0][0]));
    onStage?.("background");
    const fill=async i=>{const g=cutUrls[i];for(let k=0;k<g.length;k++)await ed.setProductImage(g[k],{orig:origs&&origs[i][k],slot:k+1});ed.productLayers().filter(o=>(o.slot||1)>g.length).forEach(o=>ed.canvas.remove(o));ed.applyFloorShadow()};
    await fill(0);
    if(ed.cfg.bg&&(ed.cfg.bg.mode==="auto"||bgOverride))await ed.applyBg();else ed.applyColorRules();
    ed.applyFields();
    onStage?.("composing");
    const warnings=ed.fitReport();
    let bgBlob=null;
    try{const b=ed.bgLayer();if(b)bgBlob=await (await fetch(b.toDataURL({format:"jpeg",quality:.85}))).blob()}catch{}
    for(let i=1;i<cutUrls.length;i++){
      if(ts&&i<ts.length){await ed.gotoSlide(i);await fill(i);if(ed.cfg.bg&&(ed.cfg.bg.mode==="auto"||bgOverride))await ed.applyBg();else ed.applyColorRules();ed.applyFields()}
      else{await ed.newSlide(true);await fill(i)}
    }
    if(ed.slides)await ed.gotoSlide(0);
    const finals=(await ed.exportAll("jpg")).map(s=>s.blob);
    const thumb=await ed.thumbBlob();
    return {data:ed.toData(),product:ed.product,thumb,finals,bgBlob,warnings};
  });
}
