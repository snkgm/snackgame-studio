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
  if(!(o.strokeWidth>0))o.set({strokeWidth:txt?4:6,stroke:o._fill&&o._fill!=="transparent"?o._fill:"#000000"});
}
