/* The "Event calendar" layout for a lodge's own tabs (custom-tabs.js): a month calendar with every Masonic body's meeting
   days in the lodge's district (from the District tab, window.LodgeNetDistrict), the lodge's own events, and any dates
   added here. Hide a body, or give it the short name it should have in the Blue Book ("40", "RAM 48").
   Add to the Blue Book links a Blue Book tab to this calendar: its calendar pages then print these dates too
   (bluebook.js asks window.LodgeNetEvents.bookItems). A body that already has its own Blue Book page with an
   "On the calendar as" name is printed from that page, not twice.
   Content lives in the tab's own data (t.c.events): {events:[{id,date,title,time,where,short,book}], off:{bodyId:true},
   short:{bodyId:"40"}, lodge:true|false}. */
(function(){
  const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
  const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const COLORS={blue:"#2f5d8a",york:"#a3302b",oes:"#2e7d4f",rainbow:"#7b4fa0",demolay:"#b5651d",amaranth:"#8a6d1d",shrine:"#b0263f",scottish:"#1f6f78",other:"#5b6470",lodge:"#9a7b2f",added:"#0b1320"};
  const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const pad=n=>String(n).padStart(2,"0"),iso=(y,m,d)=>`${y}-${pad(m+1)}-${pad(d)}`;
  const st={};const S=id=>st[id]||(st[id]={y:new Date().getFullYear(),m:new Date().getMonth(),day:null,show:{}});

  /* meeting-day rules ("2nd Tuesday", "1st & 3rd Monday") are read the same way the Blue Book reads them */
  const T=()=>window.LodgeNetBlueBook&&window.LodgeNetBlueBook._test;
  const rule=s=>{const t=T();return t?t.parseRule(s):null};
  const daysOf=(r,y,m)=>{const t=T();return t&&r?t.ruleDays(r,y,m):[]};
  const time=s=>{const m=String(s||"").match(/\b\d{1,2}(:\d\d)?\s*[AP]M\b/i);return m?m[0].toUpperCase():""};

  /* the bodies of the lodge's district, with their meeting rule */
  const orgs=()=>{const X=window.LodgeNetDistrict;return X&&X.orgs&&X.has&&X.has()?X.orgs():[]};
  /* the short name for the Blue Book: "40" for Winyah Lodge No. 40, "RAM 48" for a Royal Arch chapter */
  function shortOf(o){
    const n=(String(o.name).match(/No\.\s*(\d+)/)||[])[1],nm=String(o.name);
    if(n){if(o.k==="blue")return n;
      if(/chapter/i.test(nm)&&o.k==="york")return "RAM "+n;if(/council/i.test(nm))return "R&SM "+n;if(/commandery/i.test(nm))return "KT "+n;
      if(o.k==="oes")return "OES "+n;if(/court/i.test(nm))return "Amaranth "+n;return n}
    return nm.replace(/,.*$/,"").replace(/\b(Lodge|Club|Chapter|Memorial|Order of|for Girls)\b/gi,"").replace(/\s+/g," ").trim().split(" ").reduce((w,x,i,all)=>w.length<2||w[w.length-1]==="&"||x==="&"?w.concat(x):w,[]).join(" ")}
  const lodgeEvents=()=>{const A=window.LodgeNetApp;return A&&Array.isArray(A.events)?A.events:[]};

  /* everything on one month, for the screen: {day:[{t,short,kind,color,time,where,src,id}]} */
  function monthAll(E,y,m){
    const out={},put=(d,x)=>(out[d]=out[d]||[]).push(x);
    for(const o of orgs()){if(E.off[o.id])continue;const r=rule(o.meets);
      daysOf(r,y,m).forEach(d=>put(d,{t:o.name,short:E.short[o.id]||shortOf(o),kind:o.kind,color:COLORS[o.k]||COLORS.other,time:time(o.meets),where:o.where||"",src:"org",id:o.id}))}
    if(E.lodge!==false)for(const e of lodgeEvents()){const d=new Date((e.d||"")+"T12:00");
      if(!isNaN(d)&&d.getFullYear()===y&&d.getMonth()===m)put(d.getDate(),{t:e.t||"Lodge event",short:e.t||"",kind:"Our lodge",color:COLORS.lodge,time:e.time||"",where:e.where||"",src:"lodge"})}
    for(const e of E.events){const d=new Date((e.date||"")+"T12:00");
      if(!isNaN(d)&&d.getFullYear()===y&&d.getMonth()===m)put(d.getDate(),{t:e.title||"Event",short:e.short||e.title||"",kind:"Added here",color:COLORS.added,time:e.time||"",where:e.where||"",src:"added",id:e.id})}
    return out;
  }
  const norm=E=>{E.events=Array.isArray(E.events)?E.events:[];E.off=E.off&&typeof E.off==="object"?E.off:{};E.short=E.short&&typeof E.short==="object"?E.short:{};return E};

  /* ---------- for the Blue Book: [day, label] pairs for one month of a book linked to this calendar ---------- */
  function bookItems(B,y,m){
    const T2=window.LodgeNetTabs&&window.LodgeNetTabs.data?window.LodgeNetTabs.data():[];
    const tab=T2.find(t=>t&&t.id===B.events&&t.layout==="events");if(!tab)return [];
    const E=norm((tab.c=tab.c||{}).events=tab.c.events||{});
    const own=new Set((B.pages||[]).filter(p=>p.k==="body"&&p.dist&&p.label&&p.cal!==false).map(p=>p.dist));
    const out=[];
    for(const o of orgs()){if(E.off[o.id]||own.has(o.id))continue;daysOf(rule(o.meets),y,m).forEach(d=>out.push([d,E.short[o.id]||shortOf(o)]))}
    for(const e of E.events){if(e.book===false)continue;const d=new Date((e.date||"")+"T12:00");
      if(!isNaN(d)&&d.getFullYear()===y&&d.getMonth()===m)out.push([d.getDate(),e.short||e.title||""])}
    return out.filter(x=>x[1]);
  }
  const bookTabs=()=>{const T2=window.LodgeNetTabs&&window.LodgeNetTabs.data?window.LodgeNetTabs.data():[];
    return T2.filter(t=>t&&t.layout==="bluebook"&&t.c&&t.c.bluebook&&Array.isArray(t.c.bluebook.pages))};

  /* ---------- the tab ---------- */
  function mount(box,t,data,o){
    const E=norm(data),s=S(t.id),canEdit=!!o.canEdit,save=o.save||(()=>{});
    const $=q=>box.querySelector(q);
    box.innerHTML=`<div class="ev">
      <div class="ev-bar"><button type="button" class="btn line sm" data-mv="-1" aria-label="Previous month">‹</button><h3 class="ev-title"></h3>
        <button type="button" class="btn line sm" data-mv="1" aria-label="Next month">›</button><button type="button" class="btn line sm" data-today>Today</button><span class="ev-sp"></span>
        <span class="ev-book"></span></div>
      <p class="hint ev-msg" role="status"></p>
      <div class="ev-keys"></div>
      <div class="ev-main"><div class="ev-grid" role="grid"></div><div class="ev-side"></div></div>
      ${canEdit?'<details class="ev-names"><summary class="btn line sm">Bodies on the calendar</summary><div class="ev-nl"></div></details>':""}</div>`;
    const changed=()=>{save();draw()};

    function keys(){const K={};orgs().forEach(x=>{if(!E.off[x.id])K[x.kind]=COLORS[x.k]||COLORS.other});
      if(E.lodge!==false&&lodgeEvents().length)K["Our lodge"]=COLORS.lodge;if(E.events.length)K["Added here"]=COLORS.added;
      $(".ev-keys").innerHTML=Object.entries(K).map(([k,c])=>`<label class="ev-key"><input type="checkbox" data-key="${esc(k)}"${s.show[k]===false?"":" checked"}><i style="background:${c}"></i>${esc(k)}</label>`).join("");
      box.querySelectorAll("[data-key]").forEach(el=>el.addEventListener("change",()=>{s.show[el.dataset.key]=el.checked;grid();side()}))}
    const shown=x=>s.show[x.kind]!==false;

    function grid(){
      const y=s.y,m=s.m,all=monthAll(E,y,m),first=new Date(y,m,1).getDay(),len=new Date(y,m+1,0).getDate(),today=new Date();
      $(".ev-title").textContent=MONTHS[m]+" "+y;
      let h=DAYS.map(d=>`<div class="ev-dh">${d}</div>`).join("");
      for(let i=0;i<first;i++)h+='<div class="ev-d ev-x"></div>';
      for(let d=1;d<=len;d++){const it=(all[d]||[]).filter(shown),isT=today.getFullYear()===y&&today.getMonth()===m&&today.getDate()===d;
        h+=`<button type="button" class="ev-d${isT?" ev-t":""}${s.day===d?" ev-sel":""}" data-day="${d}" aria-label="${MONTHS[m]} ${d}, ${it.length} events"><b>${d}</b>${it.slice(0,4).map(x=>`<span class="ev-c" style="--c:${x.color}" title="${esc(x.t)}">${esc(x.short||x.t)}</span>`).join("")}${it.length>4?`<span class="ev-more">+${it.length-4} more</span>`:""}</button>`}
      $(".ev-grid").innerHTML=h;
      box.querySelectorAll("[data-day]").forEach(b=>b.addEventListener("click",()=>{s.day=+b.dataset.day;grid();side()}));
    }
    function side(){
      const y=s.y,m=s.m,all=monthAll(E,y,m),d=s.day;
      const list=d?(all[d]||[]).filter(shown):[];
      const up=Object.keys(all).map(Number).sort((a,b)=>a-b).flatMap(k=>all[k].filter(shown).map(x=>({...x,d:k})));
      $(".ev-side").innerHTML=(d?`<h4>${DAYS[new Date(y,m,d).getDay()]}, ${MONTHS[m]} ${d}</h4>${list.length?`<ul class="ev-list">${list.map(item).join("")}</ul>`:'<p class="hint">Nothing on this day.</p>'}`
        :`<h4>This month</h4>${up.length?`<ul class="ev-list">${up.map(x=>item(x,true)).join("")}</ul>`:'<p class="hint">Nothing this month.</p>'}`)
        +(canEdit?`<form class="ev-add"><h4>Add an event</h4>
          <div class="field"><label>Date</label><input type="date" name="date" required value="${d?iso(y,m,d):""}"></div>
          <div class="field"><label>What</label><input name="title" required maxlength="80" placeholder="e.g. District Lodge of Instruction"></div>
          <div class="ev-two"><div class="field"><label>Time</label><input name="time" maxlength="20" placeholder="7:00 PM"></div><div class="field"><label>In the Blue Book as</label><input name="short" maxlength="24" placeholder="e.g. LOI"></div></div>
          <div class="field"><label>Where</label><input name="where" maxlength="120"></div>
          <label class="check"><input type="checkbox" name="book" checked> On the Blue Book calendar</label>
          <button class="btn sm">Add event</button></form>`:"");
      box.querySelectorAll("[data-delev]").forEach(b=>b.addEventListener("click",()=>{const i=E.events.findIndex(e=>e.id===b.dataset.delev);if(i>=0&&confirm("Remove this event?")){E.events.splice(i,1);changed()}}));
      const f=$(".ev-add");if(f)f.addEventListener("submit",e=>{e.preventDefault();const F=new FormData(f),dt=String(F.get("date")||"");
        if(!/^\d{4}-\d\d-\d\d$/.test(dt))return;
        E.events.push({id:"e-"+uid(),date:dt,title:String(F.get("title")||"").trim(),time:String(F.get("time")||"").trim(),where:String(F.get("where")||"").trim(),short:String(F.get("short")||"").trim(),book:!!F.get("book")});
        E.events.sort((a,b)=>a.date<b.date?-1:1);const [yy,mm,dd]=dt.split("-").map(Number);s.y=yy;s.m=mm-1;s.day=dd;changed()});
    }
    const item=(x,withDay)=>`<li style="--c:${x.color}">${withDay?`<span class="ev-ld">${MONTHS[s.m].slice(0,3)} ${x.d}</span>`:""}<b>${esc(x.t)}</b>
      <span class="hint">${esc([x.time,x.where].filter(Boolean).join(" · ")||x.kind)}</span>${canEdit&&x.src==="added"?` <button type="button" class="link-btn" data-delev="${esc(x.id)}">Remove</button>`:""}</li>`;

    /* the Blue Book link */
    function book(){
      const el=$(".ev-book");const bks=bookTabs();
      if(!bks.length){el.innerHTML=canEdit?'<span class="hint">Add a Blue Book tab to put these dates in the book.</span>':"";return}
      const on=bks.filter(b=>b.c.bluebook.events===t.id);
      el.innerHTML=on.length?`<span class="pill">✓ In the Blue Book</span>${canEdit?' <button type="button" class="link-btn" data-unbook>Take out</button>':""}`
        :canEdit?`<button type="button" class="btn sm" data-book>Add to the Blue Book</button>`:"";
      const a=$("[data-book]");if(a)a.addEventListener("click",()=>{
        const bk=bks[0],B=bk.c.bluebook;B.events=t.id;let added=0;
        if(!B.pages.some(p=>p.k==="calendar")){for(let mm=0;mm<12;mm++)B.pages.push({id:"pg-"+uid(),k:"calendar",title:"",month:mm,plus:0});added=12}
        save();book();$(".ev-msg").textContent=`The ${bk.name||"Blue Book"} calendar pages now print these dates.`+(added?` It had no calendar pages, so 12 were added at the end of the book; move them where you want them there.`:"")});
      const u=$("[data-unbook]");if(u)u.addEventListener("click",()=>{bks.forEach(b=>{if(b.c.bluebook.events===t.id)delete b.c.bluebook.events});save();book()});
    }
    /* which bodies show, and their Blue Book names */
    function names(){
      const el=$(".ev-nl");if(!el)return;const L=orgs();
      el.innerHTML=L.length?`<p class="hint">Untick a body to leave it off this calendar and the Blue Book. The short name is what prints in the Blue Book's calendar boxes.</p>
        <label class="check"><input type="checkbox" data-lodge${E.lodge!==false?" checked":""}> Our lodge's own events (from the Calendar)</label>
        <div class="ev-nlist">${L.map(x=>`<div class="ev-nr"><label class="check"><input type="checkbox" data-on="${esc(x.id)}"${E.off[x.id]?"":" checked"}> <i style="background:${COLORS[x.k]||COLORS.other}"></i>${esc(x.name)}</label>
          <span class="hint">${esc(x.meets||"No meeting day")}${x.meets&&!rule(x.meets)?" (not a regular day, so not on the calendar)":""}</span>
          <input data-short="${esc(x.id)}" value="${esc(E.short[x.id]||"")}" placeholder="${esc(shortOf(x))}" maxlength="24" aria-label="${esc(x.name)} in the Blue Book"></div>`).join("")}</div>`
        :'<p class="hint">Pick your district on the District tab to fill this calendar with its bodies.</p>';
      el.querySelectorAll("[data-on]").forEach(c=>c.addEventListener("change",()=>{if(c.checked)delete E.off[c.dataset.on];else E.off[c.dataset.on]=true;save();keys();grid();side()}));
      el.querySelectorAll("[data-short]").forEach(c=>c.addEventListener("input",()=>{const v=c.value.trim();if(v)E.short[c.dataset.short]=v;else delete E.short[c.dataset.short];save();grid()}));
      const lg=el.querySelector("[data-lodge]");if(lg)lg.addEventListener("change",()=>{E.lodge=lg.checked;save();keys();grid();side()});
    }
    function draw(){keys();grid();side();book();names()}
    box.querySelectorAll("[data-mv]").forEach(b=>b.addEventListener("click",()=>{s.m+=+b.dataset.mv;if(s.m<0){s.m=11;s.y--}if(s.m>11){s.m=0;s.y++}s.day=null;grid();side()}));
    $("[data-today]").addEventListener("click",()=>{const n=new Date();s.y=n.getFullYear();s.m=n.getMonth();s.day=n.getDate();grid();side()});
    draw();
    /* the district's bodies can arrive after this tab is drawn */
    if(!orgs().length){let n=0;const w=setInterval(()=>{if(orgs().length||++n>40){clearInterval(w);if(orgs().length)draw()}},250)}
  }

  const css=document.createElement("style");
  css.textContent=`
.ev-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ev-title{margin:0 6px;min-width:170px;text-align:center}.ev-sp{flex:1}
.ev-msg:empty{display:none}.ev-keys{display:flex;flex-wrap:wrap;gap:6px 14px;margin:10px 0}.ev-key{display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer}.ev-key input{margin:0}
.ev-key i,.ev-nr i{display:inline-block;width:10px;height:10px;border-radius:2px}
.ev-main{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:20px;align-items:start}
.ev-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-top:1px solid var(--line);border-left:1px solid var(--line)}
.ev-dh{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);padding:6px;border-right:1px solid var(--line);border-bottom:1px solid var(--line)}
.ev-d{min-height:96px;display:flex;flex-direction:column;align-items:stretch;gap:2px;padding:4px;border:0;border-right:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--surface,#fff);text-align:left;font:inherit;color:inherit;cursor:pointer;min-width:0}
.ev-d b{font-size:12px}.ev-x{background:transparent;cursor:default}.ev-t b{color:var(--gilt,#b8862b)}.ev-sel{outline:2px solid var(--gilt,#b8862b);outline-offset:-2px}
.ev-c{display:block;font-size:11px;line-height:1.3;padding:1px 5px;border-radius:3px;background:color-mix(in srgb,var(--c) 14%,transparent);border-left:3px solid var(--c);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ev-more{font-size:11px;color:var(--muted)}
.ev-side h4{margin:0 0 8px}.ev-list{list-style:none;margin:0 0 16px;padding:0;display:grid;gap:8px;max-height:420px;overflow:auto}
.ev-list li{border-left:3px solid var(--c);padding:2px 0 2px 8px;display:grid}.ev-ld{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
.ev-add{display:grid;gap:6px;border-top:1px solid var(--line);padding-top:12px}.ev-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ev-names{margin-top:16px}.ev-names summary{list-style:none;width:max-content}.ev-names summary::-webkit-details-marker{display:none}
.ev-nlist{display:grid;gap:6px;margin-top:8px}.ev-nr{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) 130px;gap:10px;align-items:center;border-bottom:1px solid var(--line);padding:4px 0}
.ev-nr .check{display:flex;align-items:center;gap:6px;margin:0}
@media(max-width:1000px){.ev-main{grid-template-columns:1fr}.ev-nr{grid-template-columns:1fr}}
@media(max-width:640px){.ev-d{min-height:60px}.ev-c{font-size:10px;padding:0 3px}}`;
  document.head.appendChild(css);

  window.LodgeNetEvents={mount,bookItems,_test:{monthAll,shortOf,bookItems}};
})();
