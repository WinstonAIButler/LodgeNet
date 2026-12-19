// Card payments for a lodge or club through Stripe Connect (Express accounts under LodgeNet's Stripe platform).
// POST /api/connect {action, lodge_id} with an officer's or the account owner's Supabase access token.
//   status      is this lodge connected, and can it take cards and get paid out yet? (asks Stripe, so it's always current)
//   onboard     makes the lodge's Stripe account the first time, then returns Stripe's own sign-up page {url}, where an
//               officer enters the lodge's EIN, bank account and their own identity. LodgeNet never sees those.
//   dashboard   a one-time sign-in link to the lodge's Stripe Express dashboard (payouts, payments, bank) {url}
// The account id lives in public.lodge_stripe (supabase/stripe-connect.sql), which only the service role can read.
// Payments themselves go through api/pay.js. Needs STRIPE_SECRET_KEY with Connect switched on in that Stripe account.
const e=process.env;
const PUBLIC=require("./_public");
const {stripeKey,stripe}=require("./_stripe");
const SB_URL=e.SUPABASE_URL||e.NEXT_PUBLIC_SUPABASE_URL||PUBLIC.url;
const SB_ANON=e.SUPABASE_ANON_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY||e.SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||(SB_URL===PUBLIC.url?PUBLIC.key:"");
const SB_SERVICE=e.SUPABASE_SERVICE_ROLE_KEY||e.SUPABASE_SECRET_KEY||"";
const SITE=(e.LODGENET_SITE_URL||"https://www.lodgenet.app").replace(/\/$/,"");

async function sb(path,{method="GET",body,token,prefer}={}){
  const key=token?SB_ANON:SB_SERVICE;
  const r=await fetch(SB_URL+path,{method,body:body&&JSON.stringify(body),
    headers:{apikey:key,Authorization:"Bearer "+(token||SB_SERVICE),"Content-Type":"application/json",Prefer:prefer||"return=representation"}});
  const t=await r.text(),d=t?JSON.parse(t):null;
  if(!r.ok)throw Object.assign(new Error((d&&(d.message||d.msg||d.error_description))||r.statusText),{status:r.status});
  return d;
}
function readBody(req){return new Promise((ok,no)=>{let b="";req.on("data",c=>b+=c);req.on("end",()=>ok(b));req.on("error",no)})}
/* Stripe's message when the platform hasn't finished setting up Connect, said plainly */
function plain(err){
  const m=String(err&&err.message||"");
  if(/signed up for Connect|platform profile|connect.*(not|isn't) enabled|review the responsibilities/i.test(m))
    return Object.assign(new Error("Card payments aren't switched on for LodgeNet yet: the site owner needs to finish setting up Stripe Connect in Stripe's dashboard."),{status:503});
  /* a restricted key without the Connect permissions: say so without showing the key or LodgeNet's account id */
  if(/does not have the required permissions|connected_account_write|restricted key/i.test(m)){
    console.error("connect: Stripe key lacks permission:",m.replace(/rk_(live|test)_[^'\s]*/g,"rk_…"));
    return Object.assign(new Error("Card payments aren't switched on for LodgeNet yet: LodgeNet's Stripe key needs permission to set up club accounts. The site owner can turn that on in Stripe. Try again after that."),{status:503});
  }
  return err;
}
const view=(a,row)=>({connected:true,charges_enabled:!!a.charges_enabled,payouts_enabled:!!a.payouts_enabled,
  details_submitted:!!a.details_submitted,livemode:a.livemode!==false,
  due:((a.requirements&&a.requirements.currently_due)||[]).length,
  disabled_reason:(a.requirements&&a.requirements.disabled_reason)||"",since:row&&row.created_at});

module.exports=async(req,res)=>{
  const send=(status,d)=>{res.statusCode=status;res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(d))};
  if(req.method!=="POST")return send(405,{error:"Use POST."});
  try{
    const key=await stripeKey();
    if(!key)return send(503,{error:"Stripe isn't connected to this site yet."});
    if(!SB_URL||!SB_ANON||!SB_SERVICE)return send(503,{error:"Sign-in isn't fully set up on this site yet."});
    const body=req.body&&typeof req.body==="object"?req.body:JSON.parse(await readBody(req)||"{}");
    const token=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
    if(!token)return send(401,{error:"Sign in first."});
    const user=await sb("/auth/v1/user",{token}).catch(()=>{throw Object.assign(new Error("Your sign-in has expired. Sign in again."),{status:401})});
    const lid=String(body.lodge_id||"");
    if(!/^[0-9a-f-]{36}$/i.test(lid))return send(400,{error:"Which lodge?"});
    const [mem]=await sb(`/rest/v1/lodge_members?select=role&lodge_id=eq.${lid}&user_id=eq.${user.id}`);
    if(!mem||!["owner","officer"].includes(mem.role))return send(403,{error:"Only the lodge's officers can set up card payments."});
    const [row]=await sb(`/rest/v1/lodge_stripe?select=*&lodge_id=eq.${lid}`);
    const keep=a=>sb(`/rest/v1/lodge_stripe?lodge_id=eq.${lid}`,{method:"PATCH",prefer:"return=minimal",
      body:{charges_enabled:!!a.charges_enabled,payouts_enabled:!!a.payouts_enabled,details_submitted:!!a.details_submitted,updated_at:new Date().toISOString()}});

    if(body.action==="status"){
      if(!row)return send(200,{connected:false});
      const a=await stripe(key,"/accounts/"+row.account_id);
      await keep(a);
      return send(200,view(a,row));
    }

    if(body.action==="onboard"){
      const [lodge]=await sb(`/rest/v1/lodges?select=slug,name,number&id=eq.${lid}`);
      if(!lodge)return send(404,{error:"That lodge isn't on LodgeNet."});
      let acct=row&&row.account_id;
      if(!acct){
        const name=String(body.name||lodge.name||"").slice(0,120);
        const a=await stripe(key,"/accounts",{type:"express",country:"US",email:user.email||undefined,
          business_profile:{name,url:`${SITE}/site/${lodge.slug}`,product_description:"Dues, donations, fundraisers and merchandise for a Masonic organization."},
          capabilities:{card_payments:{requested:true},transfers:{requested:true}},
          metadata:{lodge_id:lid,slug:lodge.slug}}).catch(err=>{throw plain(err)});
        acct=a.id;
        await sb("/rest/v1/lodge_stripe",{method:"POST",prefer:"return=minimal",body:{lodge_id:lid,account_id:acct,created_by:user.id}});
      }
      const back=`${SITE}/lodges/${lodge.slug}`;
      const link=await stripe(key,"/account_links",{account:acct,type:"account_onboarding",
        refresh_url:back+"?stripe=retry#settings",return_url:back+"?stripe=done#settings"}).catch(err=>{throw plain(err)});
      return send(200,{url:link.url});
    }

    if(body.action==="dashboard"){
      if(!row)return send(400,{error:"Set up card payments first."});
      const l=await stripe(key,`/accounts/${row.account_id}/login_links`,{}).catch(err=>{throw plain(err)});
      return send(200,{url:l.url});
    }

    return send(400,{error:"Unknown action."});
  }catch(err){
    const x=plain(err);
    console.error("connect:",x.message);
    return send(x.status&&x.status<600?x.status:500,{error:x.message||"Something went wrong."});
  }
};
