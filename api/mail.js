// The Email tab (assets/email.js): a lodge sends marketing and personal email to its members, sponsors, donors and lists.
// Two ways to send:
//   - "LodgeNet mail" (Resend): for list mail. From "<Lodge name>" <MAIL_FROM>, replies go to the lodge's own email.
//     Adds an Unsubscribe link and List-Unsubscribe headers, skips people who unsubscribed, capped per lodge per day.
//   - The lodge's own Gmail or Outlook, connected with OAuth: mail goes out from their real mailbox and shows in its
//     Sent folder. Best for personal emails to sponsors; kept under each provider's daily limit.
//
// POST /api/mail {action, lodge_id, ...} with an officer's or the account owner's Supabase access token:
//   status                    what's switched on, the lodge's connected mailboxes, today's counts, unsubscribed addresses
//   connect {provider}        an OAuth URL for google or microsoft; the browser goes there and comes back to GET below
//   disconnect {id}           forgets a mailbox (and revokes Google's token)
//   send {via, kind, subject, body, recipients:[{email,name,vars}], reply_to, from_name, address}
//                             via = "list" (Resend) or a mailbox id; up to 50 recipients a call; {{first_name}} etc. are
//                             filled in per person here; kind "list" adds the unsubscribe footer and skips unsubscribed people
//   optin {email}             takes an address off the unsubscribed list (when they ask to be back on)
//   draft {prompt, kind, audience, lodge}   Claude writes a subject and body
// GET  /api/mail?code=&state=   OAuth return: keeps the mailbox (refresh token encrypted) and goes back to the Email tab
// GET  /api/mail?u=<token>      Unsubscribe page; POST to the same address (the button, or a mail app's one-click) records it
//
// Environment: GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET (Gmail), MICROSOFT_CLIENT_ID + MICROSOFT_CLIENT_SECRET (Outlook),
// RESEND_API_KEY + MAIL_FROM (LodgeNet mail, e.g. lodges@mail.lodgenet.app on a domain verified in Resend),
// MAIL_SECRET (any long random string; signs links and encrypts tokens), SUPABASE_SERVICE_ROLE_KEY.
// OAuth redirect URI for both providers: https://www.lodgenet.app/api/mail (MAIL_REDIRECT_URI to change it).
const crypto=require("crypto");
const e=process.env;
const PUBLIC=require("./_public");
const SB_URL=e.SUPABASE_URL||e.NEXT_PUBLIC_SUPABASE_URL||PUBLIC.url;
const SB_ANON=e.SUPABASE_ANON_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY||e.SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||(SB_URL===PUBLIC.url?PUBLIC.key:"");
const SB_SERVICE=e.SUPABASE_SERVICE_ROLE_KEY||e.SUPABASE_SECRET_KEY||"";
const SITE=(e.MAIL_SITE||"https://www.lodgenet.app").replace(/\/$/,"");
const REDIRECT=e.MAIL_REDIRECT_URI||SITE+"/api/mail";
const SECRET=e.MAIL_SECRET||SB_SERVICE;
const CAP={google:+e.MAIL_CAP_GOOGLE||400,microsoft:+e.MAIL_CAP_MICROSOFT||250,list:+e.MAIL_CAP_LIST||1000};
const PER_CALL=50;
const on={google:!!(e.GOOGLE_CLIENT_ID&&e.GOOGLE_CLIENT_SECRET),microsoft:!!(e.MICROSOFT_CLIENT_ID&&e.MICROSOFT_CLIENT_SECRET),list:!!(e.RESEND_API_KEY&&e.MAIL_FROM)};
const MS_SCOPE="offline_access openid email User.Read Mail.Send";

/* ---------- helpers ---------- */
async function sb(path,{method="GET",body,token,prefer}={}){
  const key=token?SB_ANON:SB_SERVICE;
  const r=await fetch(SB_URL+path,{method,body:body&&JSON.stringify(body),
    headers:{apikey:key,Authorization:"Bearer "+(token||SB_SERVICE),"Content-Type":"application/json",Prefer:prefer||"return=representation"}});
  const t=await r.text(),d=t?JSON.parse(t):null;
  if(!r.ok)throw Object.assign(new Error((d&&(d.message||d.msg||d.error_description))||r.statusText),{status:r.status});
  return d;
}
const b64u=b=>Buffer.from(b).toString("base64").replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64u=s=>Buffer.from(String(s).replace(/-/g,"+").replace(/_/g,"/"),"base64");
const KEY=crypto.createHash("sha256").update("lodgenet-mail|"+SECRET).digest();
const mac=s=>b64u(crypto.createHmac("sha256",KEY).update(s).digest().subarray(0,18));
const sign=obj=>{const p=b64u(JSON.stringify(obj));return p+"."+mac(p)};
const unsign=t=>{const [p,m]=String(t||"").split(".");if(!p||!m)return null;
  const a=Buffer.from(mac(p)),b=Buffer.from(m);if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return null;
  try{return JSON.parse(unb64u(p).toString("utf8"))}catch(x){return null}};
function seal(text){const iv=crypto.randomBytes(12),c=crypto.createCipheriv("aes-256-gcm",KEY,iv);
  const enc=Buffer.concat([c.update(text,"utf8"),c.final()]);return "v1."+b64u(Buffer.concat([iv,c.getAuthTag(),enc]))}
function open(s){const b=unb64u(String(s).slice(3)),d=crypto.createDecipheriv("aes-256-gcm",KEY,b.subarray(0,12));
  d.setAuthTag(b.subarray(12,28));return Buffer.concat([d.update(b.subarray(28)),d.final()]).toString("utf8")}
const EMAIL=/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;
const clean=(s,n)=>String(s==null?"":s).replace(/[\r\n]+/g," ").trim().slice(0,n);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>new Date().toISOString().slice(0,10);
function readBody(req){return new Promise((ok,no)=>{let b="";req.on("data",c=>b+=c);req.on("end",()=>ok(b));req.on("error",no)})}
const form=o=>Object.entries(o).map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(v)).join("&");

/* ---------- the email itself ---------- */
/* {{first_name}}, {{name}}, {{lodge}} and whatever else the browser sends for each person; unknown ones go blank */
const fill=(tpl,vars)=>String(tpl||"").replace(/\{\{\s*([a-z_]+)\s*\}\}/gi,(x,k)=>vars[k.toLowerCase()]!=null?String(vars[k.toLowerCase()]):"");
/* plain text the officer typed → simple, readable HTML: paragraphs, line breaks, links, **bold** */
function toHtml(text){
  return String(text).trim().split(/\n\s*\n/).map(p=>"<p style=\"margin:0 0 14px\">"+esc(p)
    .replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>")
    .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g,'<a href="$1" style="color:#2f5d8a">$1</a>')
    .replace(/\n/g,"<br>")+"</p>").join("");
}
function render({subject,body,lodge,address,unsub}){
  const foot=[lodge&&esc(lodge),address&&esc(address)].filter(Boolean).join("<br>");
  const html=`<!doctype html><html><body style="margin:0;padding:0;background:#f4f1ea">
<div style="max-width:600px;margin:0 auto;padding:28px 22px;font:16px/1.55 Georgia,'Times New Roman',serif;color:#1d2433;background:#ffffff">
${toHtml(body)}
<hr style="border:0;border-top:1px solid #e3ded2;margin:26px 0 14px">
<p style="margin:0;font:12px/1.5 Arial,sans-serif;color:#6b7280">${foot}${unsub?`${foot?"<br>":""}Don't want these emails? <a href="${esc(unsub)}" style="color:#6b7280">Unsubscribe</a>.`:""}</p>
</div></body></html>`;
  const text=String(body).trim()+"\n\n--\n"+[lodge,address].filter(Boolean).join("\n")+(unsub?"\nUnsubscribe: "+unsub:"");
  return {subject,html,text};
}
const qp=s=>/^[\x20-\x7e]*$/.test(s)?s:"=?UTF-8?B?"+Buffer.from(s).toString("base64")+"?=";
function mime({from,to,reply,subject,html,text,headers}){
  const bd="ln"+crypto.randomBytes(8).toString("hex"),b64=t=>Buffer.from(t).toString("base64").replace(/.{76}/g,"$&\r\n");
  const head=[`From: ${from}`,`To: ${to}`,reply&&`Reply-To: ${reply}`,`Subject: ${qp(subject)}`,"MIME-Version: 1.0",
    ...Object.entries(headers||{}).map(([k,v])=>k+": "+v),`Content-Type: multipart/alternative; boundary="${bd}"`].filter(Boolean);
  return head.concat(["",`--${bd}`,"Content-Type: text/plain; charset=UTF-8","Content-Transfer-Encoding: base64","",b64(text),
    `--${bd}`,"Content-Type: text/html; charset=UTF-8","Content-Transfer-Encoding: base64","",b64(html),`--${bd}--`,""]).join("\r\n");
}
const addr=(name,email)=>{if(!name)return email;const n=String(name).replace(/["\\\r\n]/g,"");return (/^[\x20-\x7e]*$/.test(n)?'"'+n+'"':qp(n))+` <${email}>`};

/* ---------- providers ---------- */
async function token(acc){
  const rt=open(acc.token);
  if(acc.provider==="google"){
    const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:form({client_id:e.GOOGLE_CLIENT_ID,client_secret:e.GOOGLE_CLIENT_SECRET,refresh_token:rt,grant_type:"refresh_token"})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw Object.assign(new Error(d.error==="invalid_grant"?"Gmail needs you to connect this mailbox again.":"Gmail didn't answer. Try again."),{status:502,relink:d.error==="invalid_grant"});
    return d.access_token;
  }
  const r=await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:form({client_id:e.MICROSOFT_CLIENT_ID,client_secret:e.MICROSOFT_CLIENT_SECRET,refresh_token:rt,grant_type:"refresh_token",scope:MS_SCOPE})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(d.error==="invalid_grant"?"Outlook needs you to connect this mailbox again.":"Outlook didn't answer. Try again."),{status:502,relink:d.error==="invalid_grant"});
  if(d.refresh_token&&d.refresh_token!==rt)await sb(`/rest/v1/lodge_mail_accounts?id=eq.${acc.id}`,{method:"PATCH",body:{token:seal(d.refresh_token)},prefer:"return=minimal"});
  return d.access_token;
}
async function sendGmail(at,m){
  const r=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send",{method:"POST",
    headers:{Authorization:"Bearer "+at,"Content-Type":"application/json"},body:JSON.stringify({raw:b64u(mime(m))})});
  if(!r.ok){const d=await r.json().catch(()=>({}));throw new Error((d.error&&d.error.message)||"Gmail refused it")}
}
async function sendGraph(at,m){
  const r=await fetch("https://graph.microsoft.com/v1.0/me/sendMail",{method:"POST",headers:{Authorization:"Bearer "+at,"Content-Type":"application/json"},
    body:JSON.stringify({saveToSentItems:true,message:{subject:m.subject,body:{contentType:"HTML",content:m.html},
      toRecipients:[{emailAddress:{address:m.toEmail,name:m.toName||undefined}}],...(m.reply?{replyTo:[{emailAddress:{address:m.replyEmail}}]}:{})}})});
  if(!r.ok){const d=await r.json().catch(()=>({}));throw new Error((d.error&&d.error.message)||"Outlook refused it")}
}
async function sendResend(list){
  const r=await fetch("https://api.resend.com/emails/batch",{method:"POST",headers:{Authorization:"Bearer "+e.RESEND_API_KEY,"Content-Type":"application/json"},
    body:JSON.stringify(list.map(m=>({from:m.from,to:[m.toEmail],subject:m.subject,html:m.html,text:m.text,...(m.replyEmail?{reply_to:m.replyEmail}:{}),headers:m.headers})))});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(d.message||"LodgeNet mail didn't answer. Try again."),{status:502});
  return d;
}

/* ---------- pages (OAuth return, unsubscribe) ---------- */
function page(res,status,title,html){
  res.statusCode=status;res.setHeader("Content-Type","text/html; charset=utf-8");res.setHeader("Cache-Control","no-store");res.setHeader("X-Robots-Tag","noindex");
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<link rel="stylesheet" href="/assets/styles.css"></head><body><main style="max-width:520px;margin:14vh auto;padding:0 20px;text-align:center"><h1 style="font-family:var(--display)">${esc(title)}</h1>${html}</main></body></html>`);
}
async function oauthReturn(req,res,q){
  const st=unsign(q.get("state"));
  const back=(slug,msg)=>{res.statusCode=302;res.setHeader("Location",`/lodges/${encodeURIComponent(slug||"")}?mail=${encodeURIComponent(msg)}#email`);res.end()};
  if(!st||!st.l||Date.now()-st.t>20*60e3)return page(res,400,"That link expired",'<p class="hint">Go back to the Email tab and press Connect again.</p>');
  if(q.get("error"))return back(st.s,"cancelled");
  const code=q.get("code");if(!code)return back(st.s,"cancelled");
  let rt,email,name;
  if(st.p==="google"){
    const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:form({code,client_id:e.GOOGLE_CLIENT_ID,client_secret:e.GOOGLE_CLIENT_SECRET,redirect_uri:REDIRECT,grant_type:"authorization_code"})});
    const d=await r.json().catch(()=>({}));if(!r.ok||!d.refresh_token)return back(st.s,"failed");
    if(!/gmail\.send/.test(d.scope||""))return back(st.s,"noscope");
    const u=await (await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+d.access_token}})).json().catch(()=>({}));
    rt=d.refresh_token;email=u.email;name=u.name;
  }else{
    const r=await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:form({code,client_id:e.MICROSOFT_CLIENT_ID,client_secret:e.MICROSOFT_CLIENT_SECRET,redirect_uri:REDIRECT,grant_type:"authorization_code",scope:MS_SCOPE})});
    const d=await r.json().catch(()=>({}));if(!r.ok||!d.refresh_token)return back(st.s,"failed");
    const u=await (await fetch("https://graph.microsoft.com/v1.0/me?$select=displayName,mail,userPrincipalName",{headers:{Authorization:"Bearer "+d.access_token}})).json().catch(()=>({}));
    rt=d.refresh_token;email=u.mail||u.userPrincipalName;name=u.displayName;
  }
  if(!email||!EMAIL.test(email))return back(st.s,"failed");
  await sb("/rest/v1/lodge_mail_accounts?on_conflict=lodge_id,provider,email",{method:"POST",prefer:"resolution=merge-duplicates,return=minimal",
    body:{lodge_id:st.l,provider:st.p,email:email.toLowerCase(),name:clean(name,120)||null,token:seal(rt),created_by:st.u}});
  return back(st.s,"connected");
}
async function unsubscribe(req,res,q){
  const t=unsign(q.get("u"));
  if(!t||!t.l||!t.e)return page(res,400,"This unsubscribe link isn't complete",'<p class="hint">Reply to the email and ask to be taken off the list.</p>');
  const [lodge]=await sb(`/rest/v1/lodges?select=name&id=eq.${t.l}`).catch(()=>[]);
  const who=lodge&&lodge.name||"this lodge";
  if(req.method==="POST"){
    await sb("/rest/v1/lodge_mail_optouts?on_conflict=lodge_id,email",{method:"POST",prefer:"resolution=ignore-duplicates,return=minimal",body:{lodge_id:t.l,email:t.e}});
    return page(res,200,"You're unsubscribed",`<p>${esc(t.e)} won't get list emails from ${esc(who)} any more.</p><p class="hint">Changed your mind? Reply to any of their emails and ask to be put back on.</p>`);
  }
  /* a button, not the link itself, so mail scanners that open links don't unsubscribe anyone */
  return page(res,200,"Unsubscribe",`<p>Stop list emails from ${esc(who)} to <b>${esc(t.e)}</b>?</p>
<form method="post"><button class="btn" type="submit">Unsubscribe</button></form>`);
}

/* ---------- Claude writes a draft ---------- */
async function draft(body){
  const KEY_AI=require("./_anthropic")();if(!KEY_AI)throw Object.assign(new Error("The writing assistant isn't switched on."),{status:503});
  const prompt=clean(body.prompt,1500);if(!prompt)throw Object.assign(new Error("Say what the email is about."),{status:400});
  const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json","x-api-key":KEY_AI,"anthropic-version":"2026-10-21"},
    body:JSON.stringify({model:"claude-sonnet-5-5",max_tokens:2000,
      output_config:{format:{type:"json_schema",schema:{type:"object",additionalProperties:false,required:["subject","body"],
        properties:{subject:{type:"string"},body:{type:"string"}}}}},
      system:"You write emails for a Masonic lodge or related body (Scottish Rite, Shrine, OES and so on) to send to its members, sponsors, donors or the public. "+
        "Warm, plain, respectful and short: a few short paragraphs, no hype, no emoji, no hashtags. Plain text only; **bold** is allowed sparingly and links as bare URLs. "+
        "Use merge fields where they fit: {{first_name}} for the greeting (write 'Dear {{first_name}},' or 'Hello {{first_name}},'), {{lodge}} for the lodge's name, "+
        "and for sponsors {{level}} and {{business}}. Don't sign with a made-up name; sign off with the lodge's name or 'Fraternally,' and {{lodge}}. "+
        "Don't add an unsubscribe line or an address; LodgeNet adds those. Never invent facts, dates, prices or names that aren't in the request; leave a [bracketed blank] instead.",
      messages:[{role:"user",content:`Lodge: ${clean(body.lodge,160)}\nAudience: ${clean(body.audience,160)}\nKind: ${body.kind==="personal"?"a personal email to one person":"an email to a list"}\n\nWrite this email: ${prompt}`}]})});
  const d=await r.json().catch(()=>null);
  if(!r.ok)throw Object.assign(new Error(r.status===429||r.status===529?"The assistant is busy. Try again in a minute.":"The assistant couldn't answer just now."),{status:502});
  if(d.stop_reason==="refusal")throw Object.assign(new Error("The assistant can't write that one."),{status:422});
  const out=JSON.parse((d.content||[]).filter(b=>b.type==="text").map(b=>b.text).join(""));
  return {subject:clean(out.subject,200),body:String(out.body||"").slice(0,8000)};
}

/* ---------- newsletter pictures for the email edition ----------
   Gmail and Outlook don't show pictures kept inside an email, so the email edition links each newsletter picture
   through a signed address: GET /api/mail?p=<signed {l,t,i,b}> serves only that one picture from the lodge's data. */
async function nlPicture(res,q){
  const t=unsign(q.get("p"));
  const no=()=>{res.statusCode=404;res.setHeader("Cache-Control","no-store");res.end("")};
  if(!t||!/^[0-9a-f-]{36}$/i.test(t.l||""))return no();
  const [row]=await sb(`/rest/v1/lodges?select=data&id=eq.${t.l}`);
  const tab=row&&row.data&&(row.data.customTabs||[]).find(x=>x&&x.id===t.t);
  const iss=tab&&tab.c&&tab.c.newsletter&&(tab.c.newsletter.issues||[]).find(x=>x&&x.id===t.i);
  const blk=iss&&(iss.blocks||[]).find(x=>x&&x.id===t.b);
  const m=blk&&String(blk.pic||"").match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if(!m)return no();
  res.statusCode=200;res.setHeader("Content-Type",m[1]);res.setHeader("Cache-Control","public, max-age=86400");res.end(Buffer.from(m[2],"base64"));
}

module.exports=async(req,res)=>{
  const send=(status,d)=>{res.statusCode=status;res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(d))};
  const q=new URL(req.url,"https://x").searchParams;
  try{
    if(!SB_URL||!SB_SERVICE)return send(503,{error:"Email isn't set up on this site yet."});
    if(q.has("u"))return await unsubscribe(req,res,q);
    if(q.has("p"))return await nlPicture(res,q);
    if(req.method==="GET"&&(q.has("state")||q.has("code")))return await oauthReturn(req,res,q);
    if(req.method!=="POST")return send(405,{error:"Use POST."});
    const body=req.body&&typeof req.body==="object"?req.body:JSON.parse(await readBody(req)||"{}");
    const tok=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
    if(!tok)return send(401,{error:"Sign in first."});
    const user=await sb("/auth/v1/user",{token:tok}).catch(()=>{throw Object.assign(new Error("Your sign-in has expired. Sign in again."),{status:401})});
    const lid=String(body.lodge_id||"");
    if(!/^[0-9a-f-]{36}$/i.test(lid))return send(400,{error:"Which lodge?"});
    const [mem]=await sb(`/rest/v1/lodge_members?select=role&lodge_id=eq.${lid}&user_id=eq.${user.id}`);
    if(!mem||!["owner","officer"].includes(mem.role))return send(403,{error:"Only the lodge's officers can send its email."});
    const accounts=()=>sb(`/rest/v1/lodge_mail_accounts?select=id,provider,email,name,token,day,sent&lodge_id=eq.${lid}&order=created_at`);

    if(body.action==="status"){
      /* answers even before supabase/email.sql has been run (ready:false), so the tab can still show where to connect */
      let ready=true;const safe=p=>p.catch(()=>{ready=false;return []});
      const day=today(),acc=await safe(accounts());
      const [use]=await safe(sb(`/rest/v1/lodge_mail_usage?select=sent&lodge_id=eq.${lid}&day=eq.${day}`));
      const outs=await safe(sb(`/rest/v1/lodge_mail_optouts?select=email,at&lodge_id=eq.${lid}&order=at.desc&limit=2000`));
      return send(200,{on:ready?on:{google:false,microsoft:false,list:false},ready,cap:CAP,listSent:use?use.sent:0,optouts:outs,ai:!!require("./_anthropic")(),
        accounts:acc.map(a=>({id:a.id,provider:a.provider,email:a.email,name:a.name,sentToday:a.day===day?a.sent:0}))});
    }

    if(body.action==="connect"){
      const p=body.provider;if(!on[p]||p==="list")return send(503,{error:(p==="microsoft"?"Outlook":"Gmail")+" connections aren't switched on for LodgeNet yet."});
      const [lodge]=await sb(`/rest/v1/lodges?select=slug&id=eq.${lid}`);
      const state=sign({l:lid,u:user.id,p,s:lodge&&lodge.slug,t:Date.now()});
      const url=p==="google"?"https://accounts.google.com/o/oauth2/v2/auth?"+form({client_id:e.GOOGLE_CLIENT_ID,redirect_uri:REDIRECT,response_type:"code",
          scope:"openid email profile https://www.googleapis.com/auth/gmail.send",access_type:"offline",prompt:"consent",include_granted_scopes:"true",state})
        :"https://login.microsoftonline.com/common/oauth2/v2.0/authorize?"+form({client_id:e.MICROSOFT_CLIENT_ID,redirect_uri:REDIRECT,response_type:"code",
          scope:MS_SCOPE,prompt:"select_account",state});
      return send(200,{url});
    }

    if(body.action==="disconnect"){
      const [a]=(await accounts()).filter(x=>x.id===String(body.id||""));
      if(!a)return send(404,{error:"That mailbox isn't connected to this lodge."});
      if(a.provider==="google")try{await fetch("https://oauth2.googleapis.com/revoke?token="+encodeURIComponent(open(a.token)),{method:"POST"})}catch(x){}
      await sb(`/rest/v1/lodge_mail_accounts?id=eq.${a.id}`,{method:"DELETE",prefer:"return=minimal"});
      return send(200,{ok:true});
    }

    if(body.action==="optin"){
      const em=String(body.email||"").trim().toLowerCase();
      await sb(`/rest/v1/lodge_mail_optouts?lodge_id=eq.${lid}&email=eq.${encodeURIComponent(em)}`,{method:"DELETE",prefer:"return=minimal"});
      return send(200,{ok:true});
    }

    if(body.action==="draft")return send(200,await draft(body));

    /* signed picture addresses for a newsletter issue's email edition */
    if(body.action==="nlpics"){
      const t=String(body.tab||"").slice(0,80),i=String(body.issue||"").slice(0,80);
      const ids=(Array.isArray(body.ids)?body.ids:[]).slice(0,60).map(x=>String(x).slice(0,80));
      const urls={};ids.forEach(b=>{urls[b]=SITE+"/api/mail?p="+sign({l:lid,t,i,b})});
      return send(200,{urls});
    }

    if(body.action==="send"){
      const kind=body.kind==="personal"?"personal":"list";
      const subject=clean(body.subject,200),text=String(body.body||"").slice(0,20000);
      if(!subject||!text.trim())return send(400,{error:"Add a subject and a message."});
      const R=(Array.isArray(body.recipients)?body.recipients:[]).slice(0,PER_CALL)
        .map(r=>({email:String(r&&r.email||"").trim().toLowerCase(),name:clean(r&&r.name,120),vars:r&&typeof r.vars==="object"?r.vars:{}}))
        .filter(r=>EMAIL.test(r.email));
      if(!R.length)return send(400,{error:"No one to send to: add email addresses."});
      const lodge=clean(body.from_name,120),address=clean(body.address,240);
      const reply=EMAIL.test(String(body.reply_to||"").trim())?String(body.reply_to).trim():"";
      const outs=new Set((await sb(`/rest/v1/lodge_mail_optouts?select=email&lodge_id=eq.${lid}`)).map(o=>o.email));
      const results=[];const go=[];
      for(const r of R){if(kind==="list"&&outs.has(r.email))results.push({email:r.email,ok:false,skipped:"unsubscribed"});else go.push(r)}
      const day=today();
      const build=(r,from)=>{
        const vars={};Object.entries(r.vars).forEach(([k,v])=>{if(/^[a-z_]{1,30}$/i.test(k))vars[k.toLowerCase()]=clean(v,200)});
        vars.name=vars.name||r.name;vars.first_name=vars.first_name||String(r.name||"").replace(/^(?:R?W?B\.?|Bro\.?|Brother|Mr\.?|Mrs\.?|Ms\.?|Dr\.?)\s+/i,"").split(/\s+/)[0]||"friend";
        vars.lodge=vars.lodge||lodge;
        const unsub=kind==="list"?SITE+"/api/mail?u="+sign({l:lid,e:r.email}):"";
        const m=render({subject:fill(subject,vars),body:fill(text,vars),lodge,address,unsub});
        return {...m,from,toEmail:r.email,toName:r.name,to:addr(r.name,r.email),reply:reply&&addr(lodge,reply),replyEmail:reply,
          headers:unsub?{"List-Unsubscribe":`<${unsub}>`,"List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}:{}};
      };
      if(body.via==="list"){
        if(!on.list)return send(503,{error:"LodgeNet mail isn't switched on yet. Connect a Gmail or Outlook mailbox to send for now."});
        const [use]=await sb(`/rest/v1/lodge_mail_usage?select=sent&lodge_id=eq.${lid}&day=eq.${day}`);
        const left=CAP.list-(use?use.sent:0);
        if(left<go.length)return send(429,{error:`That's more than today's limit of ${CAP.list} list emails (${Math.max(0,left)} left). Send the rest tomorrow.`});
        if(go.length){
          const from=addr(lodge||"LodgeNet",e.MAIL_FROM);
          await sendResend(go.map(r=>build(r,from)));
          go.forEach(r=>results.push({email:r.email,ok:true}));
          await sb("/rest/v1/lodge_mail_usage?on_conflict=lodge_id,day",{method:"POST",prefer:"resolution=merge-duplicates,return=minimal",
            body:{lodge_id:lid,day,sent:(use?use.sent:0)+go.length}});
        }
        return send(200,{results});
      }
      const [a]=(await accounts()).filter(x=>x.id===String(body.via||""));
      if(!a)return send(404,{error:"That mailbox isn't connected any more. Pick another way to send."});
      if(!on[a.provider])return send(503,{error:"Sending from "+(a.provider==="google"?"Gmail":"Outlook")+" isn't switched on right now."});
      const sentToday=a.day===day?a.sent:0,left=CAP[a.provider]-sentToday;
      if(left<go.length)return send(429,{error:`${a.email} can send ${Math.max(0,left)} more today (limit ${CAP[a.provider]} a day, to keep the mailbox in good standing). Send the rest tomorrow, or use LodgeNet mail for big lists.`});
      let at;try{at=await token(a)}catch(err){return send(err.status||502,{error:err.message,relink:!!err.relink,id:a.id})}
      const from=addr(a.name||lodge,a.email);let n=0;
      for(const r of go){
        try{const m=build(r,from);await (a.provider==="google"?sendGmail:sendGraph)(at,m);results.push({email:r.email,ok:true});n++}
        catch(err){results.push({email:r.email,ok:false,error:clean(err.message,200)})}
      }
      if(n)await sb(`/rest/v1/lodge_mail_accounts?id=eq.${a.id}`,{method:"PATCH",prefer:"return=minimal",body:{day,sent:sentToday+n}});
      return send(200,{results});
    }

    return send(400,{error:"Unknown action."});
  }catch(err){
    console.error("mail:",err.message);
    return send(err.status&&err.status<600?err.status:500,{error:err.message||"Something went wrong."});
  }
};
