/* LodgeNet sign-in. Accounts and lodge data live in Supabase (Auth + Postgres) once the deployment has it:
   /api/config hands over the project URL and public key, and without them the site stays browser-only.
   A lodge page loads it with data-app="/assets/demo.js /assets/dash.js" (scripts run in that order): the dashboard then opens only for that lodge's
   members and reads and saves the lodge's data in the account (window.LODGENET_CLOUD). */
(function(){
  const me=document.currentScript,app=me&&me.dataset.app;
  if(app)document.documentElement.classList.add("auth-wait");
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=no;document.body.appendChild(s)})}

  let clientP=null;
  function client(){
    if(!clientP)clientP=(async()=>{
      let cfg=null;
      try{const r=await fetch("/api/config",{cache:"no-store"});if(r.ok)cfg=await r.json()}catch(e){}
      if(!cfg||!cfg.url||!cfg.key)return null;
      window.LodgeNetAuth.billing=!!cfg.billing;window.LodgeNetAuth.ai=!!cfg.ai;window.LodgeNetAuth.cfg=cfg;window.LodgeNetAuth.plaid=!!cfg.plaid;window.LodgeNetAuth.plaidEnv=cfg.plaidEnv||"";
      if(!window.supabase)await loadScript("/assets/vendor/supabase.umd.min.js");
      /* the LodgeNet owner's dashboard (<html data-auth="owner">) keeps its own sign-in, apart from the lodge portal's,
         so signing in on one never signs you in, or switches accounts, on the other */
      const scope=document.documentElement.dataset.auth;
      return window.supabase.createClient(cfg.url,cfg.key,scope?{auth:{storageKey:"lodgenet-"+scope+"-auth"}}:undefined);
    })().catch(()=>null);
    return clientP;
  }
  async function session(){const sb=await client();if(!sb)return null;const {data}=await sb.auth.getSession();return data.session}
  /* [{role, lodge:{id,slug,name,number,city,state,plan,comped,billing_status}}] for the signed-in user */
  async function myLodges(){
    const sb=await client(),s=await session();if(!sb||!s)return [];
    const {data,error}=await sb.from("lodge_members").select("role,lodges(id,slug,name,number,city,state,plan,comped,billing_status)").eq("user_id",s.user.id);
    if(error)throw error;
    return (data||[]).filter(r=>r.lodges).map(r=>({role:r.role,lodge:r.lodges}));
  }
  /* which "Continue with …" sign-ins are switched on in Supabase (Authentication → Sign In / Providers) */
  let provP=null;
  function providers(){
    if(!provP)provP=client().then(async sb=>{
      const cfg=window.LodgeNetAuth.cfg;if(!sb||!cfg)return {};
      const r=await fetch(cfg.url+"/auth/v1/settings",{headers:{apikey:cfg.key}});
      return r.ok?((await r.json()).external||{}):{};
    }).catch(()=>({}));
    return provP;
  }
  window.LodgeNetAuth={client,session,myLodges,providers};

  function gate(title,body,cta){
    const shell=document.querySelector("[data-gate]"),band=shell||document.querySelector("#demo .wrap")||document.querySelector("main");
    if(shell)shell.className="gate-wrap";
    band.innerHTML=(shell?'<a class="side-brand" href="/"><img src="/assets/brand/lodgenet-crest.webp" alt="" width="34" height="37"><span>LodgeNet</span></a>':"")+`<div class="card auth-gate"><h3>${esc(title)}</h3><p class="hint">${esc(body)}</p>${cta?`<a class="btn" href="${esc(cta[1])}">${esc(cta[0])}</a>`:""}</div>`;
    document.documentElement.classList.remove("auth-wait");
  }
  /* the shared lodge page (lodge.html) takes its heading, and until the first save its Website fields, from the lodge account */
  function fromAccount(row){
    const full=row.name+(row.number?" No. "+row.number:""),place=[row.city,row.state].filter(Boolean).join(", ");
    document.title=full+" · LodgeNet";
    document.getElementById("lodge-title").textContent=full;
    document.getElementById("lodge-place").textContent="Lodge dashboard"+(place?" · "+place:"");
    if(!row.data)Object.assign(window.LODGE.form,{"f-name":row.name,"f-num":row.number||"","f-city":row.city||"",...(row.state?{"f-state":row.state}:{})});
  }
  async function bootLodge(){
    const slug=(window.LODGE||{}).slug,sb=await client();
    const open=()=>app.split(/\s+/).reduce((p,src)=>p.then(()=>loadScript(src)),Promise.resolve()).finally(()=>document.documentElement.classList.remove("auth-wait"));
    if(!sb||!slug){window.LODGENET_CLOUD=null;return open()}
    const s=await session(),login="/login?next="+encodeURIComponent(location.pathname+location.hash);
    if(!s)return gate("Sign in to open this lodge","This dashboard is for the lodge's brethren. Sign in with the email your lodge invited.",["Sign in",login]);
    try{await sb.rpc("claim_invites")}catch(e){}
    const {data:row,error}=await sb.from("lodges").select("id,name,number,city,state,plan,comped,billing_status,data,updated_at").eq("slug",slug).maybeSingle();
    if(error)return gate("Couldn't reach the lodge's account",error.message,["Try again",location.pathname]);
    if(!row)return gate("You're not on this lodge's roll yet",`You're signed in as ${s.user.email}. Ask the lodge's account owner to invite that email, then sign in again.`,["Your account","/login"]);
    const {data:mem}=await sb.from("lodge_members").select("role").eq("lodge_id",row.id).eq("user_id",s.user.id).maybeSingle();
    const role=mem?mem.role:"member";
    if(window.LODGE.fromAccount)fromAccount(row);
    window.LODGENET_CLOUD={role,lodgeId:row.id,canEdit:role==="owner"||role==="officer",plan:row.plan,
      /* the site can be published only once the plan is paid for, or comped with a plan code */
      sb,paid:!!row.comped||["active","trialing","past_due"].includes(row.billing_status),data:row.data,updatedAt:row.updated_at,email:s.user.email,
      async save(snap){
        /* officers sent with the open officer form since this page loaded (api/officer-form.js) come in first,
           so this save doesn't put the older list back over them */
        const D=window.LodgeNetDistrict;
        if(D&&D.adopt){try{const {data:cur}=await sb.from("lodges").select("data").eq("id",row.id).single();
          if(cur&&D.adopt(cur.data)){snap.districtOfficers=D.data();snap.districtFormSent=D.formSent()}
          snap.districtFormKey=D.formKey();
          /* set by LodgeNet, not on the dashboard: the lodge's own domain for the officer form */
          if(cur&&cur.data&&cur.data.districtFormDomain)snap.districtFormDomain=cur.data.districtFormDomain;
          if(cur&&cur.data&&cur.data.districtFormBrand)snap.districtFormBrand=cur.data.districtFormBrand}catch(e){}}
        const {data,error}=await sb.from("lodges").update({data:snap}).eq("id",row.id).select("updated_at");
        if(error)throw error;
        if(!data||!data.length)throw new Error("this account can't save this lodge");
        return data[0].updated_at;
      }};
    return open().then(welcome);
  }
  /* straight from /start: say where to begin */
  function welcome(){
    const q=new URLSearchParams(location.search);if(!q.has("welcome"))return;
    const site=q.get("import");q.delete("import");
    q.delete("welcome");history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash);
    const sec=document.querySelector('.sec[data-sec="website"]');if(!sec)return;
    const c=document.createElement("div");c.className="card";c.setAttribute("role","status");c.style.marginBottom="16px";
    c.innerHTML=`<h3 style="margin:0 0 6px">Welcome to LodgeNet. Let's build your website.</h3><p class="hint" style="margin:0 0 10px">Your name and details are already filled in below. Add your meeting times, officers, pictures and pages, or paste your current website's address under Start from your current website and we'll fill it in for you. ${window.LODGENET_CLOUD&&window.LODGENET_CLOUD.paid?"When it looks right, choose Publish.":"Publishing comes with a paid level; you can upgrade from Settings."}</p><button class="btn line sm" type="button">Got it</button>`;
    c.querySelector("button").addEventListener("click",()=>c.remove());
    /* their current website from /start: ready in "Start from your current website", one click to read it in */
    const imp=document.getElementById("imp-url");
    if(site&&/^https?:\/\//i.test(site)&&imp){imp.value=site;const d=imp.closest("details");if(d)d.open=true;
      const p=document.createElement("p");p.className="hint";p.style.margin="0 0 10px";
      p.textContent="We've put "+site+" into Start from your current website below. Choose Build from this site and we'll read it and fill in your new website for you.";
      c.querySelector("p").after(p)}
    sec.prepend(c);
    if(location.hash!=="#website")location.hash="website";
  }

  const ready=f=>document.readyState==="loading"?document.addEventListener("DOMContentLoaded",f):f();
  ready(()=>{if(app)bootLodge()});
})();
