(function(){
  const $=s=>document.querySelector(s);
  const money=n=>"$"+n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,",");
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  /* a lodge page can set window.LODGE before this script to load its own data */
  /* edits are kept in this browser under a key per page; Export/Import moves them between browsers */
  /* when a signed-in member opens their lodge, assets/auth.js sets LODGENET_CLOUD and edits save to the lodge account instead */
  const STORE_KEY="lodgenet:"+(location.pathname.replace(/\.html$/,"").replace(/\/$/,"")||"/");
  const CLOUD=window.LODGENET_CLOUD||null;
  /* the live demo (window.LODGENET_DEMO) keeps nothing: every visit starts from the sample lodge and edits clear when you leave */
  const DEMO=!!window.LODGENET_DEMO;
  if(DEMO)try{localStorage.removeItem(STORE_KEY)}catch(e){}
  let LOCAL=null;if(!DEMO)try{LOCAL=JSON.parse(localStorage.getItem(STORE_KEY)||"null")}catch(e){LOCAL=null}
  /* the first officer to sign in carries this browser's saved edits up to the account */
  const MOVE_LOCAL=!!(CLOUD&&CLOUD.canEdit&&!CLOUD.data&&LOCAL);
  const SAVED=CLOUD?(CLOUD.data||(MOVE_LOCAL?LOCAL:null)):LOCAL;
  const CFG=Object.assign({},window.LODGE||{},SAVED||{},CLOUD?{plan:CLOUD.plan}:{});
  /* the kind of Masonic body (Blue Lodge, Prince Hall, Scottish Rite Valley, York Rite, Scottish Rite Club): assets/org.js.
     Its chairs, meeting name, degrees, titles and governing body run through this file and the rest of the dashboard. */
  const ORG=window.LodgeOrg?window.LodgeOrg.use(CFG.org):null;
  const BLUE=!ORG||ORG.key==="blue"||ORG.key==="pha";
  const ORGX=ORG||{key:"blue",unit:"Lodge",numbered:true,meeting:"Stated Communication",meetings:"Stated Communications",members:"Brethren",office:"Master Mason"};
  /* ---------- states and their Grand Lodges ----------
     style: F = Free and Accepted Masons (F.&A.M.), A = Ancient Free and Accepted Masons (A.F.&A.M.) */
  const STATES=[["AL","Alabama","F"],["AK","Alaska","F"],["AZ","Arizona","F"],["AR","Arkansas","F"],["CA","California","F"],
    ["CO","Colorado","A"],["CT","Connecticut","A"],["DE","Delaware","A"],["DC","District of Columbia","F"],["FL","Florida","F"],
    ["GA","Georgia","F"],["HI","Hawaii","F"],["ID","Idaho","A"],["IL","Illinois","A"],["IN","Indiana","F"],["IA","Iowa","A"],
    ["KS","Kansas","A"],["KY","Kentucky","F"],["LA","Louisiana","F"],["ME","Maine","A"],["MD","Maryland","A"],
    ["MA","Massachusetts","A"],["MI","Michigan","F"],["MN","Minnesota","A"],["MS","Mississippi","F"],["MO","Missouri","A"],
    ["MT","Montana","A"],["NE","Nebraska","A"],["NV","Nevada","F"],["NH","New Hampshire","F"],["NJ","New Jersey","F"],
    ["NM","New Mexico","A"],["NY","New York","F"],["NC","North Carolina","A"],["ND","North Dakota","A"],["OH","Ohio","F"],
    ["OK","Oklahoma","A"],["OR","Oregon","A"],["PA","Pennsylvania","F"],["RI","Rhode Island","F"],["SC","South Carolina","AFM"],
    ["SD","South Dakota","A"],["TN","Tennessee","F"],["TX","Texas","A"],["UT","Utah","F"],["VT","Vermont","F"],
    ["VA","Virginia","A"],["WA","Washington","F"],["WV","West Virginia","A"],["WI","Wisconsin","F"],["WY","Wyoming","A"]];
  const STYLE={F:["Free and Accepted Masons","F.&A.M."],A:["Ancient Free and Accepted Masons","A.F.&A.M."],AFM:["Ancient Free Masons","A.F.M."]};
  function grandLodge(code,family){
    const st=STATES.find(x=>x[0]===code);if(!st)return null;
    const of=code==="DC"?"the District of Columbia":st[1];
    if(family==="pha")return {gl:`Most Worshipful Prince Hall Grand Lodge of ${of}`,jur:"F.&A.M. (PHA)"};
    const [words,abbr]=STYLE[st[2]];
    return {gl:code==="MA"?"Grand Lodge of Masons in Massachusetts":`Grand Lodge of ${words} of ${of}`,jur:abbr};
  }
  (function(){const sel=document.getElementById("f-state");if(!sel)return;
    const def=sel.dataset.default!==undefined?sel.dataset.default:"OH";
    sel.innerHTML=(def===""?'<option value="">Choose your state</option>':"")+STATES.map(([c,n,t])=>`<option value="${c}">${n} (${STYLE[t][1]})</option>`).join("");
    sel.value=def;})();
  function fillGrandLodge(){
    const st=document.getElementById("f-state").value;
    if(ORG&&ORG.gov){const g=ORG.gov(st);if(g&&(g.gl||g.jur)){document.getElementById("f-gl").value=g.gl;document.getElementById("f-jur").value=g.jur}return}
    if(ORG&&ORG.pha)document.getElementById("f-family").value="pha";
    const g=grandLodge(st,document.getElementById("f-family").value);
    if(g){document.getElementById("f-gl").value=g.gl;document.getElementById("f-jur").value=g.jur}}

  /* ---------- Stated Communication schedule ---------- */
  const DAYS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const ORD=["","1st","2nd","3rd","4th"];
  const time12=t=>{if(!t)return "";let [h,m]=t.split(":").map(Number);const ap=h>=12?"PM":"AM";h=h%12||12;return `${h}:${String(m).padStart(2,"0")} ${ap}`};
  function readSched(str){
    const w=/(1st|2nd|3rd|4th)/i.exec(str||""),d=/(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day/i.exec(str||""),t=/(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(str||"");
    let time="";if(t){let h=+t[1]%12;if(t[3].toUpperCase()==="PM")h+=12;time=`${String(h).padStart(2,"0")}:${t[2]}`}
    return {week:w?String(ORD.indexOf(w[1].toLowerCase())):"2",day:d?d[0][0].toUpperCase()+d[0].slice(1).toLowerCase():"Tuesday",time};
  }
  function schedText(){
    const el=id=>document.getElementById(id);
    return `${ORD[+el("f-week").value]} ${el("f-day").value} of each month`+(el("f-time").value?`, ${time12(el("f-time").value)}`:"");
  }
  function nthWeekday(y,m,n,dayName){const first=new Date(y,m,1),off=(DAYS.indexOf(dayName)-first.getDay()+7)%7;return new Date(y,m,1+off+7*(n-1))}

  /* older saves kept the town as "City, ST" */
  const savedForm=Object.assign({},(CFG.form||{}));
  if(savedForm["f-town"]&&!savedForm["f-city"]){const [c,st]=savedForm["f-town"].split(/,\s*/);savedForm["f-city"]=c;if(st&&STATES.some(x=>x[0]===st.toUpperCase()))savedForm["f-state"]=st.toUpperCase();delete savedForm["f-town"]}
  CFG.form=savedForm;
  if(!CFG.form["f-gl"]){Object.entries(CFG.form).forEach(([id,v])=>{const el=document.getElementById(id);if(el)el.value=v});fillGrandLodge()}
  const applySchedule=()=>{const f=CFG.form||{};if(f["f-week"])return;
    const r=readSched(f["f-sched"]||document.getElementById("f-sched").value);
    document.getElementById("f-week").value=r.week;document.getElementById("f-day").value=r.day;document.getElementById("f-time").value=r.time;};
  Object.entries(CFG.form||{}).forEach(([id,v])=>{const el=document.getElementById(id);if(el)el.value=v});
  applySchedule();document.getElementById("f-sched").value=schedText();document.getElementById("sched-text").textContent=schedText();
  const fieldVal=id=>{const el=$(id);return el?el.value.trim():""};
  const handle=id=>fieldVal(id).replace(/^[@$]/,"").replace(/^https?:\/\/\S+\//,"");

  /* ---------- payment links ----------
     The lodge's payment options live in Settings (on the demo page, the Website tab). Each one filled in becomes a pay button:
     PayPal, Venmo and Cash App open with the amount filled in, the "other" link (Square, Stripe…) opens as given,
     and Zelle and checks show the buyer where to send the money. */
  const safeUrl=u=>/^https:\/\/[^\s"<>]+$/i.test(u)?u:"";
  const zeffyUrl=u=>window.LodgeNetZeffy?window.LodgeNetZeffy.clean(u):"";
  /* "Pay by card": the lodge's own Stripe account under LodgeNet (Settings → Bank & payments, assets/connect.js), through
     api/pay.js, which asks the amount when none is given. On once Stripe says the account can take cards. */
  let cardOn=!!CFG.cardPay;
  const PAY_HOST="https://www.lodgenet.app";
  const cardUrl=(id,a,n)=>id?`${PAY_HOST}/api/pay?l=${encodeURIComponent(id)}`+(a?`&a=${(+a).toFixed(2)}`:"")+(n?`&n=${encodeURIComponent(n)}`:""):"";
  const PAY=[
    {k:"card",label:"Pay by card",card:true,url:(u,a,n)=>cardUrl(u,a,n),home:u=>cardUrl(u)},
    {k:"cashapp",label:"Cash App",field:"#f-cash",url:(u,a,n)=>`https://cash.app/$${encodeURIComponent(u)}/${a.toFixed(2)}`,home:u=>`https://cash.app/$${encodeURIComponent(u)}`},
    {k:"paypal",label:"PayPal",field:"#f-pp",url:(u,a,n)=>`https://paypal.me/${encodeURIComponent(u)}/${a.toFixed(2)}USD`,home:u=>`https://paypal.me/${encodeURIComponent(u)}`},
    {k:"venmo",label:"Venmo",field:"#f-venmo",url:(u,a,n)=>`https://venmo.com/?txn=pay&recipients=${encodeURIComponent(u)}&amount=${a.toFixed(2)}&note=${encodeURIComponent(n)}`,home:u=>`https://venmo.com/u/${encodeURIComponent(u)}`},
    {k:"zelle",label:"Zelle",field:"#f-zelle",raw:true,note:(u,a)=>`Send ${money(a)} with Zelle to ${u}`},
    {k:"link",label:"Pay online",field:"#f-link",raw:true,url:u=>safeUrl(u),home:u=>safeUrl(u)},
    /* Zeffy (assets/zeffy.js): free for nonprofits; opens the lodge's Zeffy form, where the donor picks the amount */
    {k:"zeffy",label:"Donate with Zeffy",field:"#f-zeffy",raw:true,url:u=>zeffyUrl(u),home:u=>zeffyUrl(u)},
    {k:"check",label:"Check by mail",field:"#f-check",raw:true,note:(u,a)=>`Mail a check for ${money(a)}: ${u}`}
  ];
  const payVal=p=>p.card?(CLOUD&&CLOUD.lodgeId)||"":p.raw?fieldVal(p.field):handle(p.field);
  const payLabel=p=>p.k==="link"&&fieldVal("#f-link-label")?fieldVal("#f-link-label"):p.label;
  const payOn=p=>p.card?cardOn&&!!payVal(p):p.k==="link"?!!safeUrl(fieldVal(p.field)):p.k==="zeffy"?!!zeffyUrl(fieldVal(p.field)):!!payVal(p);
  const payButtons=(attr)=>{
    const on=PAY.filter(payOn);
    return on.length?on.map(p=>`<button type="button" class="paybtn ${p.k}" ${attr}="${p.k}">${esc(payLabel(p))}</button>`).join("")
      :`<span class="hint">Add the lodge's payment options in ${$("#pay-form")?"Settings":"the Website tab"}.</span>`;
  };
  const payLink=(k,amt,note)=>{const p=PAY.find(x=>x.k===k);return p&&p.url?p.url(payVal(p),amt,note):""};
  /* what the buyer is shown for a payment: a link that opens the app, or where to send the money */
  const payHow=(k,amt,note)=>{const p=PAY.find(x=>x.k===k);if(!p)return "";
    if(p.note)return esc(p.note(payVal(p),amt));
    const url=payLink(k,amt,note);return url?`<a class="paylink" href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a>`:""};
  function renderPayTests(){
    document.querySelectorAll("[data-test]").forEach(a=>{const p=PAY.find(x=>x.k===a.dataset.test),u=payVal(p),url=u&&p.home(u);
      a.hidden=!url;if(url){a.href=url;a.textContent="Test link: "+url.replace(/^https:\/\//,"")}});
  }

  /* ---------- tabs ---------- */
  /* each tab list switches only its own panels (the dashboard has one under Communications and one under Merchandise) */
  const tabs=[...document.querySelectorAll(".tab")];
  tabs.forEach(t=>t.addEventListener("click",()=>{
    const group=tabs.filter(o=>o.closest("[role=tablist]")===t.closest("[role=tablist]"));
    group.forEach(o=>{o.setAttribute("aria-selected",o===t);document.getElementById(o.getAttribute("aria-controls")).hidden=o!==t});
    if(t.id==="t-store") drawProducts();
  }));

  /* ---------- shared events ---------- */
  const TODAY=new Date(2026,9,27);
  let events=CFG.events||[
    {d:"2026-11-10",t:"Stated Communication",k:"lodge",time:"7:30 PM",note:"Dinner at 6:30. Vote on 2027 budget."},
    {d:"2026-11-14",t:"Pancake Breakfast",k:"fund",time:"7:00–11:00 AM",goal:5000,raised:3180,rsvp:142,note:"Proceeds to the Lodge Scholarship Fund. $10 adults, $5 kids."},
    {d:"2026-11-19",t:"Fellowcraft Degree",k:"lodge",time:"7:00 PM",note:"Special Communication. Master Masons only."},
    {d:"2026-11-22",t:"Turkey Drive",k:"fund",time:"9:00 AM",goal:2000,raised:1460,rsvp:38,note:"Collecting for Millbrook Food Pantry."},
    {d:"2026-12-05",t:"Bikes for Books Raffle",k:"fund",time:"All day",goal:3000,raised:820,rsvp:61,note:"Bikes awarded to students who meet reading goals."},
    {d:"2026-12-08",t:"Stated Communication",k:"lodge",time:"7:30 PM",note:"Election of officers for 2027."},
    {d:"2026-12-27",t:"St. John's Day Installation",k:"lodge",time:"2:00 PM",note:"Public installation of 2027 officers. Families welcome."},
    {d:"2026-10-13",t:"Stated Communication",k:"lodge",time:"7:30 PM",note:"Minutes awaiting approval."},
    {d:"2026-10-24",t:"Fall Fish Fry",k:"fund",time:"5:00 PM",goal:2500,raised:2740,rsvp:180,note:"Goal met. Thank you, Millbrook!"}
  ];
  const parse=s=>{const[y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
  const fmt=(dt,o)=>dt.toLocaleDateString("en-US",o);

  /* ---------- members & officer seats ---------- */
  let nextMember=1;
  const DUES_YEAR=new Date().getFullYear();
  const OG=window.LodgeOrg;
  const MASONIC=OG?OG.MASONIC:[["Blue Lodge",["Entered Apprentice","Fellowcraft","Master Mason"]],["Other",["Not recorded"]]];
  const raiseM=m=>OG?OG.raise(m):(m.mdeg=m.mdeg||m.deg,m);
  const M=(name,deg,pm,dues,mdeg)=>raiseM({id:nextMember++,name,deg:deg||ORGX.office,mdeg:mdeg||"",pm:!!pm,title:pm?(TITLES[1]||TITLES[0])[0]:TITLES[0][0],dues:dues||"Paid 2026",active:true});
  /* the Masonic degree picker: Blue Lodge, Scottish Rite, York Rite and Other, keeping any value saved before the list changed */
  const masonicSelect=(attr,cur,label,id)=>{const all=MASONIC.flatMap(g=>g[1]);
    return `<select ${attr}${id?` id="${id}"`:""} aria-label="${esc(label)}">${MASONIC.map(([g,list])=>`<optgroup label="${esc(g)}">${list.map(d=>`<option${d===cur?" selected":""}>${esc(d)}</option>`).join("")}</optgroup>`).join("")}${cur&&!all.includes(cur)?`<option selected>${esc(cur)}</option>`:""}</select>`};
  /* a brother's title: B. (Brother), WB. (Worshipful Brother) or RWB. (Right Worshipful Brother); WB. and RWB. count as Past Masters */
  const TITLES=ORG?ORG.titles:[["B.","Brother"],["WB.","Worshipful Brother"],["RWB.","Right Worshipful Brother"]];
  const DEGREES=ORG?ORG.degrees:["Master Mason","Fellowcraft","Entered Apprentice"];
  /* a name always reads "B. Justin Joslin, 32°": the honorific before the name and the Masonic degree after it, wherever a member
     is shown (roster, chairs, minutes, the website). Blue Lodge degrees and "Not recorded" add nothing after the name. */
  const DEG_AFTER={"14° Perfect Elu":"14°","18° Knight Rose Croix":"18°","30° Knight Kadosh":"30°","32° Master of the Royal Secret":"32°","32° KCCH":"32°, KCCH",
    "33° Inspector General Honorary":"33°","Mark Master":"MMM","Past Master (Virtual)":"RAM","Most Excellent Master":"RAM","Royal Arch Mason":"RAM",
    "Royal Master":"R&SM","Select Master":"R&SM","Super Excellent Master":"R&SM","Order of the Red Cross":"KT","Order of Malta":"KT","Knight Templar":"KT"};
  const named=m=>m?(m.title?m.title+" ":"")+m.name+(DEG_AFTER[m.mdeg]?", "+DEG_AFTER[m.mdeg]:""):"";
  const members=CFG.membersFull?CFG.membersFull.map(m=>({...m})):CFG.members?CFG.members.map(a=>M(...a)):[
    M("Daniel R. Ortega"),M("Marcus Hale"),M("Peter Lindqvist"),M("Walter Simms","",1),M("James Whitfield","",1),
    M("Andre Baptiste"),M("Kevin O'Rourke"),M("Samuel Carter"),M("Luis Ferreira"),M("Harold Benson","",1),
    M("Thomas Greene","",1),M("Robert Kline","",1,"Owes 2026"),M("George Patterson","",1),M("David Okafor"),
    M("Michael Tran","","", "Owes 2026"),M("Brian Walsh","Fellowcraft"),M("Thomas Reyes","Entered Apprentice")
  ];
  nextMember=Math.max(0,...members.map(m=>m.id))+1;
  members.forEach(m=>{if(!TITLES.some(t=>t[0]===m.title))m.title=m.pm?"WB.":"B.";m.pm=m.title!=="B."});
  members.forEach(m=>{if(!m.mdeg){m.mdeg="";raiseM(m);if(!m.mdeg)m.mdeg="Not recorded"}});
  const SEATS=ORG?ORG.seats:[
    {k:"WM",ab:"WM",t:"Worshipful Master"},{k:"SW",ab:"SW",t:"Senior Warden"},{k:"JW",ab:"JW",t:"Junior Warden"},
    {k:"TREAS",ab:"Treas.",t:"Treasurer"},{k:"SEC",ab:"Sec.",t:"Secretary"},{k:"SD",ab:"SD",t:"Senior Deacon"},
    {k:"JD",ab:"JD",t:"Junior Deacon"},{k:"STW1",ab:"Stwd",t:"Senior Steward"},{k:"STW2",ab:"Stwd",t:"Junior Steward"},
    {k:"TILER",ab:"Tiler",t:"Tiler"},{k:"CHAP",ab:"Chap.",t:"Chaplain"}
  ];
  /* positions this body doesn't use, removed on the Members page (seatsOff:{EDIT:true}): left out of the officer lists,
     the minutes and the website. Put back the same way. */
  const ALL_SEATS=SEATS.slice(),seatsOff=Object.assign({},CFG.seatsOff||{});
  const fixSeats=()=>{SEATS.length=0;ALL_SEATS.forEach(x=>{if(!seatsOff[x.k])SEATS.push(x)})};fixSeats();
  /* chairs are kept by key, so switching the organization type and back keeps each body's officers */
  const officers=CFG.officers||(ORGX.key==="blue"||ORGX.key==="pha"?{WM:1,SW:2,JW:3,TREAS:4,SEC:5,SD:6,JD:7,STW1:8,STW2:9,TILER:10,CHAP:11}:{});
  const member=id=>members.find(m=>m.id===+id);
  const fullName=id=>named(member(id));
  /* every chair can be filled from anyone on the roll, whatever the organization type or their degree */
  const eligible=()=>members.filter(m=>m.active).sort((a,b)=>a.name.split(" ").pop().localeCompare(b.name.split(" ").pop()));
  /* the Members page lays the chairs out in rows: the three principal officers, then the line officers, then the stewards and Tiler */
  const SEAT_ROWS=ORG?ORG.seatRows:[["WM","SW","JW"],["SEC","TREAS","SD","JD"],["STW1","STW2","TILER","CHAP"]];
  const SEAT_LABEL=ORG&&ORGX.key!=="blue"&&ORGX.key!=="pha"?ORG.seatLabel:{WM:"Worshipful Master",SW:"Sr. Warden",JW:"Jr. Warden",SEC:"Secretary",TREAS:"Treasurer",SD:"Sr. Deacon",JD:"Jr. Deacon",STW1:"Steward 1",STW2:"Steward 2",TILER:"Tiler",CHAP:"Chaplain"};
  /* chairs whose kind the body names (a club's Directors and Editor): "Membership" becomes "Membership Director", and a full
     title such as "Director of Ritual" is kept as typed. The title follows the chair onto meeting notes and the website. */
  const seatNames=Object.assign({},CFG.seatNames||{});
  const customTitle=x=>{const n=String(seatNames[x.k]||"").trim();if(!n)return x.base;return new RegExp("\\b"+x.base+"\\b","i").test(n)?n:n+" "+x.base};
  function applySeatNames(){SEATS.forEach(x=>{if(!x.custom)return;x.t=customTitle(x);x.ab=x.t;SEAT_LABEL[x.k]=x.t})}
  applySeatNames();
  function renderSeatDefaults(){
    $("#seat-defaults").innerHTML=SEAT_ROWS.map(r=>`<div class="seat-line">${r.map(k=>{const x=SEATS.find(s=>s.k===k);if(!x)return "";
      return `<div class="seat-row"><label for="sd-${k}" data-slabel="${k}">${esc(SEAT_LABEL[k]||x.t)}</label>${x.custom?`<input class="seat-kind" data-skind="${k}" value="${esc(seatNames[k]||"")}" placeholder="${esc(x.ph||"Type of "+x.base.toLowerCase())}" aria-label="What kind of ${esc(x.base.toLowerCase())}" maxlength="60">`:""}${seatSelect("data-sdef",x,officers[k]).replace("<select ",`<select id="sd-${k}" `)}${k!==SEATS[0].k&&k!=="SEC"&&!officers[k]?`<button type="button" class="link-btn seat-off" data-soff="${k}" title="Remove this position" aria-label="Remove the ${esc(SEAT_LABEL[k]||x.t)} position">×</button>`:""}</div>`}).join("")}</div>`).join("")
      +(Object.keys(seatsOff).some(k=>ALL_SEATS.some(x=>x.k===k))?`<p class="hint seat-offs">Removed: ${ALL_SEATS.filter(x=>seatsOff[x.k]).map(x=>`${esc(SEAT_LABEL[x.k]||x.t)} <button type="button" class="link-btn" data-son="${x.k}">put back</button>`).join(", ")}</p>`:"");
  }
  $("#seat-defaults").addEventListener("click",e=>{const b=e.target.closest("[data-soff],[data-son]");if(!b)return;
    if(b.dataset.soff)seatsOff[b.dataset.soff]=true;else delete seatsOff[b.dataset.son];
    fixSeats();renderSeatDefaults();renderSite();renderMinutes();refreshSeatsElsewhere();
    queueSave()});
  $("#seat-defaults").addEventListener("input",e=>{const k=e.target.dataset.skind;if(!k)return;
    seatNames[k]=e.target.value;applySeatNames();
    const l=document.querySelector(`[data-slabel="${k}"]`);if(l)l.textContent=SEAT_LABEL[k];
    const sel=document.getElementById("sd-"+k);if(sel)sel.setAttribute("aria-label",SEAT_LABEL[k]);
    renderSite();renderMinutes();refreshSeatsElsewhere()});
  /* the roster's "Officer seat" pill and the minutes form read the titles, so redraw them (keeping the box being typed in) */
  function refreshSeatsElsewhere(){const a=document.activeElement,k=a&&a.dataset&&a.dataset.skind,pos=a&&a.selectionStart;
    renderMembers();if(k){const b=document.querySelector(`[data-skind="${k}"]`);if(b){b.focus();try{b.setSelectionRange(pos,pos)}catch(e){}}}}
  function seatSelect(attr,seat,cur,cls){
    const opts=eligible();
    if(cur&&!opts.some(m=>m.id===+cur)&&member(cur))opts.unshift(member(cur));
    return `<select ${attr}="${seat.k}" class="${cls||""}" aria-label="${seat.t}"><option value="">${cls?"":"Vacant"}</option>${opts.map(m=>`<option value="${m.id}"${+cur===m.id?" selected":""}>${esc(named(m))}</option>`).join("")}</select>`;
  }
  function renderMembers(){
    const act=members.filter(m=>m.active);
    if(!act.length){$("#mem-count").textContent="No members yet";$("#mem-rows").innerHTML=`<tr><td colspan="7" class="hint">Add your first ${esc((ORG?ORG.member:"brother").toLowerCase())} below. Anyone on this list can be seated in a chair.</td></tr>`;renderSeatDefaults();return}
    const mm=act.filter(m=>OG?OG.isMM(m):m.deg==="Master Mason").length;
    $("#mem-count").textContent=`${act.length} members · ${mm} ${mm===1?"Master Mason":"Master Masons"}`;
    const seatOf=id=>SEATS.filter(x=>+officers[x.k]===id).map(x=>x.ab).join(", ");
    const contact=m=>[m.email,m.phone].filter(Boolean).map(esc).join(" · ");
    $("#mem-rows").innerHTML=act.map(m=>`<tr${+editing===m.id?' class="editing"':""}>
      <td class="nm">${m.no?`<span class="mem-no">No. ${esc(m.no)}</span>`:""}${esc(named(m))}${contact(m)?`<span class="mem-contact">${contact(m)}</span>`:""}</td>
      <td>${masonicSelect(`data-mmas="${m.id}"`,m.mdeg||"Not recorded","Masonic degree for "+m.name)}</td>
      <td><select data-mdeg="${m.id}" aria-label="${esc((ORG&&ORG.degLabel)||"Degree")} for ${esc(m.name)}">${(DEGREES.includes(m.deg)?DEGREES:DEGREES.concat(m.deg)).map(d=>`<option${d===m.deg?" selected":""}>${esc(d)}</option>`).join("")}</select></td>
      <td><select data-mtitle="${m.id}" aria-label="Title for ${esc(m.name)}">${TITLES.map(([v,l])=>`<option value="${v}" title="${l}"${v===m.title?" selected":""}>${v}</option>`).join("")}</select></td>
      <td>${seatOf(m.id)?`<span class="pill gold">${seatOf(m.id)}</span>`:'<span class="hint">None</span>'}</td>
      <td><select data-mdues="${m.id}" class="dues ${m.dues.startsWith("Paid")?"ok":m.dues.startsWith("Owes")?"warn":""}" aria-label="Dues for ${esc(m.name)}">${[...new Set([m.dues,"Paid "+DUES_YEAR,"Owes "+DUES_YEAR,"Not recorded"])].map(d=>`<option${d===m.dues?" selected":""}>${esc(d)}</option>`).join("")}</select></td>
      <td class="mem-acts"><button type="button" class="btn line sm" data-medit="${m.id}" aria-expanded="${+editing===m.id}">Edit</button> <button type="button" class="btn line sm" data-mrm="${m.id}">Remove</button></td></tr>${+editing===m.id?editRow(m):""}`).join("");
    renderSeatDefaults();
  }
  /* Edit opens the brother's details under his row: name, title, degree and how to reach him */
  let editing=null;
  const MFIELDS=[["name","Full name","text"],["no","Member no.","text"],["email","Email","email"],["phone","Phone","tel"],["addr","Mailing address","text"],["raised","Raised","date"],["notes","Notes","text"]];
  function editRow(m){
    return `<tr class="mem-edit"><td colspan="7"><form class="mem-edit-form" data-mid="${m.id}" autocomplete="off">
      ${MFIELDS.map(([k,l,t])=>`<div class="field${k==="addr"||k==="notes"?" wide":""}"><label for="me-${k}">${l}</label><input id="me-${k}" name="${k}" type="${t}" value="${esc(m[k]||"")}"${k==="name"?" required":""}></div>`).join("")}
      <div class="mem-edit-acts"><button class="btn sm" type="submit">Save</button><button class="btn line sm" type="button" data-mcancel>Cancel</button></div>
    </form></td></tr>`;
  }
  $("#mem-rows").addEventListener("submit",e=>{
    const f=e.target.closest(".mem-edit-form");if(!f)return;e.preventDefault();
    const m=member(f.dataset.mid),fd=new FormData(f);
    const name=String(fd.get("name")||"").trim();if(!name)return;
    const no=String(fd.get("no")||"").trim();
    if(noTaken(no,m.id)){const el=f.querySelector('[name="no"]');el.setCustomValidity("Member no. "+no+" is already on the roll.");el.reportValidity();el.addEventListener("input",()=>el.setCustomValidity(""),{once:true});return}
    for(const [k] of MFIELDS)m[k]=String(fd.get(k)||"").trim();
    m.name=name;editing=null;refreshPeople();queueSave();
  });
  $("#mem-rows").addEventListener("change",e=>{
    const t=e.target;if(t.closest(".mem-edit-form"))return;
    if(t.dataset.mdeg){const m=member(t.dataset.mdeg);m.deg=t.value;raiseM(m);refreshPeople()}
    if(t.dataset.mmas){const m=member(t.dataset.mmas);m.mdeg=t.value}
    if(t.dataset.mtitle){const m=member(t.dataset.mtitle);m.title=t.value;m.pm=m.title!=="B."}
    if(t.dataset.mdues)member(t.dataset.mdues).dues=t.value;
    refreshPeople();
  });
  $("#mem-rows").addEventListener("click",e=>{
    const ed=e.target.closest("[data-medit]");
    if(ed){editing=+editing===+ed.dataset.medit?null:+ed.dataset.medit;renderMembers();const n=$("#me-name");if(n&&editing)n.focus();return}
    if(e.target.closest("[data-mcancel]")){editing=null;renderMembers();return}
    const b=e.target.closest("[data-mrm]");if(!b)return;
    if(+editing===+b.dataset.mrm)editing=null;
    const m=member(b.dataset.mrm);m.active=false;for(const k in officers)if(+officers[k]===m.id)officers[k]="";
    refreshPeople();
  });
  $("#seat-defaults").addEventListener("change",e=>{const k=e.target.dataset.sdef;if(k){officers[k]=e.target.value;refreshPeople()}});
  /* the lodge's own member number for each brother (from its Grand Lodge roll), entered as he's added; Treasury lists dues by it */
  const noTaken=(no,id)=>no&&members.some(x=>x.active&&x.id!==id&&String(x.no||"").toLowerCase()===no.toLowerCase());
  $("#mem-form").addEventListener("submit",e=>{
    e.preventDefault();const n=$("#m-name").value.trim();if(!n)return;
    const noEl=$("#m-no"),no=noEl?noEl.value.trim():"";
    if(noTaken(no)){noEl.setCustomValidity("Member no. "+no+" is already on the roll.");noEl.reportValidity();return}
    if(noEl)noEl.setCustomValidity("");
    const nm=M(n,$("#m-deg").value,$("#m-title").value!==TITLES[0][0],"Paid 2026",$("#m-mas")&&$("#m-mas").value);nm.title=$("#m-title").value;if(no)nm.no=no;members.push(nm);
    $("#m-name").value="";if(noEl)noEl.value="";$("#m-title").value=TITLES[0][0];refreshPeople();(noEl||$("#m-name")).focus();
  });
  function refreshPeople(){renderMembers();renderSite();if(typeof renderMinutes==="function")renderMinutes()}

  /* ---------- website builder ---------- */
  let siteColor=CFG.color||"#1c3a75";
  const pics=Object.assign({hero:"",logo:"",gallery:[]},CFG.siteImages||{});
  let siteStoreOn=CFG.siteStore!==false;
  document.querySelectorAll(".swatch").forEach(b=>b.setAttribute("aria-pressed",b.dataset.c===siteColor));
  function renderSite(){
    const name=$("#f-name").value.trim()||"Your Lodge", num=$("#f-num").value.trim(), jur=$("#f-jur").value;
    const full=name+(num?" No. "+num:"");
    $("#pv-title").textContent=full+(jur?", "+jur:"");
    const town=[$("#f-city").value.trim(),$("#f-state").value].filter(Boolean).join(", ");
    $("#pv-sub").textContent=[town,ORGX.meetings+" "+$("#f-sched").value.trim()].filter(Boolean).join(" · ");
    $("#pv-url").textContent=(name==="Your Lodge"&&!num)?"yourlodge.lodgenet.org":(name.toLowerCase().replace(/lodge/g,"").replace(/[^a-z0-9]/g,"")+num)+".lodgenet.org";
    if(CLOUD&&(window.LODGE||{}).slug)$("#pv-url").textContent=location.host+"/site/"+window.LODGE.slug;
    $("#cb-name").textContent=full;
    $("#pv-officers").innerHTML=SEATS.slice(0,5).map(x=>{const m=member(officers[x.k]);
      return `<dt>${esc(x.t)}</dt><dd>${m?esc(named(m)):"Vacant"}</dd>`}).join("");
    $("#site-preview").style.setProperty("--site",siteColor);
    {const h=document.querySelector("#site-preview .site-hero");if(h){
      h.classList.toggle("has-img",!!pics.hero);h.style.backgroundImage=pics.hero?`linear-gradient(rgba(0,0,0,.45),rgba(0,0,0,.55)),url("${pics.hero}")`:"";
      const sc=h.querySelector(".sc");let lg=h.querySelector(".pv-logo");
      if(pics.logo){if(!lg){lg=document.createElement("img");lg.className="pv-logo";lg.alt="";h.prepend(lg)}lg.src=pics.logo}else if(lg)lg.remove();
      if(sc)sc.style.display=pics.logo?"none":""}}
    const up=events.filter(e=>parse(e.d)>=TODAY).sort((a,b)=>a.d<b.d?-1:1).slice(0,4);
    const email=$("#f-email").value.trim();
    $("#pv-email").textContent=email||"Add the lodge email on the left";
    const socials=[["Facebook","#f-fb","https://facebook.com/"],["Instagram","#f-ig","https://instagram.com/"],["X","#f-x","https://x.com/"],["YouTube","#f-yt","https://youtube.com/@"],["TikTok","#f-tt","https://tiktok.com/@"]]
      .filter(([,f])=>handle(f)).map(([n,f,base])=>`<a href="${esc(base+handle(f))}" target="_blank" rel="noopener">${n}</a>`).join("");
    $("#pv-social").innerHTML=socials||'<span style="color:#5a6276">No social accounts linked</span>';
    $("#pv-pay").innerHTML=PAY.some(payOn)?PAY.filter(payOn).map(p=>{const h=p.home&&p.home(payVal(p));
      return h?`<a class="paybtn ${p.k}" href="${esc(h)}" target="_blank" rel="noopener">${esc(payLabel(p))}</a>`:`<span class="paybtn ${p.k}" title="${esc(p.note(payVal(p),0).replace(/ (for )?\$0\.00:?/,""))}">${esc(payLabel(p))}</span>`}).join(""):'<span style="color:#5a6276">No payment options added yet</span>';
    renderPayTests();
    $("#checkout").innerHTML=payButtons("data-pay")+($("#o-name")?'<button type="button" class="paybtn cash" data-pay="cash">Cash or check</button>':"");
    if(selected&&selected.k==="fund")renderDetail();
    if(window.LodgeNetSite)window.LodgeNetSite.preview();
    $("#pv-events").innerHTML=up.map(e=>`<li><b>${fmt(parse(e.d),{month:"short",day:"numeric"})}</b> · ${esc(e.t)}</li>`).join("");
  }
  ["#f-name","#f-num","#f-jur","#f-gl","#f-city","#f-sched","#f-email","#f-fb","#f-ig","#f-x","#f-yt","#f-tt","#f-pp","#f-venmo","#f-cash","#f-zelle","#f-link","#f-link-label","#f-zeffy","#f-check"].filter(s=>$(s)).forEach(s=>$(s).addEventListener("input",()=>{renderSite();renderMinutes()}));
  $("#swatches").addEventListener("click",e=>{const b=e.target.closest(".swatch");if(!b)return;siteColor=b.dataset.c;document.querySelectorAll(".swatch").forEach(s=>s.setAttribute("aria-pressed",s===b));renderSite()});
  ["#f-state","#f-family"].forEach(id=>$(id).addEventListener("change",()=>{fillGrandLodge();renderSite();renderMinutes()}));
  ["#f-week","#f-day","#f-time"].forEach(id=>$(id).addEventListener("change",()=>{
    $("#f-sched").value=schedText();$("#sched-text").textContent=schedText();regenStated();renderCal();renderMinutes()}));
  let gmail=!!CFG.gmail;
  function renderGmail(){
    const st=$("#gmail-state");st.textContent=gmail?"Connected":"Not connected";st.className="pill"+(gmail?" ok":"");
    $("#gmail-btn").textContent=gmail?"Disconnect":"Connect Gmail";
    $("#gmail-hint").textContent=gmail?`Inquiries, RSVPs and store receipts now send from ${$("#f-email").value.trim()} (demo, no account was contacted).`:'Connect to send "Become a Mason" inquiries, RSVPs and store receipts from the lodge\'s own address.';
  }
  $("#gmail-btn").addEventListener("click",()=>{
    const v=$("#f-email").value.trim();
    if(!gmail&&!/^[^@\s]+@(gmail\.com|googlemail\.com|[^@\s]+\.[a-z]{2,})$/i.test(v)){$("#gmail-hint").textContent="Enter the lodge's full email address first, for example cedarhollow214@gmail.com.";return}
    gmail=!gmail;renderGmail();
  });
  $("#f-email").addEventListener("input",()=>{if(gmail)renderGmail()});
  /* ---------- pictures, About and the store switch (lodge.html's Website form) ----------
     Pictures are shrunk in the browser and kept in the lodge's data as JPEG data URLs, like product photos. */
  const GAL_MAX=16,PIC_SIZE={hero:[1400,.74],logo:[360,.86],gallery:[900,.72],block:[1100,.74]};
  function shrinkPic(src,kind){return new Promise((ok,no)=>{const img=new Image(),[max,q]=PIC_SIZE[kind];
    img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
      const x=c.getContext("2d");if(kind==="logo"){c.getContext("2d")}else{x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height)}
      x.drawImage(img,0,0,c.width,c.height);
      /* the logo keeps a transparent background where the browser can encode WebP; JPEG everywhere else */
      let out=kind==="logo"?c.toDataURL("image/webp",q):"";if(!/^data:image\/webp/.test(out))out=c.toDataURL(kind==="logo"?"image/png":"image/jpeg",q);
      if(kind==="logo"&&out.length>400000)out=c.toDataURL("image/jpeg",q);
      ok(out)};
    img.onerror=()=>no(new Error("not an image"));img.src=src})}
  const fileUrl=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
  /* the organization's logo (Justin, 2026-12-17): the one logo, pics.logo, is the website's logo and replaces the
     LodgeNet crest in the top left; Settings → Organization logo and the site builder both set it */
  const CREST_SRC="/assets/brand/lodgenet-crest.webp";
  function orgLogo(){
    const u=pics.logo||"";
    document.querySelectorAll("#side-logo,[data-org-logo]").forEach(im=>{im.src=u||CREST_SRC;im.classList.toggle("org",!!u)});
    const pv=$("#set-logo-prev");if(pv)pv.innerHTML=u?`<img src="${esc(u)}" alt="Your organization's logo">`:`<img src="${CREST_SRC}" alt="" class="crest">`;
    const up=$("#set-logo-up");if(up&&up.firstChild)up.firstChild.textContent=u?"Replace the logo":"Upload a logo";
    const rm=$("#set-logo-rm");if(rm)rm.hidden=!u;
    const ro=CLOUD&&!CLOUD.canEdit;if(up)up.classList.toggle("disabled",!!ro);const f=$("#set-logo-f");if(f)f.disabled=!!ro;
    const h=$("#set-logo-hint");if(h&&ro)h.textContent="Only the lodge's editors can change the logo.";
  }
  {const f=$("#set-logo-f");if(f)f.addEventListener("change",async()=>{const file=f.files[0];f.value="";if(!file)return;
    try{pics.logo=await shrinkPic(await fileUrl(file),"logo")}catch(err){return alert("That file isn't a picture LodgeNet can read.")}
    picsChanged();const S=window.LodgeNetSite;if(S&&S.refresh)S.refresh()});
   const rm=$("#set-logo-rm");if(rm)rm.addEventListener("click",()=>{pics.logo="";picsChanged();const S=window.LodgeNetSite;if(S&&S.refresh)S.refresh()})}
  function renderPics(){
    orgLogo();
    if(!$("#gal"))return;
    ["hero","logo"].forEach(k=>{const el=document.querySelector(`[data-prev="${k}"]`);el.style.backgroundImage=pics[k]?`url("${pics[k]}")`:"";el.classList.toggle("has",!!pics[k]);
      document.querySelector(`[data-unpic="${k}"]`).hidden=!pics[k]});
    $("#gal").innerHTML=pics.gallery.map((u,i)=>`<figure><img src="${esc(u)}" alt=""><button type="button" data-ungal="${i}" aria-label="Remove photo">×</button></figure>`).join("");
    $("#gal-count").textContent=pics.gallery.length?`${pics.gallery.length} of ${GAL_MAX}`:"";
    const so=$("#site-store-on");so.checked=siteStoreOn;
    const starter=(CLOUD?CFG.plan:plan)==="starter";so.disabled=starter;
    $("#site-store-hint").textContent=starter?"The store comes with a paid level.":"Items marked as showing on Merchandise appear with buttons to pay the lodge.";
  }
  function picsChanged(){renderPics();renderSite();queueSave()}
  async function addPics(kind,srcs){
    for(const src of srcs){
      if(kind==="gallery"&&pics.gallery.length>=GAL_MAX)break;
      const u=await shrinkPic(src,kind);
      if(kind==="gallery")pics.gallery.push(u);else pics[kind]=u;
    }
  }
  if($("#gal")){
    $("#site-form").addEventListener("change",async e=>{
      const k=e.target.dataset&&e.target.dataset.pic;
      if(k){const files=[...e.target.files];e.target.value="";
        try{await addPics(k,await Promise.all(files.map(fileUrl)))}catch(err){alert("That file isn't a picture LodgeNet can read.")}
        return picsChanged()}
      if(e.target.id==="site-store-on"){siteStoreOn=e.target.checked;renderSite()}
    });
    $("#site-form").addEventListener("click",e=>{
      const u=e.target.closest("[data-unpic]"),g=e.target.closest("[data-ungal]");
      if(u){pics[u.dataset.unpic]="";picsChanged()}
      if(g){pics.gallery.splice(+g.dataset.ungal,1);picsChanged()}
    });
    $("#f-about").addEventListener("input",()=>siteState());
  }

  /* ---------- build from the lodge's current website ----------
     api/site-import.js reads the site and has Claude pull out the lodge's details; this fills the form with them. */
  function seatKey(title){const t=String(title||"").toLowerCase().replace(/[^a-z ]/g,"");
    const x=SEATS.find(s=>s.t.toLowerCase()===t)||SEATS.find(s=>t&&(t.includes(s.t.toLowerCase())||s.t.toLowerCase().includes(t)));return x&&x.k}
  function cleanName(n){return String(n||"").replace(/^(m\.?\s*)?(r\.?\s*)?(w\.?\s*)?(b(ro(ther)?)?\.?)\s+/i,"").replace(/,?\s*P\.?M\.?$/i,"").trim()}
  function setVal(id,v,ev){const el=$(id);if(!el||v==null||v==="")return false;el.value=v;el.dispatchEvent(new Event(ev||"input",{bubbles:true}));return true}
  async function applyImport(d){
    const f=[],L=d.lodge||{};
    if(setVal("#f-name",L.name))f.push("name");setVal("#f-num",L.number);
    if(L.state&&STATES.some(x=>x[0]===L.state)){setVal("#f-state",L.state,"change")}
    setVal("#f-city",L.city);setVal("#f-gl",L.grand_lodge);setVal("#f-jur",L.jurisdiction);
    if(L.meeting_week||L.meeting_day||L.meeting_time){if(L.meeting_week)setVal("#f-week",String(L.meeting_week),"change");if(L.meeting_day)setVal("#f-day",L.meeting_day,"change");if(L.meeting_time)setVal("#f-time",L.meeting_time,"change");f.push("meeting schedule")}
    if(setVal("#f-email",L.email))f.push("email");
    let soc=0;[["#f-fb","facebook"],["#f-ig","instagram"],["#f-x","x"],["#f-yt","youtube"],["#f-tt","tiktok"]].forEach(([id,k])=>{if(setVal(id,L[k]))soc++});if(soc)f.push("social links");
    let pay=0;[["#f-pp","paypal"],["#f-venmo","venmo"],["#f-cash","cashapp"]].forEach(([id,k])=>{if(setVal(id,L[k]))pay++});if(L.donate_url&&/^https:\/\//.test(L.donate_url)&&setVal("#f-link",L.donate_url))pay++;if(pay)f.push("giving links");
    if(d.about&&setVal("#f-about",d.about))f.push("About text");
    let off=0,added=0;
    for(const o of d.officers||[]){const k=seatKey(o.seat),n=cleanName(o.name);if(!k||!n)continue;
      let m=members.find(x=>x.name.toLowerCase()===n.toLowerCase());
      if(!m){m=M(n,"Master Mason",/\bP\.?M\.?\b|W\.?B\.?|Worshipful/i.test(o.name),"Not recorded");if(/^(R\.?\s*)?W\.?\s*B/i.test(o.name))m.title=/^R/i.test(o.name)?"RWB.":"WB.";members.push(m);added++}
      officers[k]=m.id;off++}
    if(off)f.push(off+" officers"+(added?` (${added} added to the roster)`:""));
    let ev=0;for(const e of d.events||[]){if(!/^\d{4}-\d{2}-\d{2}$/.test(e.date||"")||!e.title)continue;
      if(events.some(x=>x.d===e.date&&x.t.toLowerCase()===e.title.toLowerCase()))continue;
      events.push({d:e.date,t:e.title,k:/fundrais|raffle|pancake|fish fry|bbq|auction|sale/i.test(e.title)?"fund":"lodge",time:e.time||"",note:e.note||""});ev++}
    if(ev)f.push(ev+" events");
    let pr=0;for(const x of d.products||[]){if(!x.name||products.some(p=>p.n.toLowerCase()===x.name.toLowerCase()))continue;
      products.push({id:"imp"+Date.now().toString(36)+pr,n:x.name,p:+x.price||0,margin:0,kind:"other",sizes:"",colors:""});pr++}
    if(pr)f.push(pr+" store items");
    const im=d.images||{};let np=0;
    try{if(im.logo){await addPics("logo",[im.logo]);np++}}catch(e){}
    try{if(im.banner){await addPics("hero",[im.banner]);np++}}catch(e){}
    for(const g of im.gallery||[]){try{const before=pics.gallery.length;await addPics("gallery",[g]);if(pics.gallery.length>before)np++}catch(e){}}
    if(np)f.push(np+" pictures");
    refreshPeople();renderCal();renderProducts();renderPics();renderSite();renderMinutes();
    /* the Website builder puts the banner, About text and photos onto the Home page */
    if(window.LodgeNetSite&&window.LodgeNetSite.fromImport)await window.LodgeNetSite.fromImport(d);
    queueSave();
    return f;
  }
  if($("#imp-btn"))$("#imp-btn").addEventListener("click",async()=>{
    const msg=$("#imp-msg"),btn=$("#imp-btn"),say=t=>{msg.hidden=false;msg.textContent=t};
    let url=$("#imp-url").value.trim();if(url&&!/^https?:\/\//i.test(url))url="https://"+url;
    if(!/^https?:\/\/[^\s/]+\.[^\s]+/i.test(url))return say("Enter the full address of the lodge's current website, like https://yourlodge.org.");
    if(!CLOUD)return say("Sign in to your lodge to build from a website. This demo can't read other sites.");
    if(!CLOUD.canEdit)return say(VIEW_ONLY);
    if(!(window.LodgeNetAuth&&window.LodgeNetAuth.ai))return say("Building from a website needs Claude switched on for LodgeNet (the same setting as AI minutes).");
    btn.disabled=true;btn.textContent="Reading the site…";say("Reading "+url+" and the pages it links to. This can take up to a minute.");
    try{
      const s=await window.LodgeNetAuth.session();
      const r=await fetch("/api/site-import",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+(s&&s.access_token)},
        body:JSON.stringify({lodge_id:CLOUD.lodgeId,url,seats:SEATS.map(x=>x.t),today:isoDay(new Date())})});
      const d=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(d.error||"Couldn't read that website.");
      const got=await applyImport(d);
      say(got.length?`Filled in from ${d.pages||1} page${d.pages===1?"":"s"}: ${got.join(", ")}. Look it over, then press Publish site.${d.notes?" Note: "+d.notes:""}`:"Claude read the site but didn't find lodge details to fill in."+(d.notes?" "+d.notes:""));
    }catch(e){say(e.message)}
    btn.disabled=false;btn.textContent="Build from this site";
  });

  /* ---------- publishing ----------
     Publish copies the public parts of the Website form (never the roster, dues, minutes or treasury) into the lodge's saved data as
     `published`. The public page /site/<slug> (lodge-site.html) reads only that copy, through published_site() in supabase/public-site.sql,
     which also checks the plan is paid, so editing the form changes nothing live until the next Publish. */
  let published=CFG.published||null;
  const SLUG=(window.LODGE||{}).slug||"";
  const liveUrl=()=>location.origin+"/site/"+encodeURIComponent(SLUG);
  const isoDay=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  function publicSite(){
    const name=fieldVal("#f-name")||"Your Lodge",num=fieldVal("#f-num"),now=isoDay(new Date());
    return {org:ORGX.key,unit:ORGX.unit,meetings:ORGX.meetings,ein:fieldVal("#f-ein"),name,number:ORGX.numbered?num:"",full:name+(ORGX.numbered&&num?" No. "+num:""),jur:fieldVal("#f-jur"),grandLodge:fieldVal("#f-gl"),
      city:fieldVal("#f-city"),state:fieldVal("#f-state"),schedule:fieldVal("#f-sched"),color:siteColor,email:fieldVal("#f-email"),
      officers:SEATS.map(x=>{const m=member(officers[x.k]);return m?{seat:x.t,name:named(m)}:null}).filter(Boolean),
      events:events.filter(e=>e.d>=now).sort((a,b)=>a.d<b.d?-1:1).slice(0,12).map(e=>({d:e.d,t:e.t,time:e.time||"",fund:e.k==="fund",...(e.k==="fund"&&e.fid?{fid:e.fid}:{})})),
      social:[["Facebook","#f-fb","https://facebook.com/"],["Instagram","#f-ig","https://instagram.com/"],["X","#f-x","https://x.com/"],["YouTube","#f-yt","https://youtube.com/@"],["TikTok","#f-tt","https://tiktok.com/@"]]
        .filter(([,f])=>handle(f)).map(([n,f,base])=>({name:n,url:base+handle(f)})),
      give:PAY.filter(payOn).map(p=>{const h=p.home&&p.home(payVal(p));return h?{k:p.k,label:payLabel(p),url:h}:{k:p.k,label:payLabel(p),note:payVal(p)}}),
      /* the public site shows Zeffy as an ordinary link button */
      pay:PAY.filter(payOn).map(p=>p.k==="zeffy"?{k:"link",label:payLabel(p),v:zeffyUrl(payVal(p))}:{k:p.k,label:payLabel(p),v:payVal(p)}),
      about:fieldVal("#f-about"),images:{hero:pics.hero,logo:pics.logo,gallery:pics.gallery.slice()},
      store:siteStoreOn&&(CLOUD?CFG.plan:plan)!=="starter"?products.filter(x=>!x.off).map(x=>({id:x.id,n:x.n,p:+x.p||0,img:x.img||"",tag:x.tag||"",sizes:x.sizes||"",colors:x.colors||"",kind:x.kind||""})):[],
      /* the builder's pages and theme, fundraisers, store and QR codes, from assets/site-builder.js */
      ...(window.LodgeNetSite?window.LodgeNetSite.publicExtra():{})};
  }
  const sameSite=()=>!!published&&JSON.stringify(publicSite())===JSON.stringify(published.site);
  const LOCKED='<span class="pill">Not published</span> Publishing unlocks once the lodge\'s plan is paid for. <a href="/login?account">Subscribe from your account</a>';
  const liveLink=()=>`<a href="${esc(liveUrl())}" target="_blank" rel="noopener">View the live site</a>`;
  function siteState(){
    const st=$("#site-status"),un=$("#site-unpub");if(!st)return;
    if(un)un.hidden=!(CLOUD&&CLOUD.canEdit&&published);
    if(!CLOUD)return;
    if(!CLOUD.paid)return st.innerHTML=LOCKED;
    if(!published)return st.innerHTML=CLOUD.canEdit?'<span class="pill">Not published</span> Press Publish site to put this on the web.':'<span class="pill">Not published</span>';
    st.innerHTML=(sameSite()?'<span class="pill ok">Published</span> Live since '+esc(stamp(published.at)):'<span class="pill">Unpublished changes</span> Publish again to update the live site')+" · "+liveLink();
  }
  $("#site-form").addEventListener("submit",async e=>{
    e.preventDefault();const st=$("#site-status");
    if(!CLOUD)return st.innerHTML='<span class="pill ok">Published</span> Live at '+esc($("#pv-url").textContent)+" (demo)";
    if(!CLOUD.canEdit)return st.textContent=VIEW_ONLY;
    if(!CLOUD.paid)return st.innerHTML=LOCKED;
    const prev=published;published={at:new Date().toISOString(),site:publicSite()};{const m=window.LodgeNetSite&&window.LodgeNetSite.publicPrivate&&window.LodgeNetSite.publicPrivate();if(m)published.members=m}/* members-only pages sit beside site, never in it */
    st.textContent="Publishing…";clearTimeout(saveTimer);
    if(await save())siteState();
    else{published=prev;st.innerHTML='<span class="pill">Not published</span> Couldn\'t reach the lodge account. Check your connection and press Publish site again.'}
  });
  $("#site-unpub").addEventListener("click",async()=>{
    if(!CLOUD||!CLOUD.canEdit||!published)return;
    if(!confirm("Take the lodge's website off the web? You can publish it again any time."))return;
    const prev=published;published=null;clearTimeout(saveTimer);
    if(await save())siteState();else{published=prev;$("#site-status").textContent="Couldn't reach the lodge account, so the site is still live."}
  });

  /* ---------- store ---------- */
  const products=CFG.products||[
    {id:"tee",n:"Lodge No. 214 T-shirt",p:24,margin:9,kind:"tee",tag:"Best seller"},
    {id:"pin",n:"Square & Compasses lapel pin",p:12,margin:7,kind:"pin"},
    {id:"cap",n:"Embroidered lodge cap",p:22,margin:8,kind:"cap"},
    {id:"coin",n:"Centennial challenge coin",p:18,margin:10,kind:"coin",tag:"1926–2026"},
    {id:"mug",n:"\"Meet on the Level\" mug",p:16,margin:6,kind:"mug"},
    {id:"apron",n:"Pancake Breakfast apron",p:28,margin:11,kind:"apron",tag:"Fundraiser"}
  ];
  /* sizes and colors are typed as lists ("S, M, L, XL"); a product can ask the buyer for personalization (a name, a year) */
  products.forEach(p=>{p.sizes=p.sizes||(p.kind==="tee"?"S, M, L, XL, 2XL":"");p.colors=p.colors||""});
  const optList=s=>String(s||"").split(",").map(x=>x.trim()).filter(Boolean);
  let orders=(CFG.orders||[]).map(o=>({...o}));
  const cart=[];
  function drawProducts(){
    document.querySelectorAll(".product canvas").forEach(c=>paint(c,c.dataset.kind));
  }
  function paint(c,kind){
    const r=c.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
    if(!r.width)return;
    c.width=r.width*dpr;c.height=r.height*dpr;
    const x=c.getContext("2d");x.scale(dpr,dpr);
    const W=r.width,H=r.height,cs=getComputedStyle(document.documentElement);
    const navy=cs.getPropertyValue("--blue").trim(),gold=cs.getPropertyValue("--gold").trim(),bg=cs.getPropertyValue("--sunk").trim();
    x.fillStyle=bg;x.fillRect(0,0,W,H);
    const cx=W/2,cy=H/2,s=Math.min(W,H);
    x.fillStyle=navy;x.strokeStyle=gold;x.lineWidth=2;
    function sc(px,py,size){x.save();x.strokeStyle=gold;x.lineWidth=Math.max(1.5,size/12);x.lineCap="round";x.beginPath();
      x.moveTo(px-size*.45,py+size*.5);x.lineTo(px,py-size*.5);x.lineTo(px+size*.45,py+size*.5);
      x.moveTo(px-size*.6,py-size*.05);x.lineTo(px,py+size*.55);x.lineTo(px+size*.6,py-size*.05);x.stroke();x.restore()}
    if(kind==="tee"||kind==="hoodie"||kind==="polo"){x.beginPath();const w=s*.62,h=s*.6,t=cy-h/2;
      x.moveTo(cx-w*.2,t);x.lineTo(cx-w/2,t+h*.12);x.lineTo(cx-w*.62,t+h*.32);x.lineTo(cx-w*.38,t+h*.38);x.lineTo(cx-w*.36,t+h);x.lineTo(cx+w*.36,t+h);x.lineTo(cx+w*.38,t+h*.38);x.lineTo(cx+w*.62,t+h*.32);x.lineTo(cx+w/2,t+h*.12);x.lineTo(cx+w*.2,t);x.quadraticCurveTo(cx,t+h*.12,cx-w*.2,t);x.fill();sc(cx,cy+s*.03,s*.18)}
    else if(kind==="pin"){x.beginPath();x.arc(cx,cy,s*.24,0,7);x.fill();x.beginPath();x.arc(cx,cy,s*.24,0,7);x.stroke();sc(cx,cy,s*.24)}
    else if(kind==="cap"){x.beginPath();x.ellipse(cx,cy+s*.06,s*.3,s*.24,0,Math.PI,0);x.fill();x.beginPath();x.ellipse(cx+s*.22,cy+s*.07,s*.22,s*.05,0,0,7);x.fill();sc(cx-s*.02,cy-s*.04,s*.14)}
    else if(kind==="coin"){x.fillStyle=gold;x.beginPath();x.arc(cx,cy,s*.28,0,7);x.fill();x.fillStyle=navy;x.beginPath();x.arc(cx,cy,s*.22,0,7);x.fill();sc(cx,cy-s*.02,s*.2);x.fillStyle=gold;x.font=`600 ${s*.05}px ${cs.getPropertyValue("--mono")}`;x.textAlign="center";x.fillText(CFG.coinText||"100 YEARS",cx,cy+s*.17)}
    else if(kind==="mug"){x.fillRect(cx-s*.2,cy-s*.22,s*.34,s*.44);x.lineWidth=s*.04;x.strokeStyle=navy;x.beginPath();x.arc(cx+s*.16,cy,s*.1,-1.3,1.3);x.stroke();sc(cx-s*.03,cy,s*.16)}
    else if(kind==="sticker"){x.fillStyle=gold;x.beginPath();x.arc(cx,cy,s*.27,0,7);x.fill();x.fillStyle=navy;x.beginPath();x.arc(cx,cy,s*.23,0,7);x.fill();sc(cx,cy,s*.22)}
    else if(kind==="other"){sc(cx,cy,s*.3)}
    else if(kind==="apron"){x.beginPath();x.moveTo(cx-s*.22,cy-s*.12);x.lineTo(cx-s*.1,cy-s*.3);x.lineTo(cx+s*.1,cy-s*.3);x.lineTo(cx+s*.22,cy-s*.12);x.lineTo(cx+s*.24,cy+s*.3);x.lineTo(cx-s*.24,cy+s*.3);x.closePath();x.fill();sc(cx,cy+s*.04,s*.16)}
  }
  const sel=(attr,label,opts)=>opts.length?`<label class="opt"><span>${label}</span><select ${attr} aria-label="${label}">${opts.map(o=>`<option>${esc(o)}</option>`).join("")}</select></label>`:"";
  function renderProducts(){
    const shown=products.filter(p=>!p.off);
    $("#products").innerHTML=shown.length?shown.map(p=>`<div class="product" data-prod="${esc(p.id)}">${p.img?`<img class="pimg" src="${esc(p.img)}" alt="">`:`<canvas data-kind="${esc(p.kind)}" aria-hidden="true"></canvas>`}
    <div class="pbody">${p.tag?`<span class="pill gold" style="justify-self:start">${esc(p.tag)}</span>`:""}<h4>${esc(p.n)}</h4>
    <span class="hint num">${money(+p.margin||0)} to charity per item</span>
    ${sel("data-size","Size",optList(p.sizes))}${sel("data-color","Color",optList(p.colors))}
    ${p.pers?`<label class="opt"><span>${esc(p.pers)}</span><input data-pers maxlength="40"></label>`:""}
    <div class="meta"><span class="price num">${money(+p.p||0)}</span><button class="btn sm" type="button" data-add="${esc(p.id)}">Add</button></div></div></div>`).join("")
      :'<p class="hint">No products are showing in the store. Add or show some on the Products tab.</p>';
    drawProducts();
  }
  renderProducts();
  $("#products").addEventListener("click",e=>{const b=e.target.closest("[data-add]");if(!b)return;
    const card=b.closest("[data-prod]"),v=q=>{const el=card.querySelector(q);return el?el.value.trim():""};
    const line={id:b.dataset.add,size:v("[data-size]"),color:v("[data-color]"),pers:v("[data-pers]")};
    const same=cart.find(l=>l.id===line.id&&l.size===line.size&&l.color===line.color&&l.pers===line.pers);
    if(same)same.q++;else cart.push({...line,q:1});
    $("#c-msg").hidden=true;renderCart()});
  $("#cart-lines").addEventListener("click",e=>{const b=e.target.closest("[data-rm]");if(!b)return;const l=cart[+b.dataset.rm];if(--l.q<=0)cart.splice(+b.dataset.rm,1);renderCart()});
  const lineText=(l,p)=>`${l.q} × ${p.n}${[l.size,l.color].filter(Boolean).length?" ("+[l.size,l.color].filter(Boolean).join(", ")+")":""}${l.pers?` · "${l.pers}"`:""}`;
  function renderCart(){
    let sub=0,ch=0;
    const live=cart.filter(l=>products.some(x=>x.id===l.id));cart.length=0;cart.push(...live);
    $("#cart-lines").innerHTML=cart.length?cart.map((l,i)=>{const p=products.find(x=>x.id===l.id);sub+=(+p.p||0)*l.q;ch+=(+p.margin||0)*l.q;
      return `<div class="cart-line"><span>${esc(lineText(l,p))}</span><span class="num">${money((+p.p||0)*l.q)} <button class="btn line sm" style="padding:0 6px" data-rm="${i}" aria-label="Remove one ${esc(p.n)}">−</button></span></div>`}).join(""):
      '<p class="hint">Nothing ordered yet. Pick a size or color and press Add on any item.</p>';
    $("#c-sub").textContent=money(sub);$("#c-char").textContent=money(ch);
  }
  const shipSel=$("#o-get");if(shipSel)shipSel.addEventListener("change",()=>{$("#o-addr-f").hidden=shipSel.value!=="Ship to address"});
  $("#checkout").addEventListener("click",e=>{
    const b=e.target.closest("[data-pay]");if(!b||b.disabled)return;
    const m=$("#c-msg"),f=id=>{const el=$(id);return el?el.value.trim():""};
    const warn=t=>{m.hidden=false;m.className="notice";m.textContent=t};
    if(!cart.length)return warn("Add at least one item before placing the order.");
    if($("#o-name")&&!f("#o-name")){$("#o-name").focus();return warn("Enter the buyer's name.")}
    if(f("#o-get")==="Ship to address"&&!f("#o-addr")){$("#o-addr").focus();return warn("Enter the shipping address.")}
    const lines=cart.map(l=>{const p=products.find(x=>x.id===l.id);return {...l,n:p.n,p:+p.p||0,m:+p.margin||0}});
    const total=lines.reduce((t,l)=>t+l.p*l.q,0),toCharity=lines.reduce((t,l)=>t+l.m*l.q,0);
    const no=orders.reduce((n,o)=>Math.max(n,o.no||0),0)+1,label=b.textContent;
    const o={no,d:new Date().toISOString().slice(0,10),name:f("#o-name")||"Store customer",contact:f("#o-contact"),get:f("#o-get")||"Pick up at lodge",addr:f("#o-addr"),
      lines,total,toCharity,charity:$("#s-charity").value,pay:label,status:"New"};
    orders.unshift(o);
    m.hidden=false;m.className="toast";
    m.innerHTML=b.dataset.pay==="cash"
      ?`Order #${no} saved for ${esc(o.name)}: ${money(total)}, paid in cash or by check. Mark it paid on the Orders tab when the money is in.`
      :`Order #${no} saved for ${esc(o.name)}: ${money(total)}. How the buyer pays with ${esc(label)}:<br>${payHow(b.dataset.pay,total,"Lodge store order #"+no)}`;
    cart.length=0;renderCart();
    ["#o-name","#o-contact","#o-addr"].forEach(id=>{const el=$(id);if(el)el.value=""});
    if(window.LodgeNetDash&&LodgeNetDash.orderPlaced)LodgeNetDash.orderPlaced();
  });
  window.addEventListener("resize",()=>{if(!$("#p-store").hidden)drawProducts()});

  /* ---------- calendar ---------- */
  let view=new Date(2026,10,1);
  let selected=events.find(e=>e.k==="fund"&&parse(e.d)>=TODAY)||events.find(e=>parse(e.d)>=TODAY);
  /* Stated Communications on the calendar follow the schedule; notes on a matching date are kept */
  let nextStated=CFG.nextStated||"";
  function regenStated(){
    const MT=window.LodgeOrg?window.LodgeOrg.MEETINGS:["Stated Communication"];
    const keep={};events.filter(e=>MT.includes(e.t)).forEach(e=>keep[e.d]=e);
    events=events.filter(e=>!MT.includes(e.t));
    const n=+$("#f-week").value,day=$("#f-day").value,tm=time12($("#f-time").value)||"Time not set";
    const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    const gen=[];
    for(let k=-2;k<=8;k++){const base=new Date(TODAY.getFullYear(),TODAY.getMonth()+k,1);
      const d=iso(nthWeekday(base.getFullYear(),base.getMonth(),n,day)),old=keep[d];
      gen.push({d,t:ORGX.meeting,k:"lodge",time:tm,note:old?old.note:ORGX.key==="blue"||ORGX.key==="pha"?"Regular Communication on the third degree.":"Regular "+ORGX.meeting+"."});}
    events=events.concat(gen);
    nextStated=(gen.find(e=>parse(e.d)>=TODAY)||{}).d||nextStated;
    if(selected&&!events.includes(selected))selected=events.find(e=>e.d===selected.d)||gen.find(e=>parse(e.d)>=TODAY);
  }
  function renderCal(){
    $("#cal-title").textContent=fmt(view,{month:"long",year:"numeric"});
    const first=new Date(view.getFullYear(),view.getMonth(),1);
    const start=new Date(first);start.setDate(1-first.getDay());
    let h=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>`<div class="dow">${d}</div>`).join("");
    for(let i=0;i<42;i++){
      const d=new Date(start);d.setDate(start.getDate()+i);
      if(i>=35&&d.getMonth()!==view.getMonth())break;
      const key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
      const evs=events.filter(e=>e.d===key);
      const cls=["day",d.getMonth()!==view.getMonth()?"out":"",d.getTime()===TODAY.getTime()?"today":""].join(" ");
      h+=`<div class="${cls}"><span class="d">${d.getDate()}</span>${evs.map(e=>`<button type="button" class="ev ${e.k==="fund"?"fund":""}" data-i="${events.indexOf(e)}">${esc(e.t)}</button>`).join("")}</div>`;
    }
    $("#cal").innerHTML=h;
    renderDetail();renderSite();
  }
  function renderDetail(){
    const e=selected,el=$("#ev-detail");
    if(!e){el.innerHTML='<h4>Pick an event</h4><p class="hint">Select any event on the calendar to see details, RSVPs and fundraising progress.</p>';return}
    const date=fmt(parse(e.d),{weekday:"long",month:"long",day:"numeric"});
    let body=`<span class="pill ${e.k==="fund"?"gold":""}" style="justify-self:start">${e.k==="fund"?"Public fundraiser":"Lodge meeting"}</span>
      <h4>${esc(e.t)}</h4><div class="hint">${date} · ${esc(e.time||"")}</div><p style="font-size:14px">${esc(e.note||"")}</p>`;
    if(e.k==="fund"){
      const pct=Math.min(100,Math.round(e.raised/e.goal*100));
      body+=`<div style="display:grid;gap:6px"><div class="cart-line"><b class="num">${money(e.raised).replace(".00","")} raised</b><span class="hint num">of ${money(e.goal).replace(".00","")} · ${pct}%</span></div>
        <div class="bar"><i style="width:${pct}%"></i></div><span class="hint num">${e.rsvp} RSVPs</span></div>
        <div style="display:grid;gap:6px"><b style="font-size:13px">Donate $25 online</b><div class="paybtns" id="don-pay">${payButtons("data-don")}</div><div id="don-msg" class="hint" hidden></div></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn line sm" type="button" id="log-don">Log $100 cash donation</button><button class="btn line sm" type="button" id="log-rsvp">Add RSVP</button></div>`;
    }
    el.innerHTML=body;
    const d=$("#log-don"),r=$("#log-rsvp");
    if(d)d.onclick=()=>{e.raised+=100;renderDetail()};
    if(r)r.onclick=()=>{e.rsvp++;renderDetail()};
    const dp=$("#don-pay");
    if(dp)dp.onclick=ev=>{const b=ev.target.closest("[data-don]");if(!b||b.disabled)return;
      const how=payHow(b.dataset.don,25,e.t);e.raised+=25;renderDetail();
      const dm=$("#don-msg");dm.hidden=false;dm.innerHTML=`$25 recorded. ${esc(b.textContent)}:<br>${how}`};
  }
  $("#cal").addEventListener("click",ev=>{const b=ev.target.closest(".ev");if(!b)return;selected=events[+b.dataset.i];renderDetail()});
  $("#cal-prev").onclick=()=>{view=new Date(view.getFullYear(),view.getMonth()-1,1);renderCal()};
  $("#cal-next").onclick=()=>{view=new Date(view.getFullYear(),view.getMonth()+1,1);renderCal()};
  $("#e-kind").onchange=()=>{$("#e-goal").closest(".field").hidden=$("#e-kind").value!=="fund"};
  $("#ev-form").addEventListener("submit",ev=>{
    ev.preventDefault();
    const k=$("#e-kind").value,d=$("#e-date").value,t=$("#e-title").value.trim();if(!t||!d)return;
    const e={d,t,k,time:k==="fund"?"Time to be announced":"7:30 PM",note:k==="fund"?"New fundraiser added from the dashboard.":"New lodge meeting."};
    if(k==="fund"){e.goal=Math.max(50,+$("#e-goal").value||500);e.raised=0;e.rsvp=0}
    events.push(e);selected=e;view=new Date(parse(d).getFullYear(),parse(d).getMonth(),1);$("#e-title").value="";renderCal();
  });

  /* ---------- minutes: short form in, Stated Communication write-up out ----------
     Each section is a plugin: the fields the Secretary fills in, and how they read in the
     long form. Anything left blank is left out of the write-up and the PDF. */
  /* Scottish Rite Valleys and Clubs open on the 32nd degree; Valleys can pick the body's degree too */
  const SRITE=ORGX.key==="sr"||ORGX.key==="club";
  const DEG=ORGX.key==="sr"?["32nd","30th","18th","14th","4th"]:ORGX.key==="club"?["32nd"]:["third","second","first"];
  const FOR=["the degrees","affiliation","reinstatement"];
  const RESULT=["carried","failed","tabled","referred to committee"];
  const MS=[
    {id:"opening",title:"Opening",core:true,fields:[["time","Opened at","time"],["degree","On the","sel",DEG,"degree"]]},
    {id:"attend",title:"Attendance",core:true,fields:[["total","Brothers present","num"],["visitors","Visitors","num"],["pms","Past Masters","num"],
      ["vlist","Visiting brethren","list",[["name","Name"],["lodge","Lodge"]]]]},
    {id:"prev",title:"Previous minutes",core:true,fields:[["action","The minutes were","sel",["","read and approved","approved as corrected","approved as distributed","reading dispensed with"]],["notes","Notes","area"]]},
    /* a written summary of the whole meeting: Claude writes it from the recording (Fill in the minutes), the Secretary can edit
       it, and it reads at the head of the business in the write-up and the PDF. The Newsletter tab can use it too. */
    {id:"summary",title:"Summary of the meeting",fields:[["text","Summary","area"]]},
    {id:"corr",title:"Correspondence",fields:[["items","Letters read","list",[["from","From"],["about","About"]]],["notes","Notes","area"]]},
    {id:"pet",title:"Petitions",fields:[["items","Petitions received","list",[["name","Petitioner"],["for","For","sel",FOR],["committee","Investigating committee"]]]]},
    {id:"ballot",title:"Balloting",fields:[["items","Ballots taken","list",[["name","Candidate"],["for","For","sel",FOR],["result","Result","sel",["elected","rejected"]]]]]},
    {id:"treas",title:"Treasurer's Report",fields:[["gen","General Fund $","money"],["char","Charity Fund $","money"],["wo","Widows & Orphans Fund $","money"],
      ["action","The report was","sel",["","accepted as read","received and filed for audit"]],["notes","Notes","area"]]},
    {id:"bills",title:"Bills",def:false,fields:[["items","Bills presented","list",[["payee","Payee"],["amt","Amount $"]]],["action","The bills were","sel",["","approved and ordered paid","referred to the Finance Committee"]]]},
    {id:"old",title:"Old Business",fields:[["motions","Motions","motions"],["notes","Notes","area"]]},
    {id:"new",title:"New Business",fields:[["motions","Motions","motions"],["notes","Notes","area"]]},
    {id:"degree",title:"Degree Work",def:false,fields:[["deg","Degree","sel",["",...(ORGX.key==="blue"||ORGX.key==="pha"?["Entered Apprentice","Fellowcraft","Master Mason"]:(ORG?ORG.degrees.filter(d=>!/candidate|prospective/i.test(d)).reverse():[]))]],["cands","Candidates"],["by","Conferred by"]]},
    {id:"mw",title:"Masters & Wardens",fields:[["notes","Notes","area"]]},
    {id:"edu",title:"Masonic Education",fields:[["by","Presented by","member"],["topic","Topic"],["notes","Notes","area"]]},
    {id:"sick",title:"Sick & Distressed",fields:[["items","Brethren and families","list",[["name","Name"],["note","Note"]]]]},
    {id:"ann",title:"Announcements",def:false,fields:[["notes","Announcements","area"]]},
    {id:"close",title:"Proceeding to close",core:true,fields:[["sw","The SW","area"],["jw","The JW","area"],["wm","The WM","area"],
      ["go","Grand Lodge officer present","sel",["","District Deputy Grand Master","Grand Lodge Officer"]],["goName","Name"],["goNotes","Remarks","area"]]},
    {id:"closing",title:"Closing and collections",core:true,fields:[["time","Closed at","time"],["dinner","Dinner $","money"],["wo","W & O $","money"]]}
  ];
  let minuteSections=Object.assign({},CFG.minuteSections||{});
  const secOn=sec=>sec.core||(minuteSections[sec.id]!==undefined?minuteSections[sec.id]:sec.def!==false);

  /* older minutes stored the template's free-text blanks in m.f */
  function migrate(x){
    if(x.s)return x;
    const f=x.f||{},s={};
    const t24=v=>{const r=/(\d{1,2}):(\d{2})/.exec(v||"");if(!r)return "";let h=+r[1];if(h<12)h+=12;return `${String(h).padStart(2,"0")}:${r[2]}`};
    const put=(k,v)=>{if(v&&v!=="N/A")s[k]=v};
    put("opening.time",t24(f.opened));put("attend.total",f.total);put("attend.visitors",f.visitors);put("attend.pms",f.pms);
    put("prev.notes",f.prev);put("corr.notes",f.corr);put("treas.notes",f.treas);put("old.notes",f.old);put("new.notes",f.nb);
    put("mw.notes",f.mw);put("edu.notes",f.edu);put("close.sw",f.sw);put("close.jw",f.jw);put("close.wm",f.wm);put("close.goNotes",f.ddgm);
    put("closing.time",t24(f.closed));put("closing.dinner",f.dinner);put("closing.wo",f.wo);
    if(f.ballot&&f.ballot!=="N/A")s["new.notes"]=[s["new.notes"],"Balloting: "+f.ballot].filter(Boolean).join("\n");
    if(f.sick&&f.sick!=="N/A")s["sick.items"]=[{name:f.sick,note:""}];
    const {f:_,...rest}=x;return {...rest,s};
  }
  const minutes=(CFG.minutes?CFG.minutes.map(x=>({...x,seats:{...officers,...(x.seats||{})}})):[
    {id:1,date:"2026-10-13",status:"Awaiting approval",seats:{...officers,STW2:13},s:{
      "opening.time":"19:31","attend.total":"34","attend.visitors":"3","attend.pms":"6",
      "attend.vlist":[{name:"Bro. Carl Mendez",lodge:"Millbrook Lodge No. 88"},{name:"WB Ray Ellis",lodge:"Millbrook Lodge No. 88"}],
      "prev.action":"read and approved",
      "corr.items":[{from:"Millbrook Food Pantry",about:"thanks for the summer food drive"}],
      "pet.items":[{name:"Mr. Aaron Fields",for:"the degrees",committee:"Bros. Hale, Carter and Tran"}],
      "treas.gen":"18412.07","treas.char":"6955.40","treas.action":"accepted as read",
      "old.notes":"The Fall Fish Fry raised $2,740 against a $2,500 goal. The Worshipful Master thanked Bro. Hale and the kitchen crew.",
      "new.motions":[{text:"purchase 200 centennial coins for the lodge store at a cost of $1,150",by:"2",second:"8",result:"carried"}],
      "edu.by":"10","edu.topic":"the history of the lodge's 1926 charter",
      "sick.items":[{name:"Bro. Robert Kline",note:"recovering at home after surgery; cards welcome"}],
      "close.sw":"Thanked the brethren for the Fish Fry turnout.","close.jw":"Dinner next month will be roast turkey.","close.wm":"Reminded all of the Pancake Breakfast on November 14.",
      "closing.time":"20:52","closing.dinner":"212","closing.wo":"75"}},
    {id:2,date:"2026-09-08",status:"Approved",seats:{...officers,TILER:12},s:{
      "opening.time":"19:30","attend.total":"29","attend.visitors":"1","attend.pms":"5","prev.action":"read and approved",
      "treas.gen":"17960.44","treas.action":"accepted as read",
      "new.notes":"Fish Fry committee appointed: Bros. Hale, Lindqvist and Carter.\nBikes for Books: 12 bicycles pledged for spring.",
      "close.wm":"Thanked the brethren for a good summer.","closing.time":"20:40","closing.dinner":"180","closing.wo":"60"}}
  ]).map(migrate);
  let current=minutes[0],minView="short",nextMin=Math.max(0,...minutes.map(m=>m.id))+1,showSections=false;
  const lodgeParts=()=>{
    const raw=$("#f-name").value.trim()||"Your Lodge";
    /* "Murrells Inlet" + "Lodge No." + "368", or "Valley of Charleston" with nothing after it */
    const unitNo=ORGX.numbered?ORGX.unit+" No.":"";
    return {base:ORGX.numbered?raw.replace(new RegExp("\\s+"+ORGX.unit+"$","i"),""):raw,num:ORGX.numbered?$("#f-num").value.trim():"",unitNo,
      abbr:$("#f-jur").value.split(" ")[0],gl:$("#f-gl").value.trim()||(ORG?ORG.governing:"Grand Lodge")};
  };
  function statusPill(s){return `<span class="pill ${s==="Approved"?"ok":s==="Draft"?"":"warn"}">${s}</span>`}
  const longDate=d=>fmt(parse(d),{month:"long",day:"numeric",year:"numeric"});
  const timeLC=t=>time12(t).toLowerCase();
  const money2=v=>{const n=parseFloat(String(v).replace(/[$,]/g,""));return isNaN(n)?String(v):n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})};
  const bro=id=>named(member(id));
  const val=(m,k)=>{const v=m.s[k];return Array.isArray(v)?v.filter(r=>Object.values(r).some(x=>String(x||"").trim())):String(v||"").trim()};
  const list=(m,k)=>Array.isArray(m.s[k])?val(m,k):[];
  const listJoin=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];

  /* ---------- long form: a list of blocks both the preview and the PDF draw ----------
     p: {runs:[[text,style]], align, gap}; style "" | "b" | "u" | "bu" */
  function longForm(m){
    const B=[],L=lodgeParts(),P=(runs,o)=>B.push({t:"p",runs:typeof runs==="string"?[[runs,""]]:runs,...(o||{})});
    const H=(title,rest,o)=>P([[title,"bu"],[rest?": "+rest:":",""]],o);
    const deg=DEG.includes(val(m,"opening.degree"))?val(m,"opening.degree"):DEG[0];
    const proTem=k=>m.seats[k]&&officers[k]&&+m.seats[k]!==+officers[k];
    B.push({t:"lh",L});
    P(longDate(m.date),{gap:24});
    P(`At a ${ORGX.meeting} of ${L.base}${L.unitNo?" "+L.unitNo+" "+L.num:""}${L.abbr?", "+L.abbr:""}, the following ${ORGX.members.toLowerCase()} filled the chairs:`);
    /* Blue Lodges keep the traditional two columns; other bodies pair their chairs in order */
    const pairs=ORGX.key==="blue"||ORGX.key==="pha"?[["WM","SD"],["SW","JD"],["JW","STW1"],["TREAS","STW2"],["SEC","TILER"],[null,"CHAP"]]
      :(()=>{const k=SEATS.map(x=>x.k),h=Math.ceil(k.length/2);return k.slice(0,h).map((a,i)=>[a,k[h+i]||null])})();
    const rows=pairs
      .map(r=>r.map(k=>k&&m.seats[k]?{name:fullName(m.seats[k])+(proTem(k)?" (pro tem)":""),ab:SEATS.find(x=>x.k===k).ab}:null))
      .filter(r=>r[0]||r[1]);
    if(rows.length)B.push({t:"seats",rows});
    const head0=SEATS[0].k,wm=member(m.seats[head0]),t=val(m,"opening.time");
    if(BLUE)P(`The Worshipful Master${wm?`, ${named(wm)}${proTem("WM")?" (pro tem)":""},`:""} opened the Lodge${t?` at ${timeLC(t)}`:""} in due form on the ${deg} degree of Masonry.`,{align:"justify"});
    else P(`The ${SEATS[0].t.replace(/,.*$/,"")}${wm?`, ${named(wm)}${proTem(head0)?" (pro tem)":""},`:""} opened the ${ORGX.meeting}${t?` at ${timeLC(t)}`:""}${SRITE?` on the ${deg} degree`:""}.`,{align:"justify"});
    const tot=val(m,"attend.total"),vis=val(m,"attend.visitors"),pms=val(m,"attend.pms"),vl=list(m,"attend.vlist");
    if(tot||vis||pms||vl.length){
      let s=vis||pms||vl.length?"The Worshipful Master welcomed visiting brothers and the Past Masters visiting and of the Lodge.":"";
      const inc=[vis&&`${vis} visitor${vis==="1"?"":"s"}`,pms&&`${pms} Past Master${pms==="1"?"":"s"}`].filter(Boolean);
      if(tot)s+=`${s?" ":""}There were ${tot} brothers present${inc.length?", including "+listJoin(inc):""}.`;
      else if(inc.length)s+=`${s?" ":""}Present were ${listJoin(inc)}.`;
      if(vl.length)s+=" Visiting brethren: "+vl.map(r=>[r.name,r.lodge&&`of ${r.lodge}`].filter(Boolean).join(" ")).join("; ")+".";
      P(s,{align:"justify"});
    }
    const pa=val(m,"prev.action"),pn=val(m,"prev.notes");
    if(pa||pn){const earlier=minutes.filter(x=>x.date<m.date).sort((a,b)=>a.date<b.date?1:-1)[0];
      P(pa?`The minutes of the previous ${ORGX.meeting}${earlier?` of ${longDate(earlier.date)}`:""} were ${pa}.${pn?" "+pn:""}`:`The minutes of the previous communication – ${pn}`,{align:"justify"})}
    const on=id=>secOn(MS.find(x=>x.id===id));
    if(on("summary")){const n=val(m,"summary.text");if(n)H("Summary of the Meeting",n,{align:"justify"})}
    if(on("corr")){const it=list(m,"corr.items"),n=val(m,"corr.notes");
      if(it.length||n)P("Correspondence was read – "+[it.map(r=>[r.from&&`from ${r.from}`,r.about&&`regarding ${r.about}`].filter(Boolean).join(" ")).join("; ")+(it.length?".":""),n].filter(Boolean).join(" "),{align:"justify"})}
    if(on("pet")){const it=list(m,"pet.items");
      if(it.length)H("Petitions",it.map(r=>`A petition for ${r.for||"the degrees"} was received from ${r.name||"a petitioner"}${r.committee?` and referred to an investigating committee of ${r.committee}`:""}.`).join(" "))}
    if(on("ballot")){const it=list(m,"ballot.items");
      if(it.length)H("Balloting",it.map(r=>`A ballot was taken on the petition of ${r.name||"the candidate"} for ${r.for||"the degrees"}, and he was declared ${r.result||"elected"}.`).join(" "))}
    if(on("treas")){const funds=[["gen","General Fund"],["char","Charity Fund"],["wo","Widows & Orphans Fund"]].filter(([k])=>val(m,"treas."+k)).map(([k,n])=>`${n} $${money2(val(m,"treas."+k))}`);
      const a=val(m,"treas.action"),n=val(m,"treas.notes");
      if(funds.length||a||n)H("The Treasurer’s Report",[funds.length&&funds.join("; ")+".",a&&`The report was ${a}.`,n].filter(Boolean).join(" "))}
    if(on("bills")){const it=list(m,"bills.items"),a=val(m,"bills.action");
      if(it.length||a)H("Bills",[it.map(r=>`${r.payee||"____"}${r.amt?` $${money2(r.amt)}`:""}`).join("; ")+(it.length?".":""),a&&`The bills were ${a}.`].filter(Boolean).join(" "))}
    const business=(id,title)=>{if(!on(id))return;const mo=Array.isArray(m.s[id+".motions"])?val(m,id+".motions"):[],n=val(m,id+".notes");if(!mo.length&&!n)return;
      const sent=mo.map(r=>{const by=bro(r.by),se=bro(r.second);
        return `${by?`Motion by ${by}`:"A motion was made"}${se?`, seconded by ${se},`:""} to ${r.text||"____"}. Motion ${r.result||"carried"}.`});
      H(title,[...sent,n].filter(Boolean).join(" "))};
    business("old","Old Business");business("new","New Business");
    if(on("degree")){const d=val(m,"degree.deg"),c=val(m,"degree.cands"),by=val(m,"degree.by");
      if(d||c)H("Degree Work",`The ${d||"____"} degree was conferred upon ${c||"____"}${by?`, ${by} presiding`:""}.`)}
    if(on("mw")){const n=val(m,"mw.notes");if(n)P(`Masters & Wardens – ${n}`,{gap:18})}
    if(on("edu")){const by=bro(val(m,"edu.by")),tp=val(m,"edu.topic"),n=val(m,"edu.notes");
      if(by||tp||n)H("Masonic Education",[(by||tp)&&`${by||"A brother"} presented ${tp?`on ${tp}`:"Masonic Education"}.`,n].filter(Boolean).join(" "))}
    if(on("sick")){const it=list(m,"sick.items");if(it.length)H("Sick & Distressed",it.map(r=>[r.name,r.note].filter(Boolean).join(", ")).join("; ")+".")}
    if(on("ann")){const n=val(m,"ann.notes");if(n)H("Announcements",n)}
    const cl=[["sw","The SW"],["jw","The JW"],["wm","The WM"]].filter(([k])=>val(m,"close."+k));
    const go=val(m,"close.go"),gn=val(m,"close.goName"),gr=val(m,"close.goNotes");
    if(cl.length||go||gn||gr){
      P("Proceeding to close:",{gap:18});
      cl.forEach(([k,lab])=>P(`${lab} – ${val(m,"close."+k)}`,{gap:10,align:"justify"}));
      if(go||gn||gr)P(`${go||"Grand Lodge Officer"}${gn?`, ${gn}`:""}${gr?` – ${gr}`:""}`,{gap:10,align:"justify"});
    }
    const ct=val(m,"closing.time");
    P(BLUE?`There being no further business, the Lodge was closed in due form${ct?` at ${timeLC(ct)}`:""} on the ${deg} degree of Masonry.`
      :`There being no further business, the ${ORGX.meeting} was closed${ct?` at ${timeLC(ct)}`:""}${SRITE?` on the ${deg} degree`:""}.`,{gap:18,align:"justify"});
    const coll=[["dinner","Dinner"],["wo","W & O"]].filter(([k])=>val(m,"closing."+k)).map(([k,n])=>`${n}: $${money2(val(m,"closing."+k))}`);
    B.push({t:"sig",sec:fullName(m.seats.SEC),wm:named(wm),coll,approved:m.status==="Approved"});
    return B;
  }

  /* preview of the long form on screen */
  function longHTML(m){
    const runHTML=r=>r.map(([t,st])=>st?`<span class="${st.includes("b")?"b ":""}${st.includes("u")?"u":""}">${esc(t)}</span>`:esc(t)).join("").replace(/\n/g,"<br>");
    return longForm(m).map(b=>{
      if(b.t==="lh")return `<div class="lh"><div class="lh-name">${esc(b.L.base)}${b.L.unitNo?` <span class="scap">${esc(b.L.unitNo)}</span> ${esc(b.L.num)}`:""}</div><div class="lh-rule" aria-hidden="true"><i></i>★<i></i></div><div class="lh-gl">${esc(b.L.gl)}</div></div>`;
      if(b.t==="seats")return `<table class="seats"><tbody>${b.rows.map(r=>`<tr>${r.map(c=>c?`<td>${esc(c.name)}</td><td class="ab">${c.ab}</td>`:"<td></td><td></td>").join("")}</tr>`).join("")}</tbody></table>`;
      if(b.t==="sig")return `<div class="sig2"><div class="attest">${b.wm?`<p>Attest:</p><p class="line"></p><p>${esc(b.wm)}, Worshipful Master</p>`:""}</div>
        <div class="right"><p>Fraternally Submitted,</p><p class="line"></p><p>${b.sec?esc(b.sec)+", ":""}Secretary</p>${b.coll.map(c=>`<p>${esc(c)}</p>`).join("")}</div></div>`;
      return `<p class="${b.align==="justify"?"just":""}" style="${b.gap?`margin-top:${b.gap}px`:""}">${runHTML(b.runs)}</p>`;
    }).join("");
  }

  /* ---------- PDF: the same blocks, laid out on US Letter in Times ---------- */
  function loadPdfLib(){
    if(window.jspdf)return Promise.resolve();
    return new Promise((ok,fail)=>{const s=document.createElement("script");s.src="/assets/vendor/jspdf.umd.min.js";s.onload=ok;s.onerror=()=>fail(new Error("PDF library did not load"));document.head.appendChild(s)});
  }
  function buildPdf(m){
    const doc=new window.jspdf.jsPDF({unit:"pt",format:"letter"});
    const PW=612,PH=792,ML=72,MR=72,MT=72,MB=72,W=PW-ML-MR;let y=MT;
    const font=(st,size)=>{doc.setFont("times",st&&st.includes("b")?"bold":"normal");doc.setFontSize(size)};
    const room=h=>{if(y+h>PH-MB){doc.addPage();y=MT}};
    /* small caps: capitals at full size, the rest as smaller capitals */
    const scSegs=(text,big,small)=>{const out=[];for(const ch of text){const up=ch.toUpperCase();const isCap=ch===up&&/[A-Z0-9&.]/.test(ch);out.push([isCap?ch:up,isCap?big:small])}return out};
    const segWidth=segs=>segs.reduce((w,[c,sz])=>{font("",sz);return w+doc.getTextWidth(c)},0);
    const drawSegs=(segs,x,base)=>{for(const [c,sz] of segs){font("",sz);doc.text(c,x,base);x+=doc.getTextWidth(c)}};
    const blocks=longForm(m);
    for(const b of blocks){
      if(b.t==="lh"){
        const head=b.L.unitNo?[...[...(b.L.base+" ")].map(c=>[c,26]),...scSegs(b.L.unitNo,26,20),...[...(" "+b.L.num)].map(c=>[c,26])]:[...b.L.base].map(c=>[c,26]);
        let w=segWidth(head);drawSegs(head,(PW-w)/2,y+20);y+=34;
        const cx=PW/2;doc.setLineWidth(1);doc.line(cx-170,y,cx-14,y);doc.line(cx+14,y,cx+170,y);
        const R=7,r=2.9,pts=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rad=i%2?r:R;pts.push([cx+rad*Math.cos(a),y-1+rad*Math.sin(a)])}
        doc.setFillColor(0,0,0);doc.lines(pts.slice(1).map((p,i)=>[p[0]-pts[i][0],p[1]-pts[i][1]]),pts[0][0],pts[0][1],[1,1],"F",true);
        y+=20;const gl=scSegs(b.L.gl,14,11);w=segWidth(gl);drawSegs(gl,(PW-w)/2,y);y+=30;continue;
      }
      if(b.t==="seats"){
        const cw=[192,44,188,44],rh=17;room(rh*b.rows.length+10);doc.setLineWidth(.6);
        for(const r of b.rows){let x=ML;
          [r[0]&&r[0].name,r[0]&&r[0].ab,r[1]&&r[1].name,r[1]&&r[1].ab].forEach((t,i)=>{doc.rect(x,y,cw[i],rh);if(t){font("",11.5);doc.text(String(t),x+4,y+12.5)}x+=cw[i]});
          y+=rh}
        y+=14;continue;
      }
      if(b.t==="sig"){
        room(120);y+=16;const right=PW-MR,colX=PW/2+20;font("",12);
        doc.text("Fraternally Submitted,",right,y,{align:"right"});
        if(b.wm)doc.text("Attest:",ML,y);
        y+=34;doc.setLineWidth(.6);doc.line(colX+40,y,right,y);if(b.wm)doc.line(ML,y,ML+200,y);y+=14;
        doc.text(`${b.sec?b.sec+", ":""}Secretary`,right,y,{align:"right"});if(b.wm)doc.text(`${b.wm}, Worshipful Master`,ML,y);
        y+=22;for(const c of b.coll){doc.text(c,right,y,{align:"right"});y+=15}
        continue;
      }
      /* paragraph: lay out word by word so bold and underlined headings sit inline */
      /* a run that doesn't start with a space (": " after a heading) sticks to the word before it */
      const words=[];b.runs.forEach(([t,st],ri)=>String(t).split(/(\n| )/).forEach((w,wi)=>{if(w===" "||w==="")return;words.push({w,st,glue:ri>0&&wi===0})}));
      const lh=15,size=12;y+=b.gap!==undefined?b.gap-6:4;
      let line=[],lw=0;font("",size);const sp=doc.getTextWidth(" ");
      const flush=last=>{room(lh);let x=ML;const gaps=line.filter((o,i)=>i&&!o.glue).length;
        const extra=b.align==="justify"&&!last&&gaps>0?(W-lw)/gaps:0;
        line.forEach((o,i)=>{font(o.st,size);doc.text(o.w,x,y+11);const ww=doc.getTextWidth(o.w);
          const next=line[i+1],gap=next&&next.glue?0:sp+extra;
          if(o.st.includes("u")){const ul=ww+(next&&next.st.includes("u")?gap:0);doc.setLineWidth(.6);doc.line(x,y+12.6,x+ul,y+12.6)}
          x+=ww+gap});
        y+=lh;line=[];lw=0};
      for(const o of words){
        if(o.w==="\n"){flush(true);continue}
        font(o.st,size);const ww=doc.getTextWidth(o.w);
        if(line.length&&lw+sp+ww>W)flush(false);
        lw+=(line.length&&!o.glue?sp:0)+ww;line.push(o);
      }
      if(line.length)flush(true);
    }
    const n=doc.getNumberOfPages();
    for(let i=1;i<=n;i++){doc.setPage(i);font("",9);doc.text(`Page ${i} of ${n}`,PW/2,PH-36,{align:"center"})}
    return doc;
  }
  async function downloadPdf(){
    const btn=$('[data-act="pdf"]');if(btn){btn.disabled=true;btn.textContent="Making PDF…"}
    try{await loadPdfLib();const L=lodgeParts();
      buildPdf(current).save(`${(L.base+" "+(L.unitNo?ORGX.unit+" "+L.num:"")).trim().replace(/[^A-Za-z0-9]+/g,"-")}-Minutes-${current.date}.pdf`);
    }catch(e){alert("The PDF couldn't be made: "+e.message)}
    finally{renderMinutes()}
  }

  /* ---------- short form ---------- */
  function memberOptions(cur){
    const opts=members.filter(x=>x.active).sort((a,b)=>a.name.split(" ").pop().localeCompare(b.name.split(" ").pop()));
    return `<option value=""></option>`+opts.map(x=>`<option value="${x.id}"${+cur===x.id?" selected":""}>${esc(named(x))}</option>`).join("");
  }
  function input(type,k,v,label,opts,attrs){
    const a=`aria-label="${esc(label)}" ${attrs||""}`;
    if(type==="sel")return `<select ${a}>${opts.map(o=>`<option value="${esc(o)}"${o===(v||"")||(!v&&o===opts[0])?" selected":""}>${esc(o||"Choose")}</option>`).join("")}</select>`;
    if(type==="member")return `<select ${a}>${memberOptions(v)}</select>`;
    if(type==="area")return `<textarea rows="2" ${a}>${esc(v||"")}</textarea>`;
    if(type==="time")return `<input type="time" value="${esc(v||"")}" ${a}>`;
    if(type==="num")return `<input type="number" min="0" inputmode="numeric" value="${esc(v||"")}" ${a}>`;
    if(type==="money")return `<input inputmode="decimal" value="${esc(v||"")}" placeholder="0.00" ${a}>`;
    return `<input value="${esc(v||"")}" ${a}>`;
  }
  function shortForm(m,locked){
    const dis=locked?"disabled":"";
    const seatRows=SEATS.map(x=>`<label class="sf-seat"><span>${esc(SEAT_LABEL[x.k]||x.t)}</span>${seatSelect("data-seat",x,m.seats[x.k]).replace("<select ",`<select ${dis} `)}</label>`).join("");
    let h=`<fieldset class="sf-sec"><legend>Meeting</legend><div class="sf-grid">
      <label class="sf-f"><span>Date of the ${esc(ORGX.meeting)}</span><input type="date" data-date value="${m.date}" ${dis}></label></div>
      <p class="hint" style="margin-top:10px">Officers in the chairs. Anyone filling in for the regular officer is marked "pro tem".</p>
      <div class="sf-seats">${seatRows}</div></fieldset>`;
    for(const sec of MS){
      if(!secOn(sec))continue;
      h+=`<fieldset class="sf-sec"><legend>${esc(sec.title)}</legend><div class="sf-grid">`;
      for(const [f,label,type,opts,suffix] of sec.fields){
        const k=`${sec.id}.${f}`,v=m.s[k];
        if(type==="list"||type==="motions"){
          const sub=type==="motions"?[["text","Motion to…"],["by","Moved by","member"],["second","Seconded by","member"],["result","Result","sel",RESULT]]:opts;
          const rows=Array.isArray(v)?v:[];
          h+=`<div class="sf-f sf-wide${aiKeys.has(k)?" ai":""}"><span>${esc(label)}</span><div class="sf-list">${rows.map((r,i)=>`<div class="sf-row">${sub.map(([sk,sl,st,so])=>`<label class="sf-cell"><span>${esc(sl)}</span>${input(st||"text",k,r[sk],sl,so,`data-list="${k}" data-row="${i}" data-sub="${sk}" ${dis}`)}</label>`).join("")}${locked?"":`<button type="button" class="btn line sm sf-del" data-del="${k}" data-row="${i}" aria-label="Remove">✕</button>`}</div>`).join("")}
            ${locked?"":`<button type="button" class="btn line sm" data-add="${k}">+ Add ${type==="motions"?"motion":esc(label.toLowerCase().replace(/s$/,""))}</button>`}</div></div>`;
          continue;
        }
        const ctl=input(type||"text",k,v,label,opts,`data-k="${k}" ${dis}`);
        h+=`<label class="sf-f${type==="area"?" sf-wide":""}${aiKeys.has(k)?" ai":""}"><span>${esc(label)}${suffix?` <em>${esc(suffix)}</em>`:""}</span>${!locked&&SR&&(!type||type==="area")?`<span class="mic-wrap">${ctl}${micBtn(label)}</span>`:ctl}</label>`;
      }
      h+=`</div></fieldset>`;
    }
    return h;
  }
  function sectionsPanel(){
    return `<div class="card sf-sections"><h4>Sections in your minutes</h4><p class="hint">Turn on the parts your lodge uses. Opening, attendance, previous minutes and closing are always included.</p>
      <div class="sf-toggles">${MS.filter(s=>!s.core).map(s=>`<label><input type="checkbox" data-sec="${s.id}"${secOn(s)?" checked":""}> ${esc(s.title)}</label>`).join("")}</div></div>`;
  }

  function renderMinutes(){
    if(!current){
      $("#min-list").innerHTML='<p class="hint">Nothing written up yet.</p>';
      $("#min-toolbar").innerHTML="";
      $("#min-doc").innerHTML='<p style="text-align:center;margin:2in 0">Click "'+esc($("#min-new").textContent)+'" to start the write-up for your next '+esc(ORGX.meeting)+'.</p>';
      return;
    }
    const m=current,locked=m.status==="Approved";
    if(locked)minView="long";
    $("#min-list").innerHTML=minutes.map(x=>`<button type="button" class="min-item" data-id="${x.id}" aria-current="${x===current}">
      <b>${esc(ORGX.key==="club"?"Meeting notes":ORGX.meeting)}</b><span>${longDate(x.date)}</span>${statusPill(x.status)}</button>`).join("");
    const seg=`<span class="seg" role="group" aria-label="View"><button type="button" data-view="short" aria-pressed="${minView==="short"}"${locked?" disabled":""}>Short form</button><button type="button" data-view="long" aria-pressed="${minView==="long"}">Full write-up</button></span>`;
    const acts=[`<button class="btn sm" type="button" data-act="pdf">Save as PDF</button>`];
    if(!locked){acts.unshift(`<button class="btn line sm" type="button" data-act="sections" aria-expanded="${showSections}">Sections</button>`);
      acts.unshift(`<button class="btn line sm" type="button" data-act="record" aria-expanded="${rec.open}">${rec.on?"● Recording":"Record meeting"}</button>`);
      if(m.status==="Draft")acts.push('<button class="btn line sm" type="button" data-act="submit">Send for approval</button>');
      acts.push('<button class="btn line sm" type="button" data-act="approve">Mark approved</button>')}
    $("#min-toolbar").innerHTML=`<span class="min-state">${statusPill(m.status)}${locked?' <span class="hint">Approved. Locked.</span>':""}</span>${seg}<span class="acts">${acts.join("")}</span>`;
    const wrap=$("#min-doc");
    stopDictation();
    if(minView==="short"){wrap.className="sf";wrap.innerHTML=(rec.open&&!locked?recPanel():"")+(showSections?sectionsPanel():"")+shortForm(m,locked)}
    else{wrap.className="paper";wrap.innerHTML=longHTML(m)}
  }
  $("#min-list").addEventListener("click",e=>{const b=e.target.closest(".min-item");if(!b)return;if(current!==minutes.find(m=>m.id==b.dataset.id)){stopRecording();aiKeys.clear()}current=minutes.find(m=>m.id==b.dataset.id);minView=current.status==="Approved"?"long":"short";renderMinutes()});
  $("#min-toolbar").addEventListener("click",e=>{
    const v=e.target.closest("[data-view]");if(v&&!v.disabled){minView=v.dataset.view;renderMinutes();return}
    const a=e.target.closest("[data-act]");if(!a)return;const act=a.dataset.act;
    if(act==="pdf"){downloadPdf();return}
    if(act==="sections"){showSections=!showSections;minView="short"}
    if(act==="record"){rec.open=!rec.open;minView="short"}
    if(act==="submit")current.status="Awaiting approval";
    if(act==="approve"){current.status="Approved";minView="long"}
    renderMinutes();
  });
  const doc$=$("#min-doc");
  doc$.addEventListener("input",e=>{const t=e.target;
    if(t.id==="rec-text"){rec.text=t.value;keepRec();return}
    const ai=t.closest(".ai");if(ai)ai.classList.remove("ai"),aiKeys.delete(t.dataset.k||t.dataset.list);
    if(t.dataset.k)current.s[t.dataset.k]=t.value;
    if(t.dataset.list){const rows=current.s[t.dataset.list];if(rows&&rows[+t.dataset.row])rows[+t.dataset.row][t.dataset.sub]=t.value}
  });
  doc$.addEventListener("change",e=>{const t=e.target;
    if(t.dataset.seat){current.seats[t.dataset.seat]=t.value}
    if(t.hasAttribute("data-date")&&t.value){current.date=t.value;renderMinutes()}
    if(t.dataset.sec){minuteSections[t.dataset.sec]=t.checked;renderMinutes()}
    if(t.dataset.k&&t.tagName==="SELECT")current.s[t.dataset.k]=t.value;
    if(t.dataset.list&&t.tagName==="SELECT"){const rows=current.s[t.dataset.list];if(rows&&rows[+t.dataset.row])rows[+t.dataset.row][t.dataset.sub]=t.value}
  });
  doc$.addEventListener("click",e=>{
    const mic=e.target.closest("[data-mic]");
    if(mic){e.preventDefault();const was=dict&&dict.btn===mic;stopDictation();if(!was){stopRecording();startDictation(mic)}return}
    const ra=e.target.closest("[data-rec]");
    if(ra){const a=ra.dataset.rec;
      if(a==="start")startRecording();
      if(a==="pause")stopRecording();
      if(a==="clear"&&(!rec.text||confirm("Clear the transcript?"))){stopRecording();rec.text="";keepRec();rec.notes="";rec.msg="";renderMinutes()}
      if(a==="fill")fillFromRecording();
      return}
    const add=e.target.closest("[data-add]"),del=e.target.closest("[data-del]");
    if(add){const k=add.dataset.add;(current.s[k]=Array.isArray(current.s[k])?current.s[k]:[]).push({});renderMinutes();
      const last=doc$.querySelector(`[data-add="${k}"]`).closest(".sf-list").querySelector(".sf-row:last-of-type [data-list]");if(last)last.focus()}
    if(del){current.s[del.dataset.del].splice(+del.dataset.row,1);renderMinutes()}
  });
  $("#min-new").addEventListener("click",()=>{
    const m={id:nextMin++,date:nextStated||"2026-11-10",status:"Draft",seats:{...officers},s:{"prev.action":"read and approved"}};
    minutes.unshift(m);current=m;minView="short";stopRecording();aiKeys.clear();renderMinutes();
  });

  /* ---------- speaking the minutes ----------
     Each text box has a microphone: the browser turns what the Secretary says into text (Chrome, Edge and Safari can).
     "Record meeting" does the same for the business portion of the meeting, building a transcript on the page,
     and Claude (api/minutes.js) fills in the short form from it. No audio is ever kept, and the transcript isn't saved:
     only the filled-in fields are, once the Secretary has checked them. Ritual is never recorded. */
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  const MIC='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12Z"/></svg>';
  const micBtn=label=>`<button type="button" class="mic" data-mic aria-pressed="false" aria-label="Speak to fill in ${esc(label)}" title="Speak to fill in">${MIC}</button>`;
  const aiKeys=new Set();
  /* the transcript is kept on this computer (never sent anywhere until Fill in the minutes) so a reload mid-meeting loses nothing */
  const REC_KEY="lodgenet-rec-"+((window.LODGENET_CLOUD||{}).lodgeId||"demo");
  const rec={open:false,on:false,text:(()=>{try{return localStorage.getItem(REC_KEY)||""}catch(e){return ""}})(),notes:"",msg:"",busy:false,sr:null};
  const keepRec=()=>{try{rec.text?localStorage.setItem(REC_KEY,rec.text):localStorage.removeItem(REC_KEY)}catch(e){}};
  let dict=null;
  const addWords=(prev,words,sep)=>prev&&!/\s$/.test(prev)?prev+sep+words:prev+words;
  function micError(ev){
    if(ev.error==="not-allowed"||ev.error==="service-not-allowed")alert("The browser blocked the microphone. Allow it for this site in the address bar, then try again.");
  }
  function startDictation(btn){
    const el=btn.parentElement.querySelector("input,textarea"),sr=new SR();
    sr.lang=navigator.language||"en-US";sr.continuous=true;sr.interimResults=false;
    sr.onresult=ev=>{for(let i=ev.resultIndex;i<ev.results.length;i++){const r=ev.results[i];if(!r.isFinal)continue;
      const w=r[0].transcript.trim();if(!w)continue;el.value=addWords(el.value,w," ");el.dispatchEvent(new Event("input",{bubbles:true}))}};
    sr.onerror=micError;
    sr.onend=()=>{if(dict&&dict.sr===sr)stopDictation()};
    try{sr.start()}catch(e){return}
    dict={sr,btn};btn.setAttribute("aria-pressed","true");el.focus();
  }
  function stopDictation(){if(!dict)return;const d=dict;dict=null;d.sr.onend=null;try{d.sr.stop()}catch(e){}d.btn.setAttribute("aria-pressed","false")}

  function recPanel(){
    const btn=!SR?"":rec.on?'<button class="btn line sm" type="button" data-rec="pause">Pause</button>'
      :`<button class="btn sm" type="button" data-rec="start">${rec.text?"Resume listening":"Start listening"}</button>`;
    return `<div class="card rec-panel">
      <div class="rec-head"><h4>Record the whole meeting</h4><span class="rec-state${rec.on?" on":""}" id="rec-state">${rec.on?"Listening":SR?"Paused":""}</span></div>
      <p class="rec-warn"><b>Pause for ritual.</b> Start listening when the meeting begins and leave it on until it ends, pausing for the opening and closing, degree work and anything said under obligation. LodgeNet never stores ritual. No audio is kept: only the words below, which stay on this computer until you clear them, so a long meeting isn't lost if the page reloads.</p>
      ${SR?"":'<p class="hint">This browser can\'t turn speech into text. Use Chrome, Edge or Safari, or paste or type your notes below.</p>'}
      <div class="rec-btns">${btn}${rec.text?'<button class="btn line sm" type="button" data-rec="clear">Clear</button>':""}</div>
      <p class="rec-how">${aiState()}</p>
      <textarea id="rec-text" rows="8" aria-label="Meeting transcript" placeholder="What's said appears here. You can also paste or type notes from the meeting.">${esc(rec.text)}</textarea>
      <p class="rec-live hint" id="rec-live" aria-live="polite"></p>
      <div class="rec-btns"><button class="btn gold sm" type="button" data-rec="fill"${rec.busy?" disabled":""}>${rec.busy?"Writing up the minutes…":"Fill in the minutes"}</button>
        <span class="hint" id="rec-msg">${esc(rec.msg)}</span></div>
      ${rec.notes?`<div class="rec-notes"><b>Claude's notes to check</b><p>${esc(rec.notes)}</p></div>`:""}
    </div>`;
  }
  /* says up front whether Claude can fill in the form here, so nobody records a whole meeting expecting it */
  function aiState(){
    const C=window.LODGENET_CLOUD,A=window.LodgeNetAuth||{};
    if(!C||!C.lodgeId)return "In a signed-in lodge account, Claude fills in the short form from this transcript. Here, use the microphones on each box.";
    if(!C.canEdit)return "Only the lodge's officers can have Claude fill in the minutes.";
    if(A.ai===false)return "<b>Claude fill-in isn't switched on for this site yet.</b> You can still record now and fill it in once it is.";
    return "<b>When the meeting ends, press Fill in the minutes.</b> Claude writes a summary of the whole meeting and fills in the empty boxes below, highlighted for you to check. The summary shows in the full write-up and the PDF.";
  }
  function startRecording(){
    if(!SR||rec.on)return;
    stopDictation();
    const sr=new SR();sr.lang=navigator.language||"en-US";sr.continuous=true;sr.interimResults=true;
    sr.onresult=ev=>{let interim="";
      for(let i=ev.resultIndex;i<ev.results.length;i++){const r=ev.results[i],w=r[0].transcript.trim();if(!w)continue;
        if(r.isFinal){rec.text=addWords(rec.text,w.charAt(0).toUpperCase()+w.slice(1)+(/[.?!]$/.test(w)?"":"."),"\n");keepRec()}else interim+=w+" "}
      const ta=$("#rec-text");if(ta&&ta.value!==rec.text){ta.value=rec.text;ta.scrollTop=ta.scrollHeight}
      const live=$("#rec-live");if(live)live.textContent=interim};
    sr.onerror=ev=>{if(ev.error==="not-allowed"||ev.error==="service-not-allowed"){micError(ev);stopRecording()}};
    /* browsers end a listening session after a pause in speech; carry on until the Secretary pauses */
    sr.onend=()=>{if(rec.on&&rec.sr===sr)try{sr.start()}catch(e){stopRecording()}};
    try{sr.start()}catch(e){return}
    rec.sr=sr;rec.on=true;rec.msg="";renderMinutes();
  }
  function stopRecording(){
    if(!rec.on)return;rec.on=false;const sr=rec.sr;rec.sr=null;
    if(sr){sr.onend=null;try{sr.stop()}catch(e){}}
    if($("#rec-text"))renderMinutes();
  }
  function memberByName(name){
    const n=String(name||"").toLowerCase().replace(/^(r\.?\s*w\.?|rwb\.?|w\.?\s*b\.?|wb\.?|w\.?|bro\.?|brother|b\.)\s*/g,"").replace(/^(bro\.?|brother)\s*/,"").trim();
    if(!n)return null;
    const act=members.filter(m=>m.active);
    const exact=act.find(m=>m.name.toLowerCase()===n);if(exact)return exact;
    const last=act.filter(m=>m.name.toLowerCase().split(" ").pop()===n.split(" ").pop());
    return last.length===1?last[0]:null;
  }
  const sameRow=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  async function fillFromRecording(){
    rec.text=($("#rec-text")||{value:rec.text}).value;
    const C=window.LODGENET_CLOUD;
    const say=m=>{rec.msg=m;renderMinutes()};
    if(rec.text.trim().length<40)return say("There isn't enough of the meeting here yet.");
    if(!C||!C.lodgeId)return say("Claude fills in the minutes once your lodge has a LodgeNet account. Here, fill the form in by hand or with the microphones.");
    if(!C.canEdit)return say("Only the lodge's officers can write up the minutes.");
    const session=window.LodgeNetAuth&&await window.LodgeNetAuth.session();
    if(!session)return say("Your sign-in has expired. Sign in again.");
    stopRecording();
    const types={},fields=[];
    for(const sec of MS){if(!secOn(sec))continue;
      for(const [f,label,type,opts] of sec.fields){const k=`${sec.id}.${f}`;types[k]=type||"text";
        fields.push([k,`${sec.title}: ${label}`,type||"text",type==="sel"||type==="list"?opts:null])}}
    rec.busy=true;rec.notes="";say("");
    try{
      const r=await fetch("/api/minutes",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},
        body:JSON.stringify({lodge_id:C.lodgeId,lodge:($("#lodge-title")||{}).textContent||"",date:current.date,transcript:rec.text,fields,
          roll:members.filter(m=>m.active).map(m=>m.name)})});
      const d=await r.json().catch(()=>({error:"Claude couldn't write up the minutes just now. Try again."}));
      if(!r.ok)throw new Error(d.error||"Claude couldn't write up the minutes just now.");
      let n=0;
      for(const [k,v] of Object.entries(d.values||{})){
        const type=types[k];if(!type)continue;
        if(type==="list"||type==="motions"){
          if(!Array.isArray(v)||!v.length)continue;
          const rows=current.s[k]=Array.isArray(current.s[k])?current.s[k]:[];
          for(const row of v){
            const x={...row};
            if(type==="motions")["by","second"].forEach(p=>{const m=memberByName(x[p]);x[p]=m?String(m.id):""});
            if(Object.values(x).some(Boolean)&&!rows.some(r=>sameRow(r,x))){rows.push(x);n++;aiKeys.add(k)}
          }
          continue;
        }
        /* the summary is rewritten from the whole recording each time, unless the Secretary has changed it by hand */
        if(k==="summary.text"&&v&&String(v).trim()&&(!String(current.s[k]||"").trim()||current.s[k]===current.sumAuto)){
          current.s[k]=current.sumAuto=String(v).trim();n++;aiKeys.add(k);continue}
        if(v==null||String(v).trim()===""||String(current.s[k]||"").trim())continue;
        let val=String(v).trim();
        if(type==="member"){const m=memberByName(val);if(!m)continue;val=String(m.id)}
        current.s[k]=val;n++;aiKeys.add(k);
      }
      rec.notes=d.notes||"";
      rec.msg=n?`Filled in ${n} ${n===1?"entry":"entries"}, highlighted below. Anything you'd already typed was kept. Check each one before sending the minutes for approval.`
        :"Claude didn't find anything new to add to the form.";
      queueSave();
    }catch(err){rec.msg=err.message}
    finally{rec.busy=false;renderMinutes()}
  }


  /* ---------- plan (new lodges from /start) ---------- */
  const PLANS={starter:{name:"Lodge Starter",price:"free"},lodge:{name:"Lodge Level",price:"paid monthly"},district:{name:"District Level",price:"paid monthly"}};
  let plan=CLOUD?CFG.plan:CFG.plan!==undefined?(new URLSearchParams(location.search).get("plan")||CFG.plan):"";
  if(plan&&!PLANS[plan])plan="lodge";
  if(plan){
    const P=PLANS[plan];
    const pl=$("#plan-line");if(pl)pl.innerHTML=`${P.name} · ${CLOUD?'<a href="/login?account">Plan &amp; billing</a>':'<a href="/pricing">Change plan</a>'}`;
    const eb=$("#plan-eyebrow");if(eb)eb.textContent=`Step 2 · Set up your lodge · ${P.name}`;
    if(plan==="starter"){
      $("#p-store .store-wrap").hidden=true;
      $("#p-store").insertAdjacentHTML("afterbegin",'<div class="card" style="max-width:560px"><h4>The store comes with a paid level</h4><p class="hint">Lodge Starter includes your website, calendar, members and minutes. Move to a paid level to sell shirts, pins and coins and take donations through PayPal, Venmo or Cash App.</p><a class="btn sm" href="'+(CLOUD?"/login?account":"/pricing")+'" style="justify-self:start">'+(CLOUD?"Upgrade this lodge":"See plans")+'</a></div>');
    }
  }

  /* ---------- saving ---------- */
  function snapshot(){
    const form={};document.querySelectorAll("#site-form input[id]:not([type=checkbox]),#site-form select[id],#site-form textarea[id],#pay-form input[id]").forEach(el=>{if(!el.closest("[data-nosnap]"))form[el.id]=el.value});
    return {app:"LodgeNet",version:1,page:STORE_KEY,savedAt:new Date().toISOString(),form,color:siteColor,
      org:ORGX.key,
      seatNames,seatsOff,
      membersFull:members,officers,events,minutes,minuteSections,gmail,nextStated,products,orders,published,siteImages:pics,siteStore:siteStoreOn,cardPay:cardOn,brand:window.LodgeNetBrand?window.LodgeNetBrand.get():(CFG.brand||null),...(plan?{plan}:{}),
      /* site-builder.js and site-qr.js own these; without them (the public demo) they pass through untouched */
      ...(window.LodgeNetSite?window.LodgeNetSite.snapshot():{siteLayout:CFG.siteLayout,siteQrs:CFG.siteQrs}),
      ...(window.LodgeNetDash?window.LodgeNetDash.snapshot():{})};
  }
  const stamp=d=>new Date(d).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
  function setState(t){const el=$("#save-state");if(el)el.textContent=t}
  let saveTimer=null;
  const VIEW_ONLY="View only. Your membership can read this lodge; officers make the changes, so edits here aren't saved.";
  async function save(){
    const snap=snapshot();
    if(CLOUD){
      if(!CLOUD.canEdit)return setState(VIEW_ONLY);
      setState("Saving to the lodge account…");
      try{const at=await CLOUD.save(snap);setState("Saved to the lodge account · "+stamp(at||snap.savedAt));return true}
      catch(e){setState("Couldn't save to the lodge account ("+e.message+"). Your changes are still on screen; keep editing to retry, or Export a copy.");return false}
    }
    if(DEMO)return setState("Demo · changes clear when you leave this page");
    try{localStorage.setItem(STORE_KEY,JSON.stringify(snap));setState("Saved in this browser · "+stamp(snap.savedAt))}
    catch(e){setState("Couldn't save in this browser. Use Export to keep a copy.")}
  }
  const queueSave=()=>{clearTimeout(saveTimer);saveTimer=setTimeout(save,400);siteState()};
  ["input","change"].forEach(t=>$(".console").addEventListener(t,queueSave));
  $(".console").addEventListener("click",e=>{if(e.target.closest("button"))queueSave()});
  if(DEMO)setState("Demo · try anything; changes clear when you leave this page");
  if(CLOUD)setState(!CLOUD.canEdit?VIEW_ONLY:CLOUD.data?"Saved to the lodge account · "+stamp(CLOUD.updatedAt):"Signed in as "+CLOUD.email+". Changes save to the lodge account automatically.");
  else setState(SAVED?"Saved in this browser · "+stamp(SAVED.savedAt):"Not saved yet. Changes save automatically.");
  $("#data-export").addEventListener("click",()=>{
    const snap=snapshot(),slug=STORE_KEY.split("/").pop()||"lodge";
    const url=URL.createObjectURL(new Blob([JSON.stringify(snap,null,2)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download=`${slug}-lodgenet-${snap.savedAt.slice(0,10)}.json`;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  if(DEMO)$("#data-import").hidden=true;
  $("#data-import").addEventListener("click",()=>$("#data-file").click());
  $("#data-file").addEventListener("change",async e=>{
    const f=e.target.files[0];if(!f)return;
    try{const d=JSON.parse(await f.text());
      if(d.app!=="LodgeNet"||!d.form||!Array.isArray(d.membersFull))throw new Error("not a LodgeNet export");
      if(CLOUD){if(!CLOUD.canEdit)return setState(VIEW_ONLY);await CLOUD.save(d)}
      else localStorage.setItem(STORE_KEY,JSON.stringify(d));
      location.reload();
    }catch(err){setState(err instanceof SyntaxError||err.message==="not a LodgeNet export"?"That file isn't a LodgeNet export, so nothing was changed.":"Couldn't save the import to the lodge account ("+err.message+").")}
    e.target.value="";
  });
  $("#data-reset").addEventListener("click",()=>{
    if(CLOUD){
      if(!CLOUD.canEdit)return setState(VIEW_ONLY);
      if(!confirm("Discard everything saved in the lodge account and go back to the starting data? This changes it for every brother who signs in."))return;
      clearTimeout(saveTimer);
      CLOUD.save(null).then(()=>{try{localStorage.removeItem(STORE_KEY)}catch(e){}location.reload()},e=>setState("Couldn't start over ("+e.message+")."));
      return;
    }
    if(!confirm("Discard everything saved in this browser for this lodge and start over?"))return;
    clearTimeout(saveTimer);try{localStorage.removeItem(STORE_KEY)}catch(e){}
    location.reload();
  });

  (function addMasonicField(){
    const d=document.getElementById("m-deg");if(!d||document.getElementById("m-mas"))return;
    const f=document.createElement("div");f.className="field";
    f.innerHTML=`<label for="m-mas">Masonic degree</label>${masonicSelect("",ORGX.key==="club"?"Not recorded":"Master Mason","Masonic degree","m-mas")}`;
    d.closest(".field").before(f);
    const th=document.querySelector("#mem-rows")&&document.querySelector("#mem-rows").closest("table").querySelector("thead th:nth-child(2)");
    if(th&&th.textContent.trim()==="Degree"){th.id="th-deg";const n=document.createElement("th");n.scope="col";n.textContent="Masonic degree";th.before(n)}
  })();
  /* words on the page that follow the organization type */
  (function orgLabels(){
    if(!ORG)return;
    const lab=(id,t)=>{const l=document.querySelector(`label[for="${id}"]`);if(l)l.textContent=t};
    /* "Club information", "Edit club information", the editor's "Club info" button */
    document.querySelectorAll("[data-unit-t]").forEach(el=>{const t=el.dataset.unitT,u=ORG.unit;el.textContent=/^Edit /.test(t)?t.replace(/^Edit /,"Edit "+u.toLowerCase()+" "):u+" "+t});
    {const h=document.querySelector("[data-unit-h]");if(h)h.textContent=`Name${ORG.numbered?", number":""}, ${ORG.governing}, city, ${ORG.meetings.toLowerCase()}, email and social media. They fill in the website, the Blue Book and your emails.`}
    {const rb=document.querySelector('.bld-rail [data-tab="settings"] span');if(rb)rb.textContent=ORG.unit+" info"}
    const fieldOf=id=>{const el=document.getElementById(id);return el&&el.closest(".field")};
    lab("f-name",ORG.unit+" name");lab("f-num",ORG.unit+" number");lab("f-gl",ORG.governing+" name");lab("f-jur",ORG.key==="club"?"Abbreviation":"Jurisdiction");
    const nm=document.getElementById("f-name");if(nm&&ORG.key!=="blue")nm.placeholder={pha:"e.g. King Solomon Lodge",sr:"e.g. Valley of Charleston",chapter:"e.g. Palmetto Chapter",council:"e.g. Palmetto Council",commandery:"e.g. Palmetto Commandery",yorkrite:"e.g. Charleston York Rite Bodies",club:"e.g. Grand Strand Scottish Rite Club"}[ORG.key]||"";
    const num=fieldOf("f-num");if(num)num.hidden=!ORG.numbered;
    /* only a Blue Lodge chooses between its state's Grand Lodge and Prince Hall; every other body knows which it is */
    const fam=fieldOf("f-family");if(fam)fam.hidden=ORG.key!=="blue";
    const glHint=document.querySelector(".auto-gl .hint");if(glHint)glHint.textContent=ORG.key==="club"?"The Valley that sponsors your club, if any.":"Filled in from the state. Edit them if your charter reads differently.";
    const lg=document.querySelector("fieldset.sched legend");if(lg)lg.textContent=ORG.meetings;
    const ein=fieldOf("f-ein");if(ein)ein.hidden=!ORG.nonprofit;
    const tm=document.getElementById("t-min");if(tm&&tm.textContent.trim()==="Stated Communications")tm.textContent=ORG.notes;
    const mt=document.getElementById("m-title");if(mt)mt.innerHTML=TITLES.map(([v,l])=>`<option value="${esc(v)}">${esc(v)} · ${esc(l)}</option>`).join("");
    const md=document.getElementById("m-deg");if(md)md.innerHTML=DEGREES.map(d=>`<option>${esc(d)}</option>`).join("");
    lab("m-deg",ORG.degLabel||"Degree");const rt=document.getElementById("roster-title");if(rt)rt.textContent=ORG.unit+" roster";const th=document.getElementById("th-deg");if(th)th.textContent=ORG.degLabel||"Degree";
    const place=document.getElementById("lodge-place");if(place)place.textContent=place.textContent.replace(/^Lodge dashboard/,ORG.unit+" dashboard");
  })();
  renderMembers();renderGmail();regenStated();renderPics();renderSite();siteState();
  renderCal();renderCart();renderMinutes();
  /* the signed-in dashboard (assets/dash.js) builds its other sections on the same lodge data and saves through queueSave */
  /* assets/connect.js tells us when the lodge's Stripe account can take cards (or no longer can) */
  /* Settings → LodgeNet plan: say what billing this lodge actually has. No charge (a plan code): nothing to set up. */
  (function(){const h=$("#set-stripe"),b=$("#set-stripe-go");if(!h||!b||!CLOUD)return;const u=ORGX.unit.toLowerCase();
    if(CLOUD.comped){h.textContent=`This ${u} is on the LodgeNet plan at no charge, so there's nothing to pay or set up.`;b.hidden=true}
    else if(["active","trialing","past_due"].includes(CLOUD.billingStatus)){h.textContent=`The ${u}'s LodgeNet plan is paid through Stripe. Change the card, see invoices or change the plan there.`;b.textContent="Manage billing in Stripe"}
    else{h.textContent=`Subscribe to a LodgeNet plan through Stripe to publish the website and use the paid features.`;b.textContent="Subscribe with Stripe"}
    if(CLOUD.role&&CLOUD.role!=="owner"&&!CLOUD.comped)h.textContent+=" Only the account owner can change billing."})();
  /* "Plan & billing", "Set up billing with Stripe" and the other account-page links open this lodge's billing,
     not just the list of lodges (assets/login.js reads ?lodge=) */
  document.addEventListener("click",ev=>{const a=ev.target.closest&&ev.target.closest('a[href="/login?account"]');
    if(a&&CLOUD&&CLOUD.lodgeId)a.href="/login?account&lodge="+encodeURIComponent(CLOUD.lodgeId)},true);
  addEventListener("lodgenet:connect",ev=>{const on=!!(ev.detail&&ev.detail.on);if(on===cardOn)return;cardOn=on;
    renderSite();renderMinutes();renderPayTests();if(CLOUD&&CLOUD.canEdit)queueSave()});
  window.LodgeNetApp={CFG,CLOUD,TODAY,money,esc,parse,fmt,members,officers,products,SEATS,member,minutes,
    get events(){return events},get plan(){return plan},get published(){return published},get nextStated(){return nextStated},
    addMember(name,deg){const m=M(name,deg,false,"Not recorded");members.push(m);refreshPeople();return m},
    select(e){selected=e;view=new Date(parse(e.d).getFullYear(),parse(e.d).getMonth(),1);renderCal()},
    addEvent(e){events.push(e);renderCal();return e},
    refresh(){renderCal();refreshPeople()},noTaken,
    get orders(){return orders},set orders(v){orders=v},renderProducts,
    drawProducts,payLink,payButtons,save:queueSave,
    ORG:ORGX,async setOrg(k){if(!(window.LodgeOrg&&window.LodgeOrg.TYPES[k]))return false;
      const prevKey=ORGX.key;ORGX.key=k;clearTimeout(saveTimer);const ok=await save();if(ok===false){ORGX.key=prevKey;return false}location.reload();return true},
    SLUG,siteState,shrinkPic,fileUrl,publicSite,pics,orgLogo,applyImport,SEATS_TITLES:()=>SEATS.map(x=>x.t),isoDay,
    /* the Website builder's Design panel (assets/site-builder.js) picks any color, not just the swatches */
    get siteColor(){return siteColor},
    setColor(c){if(!/^#[0-9a-f]{6}$/i.test(c))return;siteColor=c;document.querySelectorAll(".swatch").forEach(s=>s.setAttribute("aria-pressed",String(s.dataset.c===c)));renderSite();queueSave()}};
  /* the brand saved with the lodge (assets/brand.js): it replaces this device's copy, and Settings shows it */
  if(window.LodgeNetBrand)window.LodgeNetBrand.load(CFG.brand||null);
  if(MOVE_LOCAL)save().then(ok=>{if(ok)try{localStorage.removeItem(STORE_KEY)}catch(e){}});
})();

/* open a tab from the address, e.g. /demo#store */
(function(){
  const map={site:"t-site",store:"t-store",calendar:"t-cal",members:"t-mem",minutes:"t-min"};
  function go(){const el=document.getElementById(map[location.hash.slice(1)]);if(el)el.click()}
  go();window.addEventListener("hashchange",go);
})();
