// Bank connections for the Treasury tab, through Plaid.
// POST /api/plaid {action, lodge_id, ...} with an officer's or the account owner's Supabase access token.
//   link_token {item_id?}            starts Plaid Link in the browser (with item_id: sign in to that bank again)
//   exchange {public_token}          finishes Link: keeps the bank's access token server-side and returns the accounts
//   accounts                         every connected bank with its accounts and balances
//   sync {cursors:{item_id:cursor}}  new, changed and removed transactions since each cursor (the browser saves the
//                                    cursors with the ledger, so a failed save just re-imports the same entries)
//   disconnect {item_id}             removes the connection at Plaid and here
// Access tokens live in public.lodge_bank_items (supabase/plaid.sql), which only the service role can read; the browser
// only ever sees Plaid's item and account ids, names, last four digits, balances and transactions.
// Needs PLAID_CLIENT_ID, PLAID_SECRET and PLAID_ENV (sandbox or production; sandbox when unset), plus SUPABASE_SERVICE_ROLE_KEY.
// PLAID_REDIRECT_URI (for OAuth banks like Chase) must be https://<site>/plaid-oauth, registered in Plaid's dashboard too.
const e=process.env;
const PUBLIC=require("./_public");
const SB_URL=e.SUPABASE_URL||e.NEXT_PUBLIC_SUPABASE_URL||PUBLIC.url;
const SB_ANON=e.SUPABASE_ANON_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY||e.SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||(SB_URL===PUBLIC.url?PUBLIC.key:"");
const SB_SERVICE=e.SUPABASE_SERVICE_ROLE_KEY||e.SUPABASE_SECRET_KEY||"";
const PLAID_ENV=/^prod/i.test(e.PLAID_ENV||"")?"production":"sandbox";
const PLAID_HOST="https://"+PLAID_ENV+".plaid.com";

async function sb(path,{method="GET",body,token}={}){
  const key=token?SB_ANON:SB_SERVICE;
  const r=await fetch(SB_URL+path,{method,body:body&&JSON.stringify(body),
    headers:{apikey:key,Authorization:"Bearer "+(token||SB_SERVICE),"Content-Type":"application/json",Prefer:"return=representation"}});
  const t=await r.text(),d=t?JSON.parse(t):null;
  if(!r.ok)throw Object.assign(new Error((d&&(d.message||d.msg||d.error_description))||r.statusText),{status:r.status});
  return d;
}
async function plaid(path,body){
  const r=await fetch(PLAID_HOST+path,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(Object.assign({client_id:e.PLAID_CLIENT_ID,secret:e.PLAID_SECRET},body))});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(d.display_message||d.error_message||"The bank connection service didn't answer."),{status:502,code:d.error_code});
  return d;
}
function readBody(req){return new Promise((ok,no)=>{let b="";req.on("data",c=>b+=c);req.on("end",()=>ok(b));req.on("error",no)})}
const acct=a=>({id:a.account_id,name:a.official_name||a.name,mask:a.mask||"",type:a.type,subtype:a.subtype||"",
  current:a.balances&&a.balances.current,available:a.balances&&a.balances.available,currency:(a.balances&&a.balances.iso_currency_code)||"USD"});
const txn=t=>({id:t.transaction_id,account:t.account_id,date:t.date,name:t.merchant_name||t.name,amount:t.amount,pending:!!t.pending});

module.exports=async(req,res)=>{
  const send=(status,d)=>{res.statusCode=status;res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(d))};
  if(req.method!=="POST")return send(405,{error:"Use POST."});
  try{
    if(!e.PLAID_CLIENT_ID||!e.PLAID_SECRET)return send(503,{error:"Bank connections aren't switched on for LodgeNet yet."});
    if(!SB_URL||!SB_ANON||!SB_SERVICE)return send(503,{error:"Sign-in isn't fully set up on this site yet."});
    const body=req.body&&typeof req.body==="object"?req.body:JSON.parse(await readBody(req)||"{}");
    const token=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
    if(!token)return send(401,{error:"Sign in first."});
    const user=await sb("/auth/v1/user",{token}).catch(()=>{throw Object.assign(new Error("Your sign-in has expired. Sign in again."),{status:401})});
    const lid=String(body.lodge_id||"");
    if(!/^[0-9a-f-]{36}$/i.test(lid))return send(400,{error:"Which lodge?"});
    const [mem]=await sb(`/rest/v1/lodge_members?select=role&lodge_id=eq.${lid}&user_id=eq.${user.id}`);
    if(!mem||!["owner","officer"].includes(mem.role))return send(403,{error:"Only the lodge's officers can see or connect its bank accounts."});
    const items=()=>sb(`/rest/v1/lodge_bank_items?select=item_id,access_token,institution&lodge_id=eq.${lid}&order=created_at`);

    if(body.action==="link_token"){
      const [lodge]=await sb(`/rest/v1/lodges?select=name,number&id=eq.${lid}`);
      /* with item_id: "update mode" (as in plaid/quickstart, MIT), so an officer signs in to a bank again after its login
         expires, keeping the same connection and import cursor */
      let upd=null;
      if(body.item_id){upd=(await items()).find(x=>x.item_id===String(body.item_id));if(!upd)return send(404,{error:"That bank isn't connected to this lodge."})}
      const d=await plaid("/link/token/create",{client_name:"LodgeNet",language:"en",country_codes:["US"],user:{client_user_id:user.id},
        ...(upd?{access_token:upd.access_token}:{products:["transactions"],transactions:{days_requested:365}}),
        ...(e.PLAID_REDIRECT_URI?{redirect_uri:e.PLAID_REDIRECT_URI}:{})});
      return send(200,{link_token:d.link_token,env:PLAID_ENV,lodge:lodge&&lodge.name});
    }

    if(body.action==="exchange"){
      const pt=String(body.public_token||"");
      if(!/^public-[a-z]+-[0-9a-f-]+$/i.test(pt))return send(400,{error:"That bank connection didn't finish. Try Connect again."});
      const x=await plaid("/item/public_token/exchange",{public_token:pt});
      const a=await plaid("/accounts/get",{access_token:x.access_token});
      const inst=String(body.institution||"").slice(0,120)||"Bank";
      await sb("/rest/v1/lodge_bank_items",{method:"POST",body:{lodge_id:lid,item_id:x.item_id,access_token:x.access_token,institution:inst,created_by:user.id}});
      return send(200,{item:{item_id:x.item_id,institution:inst,accounts:a.accounts.map(acct)}});
    }

    if(body.action==="accounts"){
      const out=[];
      for(const it of await items()){
        try{const a=await plaid("/accounts/get",{access_token:it.access_token});out.push({item_id:it.item_id,institution:it.institution,accounts:a.accounts.map(acct)})}
        catch(err){out.push({item_id:it.item_id,institution:it.institution,accounts:[],error:err.code==="ITEM_LOGIN_REQUIRED"?"The bank needs you to sign in again. Press Reconnect.":err.message,relogin:err.code==="ITEM_LOGIN_REQUIRED"})}
      }
      return send(200,{items:out,env:PLAID_ENV});
    }

    if(body.action==="sync"){
      const cursors=body.cursors&&typeof body.cursors==="object"?body.cursors:{},out=[];
      for(const it of await items()){
        let cursor=typeof cursors[it.item_id]==="string"?cursors[it.item_id]:"",added=[],modified=[],removed=[],more=true,pages=0;
        try{
          while(more&&pages++<20){
            const d=await plaid("/transactions/sync",{access_token:it.access_token,count:500,...(cursor?{cursor}:{})});
            added=added.concat(d.added.map(txn));modified=modified.concat(d.modified.map(txn));removed=removed.concat(d.removed.map(r=>r.transaction_id));
            cursor=d.next_cursor;more=d.has_more;
          }
          out.push({item_id:it.item_id,institution:it.institution,cursor,added,modified,removed,more});
        }catch(err){out.push({item_id:it.item_id,institution:it.institution,error:err.message})}
      }
      return send(200,{items:out});
    }

    if(body.action==="disconnect"){
      const id=String(body.item_id||"");
      const [it]=(await items()).filter(x=>x.item_id===id);
      if(!it)return send(404,{error:"That bank isn't connected to this lodge."});
      try{await plaid("/item/remove",{access_token:it.access_token})}catch(err){/* already gone at Plaid: still forget it here */}
      await sb(`/rest/v1/lodge_bank_items?lodge_id=eq.${lid}&item_id=eq.${encodeURIComponent(id)}`,{method:"DELETE"});
      return send(200,{ok:true});
    }

    return send(400,{error:"Unknown action."});
  }catch(err){
    return send(err.status===401?401:err.status||500,{error:err.message});
  }
};
