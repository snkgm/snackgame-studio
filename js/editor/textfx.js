export const isClear=f=>f==null||f===""||f==="transparent"||/^rgba\(.*,\s*0\)$/.test(f);
export function toggleCaps(o){
  if(o.caps){o.caps=false;if(o.capsRaw&&o.capsRaw.toUpperCase()===o.text)o.set("text",o.capsRaw);o.capsRaw=null}
  else{o.caps=true;o.capsRaw=o.text;o.set("text",o.text.toUpperCase())}
  o.initDimensions?.();o.setCoords()
}
export function toggleNoFill(o){
  const txt=/text/i.test(o.type||"");
  if(isClear(o.fill)){o.set("fill",o._fill||"#ffffff");return}
  if(typeof o.fill==="string")o._fill=o.fill;
  o.set("fill","transparent");
  const c=o._fill&&o._fill!=="transparent"?o._fill:"#000000";
  if(txt)o.set({stroke:c,strokeWidth:Math.max(o.strokeWidth||0,4)});else if(!(o.strokeWidth>0))o.set({stroke:c,strokeWidth:6});
}
export function autoFit(o){
  if(!o||!o.afit||!/textbox/i.test(o.type||""))return;
  const max=Math.max(8,Math.round(o.afmax||o.fontSize)),n=(o.text||"").split("\n").length,W=o.afw||o.width;
  o.set({scaleX:1,scaleY:1});
  const ok=s=>{o.set({fontSize:s,width:W});o.initDimensions();const L=o.textLines||o._textLines||[];return L.length<=n&&o.width<=W+.5};
  let lo=8,hi=max;
  if(!ok(max)){while(lo<hi){const m=Math.ceil((lo+hi)/2);if(ok(m))lo=m;else hi=m-1}ok(lo)}
  o.set("width",W);o.initDimensions();o.dirty=true;o.setCoords()
}
export function toggleAutoFit(o){
  if(o.afit){o.afit=false;if(o.afmax){o.set("fontSize",o.afmax);o.initDimensions?.()}o.afmax=null;o.afw=null}
  else{o.afit=true;o.afmax=Math.round(o.fontSize*(o.scaleY||1));o.afw=o.width;autoFit(o)}
}
