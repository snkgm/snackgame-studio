let el=null,tm=0,cur=null;
const hide=()=>{clearTimeout(tm);tm=0;cur=null;if(el){el.remove();el=null}};
function show(t,txt){
  hide();el=document.createElement("div");el.className="tip";el.setAttribute("role","tooltip");el.textContent=txt;document.body.appendChild(el);cur=t;
  const r=t.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
  let x=r.left+r.width/2-w/2;x=Math.max(8,Math.min(innerWidth-w-8,x));
  let y=r.bottom+8;if(y+h>innerHeight-8)y=r.top-h-8;
  el.style.left=x+"px";el.style.top=Math.max(8,y)+"px";
}
export function initTips(){
  document.addEventListener("pointerover",e=>{
    if(e.pointerType==="touch")return;
    const t=e.target.closest&&e.target.closest("[title],[data-tip]");
    if(!t||t===cur)return;
    if(t.hasAttribute("title")){const v=t.getAttribute("title");if(v){t.dataset.tip=v}t.removeAttribute("title")}
    const txt=t.dataset.tip;if(!txt)return;
    hide();tm=setTimeout(()=>{if(t.isConnected&&cur===t)show(t,txt)},300);cur=t;
  },true);
  document.addEventListener("pointerout",e=>{const t=e.target.closest&&e.target.closest("[data-tip]");if(t&&(!e.relatedTarget||!t.contains(e.relatedTarget)))hide()},true);
  ["pointerdown","keydown","wheel","scroll","blur"].forEach(n=>addEventListener(n,hide,true));
}
