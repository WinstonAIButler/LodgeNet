/* District tab on the lodge dashboard: every blue lodge in the lodge's Masonic district and every York Rite, Eastern Star,
   Rainbow, DeMolay, Amaranth, Shrine and Scottish Rite body that meets there, on a map and in a list.
   The directory itself is assets/districts.js; the lodge is matched to its district by city and state (Lodge info). */
(function(){
  const $=s=>document.querySelector(s);
  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const KINDS=[
    ["blue","Blue lodges","#2f5d8a"],["york","York Rite","#a3302b"],["oes","Eastern Star","#2e7d4f"],
    ["rainbow","Rainbow Girls","#7b4fa0"],["demolay","DeMolay","#b5651d"],["amaranth","Amaranth","#8a6d1d"],
    ["shrine","Shriners","#b0263f"],["scottish","Scottish Rite","#1f6f78"],["other","Other orders","#5b6470"]];
  const KIND=Object.fromEntries(KINDS.map(([k,l,c])=>[k,{label:l,color:c}]));
  const LEAFLET="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/";
  let map=null,layer=null,pins={},filter="all",q="",key=null;

  const val=id=>{const el=document.getElementById(id);return el?el.value:""};
  const C=()=>(window.LodgeNetApp&&window.LodgeNetApp.CFG)||window.LODGE||{};
  function districtKey(){
    const D=window.LodgeNetDistricts;if(!D)return null;
    const cfg=C(),f=cfg.form||{};
    return D.find(val("f-city")||f["f-city"]||cfg.city,val("f-state")||f["f-state"]||cfg.state,cfg.district);
  }
  const telHref=p=>"tel:+1"+String(p).replace(/\D/g,"").replace(/^1/,"");
  const dirHref=a=>"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(a);

  /* ---------- officers: this year's and next year's, for every lodge and body in the district ----------
     Saved with the lodge's data as districtOfficers[district][body][year] = [{t:office,n:name,p:phone}].
     A booklet tab (the Blue Book) lays them out with Add district officers (assets/booklet.js). */
  const YEAR=new Date().getFullYear(),YEARS=[YEAR,YEAR+1];
  const A=()=>window.LodgeNetApp||{};
  const canEdit=()=>{const c=A().CLOUD;return !c||!!c.canEdit};
  const OFF=C().districtOfficers&&typeof C().districtOfficers==="object"?JSON.parse(JSON.stringify(C().districtOfficers)):{};
  /* details the directory is missing for a body (meeting day, meal, mail, email, contact), filled in by the lodge,
     e.g. from its Blue Book. Saved as districtInfo[district][body] = {meets, meal, mail, email, contact, phone, web}. */
  const INFO=C().districtInfo&&typeof C().districtInfo==="object"?JSON.parse(JSON.stringify(C().districtInfo)):{};
  /* lodges and bodies the directory doesn't have, added by the lodge (by hand or from its Blue Book):
     districtBodies[district] = [{id, k, name, meets, meal, mail, email, contact, phone, hall?, added:true}] */
  const EXTRA=C().districtBodies&&typeof C().districtBodies==="object"?JSON.parse(JSON.stringify(C().districtBodies)):{};
  const merged=k=>{const D=window.LodgeNetDistricts,d=k&&D&&D[k];return d?{...d,bodies:d.bodies.concat(EXTRA[k]||[])}:null};
  const INFO_KEYS=["meets","meal","mail","email","contact","phone","web"];
  const full=b=>{const x=(INFO[key||districtKey()]||{})[bid(b)]||{},o={...b};INFO_KEYS.forEach(k=>{if(!o[k]&&x[k])o[k]=x[k]});return o};
  const bid=b=>b.id||b.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const OFFICES={
    blue:["Worshipful Master","Senior Warden","Junior Warden","Treasurer","Secretary","Senior Deacon","Junior Deacon","Chaplain","Senior Steward","Junior Steward","Tiler"],
    chapter:["Excellent High Priest","King","Scribe","Captain of the Host","Principal Sojourner","Royal Arch Captain","Master of the 3rd Veil","Master of the 2nd Veil","Master of the 1st Veil","Treasurer","Secretary","Sentinel"],
    council:["Illustrious Master","Deputy Master","Principal Conductor of the Work","Treasurer","Recorder","Captain of the Guard","Conductor of the Council","Steward","Sentinel"],
    commandery:["Eminent Commander","Generalissimo","Captain General","Prelate","Senior Warden","Junior Warden","Treasurer","Recorder","Standard Bearer","Sword Bearer","Warder","Sentinel"],
    oes:["Worthy Matron","Worthy Patron","Associate Matron","Associate Patron","Secretary","Treasurer","Conductress","Associate Conductress","Chaplain","Marshal","Organist","Warder","Sentinel"],
    rainbow:["Worthy Advisor","Worthy Associate Advisor","Charity","Hope","Faith","Recorder","Treasurer","Chaplain","Drill Leader","Mother Advisor","Advisory Board Chair"],
    demolay:["Master Councilor","Senior Councilor","Junior Councilor","Scribe","Treasurer","Chapter Advisor","Advisory Council Chairman"],
    amaranth:["Royal Matron","Royal Patron","Associate Matron","Associate Patron","Secretary","Treasurer","Conductress","Associate Conductress"],
    club:["President","Vice President","Secretary","Treasurer"],
    scottish:["President","Vice President","Secretary","Treasurer"]};
  const officesFor=b=>b.k==="york"?OFFICES[/chapter/i.test(b.name)?"chapter":/council/i.test(b.name)?"council":"commandery"]
    :b.k==="shrine"?OFFICES.club:OFFICES[b.k]||OFFICES.club;
  const roster=(k,b,y)=>(((OFF[k]||{})[bid(b)]||{})[y])||null;
  const filled=r=>(r||[]).filter(x=>x.n&&x.n.trim());
  /* the usual offices, with the contact the district published put in his chair */
  function starter(b){
    const m=String(b.contact||"").match(/^(.*?)\s+([A-Z][\w.'-]*(?:\s+[A-Z][\w.'-]*)*)$/);
    return officesFor(b).map(t=>{
      const hit=m&&m[1]&&(t.toLowerCase()===m[1].toLowerCase()||t.toLowerCase().endsWith(m[1].toLowerCase()));
      return {t,n:hit?m[2]:"",p:hit&&b.phone?b.phone:""}});
  }
  function setRoster(k,b,y,r){((OFF[k]=OFF[k]||{})[bid(b)]=OFF[k][bid(b)]||{})[y]=r;saveSoon();changedSoon()}
  /* the Blue Book (assets/bluebook.js) listens so its pages follow what's typed here */
  function changedSoon(){clearTimeout(changedSoon.t);changedSoon.t=setTimeout(()=>document.dispatchEvent(new CustomEvent("lodgenet:district")),250)}
  function saveSoon(){clearTimeout(saveSoon.t);saveSoon.t=setTimeout(()=>{const a=A();if(a.save)a.save()},500)}
  const offOpen={};let offYear=YEAR;

  /* ---------- fill-in forms: a link per body and year for its secretary (officer-form.html, supabase/officer-forms.sql) ----------
     A sent form saves straight into the lodge's data. A dashboard that was already open would save its older copy over it,
     so every sending is also kept in officer_submissions and applied here when it isn't in districtFormLog yet. */
  const LOG=Array.isArray(C().districtFormLog)?C().districtFormLog.slice():[];
  const FORMS={},SENT={};const fk=(b,y)=>bid(b)+"|"+y;
  const cloud=()=>{const c=A().CLOUD;return c&&c.sb&&c.lodgeId?c:null};
  const formUrl=t=>location.origin+"/officer-form?t="+encodeURIComponent(t);
  let syncing=null,synced=0;
  function sync(){
    const c=cloud();if(!c||syncing)return syncing;
    return syncing=(async()=>{
      const [f,s]=await Promise.all([
        c.sb.from("officer_forms").select("token,district,body_id,year").eq("lodge_id",c.lodgeId).is("revoked_at",null),
        c.sb.from("officer_submissions").select("id,district,body_id,year,roster,sent_by,created_at").eq("lodge_id",c.lodgeId).order("created_at")]);
      Object.keys(FORMS).forEach(k=>delete FORMS[k]);
      (f.data||[]).forEach(x=>{FORMS[x.body_id+"|"+x.year]=x.token});
      let n=0;
      (s.data||[]).forEach(x=>{SENT[x.body_id+"|"+x.year]={by:x.sent_by,at:x.created_at};
        if(LOG.includes(x.id))return;
        ((OFF[x.district]=OFF[x.district]||{})[x.body_id]=OFF[x.district][x.body_id]||{})[x.year]=(x.roster||[]).map(r=>({t:r.t||"",n:r.n||"",p:r.p||""}));
        LOG.push(x.id);n++});
      synced=Date.now();
      if(n&&canEdit()){saveSoon();changedSoon()}
      if($("#dist-list")&&key)list(merged(key));
    })().catch(()=>{}).finally(()=>{syncing=null});
  }
  window.addEventListener("focus",()=>{if(Date.now()-synced>30000)sync()});
  async function makeLink(b,y){
    const c=cloud();if(!c)throw new Error("Sign in to the lodge account to make form links.");
    const {data,error}=await c.sb.rpc("officer_form_link",{lid:c.lodgeId,dist:key,bid:bid(b),bname:b.name,yr:y,offs:officesFor(b)});
    if(error)throw error;FORMS[fk(b,y)]=data;return data;
  }
  async function turnOff(b,y){
    const c=cloud(),t=FORMS[fk(b,y)];if(!c||!t)return;
    const {error}=await c.sb.from("officer_forms").update({revoked_at:new Date().toISOString()}).eq("token",t);
    if(error)throw error;delete FORMS[fk(b,y)];
  }
  const askText=(b,y,url)=>`Please fill in the ${y} officers for ${b.name} for the district Blue Book: ${url}`;
  const when=d=>new Date(d).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
  function formBox(b){
    if(!canEdit()||!cloud())return "";
    const t=FORMS[fk(b,offYear)],sent=SENT[fk(b,offYear)];
    const last=sent?`<p class="hint" style="margin:0">Last sent in by ${esc(sent.by)} on ${esc(when(sent.at))}.</p>`:"";
    if(!t)return `<div class="dist-form"><p class="hint" style="margin:0 0 6px"><b>Fill-in form.</b> Send the body's secretary a link; what they send goes straight into this ${offYear} list and the Blue Book.</p>
      ${last}<button type="button" class="btn line sm" data-fmake>Make a fill-in link for ${offYear}</button></div>`;
    const url=formUrl(t),msg=askText(b,offYear,url);
    return `<div class="dist-form"><p class="hint" style="margin:0 0 6px"><b>Fill-in form for ${offYear}.</b> Anyone with this link can send this body's officers, so send it only to its secretary.</p>
      <div class="row-acts"><input readonly value="${esc(url)}" aria-label="Fill-in link" style="flex:1;min-width:200px" data-furl>
        <button type="button" class="btn sm" data-fcopy>Copy link</button>
        <a class="btn line sm" href="sms:?&body=${encodeURIComponent(msg)}">Text it</a>
        <a class="btn line sm" href="mailto:?subject=${encodeURIComponent(offYear+" officers for "+b.name)}&body=${encodeURIComponent(msg)}">Email it</a>
        <button type="button" class="link-btn" data-foff>Turn off</button></div>${last}</div>`;
  }

  function offPanel(d,b,i){
    const r=roster(key,b,offYear),ed=canEdit(),prev=roster(key,b,offYear-1);
    const rows=r||[];
    return `<div class="dist-off-h">
        <div class="dist-yr" role="group" aria-label="Officers for">${YEARS.map(y=>`<button type="button" data-yr="${y}" aria-pressed="${y===offYear}">${y}${y===YEAR?" · current":" · next year"}</button>`).join("")}</div>
      </div>
      ${rows.length?`<table class="dist-off-t"><thead><tr><th>Office</th><th>Name</th><th>Phone</th>${ed?'<th><span class="sr">Remove</span></th>':""}</tr></thead><tbody>
        ${rows.map((x,j)=>ed?`<tr><td><input data-o="${j}" data-f="t" value="${esc(x.t)}" aria-label="Office"></td><td><input data-o="${j}" data-f="n" value="${esc(x.n)}" placeholder="Name" aria-label="${esc(x.t)} name"></td><td><input data-o="${j}" data-f="p" value="${esc(x.p)}" placeholder="Phone" inputmode="tel" aria-label="${esc(x.t)} phone"></td><td><button type="button" class="link-btn" data-orm="${j}" aria-label="Remove ${esc(x.t)}">✕</button></td></tr>`
          :`<tr><td>${esc(x.t)}</td><td>${esc(x.n)||'<span class="hint">Not entered</span>'}</td><td>${x.p?`<a href="${telHref(x.p)}">${esc(x.p)}</a>`:""}</td></tr>`).join("")}
      </tbody></table>`:`<p class="hint" style="margin:0">No ${offYear} officers entered yet.</p>`}
      ${ed?`<div class="row-acts">
        ${rows.length?'<button type="button" class="btn line sm" data-oadd>Add an office</button>':'<button type="button" class="btn sm" data-ostart>Start with the usual offices</button>'}
        ${prev&&filled(prev).length?`<button type="button" class="btn line sm" data-ocopy>Copy ${offYear-1}'s list</button>`:""}
      </div>`:""}${formBox(b)}`;
  }
  function wireOff(el,d,b,i){
    const draw=()=>{el.innerHTML=offPanel(d,b,i);wireOff(el,d,b,i);const s=el.closest(".dist-card").querySelector(".dist-offsum");if(s)s.innerHTML=offSum(b)};
    el.querySelectorAll("[data-yr]").forEach(x=>x.addEventListener("click",()=>{offYear=+x.dataset.yr;draw()}));
    const r=()=>roster(key,b,offYear)||[];
    el.querySelectorAll("[data-o]").forEach(inp=>inp.addEventListener("input",()=>{const rr=r();rr[+inp.dataset.o][inp.dataset.f]=inp.value;setRoster(key,b,offYear,rr);
      const s=el.closest(".dist-card").querySelector(".dist-offsum");if(s)s.innerHTML=offSum(b)}));
    el.querySelectorAll("[data-orm]").forEach(x=>x.addEventListener("click",()=>{const rr=r();rr.splice(+x.dataset.orm,1);setRoster(key,b,offYear,rr);draw()}));
    const on=(sel,f)=>{const x=el.querySelector(sel);if(x)x.addEventListener("click",()=>{f();draw();const f1=el.querySelector('input[data-f="n"]');if(f1&&sel!=="[data-oadd]")f1.focus()})};
    on("[data-oadd]",()=>{const rr=r();rr.push({t:"",n:"",p:""});setRoster(key,b,offYear,rr)});
    on("[data-ostart]",()=>setRoster(key,b,offYear,offYear===YEAR?starter(b):officesFor(b).map(t=>({t,n:"",p:""}))));
    const fm=el.querySelector("[data-fmake]");if(fm)fm.addEventListener("click",async()=>{fm.disabled=true;fm.textContent="Making the link…";
      try{await makeLink(b,offYear);draw()}catch(e){fm.disabled=false;fm.textContent="Couldn't make the link: "+(e.message||e)}});
    const fc=el.querySelector("[data-fcopy]");if(fc)fc.addEventListener("click",()=>{const u=el.querySelector("[data-furl]");u.select();
      (navigator.clipboard?navigator.clipboard.writeText(u.value):Promise.reject()).catch(()=>document.execCommand("copy")).finally(()=>{fc.textContent="Copied";setTimeout(()=>fc.textContent="Copy link",1500)})});
    const fo=el.querySelector("[data-foff]");if(fo)fo.addEventListener("click",async()=>{
      if(!confirm("Turn off this link? Anyone who has it won't be able to send officers any more. You can make a new link after."))return;
      try{await turnOff(b,offYear);draw()}catch(e){alert("Couldn't turn it off: "+(e.message||e))}});
    on("[data-ocopy]",()=>{if(r().some(x=>x.n)&&!confirm(`Replace the ${offYear} list with ${offYear-1}'s?`))return;
      setRoster(key,b,offYear,(roster(key,b,offYear-1)||[]).map(x=>({...x})))});
  }
  const offSum=b=>YEARS.map(y=>{const n=filled(roster(key,b,y)).length;return `<span class="pill${n?" ok":""}">${y}: ${n?n+" officer"+(n>1?"s":""):"none yet"}</span>`}).join(" ");

  function loadLeaflet(){
    if(window.L)return Promise.resolve(window.L);
    if(loadLeaflet.p)return loadLeaflet.p;
    const css=document.createElement("link");css.rel="stylesheet";css.href=LEAFLET+"leaflet.min.css";document.head.appendChild(css);
    return loadLeaflet.p=new Promise((ok,no)=>{const s=document.createElement("script");s.src=LEAFLET+"leaflet.min.js";
      s.onload=()=>ok(window.L);s.onerror=no;document.head.appendChild(s)});
  }

  const shown=d=>d.bodies.filter(b=>(filter==="all"||b.k===filter)&&
    (!q||(b.name+" "+(d.halls[b.hall]||{}).addr+" "+(b.contact||"")).toLowerCase().includes(q)));

  function card(d,b0,i){
    const b=full(b0),h=d.halls[b.hall]||{},k=KIND[b.k];
    return `<article class="card dist-card" data-i="${i}" style="--kc:${k.color}">
      <div class="row-sp"><span class="dist-kind">${esc(k.label)}</span>${b.added?`<span class="hint">Added by your lodge${canEdit()?` · <button type="button" class="link-btn" data-xrm="${esc(bid(b))}">Remove</button>`:""}</span>`:b.since?`<span class="hint">Chartered ${b.since}</span>`:""}</div>
      <h4>${esc(b.name)}</h4>
      <dl class="dist-dl">
        <dt>Meets</dt><dd>${esc(b.meets)}${b.meal?` · meal ${esc(b.meal)}`:""}</dd>
        <dt>Where</dt><dd>${esc(h.addr||"")}${h.approx?' <span class="hint">(pin is approximate)</span>':""}</dd>
        ${b.contact||b.phone?`<dt>Contact</dt><dd>${esc(b.contact||"")}${b.phone?` · <a href="${telHref(b.phone)}">${esc(b.phone)}</a>`:""}</dd>`:""}
        ${b.email?`<dt>Email</dt><dd><a href="mailto:${esc(b.email)}">${esc(b.email)}</a></dd>`:""}
        ${b.mail?`<dt>Mail</dt><dd>${esc(b.mail)}</dd>`:""}
      </dl>
      ${b.note?`<p class="hint" style="margin:0">${esc(b.note)}</p>`:""}
      <div class="dist-offsum">${offSum(b0)}</div>
      <div class="dist-off" data-off="${i}"${offOpen[bid(b)]?"":" hidden"}></div>
      <div class="row-acts">
        <button class="btn sm" type="button" data-offbtn="${i}" aria-expanded="${!!offOpen[bid(b)]}">Officers</button>
        <button class="btn line sm" type="button" data-show="${i}">Show on map</button>
        ${h.addr?`<a class="btn line sm" href="${dirHref(h.addr)}" target="_blank" rel="noopener">Directions</a>`:""}
        ${b.web?`<a class="btn line sm" href="${esc(b.web)}" target="_blank" rel="noopener">Website</a>`:""}
      </div>
    </article>`;
  }

  function drawPins(d,list){
    if(!map||!window.L)return;const L=window.L;
    if(layer)layer.remove();layer=L.layerGroup().addTo(map);pins={};
    const byHall={};list.forEach(b=>(byHall[b.hall]=byHall[b.hall]||[]).push(b));
    const pts=[];
    Object.entries(byHall).forEach(([hk,bs])=>{const h=d.halls[hk];if(!h||!h.ll)return;
      const col=KIND[bs[0].k].color;
      const icon=L.divIcon({className:"dist-pin",html:`<span style="background:${col}">${bs.length>1?bs.length:""}</span>`,iconSize:[24,24],iconAnchor:[12,12],popupAnchor:[0,-12]});
      const m=L.marker(h.ll,{icon,title:h.name,keyboard:true}).addTo(layer).bindPopup(
        `<b>${esc(h.name)}</b><br>${esc(h.addr)}<ul class="dist-pop">${bs.map(b=>`<li><i style="background:${KIND[b.k].color}"></i>${esc(b.name)}<br><small>${esc(b.meets)}</small></li>`).join("")}</ul>
         <a href="${dirHref(h.addr)}" target="_blank" rel="noopener">Directions</a>`);
      pins[hk]=m;pts.push(h.ll)});
    if(pts.length)map.fitBounds(pts,{padding:[30,30],maxZoom:13});
  }

  function render(){
    const box=$("#p-dist");if(!box)return;
    const top=$(".side");if(top)document.documentElement.style.setProperty("--top-h",top.getBoundingClientRect().height+"px");
    const D=window.LodgeNetDistricts;key=districtKey();const d=merged(key);
    if(!d){box.innerHTML=`<div class="empty">We don't have a directory for your district yet. Make sure your city and state are set under
      <a href="#website">Lodge info</a>, or email <a href="mailto:hello@lodgenet.app">hello@lodgenet.app</a> and we'll add your district's lodges and bodies.</div>`;return}
    const counts=Object.fromEntries(KINDS.map(([k])=>[k,d.bodies.filter(b=>b.k===k).length]));
    box.innerHTML=`
      <div class="dist-head">
        <div><h3 class="panel-title" style="margin:0">${esc(d.name)}</h3>
          <p class="hint" style="margin:4px 0 0">${esc(d.grand)} · ${esc(d.area)}${d.ddgm?` · DDGM ${esc(d.ddgm)}`:""}</p></div>
        ${d.site?`<a class="btn line sm" href="${esc(d.site)}" target="_blank" rel="noopener">District website</a>`:""}
      </div>
      <div class="dist-bar">
        <div class="dist-chips" role="group" aria-label="Show">
          <button type="button" data-f="all" aria-pressed="${filter==="all"}">All <b>${d.bodies.length}</b></button>
          ${KINDS.filter(([k])=>counts[k]).map(([k,l,c])=>`<button type="button" data-f="${k}" aria-pressed="${filter===k}" style="--kc:${c}"><i></i>${esc(l)} <b>${counts[k]}</b></button>`).join("")}
        </div>
        <input type="search" id="dist-q" placeholder="Search by name, town or contact" value="${esc(q)}" aria-label="Search the district">
      </div>
      <div class="dist-wrap">
        <div class="dist-map-box"><div id="dist-map" role="region" aria-label="Map of the district"></div></div>
        <div class="dist-list" id="dist-list"></div>
      </div>
      ${canEdit()&&cloud()?`<details class="card dist-add" id="dist-forms" style="margin-top:14px"><summary><b>Fill-in forms: collect every body's officers</b></summary>
        <p class="hint" style="margin:8px 0">Pick a year and choose the bodies. Each gets its own link to send its secretary. What they send goes straight into the officer lists here and the Blue Book.</p>
        <div class="row-acts"><div class="dist-yr" role="group" aria-label="Year">${YEARS.map(y=>`<button type="button" data-fy="${y}" aria-pressed="${y===formsYear}">${y}</button>`).join("")}</div>
          <select id="dist-fk" aria-label="Which bodies"><option value="all">Every lodge and body</option>${KINDS.filter(([k])=>d.bodies.some(b=>b.k===k)).map(([k,l])=>`<option value="${k}"${k===formsKind?" selected":""}>${esc(l)}</option>`).join("")}</select>
          <button type="button" class="btn sm" id="dist-fgo">Make the links</button></div>
        <div id="dist-fout"></div></details>`:""}
      ${canEdit()?`<details class="card dist-add" style="margin-top:14px"><summary><b>Add a lodge or body that's missing</b></summary>
        <form class="inline-form" id="dist-addf" style="margin-top:10px">
          <div class="field grow"><label for="dx-n">Name</label><input id="dx-n" required placeholder="e.g. Omar Pedalers"></div>
          <div class="field"><label for="dx-k">Kind</label><select id="dx-k">${KINDS.map(([k,l])=>`<option value="${k}">${esc(l)}</option>`).join("")}</select></div>
          <div class="field grow"><label for="dx-m">Meets</label><input id="dx-m" placeholder="e.g. 2nd Tuesday, 7:00 PM"></div>
          <div class="field grow"><label for="dx-c">Contact</label><input id="dx-c" placeholder="e.g. Secretary John Smith"></div>
          <div class="field"><label for="dx-p">Phone</label><input id="dx-p" inputmode="tel"></div>
          <button class="btn" type="submit">Add</button></form></details>`:""}
      <p class="hint" style="margin:14px 0 0">From the district's own pages (afm29th.org), the SC Grand York Rite and the Grand Chapter OES, November 2026. Officers change each year, so call ahead before visiting.</p>`;
    box.querySelectorAll("[data-f]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.f;
      box.querySelectorAll("[data-f]").forEach(x=>x.setAttribute("aria-pressed",x===b));list(d)}));
    $("#dist-q").addEventListener("input",e=>{q=e.target.value.trim().toLowerCase();list(d)});
    wireForms(d);
    const af=$("#dist-addf");if(af)af.addEventListener("submit",e=>{e.preventDefault();
      addBody({name:$("#dx-n").value,k:$("#dx-k").value,meets:$("#dx-m").value,contact:$("#dx-c").value,phone:$("#dx-p").value});render()});
    if(map){map.remove();map=null}
    loadLeaflet().then(L=>{
      map=L.map("dist-map",{scrollWheelZoom:false}).setView(d.center,10);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
      list(d);
    }).catch(()=>{$("#dist-map").innerHTML='<div class="empty" style="height:100%;display:grid;place-items:center">The map could not load. The list still has every address.</div>'});
    list(d);
  }

  let formsYear=YEAR+1,formsKind="york";
  function wireForms(d){
    const box=$("#dist-forms");if(!box)return;
    box.querySelectorAll("[data-fy]").forEach(x=>x.addEventListener("click",()=>{formsYear=+x.dataset.fy;
      box.querySelectorAll("[data-fy]").forEach(y=>y.setAttribute("aria-pressed",y===x));$("#dist-fout").innerHTML=""}));
    $("#dist-fk").addEventListener("change",e=>{formsKind=e.target.value;$("#dist-fout").innerHTML=""});
    $("#dist-fgo").addEventListener("click",async()=>{
      const go=$("#dist-fgo"),out=$("#dist-fout"),y=formsYear,bs=d.bodies.filter(b=>formsKind==="all"||b.k===formsKind);
      go.disabled=true;go.textContent="Making the links…";const rows=[];
      try{for(const b of bs)rows.push({b,url:formUrl(FORMS[fk(b,y)]||await makeLink(b,y))})}
      catch(e){out.innerHTML=`<p class="hint" role="alert">Couldn't make the links: ${esc(e.message||e)}</p>`;return}
      finally{go.disabled=false;go.textContent="Make the links"}
      const all=rows.map(r=>`${r.b.name}:\n${r.url}`).join("\n\n");
      out.innerHTML=`<table class="dist-off-t" style="margin-top:10px"><thead><tr><th>Body</th><th>Link</th><th>Sent in</th></tr></thead><tbody>
        ${rows.map((r,i)=>{const s=SENT[fk(r.b,y)];return `<tr><td>${esc(r.b.name)}</td><td><div class="row-acts" style="flex-wrap:nowrap">
          <button type="button" class="btn line sm" data-fci="${i}">Copy</button>
          <a class="btn line sm" href="sms:?&body=${encodeURIComponent(askText(r.b,y,r.url))}">Text</a>
          <a class="btn line sm" href="mailto:?subject=${encodeURIComponent(y+" officers for "+r.b.name)}&body=${encodeURIComponent(askText(r.b,y,r.url))}">Email</a></div></td>
          <td>${s?`${esc(s.by)}, ${esc(when(s.at))}`:'<span class="hint">Not yet</span>'}</td></tr>`}).join("")}</tbody></table>
        <p class="row-acts" style="margin-top:8px"><button type="button" class="btn sm" id="dist-fall">Copy every link</button>
        <span class="hint">Each link only fills in its own body. Anyone who has one can send that body's list, so send each only to its secretary.</span></p>`;
      const cp=(txt,btn,lab)=>(navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>{btn.textContent="Copied";setTimeout(()=>btn.textContent=lab,1500)},()=>prompt("Copy this:",txt));
      out.querySelectorAll("[data-fci]").forEach(x=>x.addEventListener("click",()=>{const r=rows[+x.dataset.fci];cp(askText(r.b,y,r.url),x,"Copy")}));
      $("#dist-fall").addEventListener("click",e=>cp(all,e.target,"Copy every link"));
    });
  }

  function list(d){
    const L=shown(d),el=$("#dist-list");if(!el)return;
    const all=d.bodies;
    el.innerHTML=L.length?L.map(b=>card(d,b,all.indexOf(b))).join(""):'<div class="empty">Nothing matches that search.</div>';
    el.querySelectorAll(".dist-off:not([hidden])").forEach(o=>{const b=all[+o.dataset.off];o.innerHTML=offPanel(d,b);wireOff(o,d,b)});
    el.querySelectorAll("[data-xrm]").forEach(x=>x.addEventListener("click",()=>{const id=x.dataset.xrm,L=EXTRA[key]||[],b=L.find(y=>y.id===id);
      if(!b||!confirm(`Remove ${b.name} from the district list? Its officers stay saved and come back if it's added again.`))return;
      EXTRA[key]=L.filter(y=>y!==b);saveSoon();changedSoon();render()}));
    el.querySelectorAll("[data-offbtn]").forEach(btn=>btn.addEventListener("click",()=>{
      const b=all[+btn.dataset.offbtn],o=el.querySelector(`.dist-off[data-off="${btn.dataset.offbtn}"]`),open=o.hidden;
      offOpen[bid(b)]=open;o.hidden=!open;btn.setAttribute("aria-expanded",open);
      if(open){o.innerHTML=offPanel(d,b);wireOff(o,d,b)}}));
    el.querySelectorAll("[data-show]").forEach(btn=>btn.addEventListener("click",()=>{
      const b=all[+btn.dataset.show],m=pins[b.hall];if(!m||!map)return;
      map.setView(m.getLatLng(),14);m.openPopup();
      $("#dist-map").scrollIntoView({behavior:"smooth",block:"nearest"})}));
    drawPins(d,L);
  }

  /* booklet entries for one year: each lodge and body, its meeting and its officers, in the district's order */
  function entries(year,kinds,skipEmpty){
    const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);if(!d)return [];
    return d.bodies.filter(b=>!kinds||kinds.includes(b.k)).map(b=>{
      const h=d.halls[b.hall]||{},r=filled(roster(k,b,year));
      if(skipEmpty&&!r.length)return null;
      const lines=[`Meets: ${b.meets}${b.meal?` (meal ${b.meal})`:""}`,h.addr?`At: ${h.addr}`:"",b.mail?`Mail: ${b.mail}`:"",b.web?`Web: ${b.web}`:""].filter(Boolean);
      const offs=r.length?r.map(x=>`${x.t||"Officer"}: ${x.n}${x.p?`, ${x.p}`:""}`).join("\n"):"Officers not entered yet.";
      b=full(b);
      return {id:`dist-${k}-${bid(b)}-${year}`,title:`${b.name}`,body:lines.join("\n")+`\n\n${year} OFFICERS\n`+offs,images:[],sources:[`${d.name} officers, ${year}`],at:new Date().toISOString().slice(0,10),kind:b.k};
    }).filter(Boolean);
  }
  /* every lodge and body with officers entered for a year, for the Blue Book's "Fill in from the District tab" */
  function rosters(year){
    const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);if(!d)return [];
    return d.bodies.map(b=>({name:b.name,meets:b.meets,officers:filled(roster(k,b,year))})).filter(r=>r.officers.length);
  }
  /* ---------- shared with the Blue Book ---------- */
  const words=t=>String(t).toLowerCase().replace(/&/g," and ").split(/[^a-z]+/).filter(w=>w.length>2&&!/^(the|and|club|lodge|chapter|council|order|masons|unit|omar|shriners|of|for|no)$/.test(w));
  /* which body in the directory a title names: the same number (No. 40), then the most words in common */
  function link(title){
    const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);if(!d)return null;
    const t=String(title).replace(/\n/g," "),n=(t.match(/\b(\d{1,3})\b/)||[])[1],tw=words(t);
    let best=null;
    for(const b of d.bodies){
      const bn=(b.name.match(/\b(\d{1,3})\b/)||[])[1];if(n&&bn!==n||!n&&bn)continue;
      const bw=words(b.name),sc=tw.filter(w=>bw.some(x=>x===w||w.length>=4&&w.length<x.length&&x.startsWith(w))).length+(n?2:0);
      if(sc>=Math.min(2,(n?2:0)+tw.length)&&sc>0&&(!best||sc>best.sc))best={b,sc,tie:false};else if(best&&sc===best.sc)best.tie=true}
    return best&&!best.tie?bid(best.b):null;
  }
  function addBody(x){
    const k=districtKey();if(!k)return null;const name=String(x.name||"").trim();if(!name)return null;
    const id=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
    const L=EXTRA[k]=EXTRA[k]||[];const ex=L.find(b=>b.id===id);if(ex)return id;
    const kind=x.k&&KIND[x.k]?x.k:/omar|shrine/i.test(name)?"shrine":/eastern star|\boes\b/i.test(name)?"oes":/rainbow/i.test(name)?"rainbow":/demolay/i.test(name)?"demolay":/amaranth/i.test(name)?"amaranth":/chapter|council|commandery|york/i.test(name)?"york":/scottish/i.test(name)?"scottish":/lodge/i.test(name)?"blue":"other";
    const b={id,k:kind,name,added:true};["meets","meal","mail","email","contact","phone","web"].forEach(f=>{const v=String(x[f]||"").trim();if(v)b[f]=v});
    if(!b.meets)b.meets="Meeting night not entered";
    L.push(b);saveSoon();changedSoon();return id;
  }
  const byId=id=>{const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);return d&&d.bodies.find(b=>bid(b)===id)};
  window.LodgeNetDistrict={render,entries,rosters,link,addBody,
    infoData:()=>INFO,extraData:()=>EXTRA,formLog:()=>LOG,sync,
    /* every body in the lodge's district with where it meets, for the website's "Masonic bodies" menu (assets/site-builder.js) */
    directory(){const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);if(!d)return [];
      return d.bodies.map(b=>{const f=full(b),h=d.halls[b.hall]||{};return {k:b.k,kind:(KIND[b.k]||KIND.other).label,name:b.name,web:f.web||"",addr:h.addr||f.mail||"",town:(h.addr||"").split(",").slice(-2,-1)[0]||""}})},
    bodies(){const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);const seen=new Set();
      return d?d.bodies.filter(b=>!seen.has(bid(b))&&seen.add(bid(b))).map(b=>({id:bid(b),name:b.name})):[]},
    bodyName:id=>{const b=byId(id);return b?b.name:""},
    getRoster:(id,y)=>{const b=byId(id);return b?filled(roster(districtKey(),b,y)):[]},
    putRoster:(id,y,r)=>{const b=byId(id);if(b)setRoster(districtKey(),b,y,r.map(x=>({t:x.t||"",n:x.n||"",p:x.p||""})))},
    /* only what the directory and the lodge haven't already got */
    fillInfo(id,info){const b=byId(id),k=districtKey();if(!b||!k)return 0;const x=((INFO[k]=INFO[k]||{})[bid(b)]=INFO[k][bid(b)]||{});let n=0;
      INFO_KEYS.forEach(f=>{const v=String(info[f]||"").trim();if(v&&!b[f]&&!x[f]){x[f]=v;n++}});if(n)saveSoon();return n},years:()=>YEARS,data:()=>OFF,kinds:()=>KINDS.map(([k,l])=>[k,l]),
    has:()=>!!districtKey(),name:()=>{const k=districtKey();return k?window.LodgeNetDistricts[k].name:""},
    figures(){const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);if(!d)return null;
      const n=x=>d.bodies.filter(b=>b.k===x).length;
      return [["District",d.name.replace(/ Masonic District$/,""),d.area],["Blue lodges",n("blue"),"In the district"],
        ["York Rite",n("york"),"Chapters, councils, commanderies"],["Other bodies",d.bodies.length-n("blue")-n("york"),"OES, Rainbow, DeMolay, Shrine and more"]]}};
  /* bring in any officer forms sent since this lodge's data was saved */
  setTimeout(sync,0);
})();
