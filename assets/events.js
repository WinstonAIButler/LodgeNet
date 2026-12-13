/* The Event Calendar tab (lodge.html, section "events"): a full calendar for the lodge.
   - Every Masonic body in the lodge's district (District tab, window.LodgeNetDistrict) is on it by itself, on its own
     meeting days, read from the directory's wording: "2nd Tuesday", "1st and 3rd Monday", "(dark June to August)",
     "(1st Friday in December)", "4th Tuesday Jan to Oct, 3rd Tuesday Nov, 2nd Friday Dec".
   - The lodge's own events (the Calendar under Communications) and events added here, which can repeat (weekly, monthly,
     yearly), have a time, place, notes and a kind.
   - Month, Year and List views; move through the year with the arrows, the month and year pickers, or by clicking a month.
   - A meeting or a repeating event can be called off for one day ("Not meeting this day").
   - Download .ics puts the year into a phone or computer calendar.
   - Add to the Blue Book: the Blue Book's calendar pages print these dates (bluebook.js asks bookItems). A body that has
     its own Blue Book page with an "On the calendar as" name prints from that page, not twice.
   Saved with the lodge's data as eventCal: {events:[{id,date,title,time,end,where,notes,cat,rep,until,short,book,skip:[]}],
   off:{bodyId:true}, short:{bodyId:"40"}, skip:{bodyId:["2027-07-13"]}, lodge:true|false}.
   The same calendar also works as a layout of a lodge's own tabs (custom-tabs.js), with the tab's own data. */
(function(){
  const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
  const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],DAYL=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const COLORS={blue:"#2f5d8a",york:"#a3302b",oes:"#2e7d4f",rainbow:"#7b4fa0",demolay:"#b5651d",amaranth:"#8a6d1d",shrine:"#b0263f",scottish:"#1f6f78",other:"#5b6470",lodge:"#9a7b2f"};
  const CATS=[["lodge","Our lodge","#9a7b2f"],["district","District","#0b1320"],["grand","Grand Lodge","#6b3fa0"],["degree","Degree work","#1f6f78"],["social","Social","#c2571a"],["charity","Charity","#2e7d4f"],["other","Other","#5b6470"]];
  const CAT=Object.fromEntries(CATS.map(([k,n,c])=>[k,{n,c}]));
  const REPS=[["","Doesn't repeat"],["week","Every week"],["nth","Every month, same weekday (e.g. 2nd Tuesday)"],["day","Every month, same date"],["year","Every year"]];
  const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const pad=n=>String(n).padStart(2,"0"),iso=(y,m,d)=>`${y}-${pad(m+1)}-${pad(d)}`;
  const parseISO=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s||"");return m?new Date(+m[1],+m[2]-1,+m[3]):null};
  const ORD=n=>n===-1?"last":n+(["th","st","nd","rd"][n]||"th");

  /* ---------- meeting days, as the directory writes them ---------- */
  const MON=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"],DOW=["sun","mon","tue","wed","thu","fri","sat"];
  const ORDW={first:1,second:2,third:3,fourth:4,fifth:5,last:-1};
  function monthsIn(s){
    const out=new Set(),re=/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s*(?:to|through|thru|-|–)\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?)?/gi;let m;
    while((m=re.exec(s))){const a=MON.indexOf(m[1].toLowerCase());if(m[2]){const b=MON.indexOf(m[2].toLowerCase());for(let i=a;;i=(i+1)%12){out.add(i);if(i===b)break}}else out.add(a)}
    return [...out]}
  const RULES=new Map();
  function parseMeets(s0){
    if(RULES.has(s0))return RULES.get(s0);
    let s=String(s0||"").replace(/\b\d{1,2}(:\d\d)?\s*[ap]\.?m\.?/gi," ");
    const dark=[];s=s.replace(/\bdark\b([^;)]*)/gi,(x,r)=>{dark.push(...monthsIn(r));return " "});
    const segs=[],re=/((?:\b(?:\d(?:st|nd|rd|th)|first|second|third|fourth|fifth|last)\b(?:\s*(?:,|&|and)\s*)?)+)\s*(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?((?:\s*(?:in|of|,)?\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s*(?:to|through|thru|-|–|and|&|,)\s*)?)+)?)/gi;let m;
    while((m=re.exec(s))){const nth=[...m[1].matchAll(/(\d)(?:st|nd|rd|th)|(first|second|third|fourth|fifth|last)/gi)].map(x=>x[1]?+x[1]:ORDW[x[2].toLowerCase()]);
      const ms=m[3]&&m[3].trim()?monthsIn(m[3]):null;segs.push({nth,dow:DOW.indexOf(m[2].slice(0,3).toLowerCase()),months:ms&&ms.length?ms:null})}
    const r=segs.length?{segs,dark}:null;RULES.set(s0,r);return r}
  const nthDay=(y,m,dow,n)=>{const first=new Date(y,m,1).getDay(),len=new Date(y,m+1,0).getDate(),d1=1+((dow-first+7)%7);
    if(n>0){const d=d1+(n-1)*7;return d<=len?d:0}let x=d1;while(x+7<=len)x+=7;return x};
  function meetDays(r,y,m){
    if(!r||r.dark.includes(m))return [];
    const own=r.segs.filter(g=>g.months&&g.months.includes(m)),use=own.length?own:r.segs.filter(g=>!g.months);
    const out=new Set();use.forEach(g=>g.nth.forEach(n=>{const d=nthDay(y,m,g.dow,n);if(d)out.add(d)}));return [...out].sort((a,b)=>a-b)}
  const timeOf=s=>{const m=String(s||"").match(/\b\d{1,2}(:\d\d)?\s*[AP]\.?M\.?/i);return m?m[0].toUpperCase().replace(/\./g,""):""};
  const minutes=t=>{const m=/(\d{1,2})(?::(\d\d))?\s*([AP])/i.exec(t||"");if(!m)return 24*60;let h=+m[1]%12;if(m[3].toUpperCase()==="P")h+=12;return h*60+(+m[2]||0)};

  /* ---------- an added event's days in one month ---------- */
  function eventDays(e,y,m){
    const d0=parseISO(e.date);if(!d0)return [];const until=parseISO(e.until),len=new Date(y,m+1,0).getDate(),out=[];
    const ok=d=>{const x=new Date(y,m,d);return x>=d0&&(!until||x<=until)&&!(e.skip||[]).includes(iso(y,m,d))};
    if(!e.rep){if(d0.getFullYear()===y&&d0.getMonth()===m&&ok(d0.getDate()))out.push(d0.getDate());return out}
    if(e.rep==="week"){for(let d=1;d<=len;d++)if(new Date(y,m,d).getDay()===d0.getDay()&&ok(d))out.push(d)}
    else if(e.rep==="nth"){const n=Math.ceil(d0.getDate()/7)>4?-1:Math.ceil(d0.getDate()/7),d=nthDay(y,m,d0.getDay(),n);if(d&&ok(d))out.push(d)}
    else if(e.rep==="day"){const d=d0.getDate();if(d<=len&&ok(d))out.push(d)}
    else if(e.rep==="year"){if(m===d0.getMonth()&&d0.getDate()<=len&&ok(d0.getDate()))out.push(d0.getDate())}
    return out}
  const repName=e=>{const d0=parseISO(e.date);if(!e.rep||!d0)return "";
    if(e.rep==="week")return "Every "+DAYL[d0.getDay()];if(e.rep==="day")return "Monthly on the "+ORD(d0.getDate());if(e.rep==="year")return "Every year on "+MONTHS[d0.getMonth()]+" "+d0.getDate();
    const n=Math.ceil(d0.getDate()/7)>4?-1:Math.ceil(d0.getDate()/7);return "Every "+ORD(n)+" "+DAYL[d0.getDay()]};

  /* ---------- where the dates come from ---------- */
  const orgs=()=>{const X=window.LodgeNetDistrict;return X&&X.orgs&&X.has&&X.has()?X.orgs():[]};
  function shortOf(o){
    const n=(String(o.name).match(/No\.\s*(\d+)/)||[])[1],nm=String(o.name);
    if(n){if(o.k==="blue")return n;
      if(/chapter/i.test(nm)&&o.k==="york")return "RAM "+n;if(/council/i.test(nm))return "R&SM "+n;if(/commandery/i.test(nm))return "KT "+n;
      if(o.k==="oes")return "OES "+n;if(/court/i.test(nm))return "Amaranth "+n;return n}
    return nm.replace(/,.*$/,"").replace(/\(.*\)/,"").replace(/\b(Lodge|Club|Chapter|Memorial|Order of|for Girls)\b/gi,"").replace(/\s+/g," ").trim().split(" ")
      .reduce((w,x)=>w.length<2||w[w.length-1]==="&"||x==="&"?w.concat(x):w,[]).join(" ")}
  const lodgeEvents=()=>{const A=window.LodgeNetApp;return A&&Array.isArray(A.events)?A.events:[]};
  const norm=E=>{E.events=Array.isArray(E.events)?E.events:[];["off","short","skip"].forEach(k=>{E[k]=E[k]&&typeof E[k]==="object"?E[k]:{}});return E};

  /* an organization's meeting day: the directory's, or, when that isn't a regular day ("Call for meeting night"), the one
     typed on its page in the Blue Book */
  const pageMeets=id=>{for(const t of bookTabs())for(const p of t.c.bluebook.pages)if(p.k==="body"&&p.dist===id&&p.meets&&parseMeets(p.meets))return p.meets;return ""};
  const meetsOf=o=>parseMeets(o.meets)?o.meets:pageMeets(o.id)||o.meets;
  /* everything in one month: {day:[item]} sorted by time */
  function monthAll(E,y,m){
    const out={},put=(d,x)=>(out[d]=out[d]||[]).push(x);
    for(const o of orgs()){if(E.off[o.id])continue;const sk=E.skip[o.id]||[],mt=meetsOf(o);
      meetDays(parseMeets(mt),y,m).forEach(d=>{if(!sk.includes(iso(y,m,d)))put(d,{t:o.name,short:E.short[o.id]||shortOf(o),kind:o.kind,color:COLORS[o.k]||COLORS.other,
        time:timeOf(mt),where:o.hall||o.where||"",addr:o.where||"",src:"org",id:o.id,o})})}
    if(E.lodge!==false)for(const e of lodgeEvents()){const d=parseISO(e.d);
      if(d&&d.getFullYear()===y&&d.getMonth()===m)put(d.getDate(),{t:e.t||"Lodge event",short:e.t||"",kind:"Our lodge (Calendar)",color:COLORS.lodge,time:e.time||"",where:e.where||"",src:"lodge"})}
    for(const e of E.events){const c=CAT[e.cat]||CAT.other;
      eventDays(e,y,m).forEach(d=>put(d,{t:e.title||"Event",short:e.short||e.title||"",kind:c.n,color:c.c,time:e.time||"",end:e.end||"",where:e.where||"",src:"added",id:e.id,e}))}
    Object.values(out).forEach(L=>L.sort((a,b)=>minutes(a.time)-minutes(b.time)));
    return out}

  /* ---------- for the Blue Book's calendar pages ---------- */
  function sourceFor(B){
    if(B.events===true||B.events==="cal")return BUILTIN();
    const T=window.LodgeNetTabs&&window.LodgeNetTabs.data?window.LodgeNetTabs.data():[];const tab=T.find(t=>t&&t.id===B.events&&t.layout==="events");
    return tab?norm((tab.c=tab.c||{}).events=tab.c.events||{}):null}
  /* The linked Blue Book prints exactly what this calendar shows, so it is always up to date with it: every organization
     on its days (minus ones left off or called off), the lodge's own events, and added events. An organization with its
     own page in the book prints by that page's "On the calendar as" name unless a short name is set here; a page with
     "on the calendar" turned off keeps it off. */
  const linked=B=>!!(B&&B.events&&sourceFor(B));
  /* [day, label, organization, label fixed by the lodge] — the lodge's own Communications calendar stays out of the
     book, as it always has (its meetings are already there as the lodge's organization) */
  function bookItems(B,y,m){
    const E=sourceFor(B);if(!E)return [];const out=[],pg={};
    (B.pages||[]).forEach(p=>{if(p.k==="body"&&p.dist)pg[p.dist]=p});
    const all=monthAll(E,y,m);
    Object.keys(all).map(Number).sort((a,b)=>a-b).forEach(d=>all[d].forEach(x=>{
      if(x.src==="org"){const p=pg[x.id];if(p&&p.cal===false)return;const fix=E.short[x.id]||(p&&p.label);out.push([d,fix||shortOf(x.o),x.o,!!fix])}
      else if(x.src==="added"&&x.e&&x.e.book!==false)out.push([d,x.e.short||x.e.title||"",null,true])}));
    return out.filter(x=>x[1])}
  const bookTabs=()=>{const T=window.LodgeNetTabs&&window.LodgeNetTabs.data?window.LodgeNetTabs.data():[];
    return T.filter(t=>t&&t.layout==="bluebook"&&t.c&&t.c.bluebook&&Array.isArray(t.c.bluebook.pages))};

  /* ---------- .ics for phones and computers ---------- */
  function ics(E,y,name){
    const L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//LodgeNet//Event Calendar//EN","CALSCALE:GREGORIAN","X-WR-CALNAME:"+name];
    const tx=s=>String(s||"").replace(/[\\;,]/g,c=>"\\"+c).replace(/\n/g,"\\n");
    const stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
    for(let m=0;m<12;m++){const all=monthAll(E,y,m);for(const d of Object.keys(all))for(const x of all[d]){
      const day=iso(y,m,+d).replace(/-/g,""),mins=minutes(x.time),timed=mins<24*60;
      const next=new Date(y,m,+d+1),dayAfter=iso(next.getFullYear(),next.getMonth(),next.getDate()).replace(/-/g,"");
      const at=mm=>day+"T"+pad(Math.floor(mm/60))+pad(mm%60)+"00",endM=x.end&&minutes(x.end)<24*60&&minutes(x.end)>mins?minutes(x.end):Math.min(mins+120,24*60-1);
      L.push("BEGIN:VEVENT","UID:"+String(x.id||x.t).replace(/[^\w-]/g,"")+"-"+day+"@lodgenet.app","DTSTAMP:"+stamp,
        timed?"DTSTART:"+at(mins):"DTSTART;VALUE=DATE:"+day,timed?"DTEND:"+at(endM):"DTEND;VALUE=DATE:"+dayAfter,
        "SUMMARY:"+tx(x.t),...(x.addr||x.where?["LOCATION:"+tx(x.addr||x.where)]:[]),...(x.e&&x.e.notes?["DESCRIPTION:"+tx(x.e.notes)]:[]),"END:VEVENT")}}
    L.push("END:VCALENDAR");return L.join("\r\n")}

  /* ---------- the calendar ---------- */
  const st={};const S=id=>st[id]||(st[id]={y:new Date().getFullYear(),m:new Date().getMonth(),day:null,view:"month",show:{},sel:null,edit:null});
  function mount(box,t,data,o){
    const E=norm(data),s=S(t.id),canEdit=!!o.canEdit,save=o.save||(()=>{}),builtin=!!o.builtin;
    const $=q=>box.querySelector(q);
    box.innerHTML=`<div class="ev">
      <div class="ev-bar">
        <button type="button" class="btn line sm ev-arrow" data-mv="-1" aria-label="Back">‹</button>
        <select class="ev-pm" aria-label="Month">${MONTHS.map((n,i)=>`<option value="${i}">${n}</option>`).join("")}</select>
        <select class="ev-py" aria-label="Year"></select>
        <button type="button" class="btn line sm ev-arrow" data-mv="1" aria-label="Forward">›</button>
        <button type="button" class="btn line sm" data-today>Today</button>
        <span class="ev-views" role="group" aria-label="View">${[["month","Month"],["year","Year"],["list","List"]].map(([k,n])=>`<button type="button" class="btn line sm" data-view="${k}">${n}</button>`).join("")}</span>
        <span class="ev-sp"></span>
        <button type="button" class="btn line sm" data-ics>Download .ics</button>
        <span class="ev-book"></span>
      </div>
      <p class="hint ev-msg" role="status"></p>
      <div class="ev-keys"></div>
      <div class="ev-main"><div class="ev-body"></div><aside class="ev-side"></aside></div>
      ${canEdit?'<details class="ev-names"><summary class="btn line sm">Organizations on the calendar</summary><div class="ev-nl"></div></details>':""}</div>`;
    const msg=m=>{$(".ev-msg").textContent=m||""};
    const changed=()=>{save();draw()};

    function bar(){
      $(".ev-pm").value=s.m;$(".ev-pm").hidden=s.view!=="month";
      const ys=[];for(let y=new Date().getFullYear()-2;y<=new Date().getFullYear()+4;y++)ys.push(y);if(!ys.includes(s.y))ys.push(s.y);
      $(".ev-py").innerHTML=ys.sort().map(y=>`<option${y===s.y?" selected":""}>${y}</option>`).join("");
      box.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===s.view)));
    }
    function keys(){const K={};orgs().forEach(x=>{if(!E.off[x.id])K[x.kind]=COLORS[x.k]||COLORS.other});
      if(E.lodge!==false&&lodgeEvents().length)K["Our lodge (Calendar)"]=COLORS.lodge;
      E.events.forEach(e=>{const c=CAT[e.cat]||CAT.other;K[c.n]=c.c});
      $(".ev-keys").innerHTML=Object.entries(K).map(([k,c])=>`<label class="ev-key"><input type="checkbox" data-key="${esc(k)}"${s.show[k]===false?"":" checked"}><i style="background:${c}"></i>${esc(k)}</label>`).join("");
      box.querySelectorAll("[data-key]").forEach(el=>el.addEventListener("change",()=>{s.show[el.dataset.key]=el.checked;body();side()}))}
    const shown=x=>s.show[x.kind]!==false;

    /* month view */
    function month(){
      const y=s.y,m=s.m,all=monthAll(E,y,m),first=new Date(y,m,1).getDay(),len=new Date(y,m+1,0).getDate(),now=new Date();
      let h=`<div class="ev-grid" role="grid" aria-label="${MONTHS[m]} ${y}">`+DAYS.map(d=>`<div class="ev-dh">${d}</div>`).join("");
      for(let i=0;i<first;i++)h+='<div class="ev-d ev-x"></div>';
      for(let d=1;d<=len;d++){const it=(all[d]||[]).filter(shown),isT=now.getFullYear()===y&&now.getMonth()===m&&now.getDate()===d;
        h+=`<div class="ev-d${isT?" ev-t":""}${s.day===d?" ev-sel":""}" data-day="${d}" tabindex="0" role="gridcell" aria-label="${DAYL[new Date(y,m,d).getDay()]} ${MONTHS[m]} ${d}, ${it.length} on the calendar"><b>${d}</b>
          ${it.slice(0,5).map(x=>`<button type="button" class="ev-c" style="--c:${x.color}" data-it="${d}:${(all[d]||[]).indexOf(x)}" title="${esc((x.time?x.time+" ":"")+x.t)}">${esc(x.t)}</button>`).join("")}
          ${it.length>5?`<span class="ev-more">+${it.length-5} more</span>`:""}</div>`}
      const tail=(7-(first+len)%7)%7;for(let i=0;i<tail;i++)h+='<div class="ev-d ev-x"></div>';
      return h+"</div>"}
    /* year view: twelve little months; click a month or a day */
    function year(){
      const y=s.y,now=new Date();let h='<div class="ev-year">';
      for(let m=0;m<12;m++){const all=monthAll(E,y,m),first=new Date(y,m,1).getDay(),len=new Date(y,m+1,0).getDate();
        const n=Object.values(all).reduce((a,L)=>a+L.filter(shown).length,0);
        h+=`<div class="ev-mini"><button type="button" class="ev-mh" data-gom="${m}">${MONTHS[m]} <span class="hint">${n}</span></button><div class="ev-mg">${DAYS.map(d=>`<i>${d[0]}</i>`).join("")}`;
        for(let i=0;i<first;i++)h+="<span></span>";
        for(let d=1;d<=len;d++){const it=(all[d]||[]).filter(shown),isT=now.getFullYear()===y&&now.getMonth()===m&&now.getDate()===d;
          h+=`<button type="button" class="ev-md${it.length?" on":""}${isT?" ev-t":""}" data-god="${m}:${d}" title="${esc(it.map(x=>x.t).join(", "))}"${it.length?` style="--c:${it[0].color}"`:""}>${d}</button>`}
        h+="</div></div>"}
      return h+"</div>"}
    /* list view: the whole year, day by day */
    function list(){
      const y=s.y;let h='<div class="ev-agenda">',any=0;
      for(let m=0;m<12;m++){const all=monthAll(E,y,m),ds=Object.keys(all).map(Number).sort((a,b)=>a-b).filter(d=>all[d].some(shown));if(!ds.length)continue;any=1;
        h+=`<h4 class="ev-am">${MONTHS[m]} ${y}</h4>`+ds.map(d=>`<div class="ev-ad"><button type="button" class="ev-adl" data-god="${m}:${d}"><b>${d}</b><span>${DAYS[new Date(y,m,d).getDay()]}</span></button><ul>${all[d].filter(shown).map(x=>`<li style="--c:${x.color}"><button type="button" class="ev-li" data-it2="${m}:${d}:${all[d].indexOf(x)}"><span class="ev-tm">${esc(x.time||"All day")}</span> <b>${esc(x.t)}</b> <span class="hint">${esc(x.where)}</span></button></li>`).join("")}</ul></div>`).join("")}
      return h+(any?"":'<p class="hint">Nothing this year.</p>')+"</div>"}
    function body(){
      bar();const B=$(".ev-body");B.innerHTML=s.view==="year"?year():s.view==="list"?list():month();
      B.querySelectorAll("[data-day]").forEach(c=>{const go=()=>{s.day=+c.dataset.day;s.sel=null;s.edit=null;body();side()};
        c.addEventListener("click",e=>{if(!e.target.closest(".ev-c"))go()});c.addEventListener("keydown",e=>{if(e.target===c&&(e.key==="Enter"||e.key===" ")){e.preventDefault();go()}})});
      B.querySelectorAll("[data-it]").forEach(b=>b.addEventListener("click",()=>{const [d,i]=b.dataset.it.split(":").map(Number);s.day=d;s.sel=i;s.edit=null;body();side()}));
      B.querySelectorAll("[data-gom]").forEach(b=>b.addEventListener("click",()=>{s.m=+b.dataset.gom;s.view="month";s.day=null;body();side()}));
      B.querySelectorAll("[data-god]").forEach(b=>b.addEventListener("click",()=>{const [m,d]=b.dataset.god.split(":").map(Number);s.m=m;s.day=d;s.view="month";s.sel=null;body();side()}));
      B.querySelectorAll("[data-it2]").forEach(b=>b.addEventListener("click",()=>{const [m,d,i]=b.dataset.it2.split(":").map(Number);s.m=m;s.day=d;s.sel=i;s.view="month";body();side()}));
    }

    /* the side: a day, one item, or the form */
    function side(){
      const A=$(".ev-side"),y=s.y,m=s.m,d=s.day,all=monthAll(E,y,m);
      if(s.edit)return form(A);
      if(d&&s.sel!=null&&all[d]&&all[d][s.sel])return detail(A,all[d][s.sel],d);
      if(d){const L=(all[d]||[]).filter(shown);
        A.innerHTML=`<h4>${DAYL[new Date(y,m,d).getDay()]}, ${MONTHS[m]} ${d}, ${y}</h4>${L.length?`<ul class="ev-list">${L.map(x=>`<li style="--c:${x.color}"><button type="button" class="ev-li" data-pick="${all[d].indexOf(x)}"><span class="ev-tm">${esc(x.time||"All day")}</span> <b>${esc(x.t)}</b><span class="hint">${esc(x.where||x.kind)}</span></button></li>`).join("")}</ul>`:'<p class="hint">Nothing on this day.</p>'}
          ${canEdit?`<button type="button" class="btn sm" data-new>Add an event on ${MONTHS[m].slice(0,3)} ${d}</button>`:""}`;
      }else{const n=Object.values(all).reduce((a,L)=>a+L.filter(shown).length,0);
        A.innerHTML=`<h4>${s.view==="month"?MONTHS[m]+" "+y:y}</h4><p class="hint">${s.view==="month"?`${n} on the calendar this month. Click a day to see it, or a name to open it.`:"Click a month or a day to open it."}</p>
          ${canEdit?'<button type="button" class="btn sm" data-new>Add an event</button>':""}${upcoming()}`}
      A.querySelectorAll("[data-pick]").forEach(b=>b.addEventListener("click",()=>{s.sel=+b.dataset.pick;side()}));
      const nb=A.querySelector("[data-new]");if(nb)nb.addEventListener("click",()=>{s.edit={date:d?iso(y,m,d):iso(y,m,1),cat:"lodge",book:true};side()});
      A.querySelectorAll("[data-god]").forEach(b=>b.addEventListener("click",()=>{const [mm,dd]=b.dataset.god.split(":").map(Number);s.y=+(b.dataset.gy||s.y);s.m=mm;s.day=dd;s.view="month";s.sel=null;body();side()}));
    }
    function upcoming(){
      const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),out=[];
      for(let k=0;k<3&&out.length<8;k++){const y=now.getFullYear()+Math.floor((now.getMonth()+k)/12),m=(now.getMonth()+k)%12,all=monthAll(E,y,m);
        Object.keys(all).map(Number).sort((a,b)=>a-b).forEach(d=>{if(new Date(y,m,d)>=today)all[d].filter(shown).forEach(x=>out.push({...x,y,m,d}))})}
      return out.length?`<h4 class="ev-up">Coming up</h4><ul class="ev-list">${out.slice(0,8).map(x=>`<li style="--c:${x.color}"><button type="button" class="ev-li" data-god="${x.m}:${x.d}" data-gy="${x.y}"><span class="ev-tm">${MONTHS[x.m].slice(0,3)} ${x.d}${x.time?" · "+esc(x.time):""}</span> <b>${esc(x.t)}</b></button></li>`).join("")}</ul>`:""}
    function detail(A,x,d){
      const y=s.y,m=s.m,day=iso(y,m,d),o2=x.o,e=x.e;
      A.innerHTML=`<button type="button" class="link-btn" data-back>‹ ${MONTHS[m]} ${d}</button>
        <div class="ev-det" style="--c:${x.color}"><span class="ev-kind">${esc(x.kind)}</span><h4>${esc(x.t)}</h4>
        <p><b>${DAYL[new Date(y,m,d).getDay()]}, ${MONTHS[m]} ${d}, ${y}</b>${x.time?"<br>"+esc(x.time)+(x.end?" to "+esc(x.end):""):""}</p>
        ${x.where||x.addr?`<p>${esc(x.where)}${x.addr&&x.addr!==x.where?"<br>"+esc(x.addr):""}${x.addr?`<br><a href="https://maps.google.com/?q=${encodeURIComponent(x.addr)}" target="_blank" rel="noopener">Directions</a>`:""}</p>`:""}
        ${o2?`<p class="hint">Meets ${esc(o2.meets)}</p>${o2.contact||o2.phone?`<p>${esc(o2.contact)}${o2.phone?` · <a href="tel:${esc(o2.phone.replace(/[^\d+]/g,""))}">${esc(o2.phone)}</a>`:""}</p>`:""}${o2.web?`<p><a href="${esc(o2.web)}" target="_blank" rel="noopener">Website</a></p>`:""}${o2.note?`<p class="hint">${esc(o2.note)}</p>`:""}`:""}
        ${e?`${e.rep?`<p class="hint">${esc(repName(e))}${e.until?" until "+esc(e.until):""}</p>`:""}${e.notes?`<p>${esc(e.notes).replace(/\n/g,"<br>")}</p>`:""}<p class="hint">${e.book===false?"Not in the Blue Book":"In the Blue Book as "+esc(e.short||e.title)}</p>`:""}
        ${x.src==="lodge"?'<p class="hint">From the Calendar under Communications. Change it there.</p>':""}
        ${canEdit&&x.src!=="lodge"?`<div class="ev-acts">${e?'<button type="button" class="btn sm" data-edit>Edit</button>':""}
          ${(o2||e&&e.rep)?`<button type="button" class="btn line sm" data-skip>${o2?"Not meeting this day":"Skip this day only"}</button>`:""}
          ${e?'<button type="button" class="btn line sm ev-danger" data-del>Delete</button>':""}</div>`:""}</div>`;
      A.querySelector("[data-back]").addEventListener("click",()=>{s.sel=null;side()});
      const ed=A.querySelector("[data-edit]");if(ed)ed.addEventListener("click",()=>{s.edit={...e};side()});
      const sk=A.querySelector("[data-skip]");if(sk)sk.addEventListener("click",()=>{
        if(o2){(E.skip[o2.id]=E.skip[o2.id]||[]).push(day);msg(`${o2.name} is off the calendar on ${MONTHS[m]} ${d}. Undo it under Organizations on the calendar.`)}
        else{(e.skip=e.skip||[]).push(day)}s.sel=null;changed()});
      const dl=A.querySelector("[data-del]");if(dl)dl.addEventListener("click",()=>{if(!confirm(`Delete "${e.title}"${e.rep?" and every repeat of it":""}?`))return;
        E.events.splice(E.events.indexOf(e),1);s.sel=null;changed()});
    }
    function form(A){
      const e=s.edit,isNew=!e.id;
      A.innerHTML=`<form class="ev-form"><h4>${isNew?"Add an event":"Edit the event"}</h4>
        <div class="field"><label>What</label><input name="title" required maxlength="90" value="${esc(e.title)}" placeholder="e.g. District Lodge of Instruction"></div>
        <div class="field"><label>Date</label><input type="date" name="date" required value="${esc(e.date)}"></div>
        <div class="ev-two"><div class="field"><label>Starts</label><input name="time" maxlength="12" value="${esc(e.time)}" placeholder="7:00 PM"></div><div class="field"><label>Ends</label><input name="end" maxlength="12" value="${esc(e.end)}" placeholder="9:00 PM"></div></div>
        <div class="field"><label>Repeats</label><select name="rep">${REPS.map(([k,n])=>`<option value="${k}"${(e.rep||"")===k?" selected":""}>${n}</option>`).join("")}</select></div>
        <div class="field" data-until${e.rep?"":" hidden"}><label>Until (optional)</label><input type="date" name="until" value="${esc(e.until)}"></div>
        <div class="field"><label>Kind</label><select name="cat">${CATS.map(([k,n])=>`<option value="${k}"${(e.cat||"lodge")===k?" selected":""}>${n}</option>`).join("")}</select></div>
        <div class="field"><label>Where</label><input name="where" maxlength="140" value="${esc(e.where)}"></div>
        <div class="field"><label>Notes</label><textarea name="notes" rows="3" maxlength="1000">${esc(e.notes)}</textarea></div>
        <label class="check"><input type="checkbox" name="book"${e.book===false?"":" checked"}> On the Blue Book calendar, as <input name="short" maxlength="24" value="${esc(e.short)}" placeholder="short name" class="ev-short"></label>
        <div class="ev-acts"><button class="btn sm">${isNew?"Add event":"Save"}</button><button type="button" class="btn line sm" data-cancel>Cancel</button></div></form>`;
      const f=A.querySelector("form");
      f.rep.addEventListener("change",()=>{A.querySelector("[data-until]").hidden=!f.rep.value});
      A.querySelector("[data-cancel]").addEventListener("click",()=>{s.edit=null;side()});
      f.addEventListener("submit",ev=>{ev.preventDefault();const F=new FormData(f),dt=String(F.get("date")||"");if(!parseISO(dt))return;
        const v=k=>String(F.get(k)||"").trim();
        const x={id:e.id||"e-"+uid(),date:dt,title:v("title"),time:v("time"),end:v("end"),rep:v("rep"),until:v("rep")?v("until"):"",cat:v("cat"),where:v("where"),notes:v("notes"),short:v("short"),skip:e.skip||[]};
        Object.keys(x).forEach(k=>{if(x[k]===""||Array.isArray(x[k])&&!x[k].length)delete x[k]});x.book=!!F.get("book");
        const i=E.events.findIndex(z=>z.id===x.id);if(i>=0)E.events[i]=x;else E.events.push(x);
        E.events.sort((a,b)=>a.date<b.date?-1:1);const d0=parseISO(dt);s.y=d0.getFullYear();s.m=d0.getMonth();s.day=d0.getDate();s.view="month";s.edit=null;s.sel=null;
        msg(isNew?`Added "${x.title}".`:"Saved.");changed()});
      f.elements.title.focus();
    }

    /* the Blue Book link */
    function book(){
      const el=$(".ev-book"),bks=bookTabs(),me=builtin?"cal":t.id,on=bks.filter(b=>b.c.bluebook.events===me||(me==="cal"&&b.c.bluebook.events===true));
      if(!bks.length){el.innerHTML="";return}
      el.innerHTML=on.length?`<span class="pill">✓ In the Blue Book</span>${canEdit?' <button type="button" class="link-btn" data-unbook>Take out</button>':""}`
        :canEdit?'<button type="button" class="btn sm" data-book>Add to the Blue Book</button>':"";
      const a=el.querySelector("[data-book]");if(a)a.addEventListener("click",()=>{const bk=bks[0],B=bk.c.bluebook;B.events=me;let added=0;
        if(!B.pages.some(p=>p.k==="calendar")){for(let mm=0;mm<12;mm++)B.pages.push({id:"pg-"+uid(),k:"calendar",title:"",month:mm,plus:0});added=12}
        save();book();msg(`The ${bk.name||"Blue Book"}'s calendar pages now print these dates.`+(added?" It had no calendar pages, so 12 were added at the end of the book; move them where you want them there.":""))});
      const u=el.querySelector("[data-unbook]");if(u)u.addEventListener("click",()=>{on.forEach(b=>delete b.c.bluebook.events);save();book();msg("The Blue Book's calendar pages no longer print these dates.")});
    }
    /* which organizations show, their Blue Book names, and days called off */
    function names(){
      const el=$(".ev-nl");if(!el)return;const L=orgs();
      el.innerHTML=L.length?`<p class="hint">Untick an organization to leave it off this calendar and the Blue Book. The short name is what prints in the Blue Book's calendar boxes.</p>
        <label class="check"><input type="checkbox" data-lodge${E.lodge!==false?" checked":""}> Our lodge's own events (the Calendar under Communications)</label>
        <div class="ev-nlist">${L.map(x=>{const r=parseMeets(x.meets),sk=E.skip[x.id]||[];return `<div class="ev-nr"><label class="check"><input type="checkbox" data-on="${esc(x.id)}"${E.off[x.id]?"":" checked"}> <i style="background:${COLORS[x.k]||COLORS.other}"></i>${esc(x.name)}</label>
          <span class="hint">${esc(x.meets||"No meeting day")}${r?"":" · not a regular day: add it as an event"}${sk.length?`<br>Not meeting: ${sk.map(d=>`${esc(d)} <button type="button" class="link-btn" data-unskip="${esc(x.id)}|${esc(d)}">undo</button>`).join(", ")}`:""}</span>
          <input data-short="${esc(x.id)}" value="${esc(E.short[x.id]||"")}" placeholder="${esc(shortOf(x))}" maxlength="24" aria-label="${esc(x.name)} in the Blue Book"></div>`}).join("")}</div>`
        :'<p class="hint">Pick your district on the District tab to fill this calendar with its organizations.</p>';
      el.querySelectorAll("[data-on]").forEach(c=>c.addEventListener("change",()=>{if(c.checked)delete E.off[c.dataset.on];else E.off[c.dataset.on]=true;save();keys();body();side()}));
      el.querySelectorAll("[data-short]").forEach(c=>c.addEventListener("input",()=>{const v=c.value.trim();if(v)E.short[c.dataset.short]=v;else delete E.short[c.dataset.short];save();body()}));
      el.querySelectorAll("[data-unskip]").forEach(b=>b.addEventListener("click",()=>{const [id,d]=b.dataset.unskip.split("|");E.skip[id]=(E.skip[id]||[]).filter(x=>x!==d);if(!E.skip[id].length)delete E.skip[id];changed()}));
      const lg=el.querySelector("[data-lodge]");if(lg)lg.addEventListener("change",()=>{E.lodge=lg.checked;save();keys();body();side()});
    }
    function draw(){keys();body();side();book();names()}

    box.querySelectorAll("[data-mv]").forEach(b=>b.addEventListener("click",()=>{const k=+b.dataset.mv;
      if(s.view==="month"){s.m+=k;if(s.m<0){s.m=11;s.y--}if(s.m>11){s.m=0;s.y++}}else s.y+=k;s.day=null;s.sel=null;body();side()}));
    $(".ev-pm").addEventListener("change",e=>{s.m=+e.target.value;s.day=null;s.sel=null;body();side()});
    $(".ev-py").addEventListener("change",e=>{s.y=+e.target.value;s.day=null;s.sel=null;body();side()});
    $("[data-today]").addEventListener("click",()=>{const n=new Date();s.y=n.getFullYear();s.m=n.getMonth();s.day=n.getDate();s.sel=null;s.view="month";body();side()});
    box.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>{s.view=b.dataset.view;s.day=null;s.sel=null;body();side()}));
    $("[data-ics]").addEventListener("click",()=>{const A=window.LodgeNetApp,nm=(A&&A.CFG&&(A.CFG.name||(A.CFG.form&&A.CFG.form["f-name"])))||"Lodge";
      const a=document.createElement("a");a.href="data:text/calendar;charset=utf-8,"+encodeURIComponent(ics(E,s.y,nm+" "+s.y));a.download=`${nm.replace(/[^\w]+/g,"-")}-${s.y}.ics`;document.body.appendChild(a);a.click();a.remove();
      msg(`Downloaded ${s.y}. Open the file to add it to a phone or computer calendar.`)});
    draw();
    /* the district's organizations can arrive after the calendar is drawn */
    if(!orgs().length){let n=0;const w=setInterval(()=>{if(orgs().length||++n>40){clearInterval(w);if(orgs().length)draw()}},250)}
  }

  /* ---------- the Event Calendar tab in the sidebar ---------- */
  let CAL=null;
  function BUILTIN(){if(!CAL){const A=window.LodgeNetApp,C=(A&&A.CFG)||{};CAL=norm(C.eventCal&&typeof C.eventCal==="object"?C.eventCal:{})}return CAL}
  function render(){const el=document.getElementById("p-events");if(!el)return;const A=window.LodgeNetApp||{};
    mount(el,{id:"cal"},BUILTIN(),{canEdit:!A.CLOUD||!!A.CLOUD.canEdit,builtin:true,save:()=>{if(A.save)A.save()}})}

  const css=document.createElement("style");
  css.textContent=`
.ev-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ev-bar select{width:auto;margin:0}.ev-arrow{min-width:34px}.ev-sp{flex:1}
.ev-views{display:inline-flex;gap:0;margin-left:6px}.ev-views .btn{border-radius:0}.ev-views .btn[aria-pressed="true"]{background:var(--ink,#1c2733);color:var(--bg,#fff)}
.ev-msg{margin:8px 0 0}.ev-msg:empty{display:none}
.ev-keys{display:flex;flex-wrap:wrap;gap:6px 14px;margin:12px 0}.ev-key{display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer}.ev-key input{margin:0;width:auto}
.ev-key i,.ev-nr i{display:inline-block;width:10px;height:10px;border-radius:2px;flex:none}
.ev-main{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:20px;align-items:start}
.ev-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-top:1px solid var(--line);border-left:1px solid var(--line)}
.ev-dh{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);padding:6px;border-right:1px solid var(--line);border-bottom:1px solid var(--line)}
.ev-d{min-height:112px;display:flex;flex-direction:column;gap:2px;padding:4px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--surface,#fff);cursor:pointer;min-width:0}
.ev-d:hover{background:color-mix(in srgb,var(--gilt,#b8862b) 6%,var(--surface,#fff))}.ev-d b{font-size:12px}.ev-x{background:transparent;cursor:default}.ev-x:hover{background:transparent}
.ev-t>b,.ev-md.ev-t{color:var(--gilt,#b8862b);font-weight:800}.ev-sel{outline:2px solid var(--gilt,#b8862b);outline-offset:-2px}
.ev-c{display:block;width:100%;text-align:left;font-size:11px;line-height:1.3;font-family:inherit;color:inherit;padding:1px 5px;border:0;border-left:3px solid var(--c);border-radius:3px;background:color-mix(in srgb,var(--c) 14%,transparent);white-space:normal;overflow-wrap:anywhere;cursor:pointer}
.ev-c:hover{background:color-mix(in srgb,var(--c) 26%,transparent)}.ev-more{font-size:11px;color:var(--muted)}
.ev-year{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:18px}
.ev-mh{display:flex;justify-content:space-between;width:100%;border:0;background:none;font-weight:700;font-size:14px;font-family:inherit;color:inherit;padding:4px 0;cursor:pointer;text-align:left}.ev-mh:hover{color:var(--gilt,#b8862b)}
.ev-mg{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}.ev-mg i{font-style:normal;font-size:10px;color:var(--muted)}
.ev-md{border:0;background:none;font-size:12px;line-height:1;font-family:inherit;color:inherit;padding:5px 0;border-radius:4px;cursor:pointer}
.ev-md.on{background:color-mix(in srgb,var(--c) 18%,transparent);font-weight:600}.ev-md:hover{outline:1px solid var(--c,var(--line))}
.ev-agenda{display:grid;gap:4px}.ev-am{margin:14px 0 4px}.ev-ad{display:grid;grid-template-columns:64px minmax(0,1fr);gap:12px;border-top:1px solid var(--line);padding:6px 0}
.ev-adl{display:grid;border:0;background:none;text-align:left;font:inherit;color:inherit;cursor:pointer;align-content:start}.ev-adl b{font-size:20px;line-height:1}.ev-adl span{font-size:11px;color:var(--muted);text-transform:uppercase}
.ev-ad ul,.ev-list{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.ev-ad li,.ev-list li{border-left:3px solid var(--c);padding-left:8px}
.ev-li{display:block;width:100%;border:0;background:none;text-align:left;font:inherit;color:inherit;padding:2px 0;cursor:pointer}.ev-li:hover b{text-decoration:underline}
.ev-side .ev-li .hint{display:block}.ev-tm{font-size:12px;color:var(--muted);white-space:nowrap}
.ev-side{display:grid;gap:10px;align-content:start}.ev-side h4{margin:0}.ev-up{margin-top:12px!important}
.ev-det{border-left:4px solid var(--c);padding:2px 0 2px 12px;display:grid;gap:6px}.ev-det p{margin:0}.ev-kind{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--c)}
.ev-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.ev-danger{color:#b23a26}
.ev-form{display:grid;gap:6px}.ev-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ev-form .check{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.ev-form .check input[type=checkbox]{width:auto;margin:0}.ev-short{width:120px!important;margin:0}
.ev-names{margin-top:20px}.ev-names summary{list-style:none;width:max-content}.ev-names summary::-webkit-details-marker{display:none}
.ev-nlist{display:grid;gap:4px;margin-top:8px}.ev-nr{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1.2fr) 130px;gap:10px;align-items:center;border-bottom:1px solid var(--line);padding:5px 0}
.ev-nr .check{display:flex;align-items:center;gap:6px;margin:0}.ev-nr .check input{width:auto;margin:0}
@media(max-width:1100px){.ev-main{grid-template-columns:1fr}.ev-nr{grid-template-columns:1fr}}
@media(max-width:640px){.ev-d{min-height:64px}.ev-c{font-size:10px;padding:0 3px}}`;
  document.head.appendChild(css);

  window.LodgeNetEvents={mount,render,bookItems,linked,data:()=>BUILTIN(),_test:{monthAll,shortOf,bookItems,parseMeets,meetDays,eventDays,ics}};
})();
