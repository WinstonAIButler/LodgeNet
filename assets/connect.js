/* Card payments: the lodge's or club's own Stripe account under LodgeNet (Stripe Connect Express), in Settings → Bank & payments.
   "Set up card payments" makes the account and opens Stripe's sign-up, where an officer enters the EIN, bank and identity;
   Stripe sends them back to ?stripe=done#settings and the card shows where it stands. Once Stripe lets the account take
   cards, a "Pay by card" button joins the other payment options everywhere (demo.js, event lodgenet:connect {on}).
   Server side: api/connect.js (status, onboard, dashboard) and api/pay.js (the payment itself). */
(function(){
  const $=s=>document.querySelector(s);
  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let st=null,busy=false,err="";

  async function call(action){
    const A=window.LodgeNetApp,C=A&&A.CLOUD;
    if(!C||!C.lodgeId)throw new Error("Sign in to the lodge's account to set up card payments.");
    const s=window.LodgeNetAuth&&await window.LodgeNetAuth.session();
    const r=await fetch("/api/connect",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+(s&&s.access_token)},
      body:JSON.stringify({action,lodge_id:C.lodgeId,name:(document.getElementById("f-name")||{}).value||""})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(d.error||"Stripe didn't answer. Try again in a minute.");
    return d;
  }
  const unit=()=>{const A=window.LodgeNetApp;return (window.LodgeOrg&&A&&A.CFG&&window.LodgeOrg.use(A.CFG.org).unit||"Lodge").toLowerCase()};

  function draw(){
    const box=$("#set-connect");if(!box)return;
    const C=window.LodgeNetApp&&window.LodgeNetApp.CLOUD,can=C&&C.canEdit&&["owner","officer"].includes(C.role||"owner");
    let line,acts="";
    if(!st)line="Checking Stripe…";
    else if(!st.connected){
      line=`Take cards on the ${esc(unit())}'s website, store, dues and fundraisers. The money goes straight to the ${esc(unit())}'s own bank through its own Stripe account. An officer signs up once on Stripe's page with the EIN, bank account and their own ID; LodgeNet never sees those.`;
      if(can)acts=`<button type="button" class="btn sm" data-cx="onboard">Set up card payments</button>`;
    }else if(st.charges_enabled){
      line=`<b class="cx-ok">On.</b> "Pay by card" shows with the other payment options. ${st.payouts_enabled?"Payouts go to the bank on file.":"Stripe still needs a little more before it pays out to the bank."}${st.livemode?"":" (Stripe test mode: no real money moves.)"}`;
      acts=`<button type="button" class="btn sm" data-cx="dashboard">Open Stripe (payments &amp; payouts)</button>${st.due?`<button type="button" class="btn line sm" data-cx="onboard">Finish what Stripe needs</button>`:""}`;
    }else{
      line=st.details_submitted?"Stripe is checking the details. This usually takes a few minutes, sometimes a day or two.":"Sign-up isn't finished yet. Pick up where you left off on Stripe's page.";
      if(can)acts=`<button type="button" class="btn sm" data-cx="onboard">${st.details_submitted?"Update details on Stripe":"Continue Stripe sign-up"}</button><button type="button" class="btn line sm" data-cx="status">Check again</button>`;
    }
    box.innerHTML=`<p class="hint">${line}</p>${acts?`<span class="row-acts">${acts}</span>`:""}${err?`<p class="hint cx-err" role="alert">${esc(err)}</p>`:""}`;
    box.querySelectorAll("[data-cx]").forEach(b=>{b.disabled=busy;b.onclick=()=>go(b.dataset.cx)});
  }
  function tell(){dispatchEvent(new CustomEvent("lodgenet:connect",{detail:{on:!!(st&&st.charges_enabled)}}))}

  async function go(action){
    if(busy)return;busy=true;err="";draw();
    try{
      if(action==="status"){st=await call("status");tell()}
      else{const d=await call(action);if(d.url){if(action==="dashboard")window.open(d.url,"_blank","noopener");else{location.href=d.url;return}}}
    }catch(e){err=e.message}
    busy=false;draw();
  }

  function start(){
    if(!$("#set-connect"))return;
    const q=new URLSearchParams(location.search),back=q.get("stripe");
    if(back){q.delete("stripe");history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash)}
    if(back==="retry"){go("onboard");return}
    const C=window.LodgeNetApp.CLOUD;if(!C||!C.lodgeId){st={connected:false};draw();return}
    draw();go("status");
  }
  /* demo.js sets up LodgeNetApp; wait for it */
  let n=0;(function wait(){if(window.LodgeNetApp)return start();if(++n<80)setTimeout(wait,150)})();
  window.LodgeNetConnect={refresh:()=>go("status"),get:()=>st};
})();
