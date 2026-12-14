/* The Email tab (lodge.html, section "email"): the lodge emails its members, sponsors, donors and its own lists.
   Server: api/mail.js. Two ways to send:
   - the lodge's own Gmail or Outlook, connected once (Connect Gmail / Connect Outlook): goes out from their real mailbox
     and shows in its Sent folder. Best for personal emails, e.g. to a sponsor. Kept under the mailbox's daily limit.
   - LodgeNet mail: for list mail. From the lodge's name, replies go to the lodge's email, an Unsubscribe link is added,
     and people who unsubscribed are skipped.
   Every email is personal: {{first_name}}, {{name}}, {{lodge}}, and for sponsors {{business}}, {{level}}, {{amount}} are
   filled in for each person. Claude can write a draft. "Send a test to me" goes to the signed-in officer first.
   Saved with the lodge's data as mail: {lists:[{id,name,people:[{email,name}]}], drafts:[{id,kind,to,subject,body,at}],
   sent:[{id,at,subject,to,via,kind,sent,failed,skipped,by}], reply:"", address:""}. */
(function(){
  const A=window.LodgeNetApp,DASH=window.LodgeNetDash,AUTH=window.LodgeNetAuth;
  const box=document.getElementById("p-email");
  if(!A||!box)return;
  const $=s=>box.querySelector(s),esc=A.esc,CLOUD=A.CLOUD;
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const RE=/[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}/i;
  const saved=A.CFG.mail&&typeof A.CFG.mail==="object"?A.CFG.mail:{};
  const E=Object.assign({lists:[],drafts:[],sent:[],reply:"",address:""},JSON.parse(JSON.stringify(saved)));
  const save=()=>{if(A.save)A.save()};
  let st=null,loading=false,busy="",msg="",msgErr=false,progress="";
  /* the message being written */
  const C={kind:"list",to:"members",one:"",via:"",subject:"",body:"",ai:"",draft:""};

  /* ---------- who can be emailed ---------- */
  const lodgeName=()=>{const n=(document.getElementById("f-name")||{}).value||"",no=(document.getElementById("f-num")||{}).value||"";
    return (n+(no&&!/No\.\s*\d/.test(n)?" No. "+no:"")).trim()||document.title.split("·")[0].trim()};
  const emailIn=s=>{const m=RE.exec(String(s||""));return m?m[0].toLowerCase():""};
  /* "Jane Smith · 843-555-0100 · jane@x.com" → Jane Smith */
  const personIn=s=>String(s||"").split(/[·|,;\n]/).map(x=>x.trim()).find(x=>x&&!RE.test(x)&&!/\d{3}/.test(x)&&!/^https?:|www\./i.test(x))||"";
  const first=n=>String(n||"").replace(/^(?:R?W?B\.?|Bro\.?|Brother|Mr\.?|Mrs\.?|Ms\.?|Dr\.?)\s+/i,"").split(/\s+/)[0]||"";
  function sources(){
    const out=[];
    const mem=(A.members||[]).filter(m=>m.active!==false);
    out.push({id:"members",name:"All members",people:mem.map(m=>({email:emailIn(m.email),name:m.name,vars:{first_name:first(m.name),title:m.title||""}})),total:mem.length});
    const spon=DASH&&DASH.sponsors?DASH.sponsors():[];
    const sp=s=>{const who=personIn(s.contact);return {email:emailIn(s.email||s.contact),name:who||s.name,
      vars:{first_name:who?first(who):s.name,business:s.name,level:s.level||"",amount:s.amt?A.money(+s.amt):""}}};
    const act=spon.filter(s=>s.status!=="Prospect"&&s.status!=="Lapsed"),pro=spon.filter(s=>s.status==="Prospect");
    out.push({id:"sponsors",name:"Sponsors",people:act.map(sp),total:act.length});
    if(pro.length)out.push({id:"prospects",name:"Sponsor prospects",people:pro.map(sp),total:pro.length});
    const snap=DASH&&DASH.snapshot?DASH.snapshot():{},don=(snap.donations&&snap.donations.donors)||[];
    if(don.length)out.push({id:"donors",name:"Monthly donors",people:don.map(d=>({email:emailIn(d.email||d.contact),name:d.name,vars:{first_name:first(d.name),amount:d.amt?A.money(+d.amt):""}})),total:don.length});
    E.lists.forEach(l=>out.push({id:"list:"+l.id,name:l.name,people:l.people.map(p=>({email:p.email,name:p.name,vars:{first_name:first(p.name)}})),total:l.people.length,own:true}));
    return out;
  }
  const optset=()=>new Set((st&&st.optouts||[]).map(o=>o.email));
  /* everyone with an email, for a personal email to one person */
  function everyone(){const seen=new Map();sources().forEach(s=>s.people.forEach(p=>{if(p.email&&!seen.has(p.email))seen.set(p.email,{...p,from:s.name})}));return [...seen.values()]}
  function recipients(){
    if(C.kind==="personal"){
      const v=C.one.trim(),hit=everyone().find(p=>p.email===v.toLowerCase());
      if(hit)return {people:[hit],missing:0,skip:0};
      const em=emailIn(v);if(!em)return {people:[],missing:0,skip:0};
      const nm=v.replace(/<?[^\s<>]+@[^\s<>]+>?/,"").replace(/[",]/g,"").trim();
      return {people:[{email:em,name:nm,vars:{first_name:first(nm)}}],missing:0,skip:0};
    }
    const s=sources().find(x=>x.id===C.to);if(!s)return {people:[],missing:0,skip:0};
    const outs=optset(),seen=new Set(),people=[];let missing=0,skip=0;
    s.people.forEach(p=>{if(!p.email){missing++;return}if(seen.has(p.email))return;seen.add(p.email);if(outs.has(p.email)){skip++;return}people.push(p)});
    return {people,missing,skip,name:s.name};
  }

  /* ---------- server ---------- */
  const live=()=>!!(CLOUD&&CLOUD.canEdit);
  async function call(action,extra){
    const s=await AUTH.session();
    const r=await fetch("/api/mail",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+(s&&s.access_token)},
      body:JSON.stringify(Object.assign({action,lodge_id:CLOUD.lodgeId},extra||{}))});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw Object.assign(new Error(d.error||"Email didn't answer. Try again in a moment."),d);
    return d;
  }
  async function load(){
    if(!live()||loading)return;loading=true;
    try{st=await call("status")}catch(x){say(x.message,true)}
    loading=false;
    if(st&&!C.via)C.via=st.accounts[0]?st.accounts[0].id:st.on.list?"list":"";
    render();
  }
  function say(t,err){msg=t;msgErr=!!err;render()}
  const via=()=>{if(!st)return null;if(C.via==="list")return st.on.list?{id:"list",label:"LodgeNet mail",cap:st.cap.list,used:st.listSent}:null;
    const a=st.accounts.find(x=>x.id===C.via);return a?{id:a.id,label:a.email,cap:st.cap[a.provider],used:a.sentToday,provider:a.provider}:null};

  async function connect(p){busy="connect";render();
    try{const d=await call("connect",{provider:p});location.href=d.url}catch(x){busy="";say(x.message,true)}}
  async function disconnect(id){
    const a=st.accounts.find(x=>x.id===id);if(!a||!confirm(`Disconnect ${a.email}? LodgeNet stops sending from it. Nothing in the mailbox changes.`))return;
    busy="disc";render();
    try{await call("disconnect",{id});busy="";if(C.via===id)C.via="";st=null;say(a.email+" is disconnected.");load()}catch(x){busy="";say(x.message,true)}
  }
  async function draftAI(){
    if(!C.ai.trim())return say("Say what the email is about first, e.g. \"thank our sponsors for the fish fry and invite them to renew\".",true);
    busy="ai";say("Writing a draft…");
    const r=recipients();
    try{const d=await call("draft",{prompt:C.ai,kind:C.kind,audience:C.kind==="personal"?"one person":(r.name||""),lodge:lodgeName()});
      C.subject=d.subject;C.body=d.body;busy="";say("Here's a draft. Read it over, fill any [blanks], and change what you like.")}
    catch(x){busy="";say(x.message,true)}
  }
  async function send(test){
    const v=via();if(!v)return say("Pick how to send it first: connect a mailbox above.",true);
    if(!C.subject.trim()||!C.body.trim())return say("Add a subject and a message.",true);
    const R=recipients();
    let people=R.people;
    if(test){const me=CLOUD.email;const sample=people[0]||{name:"",vars:{}};people=[{email:me,name:sample.name,vars:sample.vars}]}
    if(!people.length)return say(C.kind==="personal"?"Type or pick who it's for.":"No one on that list has an email address yet.",true);
    if(!test&&!confirm(`Send "${C.subject}" to ${people.length} ${people.length===1?"person":"people"} from ${v.label}?`))return;
    const left=v.cap-v.used;
    if(people.length>left)return say(`${v.label} can send ${Math.max(0,left)} more today. Pick a smaller list, use another way to send, or send tomorrow.`,true);
    busy="send";msg="";
    const kind=test?"personal":C.kind==="personal"?"personal":"list";
    let ok=0,bad=0,skipped=0;const fails=[];
    for(let i=0;i<people.length;i+=50){
      progress=`Sending ${Math.min(i+50,people.length)} of ${people.length}…`;render();
      try{const d=await call("send",{via:v.id,kind,subject:(test?"[Test] ":"")+C.subject,body:C.body,recipients:people.slice(i,i+50),
          reply_to:E.reply||"",from_name:lodgeName(),address:E.address||""});
        d.results.forEach(r=>{if(r.ok)ok++;else if(r.skipped)skipped++;else{bad++;fails.push(r.email+(r.error?" ("+r.error+")":""))}})}
      catch(x){bad+=people.length-i-0;fails.push(x.message);if(x.relink)say(x.message,true);break}
    }
    progress="";busy="";
    if(!test){
      E.sent.unshift({id:uid(),at:new Date().toISOString(),subject:C.subject,to:C.kind==="personal"?people[0].email:R.name,via:v.label,kind:C.kind,sent:ok,failed:bad,skipped:skipped+R.skip,by:CLOUD.email});
      E.sent=E.sent.slice(0,200);
      if(C.draft)E.drafts=E.drafts.filter(d=>d.id!==C.draft),C.draft="";
      save();
    }
    st=null;load();
    say(test?(ok?`Test sent to ${CLOUD.email}. Check your inbox (and spam folder).`:"The test didn't go: "+fails.join("; ")):
      `Sent to ${ok} ${ok===1?"person":"people"}.`+(bad?` ${bad} didn't go: ${fails.slice(0,5).join("; ")}.`:"")+(skipped+R.skip?` ${skipped+R.skip} skipped (unsubscribed).`:""),!!bad||!ok);
  }

  /* ---------- drawing ---------- */
  const FIELDS=[["first_name","First name"],["name","Full name"],["lodge","Lodge name"],["business","Business"],["level","Sponsor level"],["amount","Amount"]];
  function preview(){
    const R=recipients(),p=R.people[0]||{name:"Jane Smith",vars:{first_name:"Jane",business:"Inlet Hardware",level:"Gold",amount:"$500.00"}};
    const vars=Object.assign({name:p.name,first_name:first(p.name)||"friend",lodge:lodgeName()},p.vars||{});
    const fill=t=>String(t||"").replace(/\{\{\s*([a-z_]+)\s*\}\}/gi,(x,k)=>vars[k.toLowerCase()]!=null?vars[k.toLowerCase()]:"");
    const html=esc(fill(C.body)).split(/\n\s*\n/).map(x=>"<p>"+x.replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/\n/g,"<br>")+"</p>").join("");
    return `<div class="em-prev"><div class="em-prev-h"><span class="hint">To</span> ${esc(p.name?p.name+" <"+(p.email||"")+">":p.email||"")}<br><span class="hint">Subject</span> <b>${esc(fill(C.subject))||'<span class="hint">No subject yet</span>'}</b></div>
      <div class="em-prev-b">${html||'<p class="hint">Your message shows here, filled in for the first person on the list.</p>'}
      <p class="em-prev-f">${esc(lodgeName())}${E.address?"<br>"+esc(E.address):""}${C.kind==="list"?"<br>Don't want these emails? <u>Unsubscribe</u>.":""}</p></div></div>`;
  }
  /* Connect your email: always at the top of the tab, so it's clear where the lodge's mailbox goes in */
  const ICON={google:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5 12 13l9-6.5" fill="none" stroke="#ea4335" stroke-width="2"/><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="#4285f4" stroke-width="1.6"/></svg>',
    microsoft:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8.5" height="8.5" fill="#f25022"/><rect x="12.5" y="3" width="8.5" height="8.5" fill="#7fba00"/><rect x="3" y="12.5" width="8.5" height="8.5" fill="#00a4ef"/><rect x="12.5" y="12.5" width="8.5" height="8.5" fill="#ffb900"/></svg>',
    list:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v11H4z M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2 4h6M2 21h8" stroke="currentColor" stroke-width="1.6"/></svg>'};
  function fromCard(){
    const can=live(),on=st?st.on:{google:false,microsoft:false,list:false};
    const tile=(p,title,what,btn)=>{
      const mine=st?st.accounts.filter(a=>a.provider===p):[];
      const state=p==="list"?(on.list?`<span class="pill ok">Ready</span>`:`<span class="pill">Being set up</span>`):
        mine.length?`<span class="pill ok">Connected</span>`:on[p]?`<span class="pill">Not connected</span>`:`<span class="pill">Being set up</span>`;
      return `<div class="em-tile"><div class="em-tile-h"><span class="em-ico">${ICON[p]}</span><b>${title}</b>${state}</div>
        <p class="hint">${what}</p>
        ${mine.map(a=>`<div class="em-acct"><span><b>${esc(a.email)}</b><span class="hint"> · ${a.sentToday} of ${st.cap[p]} sent today</span></span>
          <button type="button" class="btn line sm" data-em-off="${esc(a.id)}"${busy||!can?" disabled":""}>Disconnect</button></div>`).join("")}
        ${p==="list"?(on.list?`<p class="hint" style="margin:0">${st.listSent} of ${st.cap.list} sent today</p>`:""):
          `<button type="button" class="btn sm" data-em-con="${p}"${can&&on[p]&&!busy?"":" disabled"}>${busy==="connect"?"Opening…":mine.length?btn.replace("Connect","Connect another"):btn}</button>`}
      </div>`};
    const note=!can?(CLOUD?"The lodge's officers connect its email here.":"Sign in to your lodge to connect its email."):
      !st?(loading?"Checking the lodge's email…":"Couldn't reach email just now. Reload to try again."):
      !(on.google||on.microsoft||on.list)?"Email connections are being switched on for LodgeNet. You can build lists and save drafts below in the meantime.":
      "You sign in with Google or Microsoft in their own window. LodgeNet only gets permission to send what you send here: it can't read your mail.";
    return `<div class="card em-connect"><div class="row-sp"><div><h4>Connect your email</h4><span class="hint">Send from the lodge's own mailbox, or from LodgeNet mail for big lists</span></div></div>
      <div class="em-tiles">
        ${tile("google","Gmail","The lodge's Gmail or Google Workspace address. Emails go out from it and a copy stays in Sent. Best for personal emails.","Connect Gmail")}
        ${tile("microsoft","Outlook","An Outlook.com, Hotmail or Microsoft 365 address. Emails go out from it and a copy stays in Sent.","Connect Outlook")}
        ${tile("list","LodgeNet mail","For big lists. Sent with the lodge's name, replies come back to your email, and an Unsubscribe link is added for you.","")}
      </div>
      <p class="hint" style="margin:0">${note}</p></div>`;
  }
  function composeCard(){
    const S=sources(),R=recipients(),v=via(),ed=live()&&st;
    const opts=S.map(s=>`<option value="${esc(s.id)}"${s.id===C.to?" selected":""}>${esc(s.name)} (${s.people.filter(p=>p.email).length} with email)</option>`).join("");
    const vias=st?[...st.accounts.map(a=>[a.id,a.email]),...(st.on.list?[["list","LodgeNet mail (for lists)"]]:[])]:[];
    const count=C.kind==="personal"?"":`<p class="hint" style="margin:0">${R.people.length} ${R.people.length===1?"person":"people"} will get it${R.missing?` · ${R.missing} without an email (add one on ${C.to==="members"?"Members":C.to.startsWith("list:")?"the list":"Sponsors"})`:""}${R.skip?` · ${R.skip} unsubscribed, skipped`:""}.</p>`;
    return `<div class="card em-compose">
      <div class="row-sp"><h4>Write an email</h4><div class="em-seg" role="group" aria-label="Kind of email">
        <button type="button" data-em-kind="list" aria-pressed="${C.kind==="list"}">To a list</button><button type="button" data-em-kind="personal" aria-pressed="${C.kind==="personal"}">Personal, to one person</button></div></div>
      <div class="em-grid">
        <div class="field">${C.kind==="list"?`<label for="em-to">To</label><select id="em-to">${opts}</select>`:
          `<label for="em-one">To</label><input id="em-one" list="em-people" value="${esc(C.one)}" placeholder="Pick a member or sponsor, or type an email"><datalist id="em-people">${everyone().map(p=>`<option value="${esc(p.email)}">${esc(p.name)} · ${esc(p.from)}</option>`).join("")}</datalist>`}</div>
        <div class="field"><label for="em-via">Send from</label><select id="em-via"${vias.length?"":" disabled"}>${vias.length?vias.map(([id,l])=>`<option value="${esc(id)}"${id===C.via?" selected":""}>${esc(l)}</option>`).join(""):"<option>Connect a mailbox first</option>"}</select></div>
      </div>
      ${count}
      ${st&&st.ai?`<div class="em-ai"><input id="em-ai" value="${esc(C.ai)}" placeholder="Let Claude write it: e.g. thank our sponsors for the fish fry and invite them to renew"><button type="button" class="btn line sm" data-em-ai${busy?" disabled":""}>${busy==="ai"?"Writing…":"Write it for me"}</button></div>`:""}
      <div class="field"><label for="em-sub">Subject</label><input id="em-sub" value="${esc(C.subject)}" placeholder="Thank you for supporting {{lodge}}"></div>
      <div class="field"><label for="em-body">Message</label><textarea id="em-body" rows="11" placeholder="Dear {{first_name}},&#10;&#10;…&#10;&#10;Fraternally,&#10;{{lodge}}">${esc(C.body)}</textarea></div>
      <div class="em-chips"><span class="hint">Fill in for each person:</span>${FIELDS.map(([k,l])=>`<button type="button" class="em-chip" data-em-f="${k}">${l}</button>`).join("")}<span class="hint">· **bold** · links work as typed</span></div>
      <details class="em-pv" open><summary>Preview</summary>${preview()}</details>
      <div class="row-acts">
        <button type="button" class="btn" data-em-send${ed&&v&&!busy?"":" disabled"}>${busy==="send"?progress||"Sending…":C.kind==="personal"?"Send":"Send to "+R.people.length}</button>
        <button type="button" class="btn line sm" data-em-test${ed&&v&&!busy?"":" disabled"}>Send a test to me</button>
        <button type="button" class="btn line sm" data-em-save>${C.draft?"Update draft":"Save draft"}</button>
        ${C.draft||C.subject||C.body?'<button type="button" class="btn line sm" data-em-new>New email</button>':""}</div>
      ${msg?`<p class="hint" role="status"${msgErr?' style="color:var(--warn)"':""}>${esc(msg)}</p>`:""}
    </div>`;
  }
  let editList=null;
  function listsCard(){
    const S=sources();
    const L=editList&&(E.lists.find(l=>l.id===editList)||{id:editList,name:"",people:[],fresh:true});
    return `<div class="card em-lists"><h4>Lists</h4>
      <table class="dtable"><tbody>${S.map(s=>`<tr><td><b>${esc(s.name)}</b>${s.own?"":' <span class="hint">· kept up to date from '+(s.id==="members"?"Members":s.id==="donors"?"Donations":"Sponsors")+"</span>"}</td>
        <td class="r num">${s.people.filter(p=>p.email).length} / ${s.total}</td>
        <td class="r">${s.own?`<button type="button" class="btn line sm" data-em-led="${esc(s.id.slice(5))}">Edit</button>`:""}</td></tr>`).join("")}</tbody></table>
      ${L?`<form id="em-lf" class="em-lf"><div class="field"><label for="em-ln">List name</label><input id="em-ln" required value="${esc(L.name)}" placeholder="Fish fry customers"></div>
        <div class="field"><label for="em-lp">People, one per line</label><textarea id="em-lp" rows="7" placeholder="Jane Smith, jane@example.com&#10;Bob Jones <bob@example.com>&#10;sam@example.com">${esc(L.people.map(p=>(p.name?p.name+", ":"")+p.email).join("\n"))}</textarea>
        <span class="hint">Paste from a spreadsheet or another email list: anything with an email address on each line works.</span></div>
        <div class="row-acts"><button class="btn sm" type="submit">Save list</button><button type="button" class="btn line sm" data-em-lx>Cancel</button>
        ${L.fresh?"":`<button type="button" class="btn line sm" data-em-ldel="${esc(L.id)}">Delete list</button>`}</div></form>`:
        `<div class="row-acts"><button type="button" class="btn line sm" data-em-lnew>New list</button></div>`}
      <p class="hint">Only email people who agreed to hear from the lodge: members, sponsors, donors, or people who signed up.</p></div>`;
  }
  function sideCard(){
    const outs=st&&st.optouts||[];
    return `<div class="card em-set"><h4>Email settings</h4>
      <div class="field"><label for="em-reply">Replies go to</label><input id="em-reply" type="email" value="${esc(E.reply)}" placeholder="${esc((st&&st.accounts[0]&&st.accounts[0].email)||"secretary@yourlodge.org")}"></div>
      <div class="field"><label for="em-addr">Lodge mailing address</label><input id="em-addr" value="${esc(E.address)}" placeholder="PO Box 704, Georgetown, SC 29442"><span class="hint">Printed at the bottom of every email. The law (CAN-SPAM) asks for one on marketing email.</span></div>
      ${outs.length?`<h4 style="margin-top:8px">Unsubscribed (${outs.length})</h4><div class="em-outs">${outs.slice(0,50).map(o=>`<div class="row-sp"><span>${esc(o.email)}</span><button type="button" class="link-btn" data-em-in="${esc(o.email)}">Put back on</button></div>`).join("")}</div>
        <p class="hint">Put someone back on only if they asked you to.</p>`:""}</div>`;
  }
  function historyCard(){
    return `<div class="card em-hist"><h4>Drafts</h4>
      ${E.drafts.length?E.drafts.map(d=>`<div class="row-sp em-row"><span><b>${esc(d.subject||"(no subject)")}</b><span class="hint"> · ${esc(d.kind==="personal"?d.one||"one person":(sources().find(s=>s.id===d.to)||{}).name||"")} · ${new Date(d.at).toLocaleDateString()}</span></span>
        <span class="row-acts"><button type="button" class="btn line sm" data-em-open="${esc(d.id)}">Open</button><button type="button" class="btn line sm" data-em-ddel="${esc(d.id)}" aria-label="Delete draft">×</button></span></div>`).join(""):'<p class="hint">No drafts.</p>'}
      <h4 style="margin-top:10px">Sent</h4>
      ${E.sent.length?`<div class="table-scroll"><table class="dtable"><thead><tr><th>Date</th><th>Subject</th><th>To</th><th>From</th><th class="r">Sent</th></tr></thead><tbody>
        ${E.sent.slice(0,40).map(s=>`<tr><td class="num">${new Date(s.at).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}</td><td>${esc(s.subject)}</td><td>${esc(s.to)}</td><td>${esc(s.via)}</td>
          <td class="r num">${s.sent}${s.failed?` <span class="pill warn">${s.failed} failed</span>`:""}${s.skipped?` <span class="hint">${s.skipped} skipped</span>`:""}</td></tr>`).join("")}</tbody></table></div>`:'<p class="hint">Nothing sent yet.</p>'}</div>`;
  }
  function render(){
    if(live()&&!st&&!loading&&!msgErr)load();
    const keep=document.activeElement&&box.contains(document.activeElement)?{id:document.activeElement.id,s:document.activeElement.selectionStart,e:document.activeElement.selectionEnd}:null;
    box.innerHTML=`${fromCard()}<div class="em-wrap"><div class="em-main">${composeCard()}${historyCard()}</div><div class="em-side">${listsCard()}${sideCard()}</div></div>`;
    if(keep&&keep.id){const el=document.getElementById(keep.id);if(el){el.focus();try{if(keep.s!=null)el.setSelectionRange(keep.s,keep.e)}catch(x){}}}
  }
  /* typing only redraws the preview, so the cursor never jumps */
  const pv=()=>{const d=box.querySelector(".em-pv");if(d)d.innerHTML="<summary>Preview</summary>"+preview()};

  box.addEventListener("input",ev=>{const t=ev.target;
    if(t.id==="em-sub"){C.subject=t.value;pv()}else if(t.id==="em-body"){C.body=t.value;pv()}else if(t.id==="em-ai")C.ai=t.value;
    else if(t.id==="em-one"){C.one=t.value;pv()}});
  box.addEventListener("change",ev=>{const t=ev.target;
    if(t.id==="em-to"){C.to=t.value;render()}else if(t.id==="em-via"){C.via=t.value;render()}else if(t.id==="em-one"){C.one=t.value;render()}
    else if(t.id==="em-reply"){E.reply=t.value.trim();save()}else if(t.id==="em-addr"){E.address=t.value.trim();save();pv()}});
  box.addEventListener("submit",ev=>{if(ev.target.id!=="em-lf")return;ev.preventDefault();
    const name=$("#em-ln").value.trim(),people=[];const seen=new Set();
    $("#em-lp").value.split(/\n/).forEach(line=>{const em=emailIn(line);if(!em||seen.has(em))return;seen.add(em);
      people.push({email:em,name:line.replace(/<?[^\s<>,;]+@[^\s<>,;]+>?/,"").replace(/[",;\t]+/g," ").trim()})});
    const L=E.lists.find(l=>l.id===editList);
    if(L)Object.assign(L,{name,people});else E.lists.push({id:editList,name,people});
    C.to="list:"+editList;editList=null;save();say(`Saved "${name}" with ${people.length} ${people.length===1?"address":"addresses"}.`)});
  box.addEventListener("click",ev=>{const b=ev.target.closest("button");if(!b)return;const d=b.dataset;
    if(d.emCon)connect(d.emCon);
    else if(d.emOff)disconnect(d.emOff);
    else if(d.emKind){C.kind=d.emKind;render()}
    else if("emAi" in d)draftAI();
    else if("emSend" in d)send(false);
    else if("emTest" in d)send(true);
    else if(d.emF){const ta=$("#em-body"),tag="{{"+d.emF+"}}",s=ta.selectionStart||ta.value.length;
      ta.value=ta.value.slice(0,s)+tag+ta.value.slice(ta.selectionEnd||s);C.body=ta.value;ta.focus();ta.setSelectionRange(s+tag.length,s+tag.length);pv()}
    else if("emSave" in d){if(!C.subject&&!C.body)return;
      const v={kind:C.kind,to:C.to,one:C.one,subject:C.subject,body:C.body,at:new Date().toISOString()};
      const ex=E.drafts.find(x=>x.id===C.draft);if(ex)Object.assign(ex,v);else{C.draft=uid();E.drafts.unshift({id:C.draft,...v})}
      save();say("Draft saved.")}
    else if("emNew" in d){Object.assign(C,{kind:"list",to:"members",one:"",subject:"",body:"",ai:"",draft:""});msg="";render()}
    else if(d.emOpen){const x=E.drafts.find(y=>y.id===d.emOpen);if(x){Object.assign(C,{kind:x.kind,to:x.to,one:x.one||"",subject:x.subject,body:x.body,draft:x.id});msg="";render();box.scrollIntoView({behavior:"smooth"})}}
    else if(d.emDdel){if(!confirm("Delete this draft?"))return;E.drafts=E.drafts.filter(x=>x.id!==d.emDdel);if(C.draft===d.emDdel)C.draft="";save();render()}
    else if("emLnew" in d){editList=uid();render()}
    else if(d.emLed){editList=d.emLed;render()}
    else if("emLx" in d){editList=null;render()}
    else if(d.emLdel){const L=E.lists.find(l=>l.id===d.emLdel);if(!L||!confirm(`Delete the list "${L.name}"? The people on it aren't emailed or changed.`))return;
      E.lists=E.lists.filter(l=>l.id!==d.emLdel);if(C.to==="list:"+d.emLdel)C.to="members";editList=null;save();render()}
    else if(d.emIn){call("optin",{email:d.emIn}).then(()=>{st=null;load()},x=>say(x.message,true))}
  });

  /* back from connecting Gmail or Outlook */
  const q=new URLSearchParams(location.search),m=q.get("mail");
  if(m){q.delete("mail");history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash);
    msg={connected:"Mailbox connected. Pick it under Send from.",cancelled:"The mailbox wasn't connected.",noscope:"Tick the box that lets LodgeNet send email, then connect again.",failed:"That mailbox didn't connect. Try again."}[m]||"";msgErr=m!=="connected"}

  /* the four figures above the tab */
  function figures(){
    const mo=new Date().toISOString().slice(0,7),M=E.sent.filter(x=>x.at.slice(0,7)===mo);
    const reach=new Set();sources().forEach(s=>s.people.forEach(p=>p.email&&reach.add(p.email)));
    return [["Sent this month",M.reduce((t,x)=>t+x.sent,0),M.length+" email"+(M.length===1?"":"s")],["People you can email",reach.size,"Members, sponsors, donors, lists"],
      ["Lists",sources().length,E.lists.length+" of your own"],["Unsubscribed",st?st.optouts.length:"—","Skipped on list email"]];
  }
  window.LodgeNetEmail={render,data:()=>E,figures};
  if(location.hash==="#email")render();
})();
