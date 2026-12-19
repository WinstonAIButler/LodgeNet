// Publications tab → "Create with AI": Claude writes a one-page publication (flyer, information sheet, event or fundraiser
// flyer, program, announcement, poster) from what an officer asks for. It returns words in a fixed shape, and
// assets/pub-builder.js lays them out in the lodge's own colors, fonts and logo, so every piece is on-brand and fits one page.
// POST /api/publication {lodge_id, kind, brief, details, tone, qr:bool, context:{…}, previous?, change?} with an officer's token.
//   previous + change: revise an earlier draft ("make it shorter", "add the dinner price").
// Returns {doc:{kicker,headline,accent,subhead,intro,stats[],sections[],callout,footer_left,footer_right}, notes:[…], name}.
// Nothing is saved here; the officer saves the finished PDF to Publications. Needs ANTHROPIC_API_KEY (api/_anthropic.js).
const e=process.env;
const PUBLIC=require("./_public");
const anthropicKey=require("./_anthropic");
const SB_URL=e.SUPABASE_URL||e.NEXT_PUBLIC_SUPABASE_URL||PUBLIC.url;
const SB_ANON=e.SUPABASE_ANON_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY||e.SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||(SB_URL===PUBLIC.url?PUBLIC.key:"");
const MODEL="claude-opus-5-5";
const KINDS={flyer:"a one-page flyer",info:"a one-page information sheet that explains a program or cause in some depth",
  event:"a one-page event flyer",fundraiser:"a one-page fundraiser flyer",program:"a one-page printed program or agenda for a meeting, dinner or ceremony",
  announcement:"a one-page announcement or letter to members",poster:"a bold one-page poster with very few words"};
const TONES={warm:"warm and welcoming",formal:"dignified and formal",upbeat:"upbeat and energetic",plain:"plain and to the point"};

async function sb(path,token){
  const r=await fetch(SB_URL+path,{headers:{apikey:SB_ANON,Authorization:"Bearer "+token}});
  const t=await r.text(),d=t?JSON.parse(t):null;
  if(!r.ok)throw Object.assign(new Error((d&&(d.message||d.msg))||r.statusText),{status:r.status});
  return d;
}
function readBody(req){return new Promise((ok,no)=>{let b="";req.on("data",c=>b+=c);req.on("end",()=>ok(b));req.on("error",no)})}
const bad=(msg,status)=>Object.assign(new Error(msg),{status:status||400});
const str=(v,n)=>String(v==null?"":v).replace(/\s+/g," ").trim().slice(0,n);
const txt=(v,n)=>String(v==null?"":v).replace(/\r/g,"").trim().slice(0,n);

const S=(n)=>({type:"string",description:`at most ${n} characters`});
const schema={type:"object",additionalProperties:false,required:["name","doc","notes"],properties:{
  name:{type:"string",description:"a short file name for this publication, like 'Pancake Breakfast Flyer'"},
  notes:{type:"array",items:{type:"string"},description:"what the officer should check or fill in before printing: every [placeholder] you used, and any fact you weren't sure of"},
  doc:{type:"object",additionalProperties:false,required:["kicker","headline","accent","subhead","intro","stats","sections","callout","footer_left","footer_right"],properties:{
    kicker:{...S(48),description:"small label above the headline, e.g. 'RiteCare · Monthly giving'"},
    headline:{...S(40),description:"the first line of the headline, a few strong words"},
    accent:{...S(40),description:"the second line of the headline, shown in the highlight color; may be empty"},
    subhead:{...S(220),description:"one or two sentences under the headline"},
    intro:{...S(520),description:"an opening paragraph; may be empty for posters and programs"},
    stats:{type:"array",description:"at most 4. big-number facts. Only numbers the officer gave or that are well established; empty if none",
      items:{type:"object",additionalProperties:false,required:["value","label"],properties:{value:S(10),label:S(80)}}},
    sections:{type:"array",description:"at most 6",items:{type:"object",additionalProperties:false,required:["title","style","text","items"],properties:{
      title:S(40),style:{type:"string",enum:["text","bullets","steps","schedule"],description:"schedule: items are 'time | what' rows"},
      text:{...S(420),description:"the paragraph for style text; may be a short lead-in for the others"},
      items:{type:"array",description:"at most 8",items:S(140)}}}},
    callout:{type:"object",additionalProperties:false,required:["title","text","action"],properties:{
      title:S(48),text:S(260),action:{...S(40),description:"what the reader does, e.g. 'Scan to give monthly', 'RSVP by May 1'"}}},
    footer_left:S(120),footer_right:S(160)}}}};

const SYSTEM=`You write print publications for a Masonic lodge, club or other Masonic body, for its officers to print and hand out.
You return only the words, in the given shape; LodgeNet lays them out on one letter-size page in the body's own colors and logo.
It must fit on ONE page: keep it tight. A flyer or poster has at most 4 sections; an information sheet up to 6 short ones. No section over about 70 words.
Write in plain, warm American English that reads well aloud. Headline: a few strong words, not a sentence. Use the body's full name, never a number alone.
Facts: use only what the officer wrote, the organization details given, and facts about well-known Masonic charities and programs that you are confident are true and current. Never invent dates, times, prices, places, names, phone numbers, web addresses, statistics or quotes. When the piece needs a specific the officer didn't give, write a short placeholder in square brackets, like [Date] or [Ticket price], and list it in notes.
If a QR code will be printed, the callout tells the reader what scanning it does; don't print a web address yourself.
Never include ritual, passwords, signs, grips, obligations or any esoteric or degree work. Keep it suitable for the public.
footer_left: the body's name and city. footer_right: how to get in touch, from the details given (email, meeting place or schedule).
notes: a short checklist for the officer: every placeholder, and anything to double-check.`;

module.exports=async(req,res)=>{
  const send=(status,d)=>{res.statusCode=status;res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(d))};
  if(req.method!=="POST")return send(405,{error:"Use POST."});
  try{
    const KEY=anthropicKey();
    if(!KEY)return send(503,{error:"Creating publications with AI isn't switched on for this site yet."});
    if(!SB_URL||!SB_ANON)return send(503,{error:"Lodge accounts aren't switched on for this site yet."});
    const body=req.body&&typeof req.body==="object"?req.body:JSON.parse(await readBody(req)||"{}");
    const token=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
    if(!token)return send(401,{error:"Sign in first."});
    const user=await sb("/auth/v1/user",token).catch(()=>{throw bad("Your sign-in has expired. Sign in again.",401)});
    const lid=String(body.lodge_id||"");
    if(!/^[0-9a-f-]{36}$/i.test(lid))return send(400,{error:"Which lodge?"});
    const [mem]=await sb(`/rest/v1/lodge_members?select=role&lodge_id=eq.${lid}&user_id=eq.${user.id}`,token);
    if(!mem||!["owner","officer"].includes(mem.role))return send(403,{error:"Only the lodge's officers can create publications."});

    const kind=KINDS[body.kind]?body.kind:"flyer",brief=txt(body.brief,2000),details=txt(body.details,3000),change=txt(body.change,1200);
    if(!brief&&!change)return send(400,{error:"Say what the publication is for."});
    const c=body.context&&typeof body.context==="object"?body.context:{};
    const org=[["Name",str(c.name,120)],["Kind of body",str(c.org,80)],["City",[str(c.city,60),str(c.state,30)].filter(Boolean).join(", ")],
      ["Email",str(c.email,120)],["Meets",str(c.schedule,200)],["Website",str(c.website,200)],["Governing body",str(c.grand,120)],["Nonprofit EIN",str(c.ein,20)]]
      .filter(([,v])=>v).map(([k,v])=>`${k}: ${v}`).join("\n");
    const events=(Array.isArray(c.events)?c.events:[]).slice(0,8).map(x=>`- ${str(x.d,12)} ${str(x.time,20)} ${str(x.t,100)}`).join("\n");
    let ask=`Organization:\n${org||"(not given)"}${events?`\n\nUpcoming events on its calendar:\n${events}`:""}\n\nMake ${KINDS[kind]}. Tone: ${TONES[body.tone]||TONES.warm}.\n${body.qr?"A QR code will be printed in the callout.":"No QR code will be printed."}\n\nWhat it's for:\n${brief||"(see the earlier draft)"}${details?`\n\nDetails to include:\n${details}`:""}`;
    if(change&&body.previous&&typeof body.previous==="object")
      ask+=`\n\nHere is the current draft:\n${JSON.stringify(body.previous).slice(0,9000)}\n\nRevise it: ${change}\nKeep everything else the same unless the change needs it.`;

    const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{
        "Content-Type":"application/json","x-api-key":KEY,"anthropic-version":"2026-10-21",
        "anthropic-beta":"server-side-fallback-2026-07-01"},
      body:JSON.stringify({model:MODEL,max_tokens:8000,fallbacks:"default",thinking:{type:"adaptive"},
        output_config:{effort:"medium",format:{type:"json_schema",schema}},system:SYSTEM,messages:[{role:"user",content:ask}]})});
    const d=await r.json().catch(()=>null);
    if(!r.ok){console.error("publication: Claude API",r.status,d&&d.error);
      return send(502,{error:r.status===401||r.status===403?"LodgeNet's connection to Claude isn't working (its Anthropic API key was turned down). The site owner needs to put a new key in Vercel.":r.status===429||r.status===529?"Claude is busy right now. Try again in a minute.":"Claude couldn't write that just now. Try again."})}
    if(d.stop_reason==="refusal")return send(422,{error:"Claude declined to write this one. Try describing it differently."});
    const o=JSON.parse((d.content||[]).filter(b=>b.type==="text").map(b=>b.text).join(""));
    const D=o.doc||{};
    const doc={kicker:str(D.kicker,60),headline:str(D.headline,60),accent:str(D.accent,60),subhead:str(D.subhead,260),intro:str(D.intro,620),
      stats:(D.stats||[]).slice(0,4).map(s=>({value:str(s.value,12),label:str(s.label,100)})).filter(s=>s.value),
      sections:(D.sections||[]).slice(0,6).map(s=>({title:str(s.title,50),style:["text","bullets","steps","schedule"].includes(s.style)?s.style:"text",
        text:str(s.text,500),items:(s.items||[]).slice(0,8).map(i=>str(i,160)).filter(Boolean)})),
      callout:{title:str(D.callout&&D.callout.title,60),text:str(D.callout&&D.callout.text,300),action:str(D.callout&&D.callout.action,50)},
      footer_left:str(D.footer_left,140),footer_right:str(D.footer_right,180)};
    return send(200,{doc,kind,name:str(o.name,80)||"Publication",notes:(o.notes||[]).slice(0,10).map(n=>str(n,200)).filter(Boolean)});
  }catch(err){
    if(err.status&&err.status<500)return send(err.status,{error:err.message});
    console.error("publication",err);return send(500,{error:"Something went wrong. Try again."});
  }
};
