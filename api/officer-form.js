// The open officer form (officer-form.html): anyone with a lodge's form link picks a lodge or body in its district
// and sends that body's officers for a year. They go straight into the lodge's data, which the District tab and the
// Blue Book read: districtOfficers[district][body][year] = [{t,n,p}], with districtFormSent[district][body][year] = {by,at}.
// The short link is /officers/<form key> (vercel.json sends it to officer-form.html); the key alone finds the lodge.
// A lodge's own domain for the form (data.districtFormDomain, e.g. thebluebook.club) opens it at / with no code:
// the page sends h=<host> instead of k and the domain finds the lodge.
// GET  /api/officer-form?k=<form key>[&l=<lodge slug>][&y=<year>]   or   ?h=<host>  → {lodge, district, year, extra, rosters, sent}
// POST /api/officer-form {l, k, y, district, body, rows:[{t,n,p}], who, reach}
// The form key (data.districtFormKey) is made on the District tab; making a new one turns the old link off.
// Needs SUPABASE_SERVICE_ROLE_KEY (the form's senders aren't signed in).
const e=process.env;
const PUBLIC=require("./_public");
const SB_URL=e.SUPABASE_URL||e.NEXT_PUBLIC_SUPABASE_URL||PUBLIC.url;
const SB_SERVICE=e.SUPABASE_SERVICE_ROLE_KEY||e.SUPABASE_SECRET_KEY||"";

async function sb(path,{method="GET",body}={}){
  const r=await fetch(SB_URL+path,{method,body:body&&JSON.stringify(body),
    headers:{apikey:SB_SERVICE,Authorization:"Bearer "+SB_SERVICE,"Content-Type":"application/json",Prefer:"return=representation"}});
  const t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch(x){d={message:t}}
  if(!r.ok)throw Object.assign(new Error((d&&(d.message||d.error))||r.statusText),{status:r.status});
  return d;
}
function readBody(req){return new Promise((ok,no)=>{let b="";req.on("data",c=>{b+=c;if(b.length>100000)no(new Error("Too much."))});req.on("end",()=>ok(b));req.on("error",no)})}
const str=(v,n)=>String(v==null?"":v).replace(/[\u0000-\u001f]/g," ").trim().slice(0,n);
const ID=/^[a-z0-9][a-z0-9-]{0,119}$/;
const KEY=/^[a-z0-9]{8,40}$/;
const sameKey=(a,b)=>typeof a==="string"&&a.length>=8&&a.length===String(b||"").length&&require("crypto").timingSafeEqual(Buffer.from(a),Buffer.from(String(b)));

const HOST=/^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
async function lodgeFor(slug,k,h){
  h=String(h||"").toLowerCase().replace(/^www\./,"");
  if(!k&&h&&HOST.test(h)&&!/(^|\.)lodgenet\.app$|\.vercel\.app$/.test(h)){
    const rows=await sb("/rest/v1/lodges?select=id,name,data&limit=2&data->>districtFormDomain=eq."+encodeURIComponent(h));
    return rows&&rows.length===1&&rows[0].data&&rows[0].data.districtFormKey?rows[0]:null;
  }
  if(!k||!KEY.test(k)||slug&&!ID.test(slug))return null;
  const rows=await sb("/rest/v1/lodges?select=id,name,data&limit=1&"+(slug?"slug=eq."+encodeURIComponent(slug):"data->>districtFormKey=eq."+encodeURIComponent(k)));
  const l=rows&&rows[0];
  return l&&l.data&&sameKey(l.data.districtFormKey,k)?l:null;
}
/* the district the lodge's District tab uses: the one it already keeps officers or bodies under, else none (the form says so) */
function districtOf(data){
  const keys=[...new Set([...Object.keys(data.districtOfficers||{}),...Object.keys(data.districtBodies||{})])];
  return keys[0]||"";
}

/* the year the form asks for: next year's officers from September on (Blue Book time), this year's before */
function formYear(){const n=new Date();return n.getFullYear()+(n.getMonth()>=8?1:0)}

module.exports=async(req,res)=>{
  const send=(status,d)=>{res.statusCode=status;res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");res.setHeader("X-Robots-Tag","noindex");res.end(JSON.stringify(d))};
  try{
    if(!SB_SERVICE)return send(503,{error:"The officer form isn't switched on for this site yet."});
    if(req.method==="GET"){
      const q=req.query||Object.fromEntries(new URL(req.url,"http://x").searchParams);
      const l=await lodgeFor(str(q.l,120),str(q.k,80),str(q.h,120));
      if(!l)return send(404,{error:"This link doesn't work. It may have been replaced; ask the lodge for the new one."});
      const d=l.data,dist=str(q.d,40)||districtOf(d),y=+q.y||formYear();
      const O=(d.districtOfficers||{})[dist]||{},S=(d.districtFormSent||{})[dist]||{};
      const rosters={},sent={};
      Object.keys(O).forEach(b=>{if(Array.isArray(O[b][y]))rosters[b]=O[b][y]});
      Object.keys(S).forEach(b=>{if(S[b]&&S[b][y])sent[b]={by:S[b][y].by,at:S[b][y].at}});
      /* the lodge's own look for the form: {name, logo, icon, color, dark}; only its own files and plain colors */
      const B=d.districtFormBrand||null,url=u=>typeof u==="string"&&/^\/assets\/[\w\/.-]+$/.test(u)?u:"";
      const brand=B&&url(B.logo)?{name:str(B.name,80),logo:url(B.logo),icon:url(B.icon),color:/^#[0-9a-f]{6}$/i.test(B.color)?B.color:"",dark:/^#[0-9a-f]{6}$/i.test(B.dark)?B.dark:""}:null;
      return send(200,{brand,lodge:l.name,district:dist,year:y,extra:((d.districtBodies||{})[dist]||[]).map(b=>({id:b.id,k:b.k,name:b.name})),rosters,sent});
    }
    if(req.method!=="POST")return send(405,{error:"Use GET or POST."});
    const body=req.body&&typeof req.body==="object"?req.body:JSON.parse(await readBody(req)||"{}");
    const l=await lodgeFor(str(body.l,120),str(body.k,80),str(body.h,120));
    if(!l)return send(404,{error:"This link doesn't work any more. Ask the lodge for the new one."});
    const y=+body.y,dist=str(body.district,40),bid=str(body.body,120),who=str(body.who,80);
    if(!(y>=2000&&y<=2100))return send(400,{error:"Which year is this for?"});
    if(!dist||!/^[A-Z]{2}-\d{1,3}$/.test(dist))return send(400,{error:"Which district is this for?"});
    if(!ID.test(bid))return send(400,{error:"Pick your lodge or body from the list."});
    if(!who)return send(400,{error:"Please put your name at the bottom."});
    if(!Array.isArray(body.rows)||body.rows.length>40)return send(400,{error:"That list doesn't look right."});
    const rows=body.rows.map(r=>({t:str(r&&r.t,80),n:str(r&&r.n,80),p:str(r&&r.p,40),e:/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(str(r&&r.e,120))?str(r&&r.e,120):""})).filter(r=>r.t||r.n);
    if(!rows.some(r=>r.n))return send(400,{error:"Fill in at least one officer's name."});
    /* read fresh and write back just after, so anything else saved meanwhile stays */
    const cur=(await sb("/rest/v1/lodges?select=data&id=eq."+l.id))[0].data||{};
    const O=cur.districtOfficers=cur.districtOfficers||{},S=cur.districtFormSent=cur.districtFormSent||{};
    ((O[dist]=O[dist]||{})[bid]=O[dist][bid]||{})[y]=rows;
    ((S[dist]=S[dist]||{})[bid]=S[dist][bid]||{})[y]={by:who,reach:str(body.reach,120),at:new Date().toISOString()};
    await sb("/rest/v1/lodges?id=eq."+l.id,{method:"PATCH",body:{data:cur}});
    return send(200,{ok:true});
  }catch(err){
    return send(err.status&&err.status<500?err.status:500,{error:err.message||"Something went wrong. Please try again."});
  }
};
