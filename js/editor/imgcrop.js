import {modal,toast} from "../app/ui.js?v=20261201j";
import {Point} from "../../vendor/fabric.min.mjs?v=20261201j";
import {applyProductImage} from "./product.js?v=20261201j";
import {uploadOriginal} from "../img/matting.js?v=20261201j";
const RATIOS=[["Libre",0],["1:1",1],["4:5",4/5],["3:4",3/4],["9:16",9/16],["16:9",16/9]];
const MIN=16,HIT=12;
const HS={nw:[0,0],n:[.5,0],ne:[1,0],e:[1,.5],se:[1,1],s:[.5,1],sw:[0,1],w:[0,.5]};
const CUR={nw:"nwse-resize",se:"nwse-resize",ne:"nesw-resize",sw:"nesw-resize",n:"ns-resize",s:"ns-resize",e:"ew-resize",w:"ew-resize",move:"move"};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function openCrop(ed,o,done){
  const el=o._originalElement||o.getElement(),nw=el.naturalWidth||el.width,nh=el.naturalHeight||el.height;
  const R={x:clamp(o.cropX||0,0,nw-MIN),y:clamp(o.cropY||0,0,nh-MIN),w:Math.min(o.width,nw),h:Math.min(o.height,nh)};
  const S={ratio:0,s:1,ox:0,oy:0,drag:null};
  const html=`<div class="ptc"><div class="ptc__stage" id="cr-st"><canvas id="cr-c"></canvas></div>
<div class="ptc__side"><div class="field"><label>Proporción</label><div class="seg" id="cr-r">${RATIOS.map(([l,v],i)=>`<button type="button" data-i="${i}" class="${i===0?"is-on":""}">${l}</button>`).join("")}</div></div>
<div class="field"><label>Tamaño del corte: <b id="cr-sz"></b></label></div>
<button class="btn" type="button" data-a="full">Imagen completa</button>
<p class="hint">Arrastra el recuadro para moverlo y los tiradores para cambiar su tamaño. Después puedes volver atrás con «Recuperar encuadre original».</p></div></div>`;
  const m=modal("Cortar imagen",html,{ok:"Aplicar corte",wide:true,onOk:async()=>{
    const x=Math.round(R.x),y=Math.round(R.y),w=Math.max(MIN,Math.round(R.w)),h=Math.max(MIN,Math.round(R.h));
    const t=toast("Cortando imagen…",{ms:600000});
    try{
      const c=document.createElement("canvas");c.width=w;c.height=h;const g2=c.getContext("2d",{willReadFrequently:true});g2.drawImage(el,x,y,w,h,0,0,w,h);
      const d=g2.getImageData(0,0,w,h).data;let alpha=false;for(let i=3;i<d.length;i+=4)if(d[i]<250){alpha=true;break}
      const blob=await new Promise(r=>c.toBlob(r,alpha?"image/png":"image/jpeg",.95)),url=await uploadOriginal(blob);
      const ox=o.cropX||0,oy=o.cropY||0,P=new Point((x+w/2)-ox-o.width/2,(y+h/2)-oy-o.height/2).transform(o.calcTransformMatrix()),sx=o.scaleX,sy=o.scaleY;
      const base=o.cropBase||{orig:o.orig||o.getSrc(),src:o.getSrc(),rect:{x,y,w,h,W:nw,H:nh}};
      await applyProductImage(ed,{orig:url,remove:false,target:o});
      o.cropBase=base;
      if(o.role!=="product"){o.set({scaleX:sx,scaleY:sy});o.setPositionByOrigin(P,"center","center")}
      o.setCoords();ed.canvas.requestRenderAll();ed.commit();done?.();t.close();toast("Imagen cortada");
    }catch(e){t.close();throw e}
  }});
  const $=q=>m.el.querySelector(q),st=$("#cr-st"),cv=$("#cr-c"),g=cv.getContext("2d");let dpr=1;
  const toS=(x,y)=>[x*S.s+S.ox,y*S.s+S.oy],toI=(x,y)=>[(x-S.ox)/S.s,(y-S.oy)/S.s];
  const fit=()=>{const W=st.clientWidth,H=st.clientHeight;S.s=Math.min(W/nw,H/nh)*.92;S.ox=(W-nw*S.s)/2;S.oy=(H-nh*S.s)/2};
  const size=()=>{$("#cr-sz").textContent=`${Math.round(R.w)} × ${Math.round(R.h)} px`};
  const draw=()=>{
    const W=st.clientWidth,H=st.clientHeight;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
    const [ix,iy]=toS(0,0),iw=nw*S.s,ih=nh*S.s;
    g.save();g.beginPath();g.rect(ix,iy,iw,ih);g.clip();
    g.fillStyle="#2a2f3a";g.fillRect(ix,iy,iw,ih);g.fillStyle="#353b48";
    for(let yy=0;yy<ih;yy+=16)for(let xx=(yy/16%2)*16;xx<iw;xx+=32)g.fillRect(ix+xx,iy+yy,16,16);
    g.restore();g.drawImage(el,ix,iy,iw,ih);
    const [x0,y0]=toS(R.x,R.y),cw=R.w*S.s,ch=R.h*S.s;
    g.fillStyle="rgba(0,0,0,.6)";
    g.fillRect(ix,iy,iw,y0-iy);g.fillRect(ix,y0+ch,iw,iy+ih-y0-ch);g.fillRect(ix,y0,x0-ix,ch);g.fillRect(x0+cw,y0,ix+iw-x0-cw,ch);
    g.strokeStyle="rgba(255,255,255,.35)";g.lineWidth=1;g.beginPath();
    for(let i=1;i<3;i++){g.moveTo(x0+cw*i/3,y0);g.lineTo(x0+cw*i/3,y0+ch);g.moveTo(x0,y0+ch*i/3);g.lineTo(x0+cw,y0+ch*i/3)}
    g.stroke();
    g.strokeStyle="#ffb400";g.lineWidth=2;g.strokeRect(x0,y0,cw,ch);
    g.fillStyle="#fff";
    for(const k in HS){const hx=x0+cw*HS[k][0],hy=y0+ch*HS[k][1];g.fillRect(hx-4,hy-4,8,8);g.strokeRect(hx-4,hy-4,8,8)}
    size();
  };
  let lw=0,lh=0;
  const resize=()=>{const W=st.clientWidth,H=st.clientHeight;if(W===lw&&H===lh)return;lw=W;lh=H;dpr=window.devicePixelRatio||1;cv.width=st.clientWidth*dpr;cv.height=st.clientHeight*dpr;fit();draw()};
  const hit=(px,py)=>{
    const [x0,y0]=toS(R.x,R.y),cw=R.w*S.s,ch=R.h*S.s;
    for(const k in HS)if(Math.abs(px-(x0+cw*HS[k][0]))<=HIT&&Math.abs(py-(y0+ch*HS[k][1]))<=HIT)return k;
    return px>x0&&px<x0+cw&&py>y0&&py<y0+ch?"move":"";
  };
  const fitRatio=r=>{
    if(!r)return;
    const cx=R.x+R.w/2,cy=R.y+R.h/2;let w=R.w,h=R.h;
    if(w/h>r)w=h*r;else h=w/r;
    const mx=Math.min(cx,nw-cx)*2,my=Math.min(cy,nh-cy)*2;
    if(w>mx){w=mx;h=w/r}if(h>my){h=my;w=h*r}
    Object.assign(R,{w,h,x:cx-w/2,y:cy-h/2});
  };
  const resizeBy=(k,px,py)=>{
    const [ix,iy]=toI(px,py),A=S.drag.r0,r=S.ratio,hx=HS[k][0],hy=HS[k][1];
    const ax=hx===1?A.x:hx===0?A.x+A.w:null,ay=hy===1?A.y:hy===0?A.y+A.h:null;
    let L=A.x,T=A.y,Rr=A.x+A.w,B=A.y+A.h;
    if(hx===0)L=clamp(ix,0,Rr-MIN);else if(hx===1)Rr=clamp(ix,L+MIN,nw);
    if(hy===0)T=clamp(iy,0,B-MIN);else if(hy===1)B=clamp(iy,T+MIN,nh);
    if(r){
      let w=Rr-L,h=B-T;
      if(hx!==.5&&hy!==.5){
        w=Math.max(w,h*r);h=w/r;
        const mw=hx===0?ax:nw-ax,mh=hy===0?ay:nh-ay;
        if(w>mw){w=mw;h=w/r}if(h>mh){h=mh;w=h*r}
        L=hx===0?ax-w:ax;T=hy===0?ay-h:ay;Rr=L+w;B=T+h;
      }else if(hx!==.5){
        const cy=A.y+A.h/2;h=w/r;const mh=Math.min(cy,nh-cy)*2;if(h>mh){h=mh;w=h*r;if(hx===0)L=Rr-w;else Rr=L+w}
        T=cy-h/2;B=cy+h/2;
      }else{
        const cx=A.x+A.w/2;w=h*r;const mw=Math.min(cx,nw-cx)*2;if(w>mw){w=mw;h=w/r;if(hy===0)T=B-h;else B=T+h}
        L=cx-w/2;Rr=cx+w/2;
      }
    }
    Object.assign(R,{x:L,y:T,w:Rr-L,h:B-T});
  };
  const pos=e=>{const b=cv.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
  cv.addEventListener("pointerdown",e=>{
    const [px,py]=pos(e),k=hit(px,py);if(!k)return;
    cv.setPointerCapture(e.pointerId);S.drag={k,px,py,r0:{...R}};
  });
  cv.addEventListener("pointermove",e=>{
    const [px,py]=pos(e);
    if(!S.drag){cv.style.cursor=CUR[hit(px,py)]||"default";return}
    const d=S.drag;
    if(d.k==="move"){
      const dx=(px-d.px)/S.s,dy=(py-d.py)/S.s;
      R.x=clamp(d.r0.x+dx,0,nw-d.r0.w);R.y=clamp(d.r0.y+dy,0,nh-d.r0.h);
    }else resizeBy(d.k,px,py);
    draw();
  });
  const up=()=>{S.drag=null};
  cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
  $("#cr-r").addEventListener("click",e=>{
    const b=e.target.closest("[data-i]");if(!b)return;
    S.ratio=RATIOS[+b.dataset.i][1];
    $("#cr-r").querySelectorAll("button").forEach(x=>x.classList.toggle("is-on",x===b));
    fitRatio(S.ratio);draw();
  });
  m.el.querySelector("[data-a=full]").addEventListener("click",()=>{
    Object.assign(R,{x:0,y:0,w:nw,h:nh});fitRatio(S.ratio);draw();
  });
  new ResizeObserver(()=>resize()).observe(st);
  resize();
  return m;
}

export async function uncrop(ed,o){
  const b=o.cropBase;if(!b)return false;
  o.cropBase=null;
  const c0=o.getCenterPoint(),sx=o.scaleX,sy=o.scaleY,r=b.rect;
  if(o.role==="product")await ed.setProductImage(b.src,{orig:b.orig,slot:o.slot||1,target:o});
  else{
    await ed.replaceImage(o,b.src,{orig:b.orig});o.set({scaleX:sx,scaleY:sy});
    if(r){const pm=new Point((r.x+r.w/2)-r.W/2,(r.y+r.h/2)-r.H/2).transform(o.calcTransformMatrix());o.setPositionByOrigin(o.getCenterPoint().add(c0.subtract(pm)),"center","center")}
  }
  o.setCoords();ed.canvas.requestRenderAll();ed.commit();return true;
}
