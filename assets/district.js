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
  /* what the lodge typed over the directory on the District tab (or on the body's Blue Book page) wins over both:
     districtInfo[district][body].ed = {meets, meal, where, mail, email, contact, phone, web, note}. "where" is the
     location as it should read, hall name and address, one per line. */
  const ED_KEYS=["meets","meal","where","mail","email","contact","phone","web","note"];
  const full=b=>{const x=(INFO[key||districtKey()]||{})[bid(b)]||{},o={...b};INFO_KEYS.forEach(k=>{if(!o[k]&&x[k])o[k]=x[k]});
    const e=x.ed||{};ED_KEYS.forEach(k=>{if(k!=="where"&&e[k]!=null)o[k]=e[k]});return o};
  const whereOf=(d,b)=>{const e=((INFO[key||districtKey()]||{})[bid(b)]||{}).ed||{};if(e.where!=null)return e.where;const h=d.halls[b.hall]||{};return [h.name,h.addr].filter(Boolean).join("\n")};
  /* the street address in a location, for directions: its last lines, or the directory's */
  const addrOf=(d,b)=>{const e=((INFO[key||districtKey()]||{})[bid(b)]||{}).ed||{};if(e.where!=null){const L=e.where.split("\n").map(s=>s.trim()).filter(Boolean);
    const i=L.findIndex(l=>/^\d/.test(l));return (i>=0?L.slice(i):L.slice(-2)).join(", ")}return (d.halls[b.hall]||{}).addr||""};
  function setDetails(id,patch){const k=districtKey();if(!k)return false;const x=((INFO[k]=INFO[k]||{})[id]=INFO[k][id]||{}),e=x.ed=x.ed||{};let n=0;
    ED_KEYS.forEach(f=>{if(!(f in patch))return;const v=String(patch[f]==null?"":patch[f]).replace(/\r/g,"").trim();if(e[f]!==v){e[f]=v;n++}});
    if(n){saveSoon();changedSoon()}return n>0}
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
      return {t,n:hit?m[2]:"",p:hit&&b.phone?b.phone:"",e:hit&&b.email?b.email:""}});
  }
  function setRoster(k,b,y,r){((OFF[k]=OFF[k]||{})[bid(b)]=OFF[k][bid(b)]||{})[y]=r;saveSoon();changedSoon()}
  /* the Blue Book (assets/bluebook.js) listens so its pages follow what's typed here */
  function changedSoon(){clearTimeout(changedSoon.t);changedSoon.t=setTimeout(()=>document.dispatchEvent(new CustomEvent("lodgenet:district")),250)}
  /* Save (Justin, 2026-12-17): every change on the District tab waits for Save, which saves at once and brings the Blue Book
     up to date. A minute after the last change it's still saved by itself, so nothing is lost if Save is forgotten. */
  let dirty=false,savedAt=0,saving=false,autoSaved=false;
  function saveSoon(){dirty=true;autoSaved=false;saveBar();clearTimeout(saveSoon.t);saveSoon.t=setTimeout(()=>saveNow(true),60000)}
  async function saveNow(auto){
    clearTimeout(saveSoon.t);const a=A();if(saving)return;saving=true;saveBar();let ok=true;
    try{if(a.save)ok=(await a.save())!==false}catch(e){ok=false}
    saving=false;if(ok){dirty=false;savedAt=Date.now();autoSaved=!!auto}
    /* the Blue Book (assets/bluebook.js) re-reads the officers, details and meetings table now */
    clearTimeout(changedSoon.t);document.dispatchEvent(new CustomEvent("lodgenet:district",{detail:{saved:true}}));
    saveBar(ok?"":"Couldn't save. Check your connection and press Save again.");return ok}
  function saveBar(err){
    document.querySelectorAll("[data-dsave-st]").forEach(el=>{
      el.textContent=err||(saving?"Saving…":dirty?"Unsaved changes":savedAt?`${autoSaved?"Saved by itself":"Saved"} at ${new Date(savedAt).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})} · the Blue Book is up to date`:"All changes saved");
      el.classList.toggle("bad",!!err||dirty)});
    document.querySelectorAll("[data-dsave]").forEach(b=>{b.disabled=saving||!dirty&&!err;b.classList.toggle("line",!dirty)})}
  const saveBtn=(lab)=>canEdit()?`<button type="button" class="btn sm" data-dsave${dirty?"":" disabled"}>${lab||"Save"}</button>`:"";
  function wireSave(root){(root||document).querySelectorAll("[data-dsave]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",()=>saveNow(false))});saveBar()}
  window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=""}});
  /* ---------- Lodge Responsibilities: which lodge hosts each district meeting, year by year ----------
     Saved as districtDuties[district] = {title, sub, cols:[3 names], rows:[{n, v:[6 years]}], book}. The directory's copy
     (districts.js duties) is the starting point. book = print it in the Blue Book (assets/bluebook.js adds the page). */
  const DUTY=C().districtDuties&&typeof C().districtDuties==="object"?JSON.parse(JSON.stringify(C().districtDuties)):{};
  let dutyEd=false;
  function duties(k){k=k||key||districtKey();if(!k)return null;if(DUTY[k])return DUTY[k];
    const D=window.LodgeNetDistricts,d=D&&D[k],x=d&&d.duties;
    if(x)return {title:x.title,sub:x.sub,cols:x.cols.slice(),rows:x.rows.map(r=>({n:r[0],v:r.slice(1).map(String)})),book:false};
    const m=merged(k);return {title:(m?m.name:"District")+" Meetings",sub:"Lodge Responsibilities",cols:["Instructional Session","Outdoor Degree","Inspirational Dinner"],
      rows:(m?m.bodies.filter(b=>b.k==="blue"):[]).map(b=>({n:b.name.replace(/\s+Lodge\b/i,"").replace(/No\.\s*/i,""),v:["","","","","",""]})),book:false}}
  /* the first edit makes the lodge's own copy */
  const ownDuties=()=>{const k=key||districtKey();if(!k)return null;if(!DUTY[k])DUTY[k]=duties(k);return DUTY[k]};
  const dutySaved=()=>{saveSoon();changedSoon()};
  /* who hosts each meeting in a year */
  const hostsIn=(t,y)=>t.cols.map((c,i)=>{const r=t.rows.find(r=>[r.v[i*2],r.v[i*2+1]].some(v=>+v===y));return {c,n:r?r.n:""}});
  function dutyCard(){
    const t=duties();if(!t)return "";const ed=canEdit()&&dutyEd;
    const next=hostsIn(t,YEAR+1),now=hostsIn(t,YEAR);
    const sumRow=(y,h)=>`<div class="dd-sum"><b>${y}</b>${h.map(x=>`<span><small>${esc(x.c)}</small>${esc(x.n)||'<span class="hint">not set</span>'}</span>`).join("")}</div>`;
    const head=ed?`<input data-dt-h="title" value="${esc(t.title)}" aria-label="Title"><input data-dt-h="sub" value="${esc(t.sub)}" aria-label="Subtitle">`
      :`<h4>${esc(t.title)}</h4><p class="hint">${esc(t.sub)}</p>`;
    const cell=(r,j,v)=>ed?`<td><input data-dt-r="${r}" data-dt-c="${j}" value="${esc(v)}" inputmode="numeric" aria-label="${esc(t.rows[r].n)}, ${esc(t.cols[j>>1])}"></td>`
      :`<td${+v===YEAR?' class="now"':+v===YEAR+1?' class="nxt"':""}>${esc(v)}</td>`;
    return `<div class="dd-h">${head}</div>
      <div class="dd-scroll"><table class="dd-t"><thead><tr><th>Lodge</th>${t.cols.map((c,i)=>ed?`<th colspan="2"><input data-dt-col="${i}" value="${esc(c)}" aria-label="Meeting ${i+1}"></th>`:`<th colspan="2">${esc(c)}</th>`).join("")}${ed?"<th></th>":""}</tr></thead>
      <tbody>${t.rows.map((r,i)=>`<tr><th scope="row">${ed?`<input data-dt-n="${i}" value="${esc(r.n)}" aria-label="Lodge">`:esc(r.n)}</th>${r.v.map((v,j)=>cell(i,j,v)).join("")}${ed?`<td><button type="button" class="link-btn" data-dt-x="${i}" aria-label="Remove ${esc(r.n)}">✕</button></td>`:""}</tr>`).join("")}</tbody></table></div>
      <p class="hint dd-key"><span class="now">${YEAR}</span> this year <span class="nxt">${YEAR+1}</span> next year</p>
      ${sumRow(YEAR,now)}${sumRow(YEAR+1,next)}
      ${canEdit()?`<div class="row-acts">
        <button type="button" class="btn line sm" data-dt-ed aria-pressed="${dutyEd}">${dutyEd?"Done":"Edit the table"}</button>
        ${dutyEd?'<button type="button" class="btn line sm" data-dt-add>Add a lodge</button><button type="button" class="link-btn" data-dt-reset>Start over from the district</button>':""}
        <label class="check dd-book"><input type="checkbox" data-dt-book${t.book?" checked":""}> In the Blue Book</label>${saveBtn()}</div>`:""}`;
  }
  function wireDuty(){
    const el=$("#dist-duty");if(!el)return;wireSave(el);const redraw=()=>{el.innerHTML=dutyCard();wireDuty()};
    const on=(sel,ev,f)=>el.querySelectorAll(sel).forEach(x=>x.addEventListener(ev,()=>f(x)));
    on("[data-dt-ed]","click",()=>{dutyEd=!dutyEd;redraw()});
    on("[data-dt-book]","change",x=>{ownDuties().book=x.checked;dutySaved()});
    on("[data-dt-h]","input",x=>{ownDuties()[x.dataset.dtH]=x.value;dutySaved()});
    on("[data-dt-col]","input",x=>{ownDuties().cols[+x.dataset.dtCol]=x.value;dutySaved()});
    on("[data-dt-n]","input",x=>{ownDuties().rows[+x.dataset.dtN].n=x.value;dutySaved()});
    on("[data-dt-r]","input",x=>{ownDuties().rows[+x.dataset.dtR].v[+x.dataset.dtC]=x.value.trim();dutySaved()});
    on("[data-dt-x]","click",x=>{const t=ownDuties(),r=t.rows[+x.dataset.dtX];if(!confirm(`Take ${r.n||"this lodge"} out of the table?`))return;t.rows.splice(+x.dataset.dtX,1);dutySaved();redraw()});
    on("[data-dt-add]","click",()=>{ownDuties().rows.push({n:"",v:["","","","","",""]});dutySaved();redraw();const L=el.querySelectorAll("[data-dt-n]");if(L.length)L[L.length-1].focus()});
    on("[data-dt-reset]","click",()=>{if(!confirm("Put the table back to the district's own copy? Your changes to it are lost."))return;
      const k=key||districtKey(),b=DUTY[k]&&DUTY[k].book;delete DUTY[k];if(b)ownDuties().book=true;dutySaved();redraw()});
  }
  const offOpen={};

  /* ---------- the open officer form (officer-form.html, api/officer-form.js) ----------
     One link for the lodge: whoever has it picks a lodge or body, fills in the year's officers and sends them. They're saved
     straight into districtOfficers, with who sent them in districtFormSent[district][body][year] = {by, at}.
     districtFormKey is the secret part of the link; making a new one turns the old link off. */
  let FKEY=typeof C().districtFormKey==="string"?C().districtFormKey:"";
  const SENT=C().districtFormSent&&typeof C().districtFormSent==="object"?JSON.parse(JSON.stringify(C().districtFormSent)):{};
  const cloud=()=>{const c=A().CLOUD;return c&&c.sb&&c.lodgeId?c:null};
  const slug=()=>(window.LODGE||{}).slug||"";
  /* the short link: /officers/<key>; the year only when it isn't the one the form picks itself (api/officer-form.js) */
  const defYear=()=>{const n=new Date();return n.getFullYear()+(n.getMonth()>=8?1:0)};
  const formUrl=(y,b)=>{if(!FKEY)return "";const q=[y!==defYear()?"y="+y:"",b?"b="+encodeURIComponent(bid(b)):""].filter(Boolean).join("&");
    return location.origin+"/officers/"+FKEY+(q?"?"+q:"")};
  const sentFor=(b,y)=>((SENT[key]||{})[bid(b)]||{})[y]||null;
  /* 10 letters and numbers, leaving out ones that are easy to misread (0/o, 1/l/i) */
  function newKey(){const A="abcdefghjkmnpqrstuvwxyz23456789",a=new Uint8Array(10);crypto.getRandomValues(a);
    FKEY=[...a].map(x=>A[x%A.length]).join("");saveSoon();return FKEY}
  const askText=(y,url,b)=>b?`Please fill in the ${y} officers for ${b.name} for the district Blue Book: ${url}`
    :`Please fill in your lodge or body's ${y} officers for the district Blue Book. Pick your lodge or body from the list: ${url}`;
  const when=d=>new Date(d).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
  const shareBtns=(y,url,b)=>`<a class="btn line sm" href="sms:?&body=${encodeURIComponent(askText(y,url,b))}">Text it</a>
    <a class="btn line sm" href="mailto:?subject=${encodeURIComponent(y+" officers"+(b?" for "+b.name:"")+" for the Blue Book")}&body=${encodeURIComponent(askText(y,url,b))}">Email it</a>`;
  const copy=(txt,btn,lab)=>(navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>{btn.textContent="Copied";setTimeout(()=>btn.textContent=lab,1500)},()=>prompt("Copy this link:",txt));
  function formBox(b,offYear){
    if(!canEdit())return "";
    const s=sentFor(b,offYear),url=cloud()&&formUrl(offYear,b);
    const last=s?`<p class="hint" style="margin:0">Sent in by ${esc(s.by)} on ${esc(when(s.at))} with the officer form.</p>`:"";
    if(!url)return last?`<div class="dist-form">${last}</div>`:"";
    return `<div class="dist-form"><p class="hint" style="margin:0"><b>Officer form for ${offYear}.</b> The open officer form with this body already picked.</p>
      <div class="row-acts"><button type="button" class="btn line sm" data-fcopy>Copy link</button>${shareBtns(offYear,url,b)}</div>${last}</div>`;
  }
  /* officers sent with the form since this page loaded: brought in on save (assets/auth.js) and when the window
     comes back into focus, so an open dashboard never saves its older copy over them */
  function adopt(server){
    if(!server)return 0;let n=0;
    if(!FKEY&&typeof server.districtFormKey==="string")FKEY=server.districtFormKey;
    const S=server.districtFormSent||{},O=server.districtOfficers||{};
    Object.keys(S).forEach(d=>Object.keys(S[d]||{}).forEach(b=>Object.keys(S[d][b]||{}).forEach(y=>{
      const s=S[d][b][y],mine=((SENT[d]||{})[b]||{})[y],r=((O[d]||{})[b]||{})[y];
      if(!s||!s.at||!Array.isArray(r)||mine&&mine.at>=s.at)return;
      ((SENT[d]=SENT[d]||{})[b]=SENT[d][b]||{})[y]=s;
      ((OFF[d]=OFF[d]||{})[b]=OFF[d][b]||{})[y]=r.map(x=>({t:x.t||"",n:x.n||"",p:x.p||"",e:x.e||""}));n++})));
    if(n){changedSoon();if($("#dist-list")&&key)list(merged(key))}
    return n;
  }
  let pulled=Date.now();
  window.addEventListener("focus",async()=>{const c=cloud();if(!c||Date.now()-pulled<20000)return;pulled=Date.now();
    try{const {data}=await c.sb.from("lodges").select("data").eq("id",c.lodgeId).single();if(data)adopt(data.data)}catch(e){}});

  /* both years side by side (Justin, 2026-12-17): this year's officers on the left, next year's on the right */
  function offPanel(d,b){
    return `<div class="dist-yrs">${YEARS.map(y=>`<section class="dist-yrcol" data-y="${y}" aria-label="${y} officers">${yearPane(d,b,y)}</section>`).join("")}</div>`;
  }
  function yearPane(d,b,offYear){
    const r=roster(key,b,offYear),ed=canEdit(),prev=roster(key,b,offYear-1);
    const rows=r||[];
    return `<h5 class="dist-yrh">${offYear} officers <span class="hint">${offYear===YEAR?"current":"next year"}</span></h5>
      ${rows.length?`<table class="dist-off-t"><thead><tr><th>Office</th><th>Name</th><th>Phone</th><th>Email</th>${ed?'<th><span class="sr">Remove</span></th>':""}</tr></thead><tbody>
        ${rows.map((x,j)=>ed?`<tr><td><input data-o="${j}" data-f="t" value="${esc(x.t)}" aria-label="Office"></td><td><input data-o="${j}" data-f="n" value="${esc(x.n)}" placeholder="Name" aria-label="${esc(x.t)} name"></td><td><input data-o="${j}" data-f="p" value="${esc(x.p)}" placeholder="Phone" inputmode="tel" aria-label="${esc(x.t)} phone"></td><td><input data-o="${j}" data-f="e" value="${esc(x.e||"")}" placeholder="Email" type="email" inputmode="email" aria-label="${esc(x.t)} email"></td><td><button type="button" class="link-btn" data-orm="${j}" aria-label="Remove ${esc(x.t)}">✕</button></td></tr>`
          :`<tr><td>${esc(x.t)}</td><td>${esc(x.n)||'<span class="hint">Not entered</span>'}</td><td>${x.p?`<a href="${telHref(x.p)}">${esc(x.p)}</a>`:""}</td><td>${x.e?`<a href="mailto:${esc(x.e)}">${esc(x.e)}</a>`:""}</td></tr>`).join("")}
      </tbody></table>`:`<p class="hint" style="margin:0">No ${offYear} officers entered yet.</p>`}
      ${ed?`<div class="row-acts">
        ${rows.length?'<button type="button" class="btn line sm" data-oadd>Add an office</button>':'<button type="button" class="btn sm" data-ostart>Start with the usual offices</button>'}
        ${prev&&filled(prev).length?`<button type="button" class="btn line sm" data-ocopy>Copy ${offYear-1}'s list</button>`:""}
      ${saveBtn("Save officers")}</div>`:""}${formBox(b,offYear)}`;
  }
  function wireOff(el,d,b){el.querySelectorAll(".dist-yrcol").forEach(c=>wireYear(c,d,b,+c.dataset.y))}
  function wireYear(el,d,b,offYear){wireSave(el);
    const draw=()=>{el.innerHTML=yearPane(d,b,offYear);wireYear(el,d,b,offYear);const s=el.closest(".dist-card").querySelector(".dist-offsum");if(s)s.innerHTML=offSum(b)};
    const r=()=>roster(key,b,offYear)||[];
    el.querySelectorAll("[data-o]").forEach(inp=>inp.addEventListener("input",()=>{const rr=r();rr[+inp.dataset.o][inp.dataset.f]=inp.value;setRoster(key,b,offYear,rr);
      const s=el.closest(".dist-card").querySelector(".dist-offsum");if(s)s.innerHTML=offSum(b)}));
    el.querySelectorAll("[data-orm]").forEach(x=>x.addEventListener("click",()=>{const rr=r();rr.splice(+x.dataset.orm,1);setRoster(key,b,offYear,rr);draw()}));
    const on=(sel,f)=>{const x=el.querySelector(sel);if(x)x.addEventListener("click",()=>{f();draw();const f1=el.querySelector('input[data-f="n"]');if(f1&&sel!=="[data-oadd]")f1.focus()})};
    on("[data-oadd]",()=>{const rr=r();rr.push({t:"",n:"",p:"",e:""});setRoster(key,b,offYear,rr)});
    on("[data-ostart]",()=>setRoster(key,b,offYear,offYear===YEAR?starter(b):officesFor(b).map(t=>({t,n:"",p:"",e:""}))));
    const fc=el.querySelector("[data-fcopy]");if(fc)fc.addEventListener("click",()=>copy(formUrl(offYear,b),fc,"Copy link"));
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
    const b=full(b0),h={...(d.halls[b.hall]||{}),addr:addrOf(d,b0)},where=whereOf(d,b0),k=KIND[b.k];
    return `<article class="card dist-card" data-i="${i}" style="--kc:${k.color}">
      <div class="row-sp"><span class="dist-kind">${esc(k.label)}</span>${b.added?`<span class="hint">Added by your lodge${canEdit()?` · <button type="button" class="link-btn" data-xrm="${esc(bid(b))}">Remove</button>`:""}</span>`:b.since?`<span class="hint">Chartered ${b.since}</span>`:""}</div>
      <h4>${esc(b.name)}</h4>
      <dl class="dist-dl">
        <dt>Meets</dt><dd>${esc(b.meets)}${b.meal?` · meal ${esc(b.meal)}`:""}</dd>
        <dt>Where</dt><dd>${esc(where).replace(/\n/g,"<br>")}${h.approx?' <span class="hint">(pin is approximate)</span>':""}</dd>
        ${b.contact||b.phone?`<dt>Contact</dt><dd>${esc(b.contact||"")}${b.phone?` · <a href="${telHref(b.phone)}">${esc(b.phone)}</a>`:""}</dd>`:""}
        ${b.email?`<dt>Email</dt><dd><a href="mailto:${esc(b.email)}">${esc(b.email)}</a></dd>`:""}
        ${b.mail?`<dt>Mail</dt><dd>${esc(b.mail)}</dd>`:""}
      </dl>
      ${b.note?`<p class="hint" style="margin:0">${esc(b.note)}</p>`:""}
      <div class="dist-ed" data-ed="${i}" hidden></div>
      <div class="dist-offsum">${offSum(b0)}</div>
      <div class="dist-off" data-off="${i}"${offOpen[bid(b)]?"":" hidden"}></div>
      <div class="row-acts">
        <button class="btn sm" type="button" data-offbtn="${i}" aria-expanded="${!!offOpen[bid(b)]}">Officers</button>
        ${canEdit()?`<button class="btn line sm" type="button" data-edbtn="${i}" aria-expanded="false">Edit details</button>`:""}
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
      ${canEdit()?`<div class="dist-savebar" role="status"><span data-dsave-st></span>${saveBtn("Save changes")}</div>`:""}
      <div class="dist-bar">
        <div class="dist-chips" role="group" aria-label="Show">
          <button type="button" data-f="all" aria-pressed="${filter==="all"}">All <b>${d.bodies.length}</b></button>
          ${KINDS.filter(([k])=>counts[k]).map(([k,l,c])=>`<button type="button" data-f="${k}" aria-pressed="${filter===k}" style="--kc:${c}"><i></i>${esc(l)} <b>${counts[k]}</b></button>`).join("")}
        </div>
        <input type="search" id="dist-q" placeholder="Search by name, town or contact" value="${esc(q)}" aria-label="Search the district">
      </div>
      <div class="dist-wrap">
        <div class="dist-top"><div class="dist-map-box"><div id="dist-map" role="region" aria-label="Map of the district"></div></div>
          <section class="card dist-duty" id="dist-duty" aria-label="Lodge responsibilities">${dutyCard()}</section></div>
        <div class="dist-list" id="dist-list"></div>
      </div>
      ${canEdit()&&cloud()?`<div class="card dist-add" id="dist-forms" style="margin-top:14px">${formsCard()}</div>`:""}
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
    wireForms();wireDuty();wireSave(box);
    const af=$("#dist-addf");if(af)af.addEventListener("submit",e=>{e.preventDefault();
      addBody({name:$("#dx-n").value,k:$("#dx-k").value,meets:$("#dx-m").value,contact:$("#dx-c").value,phone:$("#dx-p").value});render()});
    if(map){map.remove();map=null}
    loadLeaflet().then(L=>{
      map=L.map("dist-map",{scrollWheelZoom:false}).setView(d.center,10);
      setTimeout(()=>{if(map)map.invalidateSize()},50);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
      list(d);
    }).catch(()=>{$("#dist-map").innerHTML='<div class="empty" style="height:100%;display:grid;place-items:center">The map could not load. The list still has every address.</div>'});
    list(d);
  }

  let formsYear=YEAR+1;
  function formsCard(){
    const url=formUrl(formsYear);
    return `<b>Open officer form</b>
      <p class="hint" style="margin:0">One link for every lodge and body in the district. Whoever opens it picks their lodge or body, fills in the officers and sends them;
        they go straight into the officer lists here and the Blue Book. Anyone with the link can send officers, so give it to secretaries rather than posting it publicly.</p>
      <div class="row-acts"><div class="dist-yr" role="group" aria-label="Year">${YEARS.map(y=>`<button type="button" data-fy="${y}" aria-pressed="${y===formsYear}">${y}</button>`).join("")}</div></div>
      ${url?`<div class="row-acts"><input readonly value="${esc(url)}" aria-label="Officer form link" style="flex:1;min-width:220px" data-furl>
          <button type="button" class="btn sm" data-fcp>Copy link</button>${shareBtns(formsYear,url)}<a class="btn line sm" href="${esc(url)}" target="_blank" rel="noopener">Open</a></div>
        ${C().districtFormDomain&&formsYear===defYear()?`<p class="hint" style="margin:0">Also at your own address: <a href="https://${esc(C().districtFormDomain)}" target="_blank" rel="noopener">${esc(C().districtFormDomain)}</a> (it keeps working when you make a new link).</p>`:""}
        <p class="hint" style="margin:0"><button type="button" class="link-btn" data-fnew>Make a new link</button> (the old one stops working)</p>`
      :`<div class="row-acts"><button type="button" class="btn sm" data-fmake>Make the form link</button></div>`}`;
  }
  function wireForms(){
    const box=$("#dist-forms");if(!box)return;
    const redraw=()=>{box.innerHTML=formsCard();wireForms()};
    box.querySelectorAll("[data-fy]").forEach(x=>x.addEventListener("click",()=>{formsYear=+x.dataset.fy;redraw()}));
    const on=(s,f)=>{const x=box.querySelector(s);if(x)x.addEventListener("click",()=>f(x))};
    on("[data-fcp]",x=>copy(formUrl(formsYear),x,"Copy link"));
    on("[data-fmake]",()=>{newKey();redraw();if($("#dist-list")&&key)list(merged(key))});
    on("[data-fnew]",()=>{if(!confirm("Make a new link? The old link stops working, so anyone who has it will need the new one."))return;
      newKey();redraw();if($("#dist-list")&&key)list(merged(key))});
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
    /* edit a body's details; the Blue Book, the Event Calendar and the website pick them up at once */
    el.querySelectorAll("[data-edbtn]").forEach(btn=>btn.addEventListener("click",()=>{
      const b=all[+btn.dataset.edbtn],o=el.querySelector(`.dist-ed[data-ed="${btn.dataset.edbtn}"]`),open=o.hidden;o.hidden=!open;btn.setAttribute("aria-expanded",open);
      if(!open){o.innerHTML="";return}
      const f=full(b),v={...f,where:whereOf(d,b)},F=(n,l,rows,ph)=>`<div class="field"><label>${l}</label>${rows?`<textarea data-de="${n}" rows="${rows}" placeholder="${esc(ph||"")}">${esc(v[n]||"")}</textarea>`:`<input data-de="${n}" value="${esc(v[n]||"")}" placeholder="${esc(ph||"")}">`}</div>`;
      o.innerHTML=`<form class="dist-edf">${F("where","Location (hall name, then the address, one per line)",3)}
        <div class="dist-ed2">${F("meets","Meets","","e.g. 2nd Tuesday, 7:30 PM (dark July and August)")}${F("meal","Meal","","e.g. 6:30 PM")}</div>
        ${F("mail","Correspondence to (mailing address)",3)}
        <div class="dist-ed2">${F("contact","Contact","","e.g. Secretary John Smith")}${F("phone","Phone")}</div>
        <div class="dist-ed2">${F("email","Email")}${F("web","Website")}</div>
        ${F("note","Note",2)}
        <div class="row-acts"><button class="btn sm">Save</button><button type="button" class="btn line sm" data-decancel>Cancel</button>
          ${((INFO[key]||{})[bid(b)]||{}).ed?'<button type="button" class="link-btn" data-dereset>Go back to the directory\'s details</button>':""}</div>
        <p class="hint" style="margin:0">Saved changes show at once on this body's Blue Book page, the Event Calendar and your website.</p></form>`;
      o.querySelector("form").addEventListener("submit",e=>{e.preventDefault();const p={};o.querySelectorAll("[data-de]").forEach(x=>p[x.dataset.de]=x.value);
        setDetails(bid(b),p);saveNow(false);list(d)});
      o.querySelector("[data-decancel]").addEventListener("click",()=>{o.hidden=true;o.innerHTML="";btn.setAttribute("aria-expanded","false")});
      const rs=o.querySelector("[data-dereset]");if(rs)rs.addEventListener("click",()=>{delete INFO[key][bid(b)].ed;saveSoon();changedSoon();list(d)});
    }));
    el.querySelectorAll("[data-show]").forEach(btn=>btn.addEventListener("click",()=>{
      const b=all[+btn.dataset.show],m=pins[b.hall];if(!m||!map)return;
      map.setView(m.getLatLng(),14);m.openPopup();
      $("#dist-map").scrollIntoView({behavior:"smooth",block:"center"})}));
    drawPins(d,L);
  }

  /* booklet entries for one year: each lodge and body, its meeting and its officers, in the district's order */
  function entries(year,kinds,skipEmpty){
    const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);if(!d)return [];
    return d.bodies.filter(b=>!kinds||kinds.includes(b.k)).map(b=>{
      const h=d.halls[b.hall]||{},r=filled(roster(k,b,year));
      if(skipEmpty&&!r.length)return null;
      const at=whereOf(d,b).replace(/\n/g,", ");b=full(b);
      const lines=[`Meets: ${b.meets}${b.meal?` (meal ${b.meal})`:""}`,at?`At: ${at}`:"",b.mail?`Mail: ${b.mail}`:"",b.web?`Web: ${b.web}`:""].filter(Boolean);
      const offs=r.length?r.map(x=>`${x.t||"Officer"}: ${x.n}${x.p?`, ${x.p}`:""}`).join("\n"):"Officers not entered yet.";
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
    /* Lodge Responsibilities for the Blue Book page; dutyData for saving */
    duties:()=>duties(),dutyData:()=>DUTY,setDutyBook(v){const t=ownDuties();if(t&&!!t.book!==!!v){t.book=!!v;saveSoon();const c=$("#dist-duty");if(c){c.innerHTML=dutyCard();wireDuty()}}},
    infoData:()=>INFO,extraData:()=>EXTRA,formKey:()=>FKEY,formSent:()=>SENT,adopt,
    /* every body in the lodge's district with where it meets, for the website's "Masonic bodies" menu (assets/site-builder.js) */
    directory(){const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);if(!d)return [];
      return d.bodies.map(b=>{const f=full(b),ad=addrOf(d,b);return {k:b.k,kind:(KIND[b.k]||KIND.other).label,name:b.name,web:f.web||"",addr:ad||f.mail||"",town:(ad||"").split(",").slice(-2,-1)[0]||""}})},
    bodies(){const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);const seen=new Set();
      return d?d.bodies.filter(b=>!seen.has(bid(b))&&seen.add(bid(b))).map(b=>({id:bid(b),name:b.name})):[]},
    bodyName:id=>{const b=byId(id);return b?b.name:""},
    /* every body's website, for the QR codes tab and the Blue Book's QR codes: one typed on the QR codes tab first
       (saved with the district's other notes as webQr), then the directory's or one filled in from the Blue Book */
    web(id){const b=byId(id),k=districtKey();if(!b)return "";const x=(INFO[k]||{})[bid(b)]||{};return x.webQr||full(b).web||""},
    setWeb(id,url){const b=byId(id),k=districtKey();if(!b||!k)return;const x=((INFO[k]=INFO[k]||{})[bid(b)]=INFO[k][bid(b)]||{});
      if(url)x.webQr=url;else delete x.webQr;saveSoon()},
    orgs(){const k=districtKey(),d=merged(k);if(!d)return [];const seen=new Set();
      return d.bodies.filter(b=>!seen.has(bid(b))&&seen.add(bid(b))).map(b=>{const f=full(b),h=d.halls[b.hall]||{},w=whereOf(d,b).split("\n")[0];return {id:bid(b),name:b.name,k:b.k,kind:(KIND[b.k]||KIND.other).label,web:this.web(bid(b)),meets:f.meets||"",where:addrOf(d,b),hall:w&&!/^\d/.test(w)?w:h.name||"",contact:f.contact||"",phone:f.phone||"",email:f.email||"",note:f.note||""}})},
    /* one body's details as they stand (the lodge's edits over the directory), and changing them, for the Blue Book */
    details(id){const b=byId(id);if(!b)return null;const k=districtKey(),d=merged(k),f=full(b),e=((INFO[k]||{})[id]||{}).ed||{};
      return {meets:f.meets||"",meal:f.meal||"",where:whereOf(d,b),mail:f.mail||"",email:f.email||"",contact:f.contact||"",phone:f.phone||"",web:f.web||"",note:f.note||"",edited:Object.keys(e)}},
    setDetails:(id,p)=>byId(id)?setDetails(id,p):false,
    getRoster:(id,y)=>{const b=byId(id);return b?filled(roster(districtKey(),b,y)):[]},
    putRoster:(id,y,r)=>{const b=byId(id);if(b)setRoster(districtKey(),b,y,r.map(x=>({t:x.t||"",n:x.n||"",p:x.p||"",e:x.e||""})))},
    /* only what the directory and the lodge haven't already got */
    fillInfo(id,info){const b=byId(id),k=districtKey();if(!b||!k)return 0;const x=((INFO[k]=INFO[k]||{})[bid(b)]=INFO[k][bid(b)]||{});let n=0;
      INFO_KEYS.forEach(f=>{const v=String(info[f]||"").trim();if(v&&!b[f]&&!x[f]){x[f]=v;n++}});if(n)saveSoon();return n},years:()=>YEARS,data:()=>OFF,kinds:()=>KINDS.map(([k,l])=>[k,l]),
    has:()=>!!districtKey(),name:()=>{const k=districtKey();return k?window.LodgeNetDistricts[k].name:""},
    figures(){const D=window.LodgeNetDistricts,k=districtKey(),d=merged(k);if(!d)return null;
      const n=x=>d.bodies.filter(b=>b.k===x).length;
      return [["District",d.name.replace(/ Masonic District$/,""),d.area],["Blue lodges",n("blue"),"In the district"],
        ["York Rite",n("york"),"Chapters, councils, commanderies"],["Other bodies",d.bodies.length-n("blue")-n("york"),"OES, Rainbow, DeMolay, Shrine and more"]]}};
})();
