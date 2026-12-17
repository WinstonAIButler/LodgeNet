/* The organization's brand (Justin, 2026-12-17). A client uploads its branding guide in Settings → Branding guide; Claude reads it
   (api/brand-guide.js) and the brand { color, accent, heading, text, font, btn, header, colors, fonts_named, summary, at } is saved with
   the lodge's data (demo.js snapshot → brand). From then on:
   - the dashboard takes the brand's colors and fonts (CSS variables below), on every load, before the data arrives (a copy is kept
     on this device so a refresh never flashes the old look);
   - the website takes the colors, font, buttons and header (site-builder.js applyBrand) and the guide's logo (pics.logo, also the top left);
   - the Blue Book, booklet and newsletter PDFs take the brand's serif or sans type and heading color (pdfFont, headRGB below).
   Load this in <head> after theme.js. */
(function(){
  const KEY="lodgenet-brand:"+location.pathname.replace(/\/+$/,"");
  /* the website's font pairings (assets/site-render.js FONTS): heading family, text family, Google Fonts query, serif or not */
  const F={
    modern:["Montserrat","Public Sans","family=Montserrat:wght@600;700;800&family=Public+Sans:wght@400;500;600;700",0],
    classic:["Playfair Display","Source Sans 3","family=Playfair+Display:wght@600;700&family=Source+Sans+3:wght@400;600;700",1],
    heritage:["Cinzel","EB Garamond","family=Cinzel:wght@600;700&family=EB+Garamond:wght@400;500;600;700",1],
    elegant:["Cormorant Garamond","Lato","family=Cormorant+Garamond:wght@600;700&family=Lato:wght@400;700",1],
    bold:["Oswald","Open Sans","family=Oswald:wght@500;600;700&family=Open+Sans:wght@400;600;700",0],
    friendly:["Nunito","Nunito","family=Nunito:wght@400;600;700;800",0],
    newspaper:["Merriweather","Merriweather Sans","family=Merriweather:wght@700;900&family=Merriweather+Sans:wght@400;600;700",1],
    traditional:["Libre Baskerville","Libre Baskerville","family=Libre+Baskerville:wght@400;700",1],
    clean:["Inter","Inter","family=Inter:wght@400;600;700;800",0],
    storybook:["Lora","Raleway","family=Lora:wght@600;700&family=Raleway:wght@400;600;700",1],
    badge:["Oswald","Source Serif 4","family=Oswald:wght@500;600;700&family=Source+Serif+4:ital,wght@0,400;0,600;0,700;1,400",1],
    western:["Rye","Source Serif 4","family=Rye&family=Source+Serif+4:wght@400;600;700",1]};
  const hex=v=>/^#[0-9a-f]{6}$/i.test(v||"")?v.toLowerCase():"";
  const rgb=h=>{h=hex(h);return h?[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)):null};
  const lum=h=>{const c=rgb(h);if(!c)return 0;const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b};
  const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let B=null;
  try{B=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){B=null}

  function css(){
    if(!B)return "";
    const c=hex(B.color),a=hex(B.accent),h=hex(B.heading),t=hex(B.text),f=F[B.font],L=[],D=[],R=[];
    if(c){const light=lum(c)>.45,ink=light?(h&&lum(h)<.2?h:"#141414"):"#ffffff";
      /* a light main color can't be text on cream: links take the heading color or a deeper shade */
      const lk=lum(c)<=.3?c:h&&lum(h)<.3?`color-mix(in srgb,${c} 35%,${h})`:`color-mix(in srgb,${c} 55%,#000)`;
      L.push(`--blue:${c}`,`--blue-ink:${ink}`,`--link:${lk}`,`--tile-a:${c}`,`--blue-soft:color-mix(in srgb,${c} 12%,#fff)`);
      D.push(`--blue:color-mix(in srgb,${c} 72%,#fff)`,`--blue-ink:#111`,`--link:color-mix(in srgb,${c} 55%,#fff)`)}
    if(a){L.push(`--gilt:${a}`,`--gold:color-mix(in srgb,${a} 62%,#000)`,`--gold-soft:color-mix(in srgb,${a} 20%,#fff)`);D.push(`--gilt:${a}`,`--gold:color-mix(in srgb,${a} 75%,#fff)`)}
    if(t)L.push(`--fg:${t}`);
    if(f)R.push(`--display:"${f[0]}",system-ui,sans-serif`,`--body:"${f[1]}",system-ui,sans-serif`);
    return `:root:root{${R.join(";")}}:root:root,:root[data-theme="light"]{${L.join(";")}}:root[data-theme="dark"]{${D.join(";")}}`+
      (h?`:root:not([data-theme="dark"]) .sec h2,:root:not([data-theme="dark"]) .sec h3,:root:not([data-theme="dark"]) .card h4{color:${h}}`:"");
  }
  function apply(){
    let st=document.getElementById("ln-brand");if(!st){st=document.createElement("style");st.id="ln-brand";document.head.appendChild(st)}
    st.textContent=css();
    let ln=document.getElementById("ln-brand-fonts");const f=B&&F[B.font];
    if(f){if(!ln){ln=document.createElement("link");ln.id="ln-brand-fonts";ln.rel="stylesheet";document.head.appendChild(ln)}
      const href="https://fonts.googleapis.com/css2?"+f[2]+"&display=swap";if(ln.href!==href)ln.href=href}
    else if(ln)ln.remove();
    card();
  }
  const keep=()=>{try{B?localStorage.setItem(KEY,JSON.stringify(B)):localStorage.removeItem(KEY)}catch(e){}};
  /* the saved lodge data arrives (demo.js): it wins over this device's copy */
  function load(b){B=b&&typeof b==="object"?b:null;keep();apply()}
  function set(b){B=b?Object.assign({},b,{at:new Date().toISOString()}):null;keep();apply();const A=window.LodgeNetApp;if(A&&A.save)A.save()}

  /* ---------- reading a guide: pages to pictures, then Claude ---------- */
  const loadJs=src=>new Promise((ok,no)=>{if(document.querySelector(`script[src="${src}"]`)&&(src.indexOf("pdf.min")<0||window.pdfjsLib))return ok();
    const sc=document.createElement("script");sc.src=src;sc.onload=ok;sc.onerror=no;document.head.appendChild(sc)});
  const fileUrl=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
  const imgEl=u=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=u});
  const blank=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);return [c,x]};
  async function pages(files){
    const out=[];
    for(const f of files){if(out.length>=6)break;
      if(/pdf/i.test(f.type)||/\.pdf$/i.test(f.name)){
        await loadJs("/assets/vendor/pdf.min.js");const P=window.pdfjsLib;P.GlobalWorkerOptions.workerSrc="/assets/vendor/pdf.worker.min.js";
        const doc=await P.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;
        for(let n=1;n<=doc.numPages&&out.length<6;n++){const pg=await doc.getPage(n),v0=pg.getViewport({scale:1}),v=pg.getViewport({scale:1100/v0.width});
          const [c,x]=blank(Math.round(v.width),Math.round(v.height));await pg.render({canvasContext:x,viewport:v}).promise;out.push(c)}}
      else if(/^image\//.test(f.type)){const im=await imgEl(await fileUrl(f)),k=Math.min(1,1400/Math.max(im.width,im.height));
        const [c,x]=blank(Math.round(im.width*k),Math.round(im.height*k));x.drawImage(im,0,0,c.width,c.height);out.push(c)}}
    return out}
  /* → {res, logo}: the brand Claude read, and the guide's logo cut out of its page (a data URL, or "") */
  async function readGuide(files){
    const A=window.LodgeNetApp,C=A&&A.CLOUD;if(!C)throw new Error("Sign in to the lodge account to read a branding guide.");
    const pg=await pages(files);if(!pg.length)throw new Error("That file isn't a PDF or a picture LodgeNet can read.");
    const s=window.LodgeNetAuth&&await window.LodgeNetAuth.session();
    const r=await fetch("/api/brand-guide",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+(s&&s.access_token)},
      body:JSON.stringify({lodge_id:C.lodgeId,pages:pg.map(c=>c.toDataURL("image/jpeg",.72))})});
    const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Couldn't read that guide.");
    let logo="";const b=d.logo,c=b&&pg[b.page-1];
    if(c){const W=c.width,H=c.height,[cx]=blank(Math.max(1,Math.round(b.w*W)),Math.max(1,Math.round(b.h*H)));
      cx.getContext("2d").drawImage(c,Math.round(b.x*W),Math.round(b.y*H),cx.width,cx.height,0,0,cx.width,cx.height);
      try{logo=A.shrinkPic?await A.shrinkPic(cx.toDataURL("image/png"),"logo"):cx.toDataURL("image/png")}catch(e){}}
    return {res:d,logo}}
  /* the guide's brand everywhere at once: the dashboard, the website's look and the logo */
  function useGuide(d,logo){
    const A=window.LodgeNetApp;
    set({color:hex(d.color),accent:hex(d.accent),heading:hex(d.heading),text:hex(d.text),font:F[d.font]?d.font:"",btn:d.btn,header:d.header,
      colors:d.colors||[],fonts_named:d.fonts_named||[],summary:d.summary||""});
    const S=window.LodgeNetSite;if(S&&S.applyBrand)S.applyBrand(d);
    if(logo&&A&&A.pics){prevLogo=A.pics.logo||"";A.pics.logo=logo;if(A.orgLogo)A.orgLogo();if(S&&S.refresh)S.refresh();if(A.save)A.save()}
  }

  /* ---------- Settings → Branding guide ---------- */
  let busy=false,msg="",err=false,prevLogo=null;
  function card(){
    const el=document.getElementById("set-brand");if(!el)return;
    const A=window.LodgeNetApp,C=A&&A.CLOUD,ro=!C||!C.canEdit,f=B&&F[B.font];
    el.innerHTML=`<h4 id="set-brand-h">Branding guide</h4>
      <p class="hint">Upload the organization's branding guide (PDF or pictures). LodgeNet reads it and uses its colors, fonts and logo across this dashboard, the website, the Blue Book and the newsletter. Refresh any page to see it.</p>
      ${B?`<div class="set-brand-sw">${(B.colors&&B.colors.length?B.colors:[{hex:B.color,name:"Main"}]).filter(c=>hex(c.hex)).map(c=>`<span><i style="background:${esc(c.hex)}"></i>${esc(c.name||c.hex)}</span>`).join("")}</div>
        <p class="hint">${f?`Fonts: <b style="font-family:'${esc(f[0])}'">${esc(f[0])}</b> headings, <span style="font-family:'${esc(f[1])}'">${esc(f[1])}</span> text`:""}${B.fonts_named&&B.fonts_named.length?` (the guide uses ${esc(B.fonts_named.join(", "))})`:""}.</p>
        ${B.summary?`<p class="hint">${esc(B.summary)}</p>`:""}`:""}
      ${ro?"":`<div class="set-brand-pick">${[["color","Main color","#3a5270","Buttons, links, the website's header and accents"],["accent","Accent","#d4af37","Trim and highlights"],
          ["heading","Headings","#1e2b3e","Titles on the dashboard, website and PDFs"],["text","Text","#1e2b3e","Paragraphs"]].map(([k,l,d,h])=>
          `<label title="${esc(h)}"><input type="color" data-brand-c="${k}" value="${esc(hex(B&&B[k])||d)}"><span>${l}${B&&hex(B[k])?"":" <small>(LodgeNet)</small>"}</span></label>`).join("")}
        <label class="set-brand-font"><span>Fonts</span><select data-brand-f><option value="">LodgeNet (Montserrat + Public Sans)</option>${Object.entries(F).map(([k,f])=>
          `<option value="${k}"${B&&B.font===k?" selected":""}>${esc(f[0]===f[1]?f[0]:f[0]+" + "+f[1])}</option>`).join("")}</select></label></div>`}
      ${msg?`<p class="hint${err?" bad":""}" role="status">${esc(msg)}</p>`:""}
      ${ro?`<p class="hint">${C?"Only the lodge's editors can change the branding.":"Sign in to the lodge account to upload a branding guide."}</p>`:`<span class="row-acts">
        <button type="button" class="btn sm" data-brand-up${busy?" disabled":""}>${busy?"Reading the guide…":B?"Upload a new guide":"Upload a branding guide"}</button>
        ${B&&!busy?'<button type="button" class="btn line sm" data-brand-off>Go back to the LodgeNet look</button>':""}
        ${prevLogo!=null&&!busy?'<button type="button" class="link-btn" data-brand-oldlogo>Put back the previous logo</button>':""}</span>`}`;
    const up=el.querySelector("[data-brand-up]");if(up)up.onclick=pick;
    /* picked by hand: the dashboard and the website change together */
    el.querySelectorAll("[data-brand-c]").forEach(i=>i.onchange=()=>{const k=i.dataset.brandC,v=hex(i.value);if(!v)return;
      const nb=Object.assign({},B||{},{[k]:v});if(k==="color"&&nb.colors)nb.colors=nb.colors.filter(c=>c.hex!==v);msg="";set(nb);
      const S=window.LodgeNetSite;if(S&&S.applyBrand)S.applyBrand({[k]:v})});
    const fs=el.querySelector("[data-brand-f]");if(fs)fs.onchange=()=>{const v=fs.value;msg="";
      if(!v&&B&&!Object.keys(B).some(k=>k!=="font"&&k!=="at"&&B[k]&&(!Array.isArray(B[k])||B[k].length)))set(null);else set(Object.assign({},B||{},{font:F[v]?v:""}));
      const S=window.LodgeNetSite;if(S&&S.applyBrand&&F[v])S.applyBrand({font:v})};
    const off=el.querySelector("[data-brand-off]");if(off)off.onclick=()=>{msg="The dashboard is back to the LodgeNet look. The website keeps its colors until you change them under Website → Design.";err=false;set(null)};
    const ol=el.querySelector("[data-brand-oldlogo]");if(ol)ol.onclick=()=>{const A2=window.LodgeNetApp;A2.pics.logo=prevLogo;prevLogo=null;if(A2.orgLogo)A2.orgLogo();
      const S=window.LodgeNetSite;if(S&&S.refresh)S.refresh();A2.save();msg="The previous logo is back.";card()};
  }
  async function pick(){
    const files=await new Promise(ok=>{const i=document.createElement("input");i.type="file";i.accept="application/pdf,.pdf,image/*";i.multiple=true;i.addEventListener("change",()=>ok([...i.files]));i.click()});
    if(!files.length)return;
    busy=true;err=false;msg="Reading the guide… this takes about a minute.";card();
    try{const {res,logo}=await readGuide(files);useGuide(res,logo);
      msg="Done. The dashboard, website, Blue Book and newsletter now use this brand"+(logo?", and the guide's logo is in the top left":"")+". Refresh other open pages to see it."}
    catch(e){err=true;msg=e.message||"Couldn't read that guide."}
    busy=false;card()}

  apply();
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",card);
  window.LodgeNetBrand={get:()=>B,load,set,apply,readGuide,useGuide,FONTS:F,
    /* for jsPDF (Blue Book, booklet): the brand's type as times or helvetica, and its heading color */
    pdfFont:()=>B&&F[B.font]?(F[B.font][3]?"times":"helvetica"):"",
    headRGB:()=>B&&rgb(B.heading),
    /* for the newsletter: the brand's heading and text families */
    faces:()=>B&&F[B.font]?{head:F[B.font][0],body:F[B.font][1],q:F[B.font][2]}:null,
    color:()=>B&&hex(B.color),accent:()=>B&&hex(B.accent),heading:()=>B&&hex(B.heading)};
})();
