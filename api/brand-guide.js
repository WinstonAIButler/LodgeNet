// Match the website to a branding guide. An officer uploads the lodge's branding guide (a PDF or pictures of it) in the
// Website builder's Design panel; the browser turns each page into a picture (PDFs via pdf.js, at most 6 pages) and posts them here.
// Claude reads the guide and returns the website's look: main color, heading and text colors, the closest of LodgeNet's
// font pairings, button shape, header layout, and where the main logo sits on a page so the browser can cut it out.
// POST /api/brand-guide {lodge_id, pages:["data:image/jpeg;base64,…"]} with an officer's Supabase access token.
// Returns {color, accent, heading, text, font, btn, header, fonts_named:[…], colors:[{hex,name}], logo:{page,x,y,w,h}|null, summary}.
// Nothing is saved here: assets/site-builder.js applies it, and the officer can undo it.
// Needs an Anthropic API key in Vercel's environment variables (see api/_anthropic.js).
const e=process.env;
const PUBLIC=require("./_public");
const anthropicKey=require("./_anthropic");
const SB_URL=e.SUPABASE_URL||e.NEXT_PUBLIC_SUPABASE_URL||PUBLIC.url;
const SB_ANON=e.SUPABASE_ANON_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY||e.SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||(SB_URL===PUBLIC.url?PUBLIC.key:"");
const MODEL="claude-opus-5-5";
const MAX_PAGES=6,MAX_PAGE=900000;
/* the font pairings in assets/site-render.js (FONTS) */
const FONTS={modern:"Montserrat headings, Public Sans text (geometric sans)",classic:"Playfair Display headings, Source Sans text (high-contrast serif + sans)",
  heritage:"Cinzel headings, EB Garamond text (engraved capitals, old-style serif)",elegant:"Cormorant Garamond headings, Lato text (light elegant serif + sans)",
  bold:"Oswald headings, Open Sans text (condensed bold sans)",friendly:"Nunito throughout (rounded sans)",newspaper:"Merriweather headings, Merriweather Sans text (sturdy serif)",
  traditional:"Libre Baskerville throughout (classic book serif)",clean:"Inter throughout (neutral modern sans)",storybook:"Lora headings, Raleway text (soft serif + thin sans)",
  badge:"Oswald headings, Source Serif 4 text (condensed bold caps + traditional serif)",
  western:"Rye headings, Source Serif text (Old West display)"};

async function sb(path,token){
  const r=await fetch(SB_URL+path,{headers:{apikey:SB_ANON,Authorization:"Bearer "+token}});
  const t=await r.text(),d=t?JSON.parse(t):null;
  if(!r.ok)throw Object.assign(new Error((d&&(d.message||d.msg))||r.statusText),{status:r.status});
  return d;
}
function readBody(req){return new Promise((ok,no)=>{let b="";req.on("data",c=>b+=c);req.on("end",()=>ok(b));req.on("error",no)})}
const bad=(msg,status)=>Object.assign(new Error(msg),{status:status||400});
const hex=v=>/^#[0-9a-f]{6}$/i.test(v||"")?v.toLowerCase():"";
const frac=v=>Math.max(0,Math.min(1,+v||0));

const SYSTEM=`You read an organization's branding guide (brand book / style guide) and set up its website to match it.
Pick colors exactly as the guide gives them (convert RGB/CMYK/Pantone to the closest #rrggbb). The main color is the brand's primary color:
it fills the site's header bar, buttons and accents, so it must read well with white text; if the primary is very light, use the guide's darkest brand color instead.
Accent: the guide's secondary or highlight color (gold trim, rules, small highlights); if it has none, a color from the palette that sets off the main color.
Heading color: the color the guide uses for headings, or the main color. Text color: the guide's body-text color, or a near-black that fits the palette.
Font: pick the one LodgeNet font pairing that looks most like the guide's typefaces (name the guide's own fonts in fonts_named).
Buttons "square" if the guide's shapes are sharp-cornered, otherwise "rounded". Header "left" if the guide shows the logo left-aligned beside the name, otherwise "center".
Logo: the page (1-based) and box, as fractions of that page's width and height, around the clearest single full-color primary logo; a little margin is fine. null if there isn't one.
Summary: one or two plain sentences for the officer about what you matched.`;

const schema={type:"object",additionalProperties:false,required:["color","accent","heading","text","font","btn","header","fonts_named","colors","logo","summary"],properties:{
  color:{type:"string"},accent:{type:"string"},heading:{type:"string"},text:{type:"string"},
  font:{type:"string",enum:Object.keys(FONTS)},btn:{type:"string",enum:["rounded","square"]},header:{type:"string",enum:["center","left"]},
  fonts_named:{type:"array",items:{type:"string"}},
  colors:{type:"array",items:{type:"object",additionalProperties:false,required:["hex","name"],properties:{hex:{type:"string"},name:{type:"string"}}}},
  logo:{anyOf:[{type:"null"},{type:"object",additionalProperties:false,required:["page","x","y","w","h"],properties:{page:{type:"integer"},x:{type:"number"},y:{type:"number"},w:{type:"number"},h:{type:"number"}}}]},
  summary:{type:"string"}}};

module.exports=async(req,res)=>{
  const send=(status,d)=>{res.statusCode=status;res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(d))};
  if(req.method!=="POST")return send(405,{error:"Use POST."});
  try{
    const KEY=anthropicKey();
    if(!KEY)return send(503,{error:"Reading branding guides isn't switched on for this site yet."});
    if(!SB_URL||!SB_ANON)return send(503,{error:"Lodge accounts aren't switched on for this site yet."});
    const body=req.body&&typeof req.body==="object"?req.body:JSON.parse(await readBody(req)||"{}");
    const token=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
    if(!token)return send(401,{error:"Sign in first."});
    const user=await sb("/auth/v1/user",token).catch(()=>{throw bad("Your sign-in has expired. Sign in again.",401)});
    const lid=String(body.lodge_id||"");
    if(!/^[0-9a-f-]{36}$/i.test(lid))return send(400,{error:"Which lodge?"});
    const [mem]=await sb(`/rest/v1/lodge_members?select=role&lodge_id=eq.${lid}&user_id=eq.${user.id}`,token);
    if(!mem||!["owner","officer"].includes(mem.role))return send(403,{error:"Only the lodge's officers can change its website."});

    const pages=(Array.isArray(body.pages)?body.pages:[]).slice(0,MAX_PAGES).map(u=>{
      const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(u||""));
      return m&&m[2].length<=MAX_PAGE?{type:"image",source:{type:"base64",media_type:m[1],data:m[2]}}:null}).filter(Boolean);
    if(!pages.length)return send(400,{error:"Upload the branding guide as a PDF or a picture."});

    const content=[];pages.forEach((p,i)=>{content.push({type:"text",text:`Page ${i+1}:`},p)});
    content.push({type:"text",text:`LodgeNet's font pairings:\n${Object.entries(FONTS).map(([k,v])=>`- ${k}: ${v}`).join("\n")}\n\nSet up the website to match this branding guide.`});
    const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{
        "Content-Type":"application/json","x-api-key":KEY,"anthropic-version":"2026-10-21",
        "anthropic-beta":"server-side-fallback-2026-07-01"},
      body:JSON.stringify({model:MODEL,max_tokens:8000,fallbacks:"default",thinking:{type:"adaptive"},
        output_config:{effort:"medium",format:{type:"json_schema",schema}},system:SYSTEM,messages:[{role:"user",content}]})});
    const d=await r.json().catch(()=>null);
    if(!r.ok){console.error("brand-guide: Claude API",r.status,d&&d.error);
      return send(502,{error:r.status===401||r.status===403?"LodgeNet's connection to Claude isn't working (its Anthropic API key was turned down). The site owner needs to put a new key in Vercel.":r.status===429||r.status===529?"Claude is busy right now. Try again in a minute.":"Claude couldn't read that guide just now. Try again."})}
    if(d.stop_reason==="refusal")return send(422,{error:"Claude declined to read this file."});
    const o=JSON.parse((d.content||[]).filter(b=>b.type==="text").map(b=>b.text).join(""));
    const lg=o.logo&&o.logo.page>=1&&o.logo.page<=pages.length&&+o.logo.w>.02&&+o.logo.h>.02?
      {page:o.logo.page,x:frac(o.logo.x),y:frac(o.logo.y),w:frac(o.logo.w),h:frac(o.logo.h)}:null;
    return send(200,{color:hex(o.color),accent:hex(o.accent),heading:hex(o.heading),text:hex(o.text),font:FONTS[o.font]?o.font:"",btn:o.btn==="square"?"square":"rounded",
      header:o.header==="left"?"left":"center",fonts_named:(o.fonts_named||[]).slice(0,6).map(s=>String(s).slice(0,60)),
      colors:(o.colors||[]).slice(0,10).map(c=>({hex:hex(c.hex),name:String(c.name||"").slice(0,40)})).filter(c=>c.hex),logo:lg,summary:String(o.summary||"").slice(0,400)});
  }catch(err){
    if(err.status&&err.status<500)return send(err.status,{error:err.message});
    console.error("brand-guide",err);return send(500,{error:"Something went wrong reading the guide. Try again."});
  }
};
