/* Publications → "Create with AI" (assets/publications.js opens it). An officer says what the piece is for; Claude writes it
   (api/publication.js) and this lays it out on one letter page in the lodge's brand: its colors, fonts and logo (assets/brand.js),
   with an optional QR code from the QR codes tab. The preview's words can be edited by clicking them, Claude can revise it
   ("make it shorter"), and Save turns it into a PDF in the lodge's Publications.
   The page is drawn as HTML; the PDF is that same page as a high-resolution picture (SVG foreignObject → canvas → jsPDF), with
   the brand's web fonts embedded so it looks exactly like the preview. */
(function(){
  const A=window.LodgeNetApp;if(!A)return;
  const C=A.CLOUD,esc=A.esc,$=s=>document.querySelector(s);
  const W=816,H=1056; /* letter at 96 px per inch */
  const START=1.22; /* type starts a little large and shrinks until the page fits, so short pieces fill the page */
  const KINDS=[["flyer","Flyer"],["info","Information sheet"],["event","Event flyer"],["fundraiser","Fundraiser flyer"],["program","Program or agenda"],["announcement","Announcement or letter"],["poster","Poster"]];
  const TONES=[["warm","Warm"],["formal","Formal"],["upbeat","Upbeat"],["plain","Plain"]];
  let st=null;

  /* ---------- the lodge's look ---------- */
  const hex=v=>/^#[0-9a-f]{6}$/i.test(v||"")?v.toLowerCase():"";
  const lum=h=>{h=hex(h);if(!h)return 0;const [r,g,b]=[1,3,5].map(i=>{let v=parseInt(h.slice(i,i+2),16)/255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b};
  const mix=(a,b,p)=>{a=hex(a);b=hex(b);if(!a||!b)return a||b;const x=[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*p+parseInt(b.slice(i,i+2),16)*(1-p)));return "#"+x.map(v=>v.toString(16).padStart(2,"0")).join("")};
  function look(){
    const B=(window.LodgeNetBrand&&window.LodgeNetBrand.get())||{},F=(window.LodgeNetBrand&&window.LodgeNetBrand.FONTS)||{};
    const c=hex(B.color)||hex(A.siteColor)||"#1f3a5f",a=hex(B.accent)||"#c9a227",h=hex(B.heading),t=hex(B.text)||"#1b2230";
    const light=lum(c)>.45,band=light?(h&&lum(h)<.15?h:"#0b1320"):(lum(c)<.12?c:mix(c,"#000000",.7));
    const hi=light?c:(lum(a)>.3?a:mix(c,"#ffffff",.45));
    const head=lum(c)<.3?c:(h&&lum(h)<.3?h:mix(c,"#000000",.45));
    const f=F[B.font]||F.modern||["Montserrat","Public Sans","family=Montserrat:wght@600;700;800&family=Public+Sans:wght@400;500;600;700",0];
    return {band,hi,acc:a,head,ink:t,soft:mix(c,"#ffffff",.16),bg:mix(c,"#ffffff",.05),line:mix(c,"#ffffff",.3),
      hf:f[0],bf:f[1],q:f[2],serif:!!f[3],logo:(A.pics&&A.pics.logo)||""};
  }
  const ctx=()=>{const v=id=>{const el=document.getElementById(id);return el?el.value.trim():""};
    const org=window.LodgeOrg&&A.CFG?window.LodgeOrg.use(A.CFG.org):null;
    let site=null;try{site=A.publicSite?A.publicSite():null}catch(e){}
    return {name:(site&&site.full)||v("f-name"),org:org?org.name:"Masonic Lodge",city:v("f-city"),state:v("f-state"),email:v("f-email"),schedule:v("f-sched"),
      grand:v("f-gl"),ein:v("f-ein"),website:A.SLUG?"https://www.lodgenet.app/site/"+A.SLUG:"",events:site&&site.events?site.events.slice(0,8):[]}};
  const qrs=()=>(Array.isArray(A.CFG.siteQrs)?A.CFG.siteQrs:[]).filter(q=>q&&q.id);
  const qrUrl=q=>"https://www.lodgenet.app/site/"+encodeURIComponent(A.SLUG||"your-lodge")+"/qr/"+q.id;
  function qrSvg(text){
    if(!window.qrcode)return "";const q=window.qrcode(0,"Q");q.addData(text);q.make();const n=q.getModuleCount();let p="";
    for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))p+=`M${c} ${r}h1v1h-1z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${n+4} ${n+4}" shape-rendering="crispEdges" width="100%" height="100%"><rect x="-2" y="-2" width="${n+4}" height="${n+4}" fill="#fff"/><path d="${p}" fill="#0b1320"/></svg>`;
  }

  /* ---------- the page ---------- */
  function css(L,k){
    const px=n=>(n*k).toFixed(2)+"px",HF=`"${L.hf}",${L.serif?"Georgia,serif":"Arial,sans-serif"}`,BF=`"${L.bf}",${L.serif?"Georgia,serif":"Arial,sans-serif"}`;
    return `*{box-sizing:border-box}.pg{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:${L.bg};color:${L.ink};font-family:${BF};font-size:${px(13.4)};line-height:1.45}
.top{position:relative;background:${L.band};color:#fff;padding:${px(30)} 52px ${px(30)};overflow:hidden}.top:after{content:"";position:absolute;left:0;right:0;bottom:0;height:7px;background:${L.acc}}
.bub{position:absolute;border-radius:50%;background:${L.hi};opacity:.1}
.brand{display:flex;align-items:center;gap:14px;position:relative}.brand img{width:${px(66)};height:${px(66)};object-fit:contain}
.brand b{display:block;font-family:${HF};font-weight:700;font-size:${px(19)};letter-spacing:.05em;text-transform:uppercase;color:${L.hi};line-height:1.15}
.brand span{font-family:${HF};font-size:${px(11)};letter-spacing:.2em;text-transform:uppercase;color:${L.acc}}
.kick{margin:${px(18)} 0 4px;font-family:${HF};font-weight:600;font-size:${px(12)};letter-spacing:.28em;text-transform:uppercase;color:${L.acc}}
h1{margin:0;font-family:${HF};font-weight:700;font-size:${px(50)};line-height:1;text-transform:uppercase;letter-spacing:.01em}h1 em{display:block;font-style:normal;color:${L.hi}}
.sub{margin:${px(10)} 0 0;font-size:${px(15)};line-height:1.45;color:#e4ecf3;max-width:6.3in}
.flow{padding:${px(20)} 52px 0}.intro{margin:0 0 ${px(14)};font-size:${px(13.8)};line-height:1.55}
.stats{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:10px;margin:0 0 ${px(16)}}
.stat{background:#fff;border:1px solid ${L.line};border-top:4px solid ${L.hi};border-radius:6px;padding:${px(9)} 10px}.stat:nth-child(2n){border-top-color:${L.acc}}
.stat b{display:block;font-family:${HF};font-weight:700;font-size:${px(27)};line-height:1;color:${L.head}}.stat span{display:block;margin-top:4px;font-size:${px(11)};line-height:1.35}
.secs{display:grid;grid-template-columns:var(--cols);gap:${px(14)} 30px}
h2{margin:0 0 ${px(6)};font-family:${HF};font-weight:700;font-size:${px(15.5)};letter-spacing:.07em;text-transform:uppercase;color:${L.head}}h2:after{content:"";display:block;width:40px;height:3px;background:${L.acc};margin-top:4px}
.sec p{margin:0 0 ${px(5)}}ul{margin:0;padding:0;list-style:none}li{position:relative;padding-left:20px;margin:0 0 ${px(4)}}
li:before{content:"";position:absolute;left:2px;top:${px(6)};width:9px;height:9px;border-radius:50%;background:${L.hi};box-shadow:0 0 0 3px ${L.soft}}
ol{margin:0;padding:0;list-style:none;counter-reset:s}ol li{counter-increment:s;padding-left:28px}ol li:before{content:counter(s);top:0;width:19px;height:19px;background:${L.band};color:${L.hi};box-shadow:none;font:700 11px ${HF};display:flex;align-items:center;justify-content:center}
.sch{display:grid;grid-template-columns:auto 1fr;gap:${px(4)} 14px}.sch b{font-family:${HF};font-weight:600;color:${L.head};white-space:nowrap}
.call{display:flex;gap:22px;align-items:center;background:${L.band};color:#fff;border-radius:12px;padding:${px(14)} 18px;margin-top:${px(16)}}
.call .qr{flex:none;width:${px(122)};height:${px(122)};background:#fff;border-radius:8px;padding:6px}
.call h3{margin:0 0 4px;font-family:${HF};font-weight:700;font-size:${px(19)};letter-spacing:.04em;text-transform:uppercase;color:${L.hi}}.call p{margin:0;color:#e4ecf3}
.call .act{display:inline-block;margin-top:${px(8)};padding:5px 12px;border-radius:999px;background:${L.acc};color:${lum(L.acc)>.4?"#111":"#fff"};font-family:${HF};font-weight:700;font-size:${px(12)};letter-spacing:.08em;text-transform:uppercase}
.foot{position:absolute;left:0;right:0;bottom:0;background:${L.band};color:#cfdbe6;padding:14px 52px;display:flex;justify-content:space-between;gap:20px;font-size:10.5px;line-height:1.4}
.foot b{font-family:${HF};font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${L.hi};font-size:11.5px}.foot .r{text-align:right}
[data-k]{outline:none;border-radius:2px}[data-k]:empty:before{content:attr(data-ph);opacity:.45}.ed [data-k]:hover{box-shadow:0 0 0 1px ${L.acc}}.ed [data-k]:focus{box-shadow:0 0 0 2px ${L.acc}}`;
  }
  function pageHtml(doc,L,opt){
    const ed=opt.edit?' contenteditable="true" spellcheck="true"':"",T=(k,v,ph,tag)=>`<${tag||"span"} data-k="${k}" data-ph="${esc(ph||"")}"${ed}>${esc(v||"")}</${tag||"span"}>`;
    const cx=ctx(),secs=doc.sections||[],wide=secs.length>=3||secs.some(s=>(s.items||[]).length>4);
    const sec=(s,i)=>{const b=`sections.${i}`;let inner="";
      if(s.text)inner+=T(b+".text",s.text,"","p");
      if(s.style==="bullets"&&s.items.length)inner+=`<ul>${s.items.map((x,j)=>`<li>${T(`${b}.items.${j}`,x)}</li>`).join("")}</ul>`;
      if(s.style==="steps"&&s.items.length)inner+=`<ol>${s.items.map((x,j)=>`<li>${T(`${b}.items.${j}`,x)}</li>`).join("")}</ol>`;
      if(s.style==="schedule"&&s.items.length)inner+=`<div class="sch">${s.items.map((x,j)=>{const [a,...r]=String(x).split("|");return `<b>${esc(a.trim())}</b><span>${esc(r.join("|").trim())}</span>`}).join("")}</div>`;
      return `<div class="sec">${T(b+".title",s.title,"Heading","h2")}${inner}</div>`};
    const q=opt.qr?qrSvg(qrUrl(opt.qr)):"";
    return `<div class="pg${opt.edit?" ed":""}"><section class="top"><div class="bub" style="width:3in;height:3in;right:-1in;top:-1.4in"></div><div class="bub" style="width:1.4in;height:1.4in;right:2.4in;bottom:-.9in"></div>
      <div class="brand">${L.logo?`<img alt="" src="${esc(L.logo)}">`:""}<div><b>${esc(cx.name||"Your Lodge")}</b><span>${esc([cx.city,cx.state].filter(Boolean).join(" · "))}</span></div></div>
      ${T("kicker",doc.kicker,"Small label","p").replace("<p ",'<p class="kick" ')}
      <h1>${T("headline",doc.headline,"Headline")}${doc.accent||opt.edit?T("accent",doc.accent,"Second line","em"):""}</h1>
      ${T("subhead",doc.subhead,"","p").replace("<p ",'<p class="sub" ')}</section>
      <div class="flow">${doc.intro?T("intro",doc.intro,"","p").replace("<p ",'<p class="intro" '):""}
      ${doc.stats&&doc.stats.length?`<div class="stats" style="--n:${doc.stats.length}">${doc.stats.map((s,i)=>`<div class="stat">${T(`stats.${i}.value`,s.value,"","b")}${T(`stats.${i}.label`,s.label)}</div>`).join("")}</div>`:""}
      <div class="secs" style="--cols:${wide?"1fr 1fr":"1fr"}">${secs.map(sec).join("")}</div>
      ${doc.callout&&(doc.callout.title||doc.callout.text||q)?`<div class="call">${q?`<div class="qr">${q}</div>`:""}<div>${T("callout.title",doc.callout.title,"","h3")}${T("callout.text",doc.callout.text,"","p")}${doc.callout.action?T("callout.action",doc.callout.action,"","span").replace("<span ",'<span class="act" '):""}</div></div>`:""}
      </div><div class="foot"><div>${T("footer_left",doc.footer_left,"Name and city")}</div><div class="r">${T("footer_right",doc.footer_right,"How to reach you")}</div></div></div>`;
  }
  const setPath=(o,p,v)=>{const a=p.split(".");let x=o;for(let i=0;i<a.length-1;i++)x=x[/^\d+$/.test(a[i])?+a[i]:a[i]];x[a[a.length-1]]=v};

  /* ---------- fonts embedded for the PDF ---------- */
  const fontCache={};
  async function fontFaces(q){
    if(fontCache[q])return fontCache[q];
    const css=await (await fetch("https://fonts.googleapis.com/css2?"+q+"&display=swap")).text();
    const blocks=css.split("/*").filter(b=>/^\s*latin \*\//.test(b)).map(b=>b.replace(/^\s*latin \*\//,""));
    const out=[];
    for(const b of blocks){const m=/url\((https:[^)]+)\)/.exec(b);if(!m)continue;
      const buf=await (await fetch(m[1])).arrayBuffer();let s="";const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
      out.push(b.replace(m[1],"data:font/woff2;base64,"+btoa(s)))}
    return fontCache[q]=out.join("\n");
  }
  const loadJs=src=>new Promise((ok,no)=>{if(document.querySelector(`script[src="${src}"]`))return ok();const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>no(new Error("couldn't load "+src));document.head.appendChild(s)});
  async function toPdf(doc,L,opt,k){
    const faces=await fontFaces(L.q).catch(()=>"");
    const holder=document.createElement("div");holder.innerHTML=`<style>${faces}${css(L,k)}</style>${pageHtml(doc,L,Object.assign({},opt,{edit:false}))}`;
    const xhtml=new XMLSerializer().serializeToString(Object.assign(document.createElementNS("http://www.w3.org/1999/xhtml","div"),{innerHTML:holder.innerHTML}));
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%">${xhtml}</foreignObject></svg>`;
    const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);await img.decode();
    await new Promise(r=>setTimeout(r,300));
    const S=3,c=document.createElement("canvas");c.width=W*S;c.height=H*S;const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
    const jpg=c.toDataURL("image/jpeg",.93);
    await loadJs("/assets/vendor/jspdf.umd.min.js");const P=new window.jspdf.jsPDF({unit:"pt",format:"letter"});
    P.addImage(jpg,"JPEG",0,0,612,792);P.setProperties({title:st.name||"Publication",creator:"LodgeNet"});
    return P.output("blob");
  }

  /* ---------- the builder ---------- */
  async function api(payload){
    const s=window.LodgeNetAuth&&await window.LodgeNetAuth.session();
    const r=await fetch("/api/publication",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+(s&&s.access_token)},
      body:JSON.stringify(Object.assign({lodge_id:C.lodgeId,context:ctx()},payload))});
    const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Claude didn't answer. Try again.");return d;
  }
  function form(){
    const q=qrs();
    return `<div class="pb-form"><h4>Create a publication with AI</h4>
      <div class="field"><label for="pb-kind">What kind</label><select id="pb-kind">${KINDS.map(([k,n])=>`<option value="${k}"${st.kind===k?" selected":""}>${n}</option>`).join("")}</select></div>
      <div class="field"><label for="pb-brief">What's it for?</label><textarea id="pb-brief" rows="4" placeholder="e.g. A flyer for our spring pancake breakfast to raise money for RiteCare">${esc(st.brief)}</textarea></div>
      <div class="field"><label for="pb-details">Details to include <span class="hint">(dates, times, place, prices, who to contact)</span></label><textarea id="pb-details" rows="4" placeholder="Saturday, April 12, 7–11 am, at the Scottish Rite Center. $10 adults, kids under 10 free.">${esc(st.details)}</textarea></div>
      <div class="pb-row"><div class="field"><label for="pb-tone">Tone</label><select id="pb-tone">${TONES.map(([k,n])=>`<option value="${k}"${st.tone===k?" selected":""}>${n}</option>`).join("")}</select></div>
      <div class="field"><label for="pb-qr">QR code</label><select id="pb-qr"><option value="">None</option>${q.map(x=>`<option value="${esc(x.id)}"${st.qr===x.id?" selected":""}>${esc(x.label||"QR code")}</option>`).join("")}</select></div></div>
      ${q.length?"":'<p class="hint">Make a QR code on the QR codes tab to put one on the page.</p>'}
      <span class="row-acts"><button type="button" class="btn sm" data-pb="make">${st.doc?"Write it again":"Create it"}</button><button type="button" class="btn line sm" data-pb="back">Back to Publications</button></span>
      ${st.doc?`<div class="pb-change"><label for="pb-change">Ask for changes</label><textarea id="pb-change" rows="2" placeholder="e.g. Make it shorter, and add that dinner is $15"></textarea><button type="button" class="btn line sm" data-pb="change">Change it</button></div>`:""}
      ${st.busy?`<p class="hint" role="status">${esc(st.busy)}</p>`:""}${st.err?`<p class="hint pub-err" role="alert">${esc(st.err)}</p>`:""}
      ${st.notes&&st.notes.length?`<div class="pb-notes"><b>Check before printing</b><ul>${st.notes.map(n=>`<li>${esc(n)}</li>`).join("")}</ul></div>`:""}
    </div>`;
  }
  function draw(){
    const box=st.box;
    box.innerHTML=`<div class="pb">${form()}<div class="pb-view">${st.doc?`<div class="pb-bar"><label for="pb-name">Name</label><input id="pb-name" value="${esc(st.name)}" maxlength="90"><button type="button" class="btn sm" data-pb="save">Save to Publications</button></div>
      <p class="hint">Click any words on the page to change them.</p><div class="pb-frame"><iframe id="pb-if" title="Publication preview"></iframe></div>`
      :`<div class="pb-empty"><p class="hint">Your publication appears here, in your ${esc((ctx().org||"lodge").toLowerCase())}'s colors, fonts and logo, ready to edit and save as a PDF.</p></div>`}</div></div>`;
    const v=id=>{const el=$(id);return el?el.value:""};
    const keep=()=>{st.kind=v("#pb-kind");st.brief=v("#pb-brief");st.details=v("#pb-details");st.tone=v("#pb-tone");st.qr=v("#pb-qr");if($("#pb-name"))st.name=v("#pb-name")};
    box.querySelectorAll("[data-pb]").forEach(b=>b.onclick=async()=>{keep();const k=b.dataset.pb;
      if(k==="back"){st.onClose();return}
      if(k==="save")return save();
      if(k==="make"&&!st.brief.trim()){st.err="Say what the publication is for.";return draw()}
      const change=k==="change"?v("#pb-change").trim():"";if(k==="change"&&!change)return;
      st.busy=k==="change"?"Claude is making the changes…":"Claude is writing it… (about half a minute)";st.err="";draw();
      try{const d=await api({kind:st.kind,brief:st.brief,details:st.details,tone:st.tone,qr:!!st.qr,...(change?{previous:st.doc,change}:{})});
        st.doc=d.doc;st.notes=d.notes;if(!st.named||k==="make")st.name=d.name;st.k=START}
      catch(e){st.err=e.message}
      st.busy="";draw()});
    if(st.doc)preview();
  }
  function opts(){const q=qrs().find(x=>x.id===st.qr);return {qr:q||null}}
  function preview(){
    const f=$("#pb-if");if(!f)return;const L=look(),o=opts();
    const sc=()=>{const w=f.parentNode.clientWidth;if(w)f.style.transform=`scale(${w/W})`};sc();
    if(!st.ro&&window.ResizeObserver){st.ro=new ResizeObserver(()=>{const g=$("#pb-if");if(g&&g.parentNode.clientWidth)g.style.transform=`scale(${g.parentNode.clientWidth/W})`});}
    if(st.ro){st.ro.disconnect();st.ro.observe(f.parentNode)}
    const font=`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${L.q}&display=swap">`;
    const write=k=>{f.srcdoc=`<!DOCTYPE html><html><head><meta charset="utf-8">${font}<style>html,body{margin:0}${css(L,k)}</style></head><body>${pageHtml(st.doc,L,Object.assign({edit:true},o))}</body></html>`};
    /* shrink the type until the page fits */
    const fit=()=>{const d=f.contentDocument;if(!d)return;const flow=d.querySelector(".flow"),foot=d.querySelector(".foot"),top=d.querySelector(".top");if(!flow||!foot)return;
      const over=top.offsetHeight+flow.scrollHeight+8>H-foot.offsetHeight;
      if(over&&st.k>.66){st.k=Math.round((st.k-.04)*100)/100;write(st.k);return}
      st.fit=!over;wire(d)};
    f.onload=()=>{const d=f.contentDocument;(d.fonts?d.fonts.ready:Promise.resolve()).then(fit)};
    write(st.k||START);
  }
  function wire(d){
    d.querySelectorAll("[data-k]").forEach(el=>{el.addEventListener("input",()=>setPath(st.doc,el.dataset.k,el.textContent.replace(/\s+/g," ").trim()));
      el.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();el.blur()}});
      el.addEventListener("blur",()=>{st.k=START;preview()})});
    const n=$("#pb-name");if(n)n.oninput=()=>{st.name=n.value;st.named=true};
  }
  async function save(){
    if(!st.doc)return;st.busy="Making the PDF…";st.err="";draw();
    try{
      const blob=await toPdf(st.doc,look(),opts(),st.k||START);
      let name=String(st.name||"Publication").replace(/[\\/]+/g," ").replace(/[^\w .,()&'-]+/g,"").trim().slice(0,90)||"Publication";
      await st.onSave(new File([blob],name+".pdf",{type:"application/pdf"}));
      return;
    }catch(e){st.err="Couldn't make the PDF ("+(e.message||e)+"). Try again."}
    st.busy="";draw();
  }
  window.LodgeNetPubBuilder={open(box,{onSave,onClose}){st={box,onSave,onClose,kind:"flyer",brief:"",details:"",tone:"warm",qr:"",doc:null,notes:[],name:"",k:START};draw()},
    _test:{pageHtml,css,look,toPdf,set:s=>{Object.assign(st,s);draw()}}};
})();
