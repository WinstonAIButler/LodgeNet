/* /login: sign in, create an account, reset a password, and for account owners, the lodge roll and invites */
(function(){
  const $=s=>document.querySelector(s);
  const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const A=window.LodgeNetAuth;
  const PLAN={starter:"Lodge Starter",lodge:"Lodge plan",district:"District / Grand Lodge"};
  const ROLE={owner:"Account owner",officer:"Officer",member:"Member"};
  const okNext=n=>n&&n.startsWith("/")&&!n.startsWith("//")?n:null;
  /* where to go after signing in. A sign-up remembers it too, because the confirmation email can come back
     without it (Supabase falls back to its Site URL when the return address isn't on its allowed list) */
  const NEXT_KEY="lodgenet-next";
  const store={get(){try{const v=JSON.parse(localStorage.getItem(NEXT_KEY)||"null");return v&&Date.now()-v.t<7*864e5?okNext(v.next):null}catch(e){return null}},
    set(n){try{localStorage.setItem(NEXT_KEY,JSON.stringify({next:n,t:Date.now()}))}catch(e){}},
    clear(){try{localStorage.removeItem(NEXT_KEY)}catch(e){}}};
  /* an invitation email from Settings → People comes back to /login?invited=<lodge slug> */
  const INVITED=(new URLSearchParams(location.search).get("invited")||"").replace(/[^a-z0-9-]/gi,"");
  const next=okNext(new URLSearchParams(location.search).get("next"))||(INVITED?"/lodges/"+INVITED:null)||store.get();
  /* read before the client takes the tokens out of the address */
  const HASH=new URLSearchParams(location.hash.slice(1));
  let recovering=HASH.get("type")==="recovery";
  /* a new person's invitation link signs them in with no password yet: they choose one first */
  const inviting=HASH.get("type")==="invite";
  let sb=null,mode="in";

  function show(id){["loading","v-off","v-out","v-reset","v-in"].forEach(v=>$("#"+v).hidden=v!==id)}
  function msg(el,t,err){el.textContent=t;el.classList.toggle("err",!!err)}
  function setMode(m){
    mode=m;
    $("#a-title").textContent=m==="in"?"Sign in":"Create your account";
    $("#a-go").textContent=m==="in"?"Sign in":"Create account";
    $("#a-pass").setAttribute("autocomplete",m==="in"?"current-password":"new-password");
    $("#a-pass-hint").hidden=m==="in";$("#a-forgot").hidden=m!=="in";
    msg($("#a-msg"),"");
  }
  const back=()=>location.origin+"/login"+(next?"?next="+encodeURIComponent(next):"");

  /* fresh: just signed in with the form. The owner's dashboard has its own sign-in at /owner, so nobody is sent there from here */
  async function signedIn(session,fresh){
    try{await sb.rpc("claim_invites")}catch(e){}
    store.clear();
    if(next){location.replace(next);return}
    /* a signed-in brother goes straight to his lodge's dashboard (the one he owns first); /login?account keeps this account page,
       which the dashboard's Settings links to for plan, billing and invites */
    const q=new URLSearchParams(location.search);
    if(!q.has("account")&&!q.get("billing")){
      try{const rows=await A.myLodges(),r=rows.find(x=>x.role==="owner")||rows[0];
        if(r){location.replace("/lodges/"+encodeURIComponent(r.lodge.slug));return}
        /* a brand-new account with no lodge and no invite: carry on setting up a lodge (plan, payment, lodge details) */
        if(!rows.length){location.replace("/start");return}}catch(e){}
    }
    $("#head-title").textContent="Your lodge account";
    $("#head-text").textContent="Open your lodge's dashboard. Edits there save to the lodge account, so every officer sees the same website, calendar, members and minutes.";
    $("#who").textContent="Signed in as "+session.user.email;
    show("v-in");
    if(new URLSearchParams(location.search).get("billing"))billingReturn(session);
    else renderLodges(session).then(()=>focusLodge(session));
    /* the platform owner gets a way into /owner; the hub itself checks again on the server */
    sb.rpc("is_platform_admin").then(({data})=>{if(data===true)$("#owner-link").hidden=false},()=>{});
  }

  /* one Subscribe button per paid plan set up in Stripe; with none, the default $19 / month Lodge plan */
  let PAID=[];
  const subscribeButtons=()=>PAID.length
    ?PAID.map(p=>`<button class="btn gold" type="button" data-billing="checkout" data-price="${esc(p.price)}">Subscribe · ${esc(p.name)} · $${(p.amount/100).toFixed(p.amount%100?2:0)} / ${esc(p.interval)}</button>`).join("")
    :'<button class="btn gold" type="button" data-billing="checkout">Subscribe · $19 / month</button>';
  async function renderLodges(session){
    const box=$("#lodges");box.innerHTML='<p class="hint">Loading your lodges…</p>';
    if(window.LodgeNetPlans)PAID=(await window.LodgeNetPlans.load()).filter(p=>p.amount>0);
    let rows;
    try{rows=await A.myLodges()}
    catch(e){box.innerHTML=`<div class="card auth-gate"><p class="hint">Couldn't load your lodges (${esc(e.message)}). Reload to try again.</p></div>`;return}
    if(!rows.length){
      box.innerHTML=`<div class="card auth-gate"><h3>No lodge on this account yet</h3><p class="hint">You're signed in as ${esc(session.user.email)}, but no lodge has invited that email. Ask your lodge's account owner to invite it, then sign in again. Starting a new lodge? Set it up now.</p><a class="btn sm" href="/start">Start your lodge</a></div>`;
      return;
    }
    box.innerHTML=`<p style="margin:0 0 4px"><a class="btn line sm" href="/start">Start another lodge</a></p>`+rows.map(({role,lodge:l})=>`<div class="card" data-lodge="${esc(l.id)}">
      <div class="lodge-row">
        <div style="display:grid;gap:4px"><b>${esc(l.name)}${l.number?" No. "+esc(l.number):""}</b><span class="hint">${esc([l.city,l.state].filter(Boolean).join(", "))}</span></div>
        <span><span class="pill gold">${esc(PLAN[l.plan]||l.plan)}${l.comped?" · no charge":BILLING[l.billing_status]?" · "+BILLING[l.billing_status]:""}</span> <span class="pill">${esc(ROLE[role]||role)}</span></span>
      </div>
      <span style="display:flex;flex-wrap:wrap;gap:8px">
        <a class="btn" href="/lodges/${encodeURIComponent(l.slug)}">Open dashboard</a>
        ${role==="owner"&&A.billing&&!l.comped?(PAYING.includes(l.billing_status)
          ?'<button class="btn line" type="button" data-billing="portal">Manage billing</button>'
          :subscribeButtons()):""}
      </span>
      <p class="auth-msg bill-msg" role="status" aria-live="polite"></p>
      ${role==="owner"?`<div class="roll-box" style="display:grid;gap:10px;margin-top:8px"><p class="hint">Loading the lodge roll…</p></div>`:""}
    </div>`).join("");
    rows.filter(r=>r.role==="owner").forEach(r=>{renderRoll(r.lodge.id,session.user.id);billingButtons(r.lodge.id,session)});
  }

  /* account owners: subscribe through Stripe Checkout, or manage the subscription in Stripe's Customer Portal */
  const PAYING=["active","trialing","past_due"];
  const BILLING={active:"paid monthly",trialing:"trial",past_due:"payment due",unpaid:"unpaid",canceled:"cancelled"};
  async function billing(action,lodgeId,session,extra){
    const r=await fetch("/api/billing",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},
      body:JSON.stringify({action,lodge_id:lodgeId,...extra})});
    const d=await r.json().catch(()=>({error:"Billing didn't answer. Try again."}));
    if(!r.ok)throw new Error(d.error||"Billing didn't answer. Try again.");
    return d;
  }
  function billingButtons(lodgeId,session){
    const card=document.querySelector(`[data-lodge="${lodgeId}"]`),out=card.querySelector(".bill-msg");
    card.querySelectorAll("[data-billing]").forEach(b=>b.addEventListener("click",async()=>{
      b.disabled=true;msg(out,b.dataset.billing==="checkout"?"Opening Stripe checkout…":"Opening billing…");
      try{location.href=(await billing(b.dataset.billing,lodgeId,session,b.dataset.price?{price_id:b.dataset.price}:{})).url}
      catch(err){msg(out,err.message,true);b.disabled=false}
    }));
  }
  /* from a dashboard's "Plan & billing": that lodge first, in view, with a word on what billing it has */
  function focusLodge(session){
    const id=new URLSearchParams(location.search).get("lodge");if(!id)return;
    const card=document.querySelector(`[data-lodge="${CSS.escape(id)}"]`);if(!card)return;
    const box=card.parentNode,first=box.querySelector("[data-lodge]");if(first&&first!==card)box.insertBefore(card,first);
    card.classList.add("bill-focus");card.scrollIntoView({behavior:"smooth",block:"start"});
    const out=card.querySelector(".bill-msg");if(!out||out.textContent)return;
    if(card.querySelector('[data-billing="portal"]'))msg(out,"Manage billing opens Stripe: change the card, see invoices or change the plan.");
    else if(card.querySelector('[data-billing="checkout"]'))msg(out,"Choose a plan to subscribe through Stripe.");
    else if(/no charge/i.test(card.textContent))msg(out,"This lodge is on the Lodge plan at no charge, so there's no billing to set up.");
    else msg(out,"Only the account owner can change this lodge's billing.");
  }
  /* back from Checkout or the Portal: read the subscription back from Stripe */
  async function billingReturn(session){
    const q=new URLSearchParams(location.search),lodgeId=q.get("lodge");
    if(!q.get("billing")||!lodgeId)return;
    history.replaceState(null,"",location.pathname+location.hash);
    let note;
    try{const d=await billing("sync",lodgeId,session,q.get("session_id")?{session_id:q.get("session_id")}:{});
      note=q.get("billing")==="done"?(PAYING.includes(d.billing_status)?"You're subscribed to the Lodge plan. Thank you!":"Checkout finished, but Stripe hasn't confirmed the payment yet. Reload in a minute."):"Billing updated."}
    catch(err){note="Couldn't check billing with Stripe ("+err.message+")."}
    await renderLodges(session);
    const out=document.querySelector(`[data-lodge="${lodgeId}"] .bill-msg`);if(out)msg(out,note);
  }

  /* account owners: who can sign in to this lodge, and invites waiting to be claimed */
  async function renderRoll(lodgeId,myId){
    const box=document.querySelector(`[data-lodge="${lodgeId}"] .roll-box`);
    const [m,i]=await Promise.all([
      sb.from("lodge_members").select("user_id,email,role").eq("lodge_id",lodgeId).order("created_at"),
      sb.from("lodge_invites").select("email,role").eq("lodge_id",lodgeId).order("created_at")]);
    if(m.error||i.error){box.innerHTML=`<p class="hint">Couldn't load the lodge roll (${esc((m.error||i.error).message)}).</p>`;return}
    const roleSel=(uid,cur)=>`<select data-uid="${esc(uid)}" aria-label="Role">${["owner","officer","member"].map(r=>`<option value="${r}"${r===cur?" selected":""}>${ROLE[r]}</option>`).join("")}</select>`;
    const rows=m.data.map(x=>x.user_id===myId
        ?`<tr><td class="who">${esc(x.email||"You")} <span class="hint">(you)</span></td><td>${ROLE[x.role]}</td></tr>`
        :`<tr><td class="who">${esc(x.email||"Brother")}</td><td>${roleSel(x.user_id,x.role)} <button class="btn line sm" type="button" data-remove="${esc(x.user_id)}">Remove</button></td></tr>`)
      .concat(i.data.map(x=>`<tr><td class="who">${esc(x.email)} <span class="pill">Invited · ${ROLE[x.role]}</span></td><td><button class="btn line sm" type="button" data-cancel="${esc(x.email)}">Cancel invite</button></td></tr>`));
    box.innerHTML=`<h4>Lodge roll</h4>
      <p class="hint">Officers can change the dashboard; members can read it. Invite a brother by email, then let them know: they choose Create account here with that email and join the lodge once they confirm it.</p>
      <table class="roll"><tbody>${rows.join("")}</tbody></table>
      <form class="invite" novalidate>
        <div class="field"><label><span>Invite by email</span><input type="email" name="email" required placeholder="brother@example.com"></label></div>
        <div class="field"><label><span>Role</span><select name="role"><option value="officer">Officer</option><option value="member" selected>Member</option></select></label></div>
        <button class="btn sm" type="submit">Invite</button>
      </form>
      <p class="auth-msg" role="status" aria-live="polite"></p>
      <details class="handover">
        <summary><b>Hand over this lodge</b> <span class="hint">for when a new Worshipful Master or Secretary takes over the account</span></summary>
        <p class="hint">The new account owner can invite and remove brethren, change roles, manage billing and hand the lodge on next year. The lodge's dashboard, roll and subscription stay as they are.</p>
        <form class="invite ho-form" novalidate>
          <div class="field"><label><span>New account owner's email</span><input type="email" name="email" required list="ho-list-${esc(lodgeId)}" placeholder="worshipfulmaster@example.com"></label>
            <datalist id="ho-list-${esc(lodgeId)}">${m.data.filter(x=>x.user_id!==myId&&x.email).map(x=>`<option value="${esc(x.email)}">`).join("")}</datalist></div>
          <div class="field"><label><span>Then you become</span><select name="step"><option value="officer" selected>Officer</option><option value="member">Member</option><option value="remove">Off the roll</option></select></label></div>
          <button class="btn sm" type="submit">Hand over</button>
        </form>
        <p class="hint">If they aren't on the roll yet, they get an owner invite and you stay the account owner until they create their account with that email.</p>
        <p class="auth-msg ho-msg" role="status" aria-live="polite"></p>
      </details>`;
    const out=box.querySelector(".auth-msg"),again=()=>renderRoll(lodgeId,myId);
    const done=(r,ok)=>{if(r.error)msg(out,r.error.message,true);else again().then(()=>msg(box.querySelector(".auth-msg"),ok))};
    box.querySelectorAll("select[data-uid]").forEach(s=>s.addEventListener("change",async()=>
      done(await sb.from("lodge_members").update({role:s.value}).eq("lodge_id",lodgeId).eq("user_id",s.dataset.uid),"Role changed.")));
    box.querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",async()=>{
      if(!confirm("Remove this brother from the lodge account? They won't be able to sign in to it."))return;
      done(await sb.from("lodge_members").delete().eq("lodge_id",lodgeId).eq("user_id",b.dataset.remove),"Removed.");
    }));
    box.querySelectorAll("[data-cancel]").forEach(b=>b.addEventListener("click",async()=>
      done(await sb.from("lodge_invites").delete().eq("lodge_id",lodgeId).eq("email",b.dataset.cancel),"Invite cancelled.")));
    box.querySelector(".invite").addEventListener("submit",async e=>{
      e.preventDefault();
      const f=e.target,email=f.email.value.trim().toLowerCase();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return msg(out,"Enter the brother's email address.",true);
      done(await sb.from("lodge_invites").upsert({lodge_id:lodgeId,email,role:f.role.value}),`Invited ${email}. Let them know to create an account at ${location.host}/login.`);
    });
    /* hand the account to the next Worshipful Master: hand_over_lodge() in supabase/handover.sql */
    box.querySelector(".ho-form").addEventListener("submit",async e=>{
      e.preventDefault();
      const f=e.target,email=f.email.value.trim().toLowerCase(),step=f.step.value,hout=box.querySelector(".ho-msg");
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return msg(hout,"Enter the new account owner's email address.",true);
      const you={officer:"an officer",member:"a member",remove:"off the roll"}[step];
      if(!confirm(`Hand this lodge to ${email}? They become the account owner and you become ${you}${step==="remove"?"":" on this lodge"}.`))return;
      const {data,error}=await sb.rpc("hand_over_lodge",{lid:lodgeId,new_email:email,step_down:step});
      if(error)return msg(hout,/function .*hand_over_lodge|Could not find the function/i.test(error.message)?"Handing over isn't switched on yet. The LodgeNet owner needs to run supabase/handover.sql.":error.message,true);
      if(data==="invited"){await again();msg(box.querySelector(".handover").querySelector(".ho-msg"),`Sent ${email} an owner invite. Once they create an account at ${location.host}/login with that email, they become the account owner and you become ${you}.`);box.querySelector(".handover").open=true;return}
      box.innerHTML=`<h4>Lodge handed over</h4><p class="hint">${esc(email)} is now the account owner, and you're ${esc(you)}. Thank you for your service to the lodge.</p>`;
    });
  }

  async function init(){
    sb=await A.client();
    if(!sb){show("v-off");return}
    sb.auth.onAuthStateChange(ev=>{if(ev==="PASSWORD_RECOVERY"){recovering=true;show("v-reset")}});
    const s=await A.session();
    if(recovering&&s){show("v-reset");return}
    if(inviting&&s){
      const m=s.user.user_metadata||{};
      $("#head-title").textContent="You're invited";$("#head-text").textContent="Finish setting up your LodgeNet account.";
      $("#r-title").textContent="Welcome to LodgeNet";
      $("#r-text").textContent=`${m.invited_by?m.invited_by+" added you":"You've been added"} to ${m.invited_to||"your lodge"}'s dashboard as ${s.user.email}. Create a password so you can sign in any time.`;
      $("#r-text").hidden=false;$("#r-go").textContent="Create password and open the dashboard";
      show("v-reset");$("#r-pass").focus();return}
    if(s)return signedIn(s);
    show("v-out");
    window.LodgeNetOAuth.render($("#oauth-box"),back(),()=>{if(next)store.set(next)});
    if(HASH.get("error_description"))msg($("#a-msg"),HASH.get("error_description")+". Try again or ask for a new link.",true);
  }

  $("#f-auth").addEventListener("submit",async e=>{
    e.preventDefault();
    const out=$("#a-msg"),email=$("#a-email").value.trim(),password=$("#a-pass").value;
    if(!email||!password)return msg(out,"Enter your email and password.",true);
    if(mode==="up"&&password.length<8)return msg(out,"Use at least 8 characters for your password.",true);
    $("#a-go").disabled=true;msg(out,mode==="in"?"Signing in…":"Creating your account…");
    try{
      if(mode==="in"){
        const {data,error}=await sb.auth.signInWithPassword({email,password});
        if(error)return msg(out,error.message==="Invalid login credentials"?"That email and password don't match an account.":error.message,true);
        return signedIn(data.session,true);
      }
      store.set(next||"/start");
      const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:back()}});
      if(error)return msg(out,error.message,true);
      if(data.session)return signedIn(data.session);
      /* Supabase answers a sign-up for an email that already has an account with no identities, and sends no email */
      if(data.user&&Array.isArray(data.user.identities)&&!data.user.identities.length){
        setMode("in");$("#a-pass").value="";
        return msg(out,`${email} already has a LodgeNet account. Sign in with its password, or choose Forgot your password.`,true);
      }
      msg(out,`Check ${email} for a confirmation link. Open it on this device and it brings you back here signed in, ready to choose your plan.`);
    }finally{$("#a-go").disabled=false}
  });
  $("#a-forgot").addEventListener("click",async()=>{
    const out=$("#a-msg"),email=$("#a-email").value.trim();
    if(!email)return msg(out,"Enter your email above first, then choose Forgot your password.",true);
    const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:back()});
    msg(out,error?error.message:`If ${email} has an account, a reset link is on its way.`,!!error);
  });
  $("#f-reset").addEventListener("submit",async e=>{
    e.preventDefault();
    const out=$("#r-msg"),password=$("#r-pass").value;
    if(password.length<8)return msg(out,"Use at least 8 characters.",true);
    const {data,error}=await sb.auth.updateUser({password});
    if(error)return msg(out,error.message,true);
    recovering=false;
    const s=await A.session();signedIn(s||{user:data.user});
  });
  $("#sign-out").addEventListener("click",async()=>{await sb.auth.signOut({scope:"local"});location.href="/login"});
  setMode(new URLSearchParams(location.search).get("mode")==="up"?"up":"in");
  init();
})();
