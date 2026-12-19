/* The Publications tab on lodge.html: the lodge's flyers, brochures, programs and other finished PDFs in one place.
   Files live in the private Supabase Storage bucket "publications" under <lodge id>/ (supabase/publications.sql): anyone on
   the dashboard can open or download them; officers and the account owner can add and delete them.
   Starter files LodgeNet made for a lodge sit in /assets/publications/<slug>/index.json; the first time an officer opens the
   tab they're copied into the lodge's folder, and a ".seeded" marker keeps them from coming back after a delete. */
(function(){
  const A=window.LodgeNetApp;if(!A)return;
  const C=A.CLOUD,esc=A.esc,$=s=>document.querySelector(s);
  const BUCKET="publications",MAX=25*1024*1024,KEEP=new Set([".seeded",".emptyFolderPlaceholder"]);
  const officer=!!(C&&C.canEdit&&["owner","officer"].includes(C.role));
  let files=null,err="",busy="",ask="",building=false;
  const store=()=>C&&C.sb&&C.sb.storage.from(BUCKET);
  const dir=()=>C.lodgeId;
  const size=n=>n>=1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB";
  const when=d=>{try{return new Date(d).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}catch(e){return ""}};
  const title=n=>n.replace(/\.(pdf|png|jpe?g|txt)$/i,"");
  const clean=n=>String(n||"").replace(/[\\/]+/g," ").replace(/[^\w .,()&'-]+/g,"").replace(/\s+/g," ").trim().slice(0,120)||"Publication";

  async function list(){
    const {data,error}=await store().list(dir(),{limit:500,sortBy:{column:"created_at",order:"desc"}});
    if(error)throw error;
    return (data||[]).filter(f=>f.id&&!KEEP.has(f.name));
  }
  /* copy LodgeNet's starter files for this lodge in, once */
  async function seed(){
    if(!officer||!A.SLUG)return;
    const {data}=await store().list(dir(),{limit:500});if((data||[]).some(f=>f.name===".seeded"))return;
    const r=await fetch(`/assets/publications/${encodeURIComponent(A.SLUG)}/index.json`,{cache:"no-store"});if(!r.ok)return;
    const idx=await r.json().catch(()=>null);if(!idx||!Array.isArray(idx.files))return;
    for(const f of idx.files){
      const name=clean(f.name);if((data||[]).some(x=>x.name===name))continue;
      const b=await fetch(`/assets/publications/${encodeURIComponent(A.SLUG)}/${encodeURIComponent(f.file)}`);if(!b.ok)continue;
      await store().upload(`${dir()}/${name}`,await b.blob(),{contentType:"application/pdf",upsert:false});
    }
    await store().upload(`${dir()}/.seeded`,new Blob(["seeded "+new Date().toISOString()],{type:"text/plain"}),{contentType:"text/plain",upsert:true});
  }
  async function load(){
    busy="Loading…";draw();
    try{await seed().catch(()=>{});files=await list();err=""}catch(e){err="Couldn't load the publications ("+(e.message||e)+"). Reload to try again."}
    busy="";draw();
  }
  async function url(name,download){
    const {data,error}=await store().createSignedUrl(`${dir()}/${name}`,3600,download?{download:name}:undefined);
    if(error)throw error;return data.signedUrl;
  }
  async function upload(picked){
    for(const f of picked){
      if(f.size>MAX){err=`${f.name} is over 25 MB. Make it smaller and try again.`;continue}
      if(!/^(application\/pdf|image\/(png|jpeg))$/.test(f.type)){err=`${f.name} isn't a PDF or picture.`;continue}
      let name=clean(f.name);if(!/\.(pdf|png|jpe?g)$/i.test(name))name+=f.type==="application/pdf"?".pdf":f.type==="image/png"?".png":".jpg";
      const taken=new Set((files||[]).map(x=>x.name));let n=2,base=name.replace(/(\.\w+)$/,""),ext=name.slice(base.length);
      while(taken.has(name))name=`${base} (${n++})${ext}`;
      busy="Uploading "+name+"…";draw();
      const {error}=await store().upload(`${dir()}/${name}`,f,{contentType:f.type,upsert:false});
      if(error)err=`${f.name} didn't upload (${error.message}).`;
    }
    files=await list().catch(()=>files);busy="";draw();
  }
  async function remove(name){
    busy="Deleting…";ask="";draw();
    const {error}=await store().remove([`${dir()}/${name}`]);
    if(error)err="That file didn't delete ("+error.message+").";
    files=await list().catch(()=>files);busy="";draw();
  }

  /* first page of each PDF as its cover, drawn in the browser */
  const covers={};
  async function cover(name,el){
    if(!/\.pdf$/i.test(name)){url(name).then(u=>{el.innerHTML=`<img alt="" src="${esc(u)}">`}).catch(()=>{});return}
    try{
      if(!covers[name]){
        if(!window.pdfjsLib)await new Promise((ok,no)=>{const s=document.createElement("script");s.src="/assets/vendor/pdf.min.js";s.onload=ok;s.onerror=no;document.head.appendChild(s)});
        const P=window.pdfjsLib;P.GlobalWorkerOptions.workerSrc="/assets/vendor/pdf.worker.min.js";
        const doc=await P.getDocument({url:await url(name)}).promise,pg=await doc.getPage(1),v=pg.getViewport({scale:1}),sc=360/v.width,vp=pg.getViewport({scale:sc});
        const c=document.createElement("canvas");c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
        covers[name]=c.toDataURL("image/jpeg",.8);
      }
      el.innerHTML=`<img alt="" src="${covers[name]}">`;
    }catch(e){}
  }

  /* "Create with AI" (assets/pub-builder.js): the builder takes over the tab until it saves or goes back */
  function build(){
    const box=$("#pubs");if(!box||!window.LodgeNetPubBuilder)return;building=true;
    window.LodgeNetPubBuilder.open(box,{onClose:()=>{building=false;draw()},
      onSave:async file=>{building=false;err="";await upload([file]);const card=document.querySelector(`.pub-card[data-name="${CSS.escape(file.name)}"]`);if(card)card.scrollIntoView({block:"center"})}});
  }
  function draw(){
    const box=$("#pubs");if(!box||building)return;
    if(!C){box.innerHTML='<p class="hint">Sign in to your lodge\'s account to keep its flyers and other publications here.</p>';return}
    const items=files||[];
    box.innerHTML=`<div class="pub-head"><p class="hint">Flyers, brochures, programs and other finished pieces, ready to print or send. Everyone on this dashboard can open them${officer?"; officers can add and delete them":""}.</p>
      ${officer?`<span class="row-acts"><button type="button" class="btn sm pub-ai" data-pub="ai">Create with AI</button><button type="button" class="btn line sm" data-pub="add">Add a publication</button><input type="file" id="pub-file" accept="application/pdf,image/png,image/jpeg" multiple hidden></span>`:""}</div>
      ${busy?`<p class="hint" role="status">${esc(busy)}</p>`:""}${err?`<p class="hint pub-err" role="alert">${esc(err)}</p>`:""}
      ${files&&!items.length?`<div class="pub-empty"><p class="hint">No publications yet.${officer?" Add a PDF or picture to start.":""}</p></div>`:""}
      <div class="pub-grid">${items.map(f=>{const n=f.name,m=f.metadata||{};
        return `<article class="pub-card" data-name="${esc(n)}"><button type="button" class="pub-cover" data-pub="open" data-name="${esc(n)}" aria-label="Open ${esc(title(n))}"><span class="pub-ph">${/\.pdf$/i.test(n)?"PDF":"Picture"}</span></button>
          <div class="pub-b"><b>${esc(title(n))}</b><span class="hint">${esc([/\.pdf$/i.test(n)?"PDF":"Picture",m.size?size(m.size):"",when(f.created_at)].filter(Boolean).join(" · "))}</span>
          <span class="row-acts"><button type="button" class="btn sm" data-pub="open" data-name="${esc(n)}">Open</button><button type="button" class="btn line sm" data-pub="get" data-name="${esc(n)}">Download</button>
          ${officer?(ask===n?`<span class="pub-ask">Delete it? <button type="button" class="link-btn" data-pub="del" data-name="${esc(n)}">Yes, delete</button> <button type="button" class="link-btn" data-pub="keep">No</button></span>`
            :`<button type="button" class="link-btn pub-del" data-pub="ask" data-name="${esc(n)}">Delete</button>`):""}</span></div></article>`}).join("")}</div>`;
    box.querySelectorAll(".pub-card").forEach(card=>cover(card.dataset.name,card.querySelector(".pub-cover")));
    const inp=$("#pub-file");if(inp)inp.onchange=()=>{const l=[...inp.files];inp.value="";err="";if(l.length)upload(l)};
    box.querySelectorAll("[data-pub]").forEach(b=>b.onclick=async()=>{
      const k=b.dataset.pub,n=b.dataset.name;
      if(k==="add")return $("#pub-file").click();
      if(k==="ai")return build();
      if(k==="ask"){ask=n;return draw()}
      if(k==="keep"){ask="";return draw()}
      if(k==="del")return remove(n);
      /* open the tab first, so the browser doesn't block it while the link is fetched */
      const w=k==="open"?window.open("","_blank"):null;
      try{const u=await url(n,k==="get");if(w){w.opener=null;w.location=u}else location.href=u}
      catch(e){if(w)w.close();err="Couldn't open that file ("+e.message+").";draw()}
    });
    /* drop files anywhere on the tab */
    if(officer&&!box.dataset.drop){box.dataset.drop=1;
      box.addEventListener("dragover",e=>{e.preventDefault();box.classList.add("pub-drop")});
      box.addEventListener("dragleave",()=>box.classList.remove("pub-drop"));
      box.addEventListener("drop",e=>{e.preventDefault();box.classList.remove("pub-drop");const l=[...e.dataTransfer.files];if(l.length){err="";upload(l)}});}
  }
  window.LodgeNetPubs={render:()=>{if(files===null&&C&&!busy)load();else draw()}};
})();
