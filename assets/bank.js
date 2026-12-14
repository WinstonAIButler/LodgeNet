/* Bank accounts on the Treasury tab, through Plaid (api/plaid.js), and the bank line of Settings → Bank & payments.
   Loaded after assets/dash.js on lodge.html.

   An officer connects the lodge's bank with Plaid Link; LodgeNet then shows each account's balance and can bring the bank's
   posted transactions into the ledger (General Fund to start; pick the fund on each row). Pending transactions wait until
   they post. It's read-only: Plaid gives LodgeNet balances and transactions, never a way to move money.
   The sync cursors and which accounts to import are saved with the lodge's treasury data (treasury.bank), so every officer
   sees the same ledger. The bank's access token never leaves the server. */
(function(){
  const A=window.LodgeNetApp,DASH=window.LodgeNetDash,AUTH=window.LodgeNetAuth;
  if(!A||!DASH||!document.getElementById("p-bank"))return;
  const $=s=>document.querySelector(s),esc=A.esc,CLOUD=A.CLOUD;
  const T=()=>{const t=DASH.treasury;t.bank=Object.assign({cursors:{},skip:{},last:""},t.bank||{});return t};
  const usd=n=>n==null?"—":(n<0?"−":"")+A.money(Math.abs(+n));
  const stamp=d=>new Date(d).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
  let items=null,loading=false,busy="",msg="",msgErr=false;

  const state=()=>!CLOUD?"demo":!(AUTH&&AUTH.plaid)?"off":!CLOUD.canEdit?"member":"on";
  async function call(action,extra){
    const s=await AUTH.session();
    const r=await fetch("/api/plaid",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+(s&&s.access_token)},
      body:JSON.stringify(Object.assign({action,lodge_id:CLOUD.lodgeId},extra||{}))});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(d.error||"The bank connection didn't answer. Try again in a moment.");
    return d;
  }
  async function load(){
    if(state()!=="on"||loading)return;loading=true;
    try{items=(await call("accounts")).items}catch(e){say(e.message,true)}
    loading=false;render();
  }
  function say(t,err){msg=t;msgErr=!!err;render()}
  const loadLink=()=>window.Plaid?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement("script");
    s.src="https://cdn.plaid.com/link/v2/stable/link-initialize.js";s.onload=ok;s.onerror=()=>no(new Error("Couldn't load Plaid. Check your connection or ad blocker and try again."));document.head.appendChild(s)});

  /* OAuth banks (Chase, Wells Fargo…) send the officer to their own site and back to /plaid-oauth, which finishes Link and
     returns here with the result in sessionStorage (key OAK); see plaid-oauth.html. Pattern from plaid/quickstart (MIT). */
  const OAK="lodgenet.plaid";
  async function finish(public_token,institution){
    busy="connect";say("Connecting "+(institution||"the bank")+"…");
    try{const d=await call("exchange",{public_token,institution});
      items=(items||[]).concat(d.item);busy="";say(`Connected ${d.item.institution}. Press Import transactions to bring them into the ledger.`)}
    catch(e){busy="";say(e.message,true)}
  }
  async function connect(itemId){
    if(state()!=="on")return render();
    busy="connect";say("Opening Plaid…");
    try{
      const [{link_token}]=await Promise.all([call("link_token",itemId?{item_id:itemId}:{}),loadLink()]);
      try{sessionStorage.setItem(OAK,JSON.stringify({link_token,lodge:CLOUD.lodgeId,item:itemId||"",back:location.pathname+"#treasury"}))}catch(e){}
      const h=window.Plaid.create({token:link_token,
        onSuccess:async(public_token,meta)=>{try{sessionStorage.removeItem(OAK)}catch(e){}
          if(itemId){busy="";items=null;say("Signed in to the bank again.");return load()}
          finish(public_token,meta.institution&&meta.institution.name)},
        onExit:(err)=>{busy="";say(err?(err.display_message||err.error_message||"Plaid closed before the bank was connected."):"",!!err)}});
      h.open();
    }catch(e){busy="";say(e.message,true)}
  }
  async function importTx(){
    const t=T();busy="sync";say("Bringing in transactions…");
    try{
      const d=await call("sync",{cursors:t.bank.cursors});
      const L=t.ledger,acctName={};(items||[]).forEach(it=>it.accounts.forEach(a=>acctName[a.id]=it.institution+(a.mask?" ••"+a.mask:"")));
      let add=0,upd=0,del=0;const errs=[];
      for(const it of d.items){
        if(it.error){errs.push(it.institution+": "+it.error);continue}
        const entry=x=>({d:x.date,desc:x.name+" · "+(acctName[x.account]||it.institution),kind:x.amount<0?"in":"out",amt:Math.round(Math.abs(x.amount)*100)/100});
        for(const x of it.added){if(x.pending||t.bank.skip[x.account])continue;const id="plaid-"+x.id;if(L.some(y=>y.id===id))continue;
          L.push(Object.assign({id,fund:"General Fund",bank:{item:it.item_id,account:x.account}},entry(x)));add++}
        for(const x of it.modified){const y=L.find(z=>z.id==="plaid-"+x.id);if(y&&!x.pending){Object.assign(y,entry(x));upd++}}
        for(const id of it.removed){const i=L.findIndex(z=>z.id==="plaid-"+id);if(i>=0){L.splice(i,1);del++}}
        t.bank.cursors[it.item_id]=it.cursor;
      }
      t.bank.last=new Date().toISOString();DASH.ledgerChanged();busy="";
      say((add||upd||del?`${add} new, ${upd} updated, ${del} removed. New entries start in the General Fund; choose the fund on each row in the ledger.`:"Up to date: no new posted transactions.")
        +(d.items.some(i=>i.more)?" There's more; press Import transactions again.":"")+(errs.length?" "+errs.join(" "):""),!!errs.length);
    }catch(e){busy="";say(e.message,true)}
  }
  async function disconnect(id){
    const it=(items||[]).find(x=>x.item_id===id);if(!it)return;
    if(!confirm(`Disconnect ${it.institution}? Entries already in the ledger stay; nothing new comes in until it's connected again.`))return;
    busy="disc";render();
    try{await call("disconnect",{item_id:id});items=items.filter(x=>x!==it);const t=T();delete t.bank.cursors[id];DASH.ledgerChanged();busy="";say(it.institution+" is disconnected.")}
    catch(e){busy="";say(e.message,true)}
  }

  function render(){
    const st=state(),box=$("#p-bank"),t=T();
    const n=items?items.length:0;
    const badge=st==="off"?'<span class="pill">Being set up</span>':st==="demo"?'<span class="pill">Sign in to use</span>':
      n?`<span class="pill ok">${n} connected</span>`:"";
    const test=st==="on"&&AUTH&&AUTH.plaidEnv==="sandbox"?' <span class="pill warn">Test mode</span>':"";
    /* how it works: always shown until a bank is connected, so the area makes sense before Plaid is switched on */
    const steps=`<ol class="bank-steps">
        <li><b>Connect the lodge's bank</b><span>Sign in through Plaid's secure window. LodgeNet never sees the password.</span></li>
        <li><b>See balances</b><span>Every account's balance, right here on Treasury.</span></li>
        <li><b>Import transactions</b><span>Posted deposits and payments go into the ledger. Pick the fund for each one.</span></li></ol>`;
    const note=st==="off"?"Bank connections are being switched on for LodgeNet. Until then, record entries by hand in the ledger below.":
      st==="demo"?"Sign in to your lodge to connect its bank account.":st==="member"?"The lodge's officers can connect its bank account here.":"";
    let body="";
    if(st!=="on")body=`${steps}<div class="row-acts"><button type="button" class="btn sm" disabled>Connect a bank account</button></div><p class="hint">${note}</p>`;
    else{
      if(items===null&&!loading)load();
      const total=(items||[]).reduce((s,it)=>s+it.accounts.reduce((x,a)=>x+(t.bank.skip[a.id]||a.current==null?0:(/credit|loan/.test(a.type)?-a.current:+a.current)),0),0);
      const list=items===null?'<p class="hint">Looking up the lodge\'s banks…</p>':n?items.map(it=>`<div class="bank-item">
          <div class="row-sp"><b>${esc(it.institution)}</b><span class="row-acts">${it.relogin?`<button type="button" class="btn sm" data-bank-re="${esc(it.item_id)}"${busy?" disabled":""}>Reconnect</button>`:""}<button type="button" class="btn line sm" data-bank-off="${esc(it.item_id)}"${busy?" disabled":""}>Disconnect</button></span></div>
          ${it.error?`<p class="hint"><span class="pill warn">Needs attention</span> ${esc(it.error)}</p>`:""}
          ${it.accounts.map(a=>`<div class="bank-acct"><label class="check"><input type="checkbox" data-bank-acct="${esc(a.id)}"${t.bank.skip[a.id]?"":" checked"}> ${esc(a.name)}${a.mask?" ••"+esc(a.mask):""}</label>
            <span class="hint">${esc(a.subtype||a.type)}</span><b class="num">${usd(a.current)}</b></div>`).join("")}
        </div>`).join(""):steps;
      body=`${n?`<div class="bank-total"><span class="hint">Total in ticked accounts</span><b class="num">${usd(total)}</b></div>`:""}${list}
        <div class="row-acts"><button type="button" class="btn sm" data-bank-go${busy?" disabled":""}>${busy==="connect"?"Connecting…":n?"Connect another bank":"Connect a bank account"}</button>
          ${n?`<button type="button" class="btn line sm" data-bank-sync${busy?" disabled":""}>${busy==="sync"?"Importing…":"Import transactions"}</button>`:""}
          ${t.bank.last?`<span class="hint">Last imported ${esc(stamp(t.bank.last))}</span>`:""}</div>
        ${n?'<p class="hint">Untick an account to leave it out of the ledger.</p>':""}
        ${n&&!t.ledger.some(x=>!x.bank)?'<p class="hint">Tip: add an "Opening balance" entry in the ledger below (Money in, the bank balance on the day before the first imported transaction) so the ledger balance matches the bank.</p>':""}`;
    }
    box.innerHTML=`<div class="card bank-card">
      <div class="row-sp bank-head"><div><h4>Bank accounts${test}</h4><span class="hint">Connected through Plaid</span></div>${badge}</div>
      ${body}
      <p class="hint bank-safe">Read-only: LodgeNet sees balances and transactions and can never move money. Bank logins stay with Plaid.</p>
      ${msg?`<p class="hint" role="status"${msgErr?' style="color:var(--warn)"':""}>${esc(msg)}</p>`:""}</div>`;
    /* Settings → Bank & payments */
    const sb=$("#set-bank"),go=$("#set-bank-go");
    if(sb){const n=(items||[]).length;
      sb.textContent=st==="demo"?"Sign in to your lodge to connect its bank account.":st==="off"?"Bank connections aren't switched on for LodgeNet yet.":st==="member"?"The lodge's officers connect the bank account.":
        n?`Connected: ${items.map(i=>i.institution).join(", ")}. Balances and transactions show on Treasury.`:"Connect the lodge's bank so Treasury shows balances and brings in transactions.";
      go.hidden=st!=="on";go.textContent=n?"Connect another bank":"Connect a bank account"}
  }

  $("#p-bank").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
    if("bankGo" in b.dataset)connect();if(b.dataset.bankRe)connect(b.dataset.bankRe);if("bankSync" in b.dataset)importTx();if(b.dataset.bankOff)disconnect(b.dataset.bankOff)});
  $("#p-bank").addEventListener("change",e=>{const id=e.target.dataset.bankAcct;if(!id)return;const t=T();
    if(e.target.checked)delete t.bank.skip[id];else t.bank.skip[id]=true;DASH.ledgerChanged()});
  const sgo=$("#set-bank-go");if(sgo)sgo.addEventListener("click",()=>{location.hash="treasury";connect()});
  window.addEventListener("hashchange",()=>{if(location.hash==="#treasury"||location.hash==="#settings")render()});
  window.LodgeNetBank={render,connect};
  render();
  /* back from /plaid-oauth with a finished OAuth connection for this lodge */
  try{const o=JSON.parse(sessionStorage.getItem(OAK)||"null");
    if(o&&o.done&&o.lodge===CLOUD.lodgeId&&state()==="on"){sessionStorage.removeItem(OAK);
      if(o.item){items=null;say("Signed in to the bank again.");load()}else if(o.public_token)finish(o.public_token,o.institution)}}catch(e){}
})();
