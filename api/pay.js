// "Pay by card" on a lodge's or club's website and dashboard, through its own Stripe Connect account (api/connect.js).
// GET /api/pay?l=<lodge id>&a=<dollars>&n=<what it's for>&r=<page to go back to>
//   with an amount: makes a Stripe Checkout payment that goes straight to the lodge's Stripe account and sends the payer there
//   without one:    a small page where the payer types the amount (donations, "give what you like")
//   ?done=1:        the thank-you page Stripe comes back to
// Optional LODGENET_CARD_FEE_PCT (for example 1) keeps that share of each payment for LodgeNet; unset, LodgeNet takes nothing.
// Stripe's own card fee comes out of the lodge's payout either way.
const e=process.env;
const PUBLIC=require("./_public");
const {stripeKey,stripe}=require("./_stripe");
const SB_URL=e.SUPABASE_URL||e.NEXT_PUBLIC_SUPABASE_URL||PUBLIC.url;
const SB_SERVICE=e.SUPABASE_SERVICE_ROLE_KEY||e.SUPABASE_SECRET_KEY||"";
const SITE=(e.LODGENET_SITE_URL||"https://www.lodgenet.app").replace(/\/$/,"");
const MIN=1,MAX=10000;

async function sb(path){
  const r=await fetch(SB_URL+path,{headers:{apikey:SB_SERVICE,Authorization:"Bearer "+SB_SERVICE}});
  if(!r.ok)throw new Error("lookup failed");
  return r.json();
}
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
/* only back to LodgeNet pages, so this can't be used to bounce people to someone else's site */
const safeBack=u=>{try{const x=new URL(u);return x.protocol==="https:"&&/(^|\.)lodgenet\.app$/i.test(x.hostname)?x.href:""}catch(e){return ""}};
function page(title,inner){
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="robots" content="noindex"><style>
body{margin:0;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;background:#f7f4ee;color:#1d2433;display:grid;place-items:center;min-height:100vh}
main{background:#fff;border:1px solid #e3ddd0;border-radius:10px;padding:32px;max-width:420px;width:calc(100% - 48px);box-sizing:border-box}
h1{font-size:22px;margin:0 0 6px}p{margin:0 0 16px;color:#4a5263}label{display:block;font-size:13px;font-weight:600;margin:14px 0 4px}
input{width:100%;box-sizing:border-box;font:inherit;padding:10px 12px;border:1px solid #cfc7b6;border-radius:6px}
.amt{display:flex;align-items:center;gap:6px}.amt span{font-weight:700}
button,.btn{display:inline-block;margin-top:18px;font:inherit;font-weight:700;padding:11px 18px;border:0;border-radius:6px;background:#1d2433;color:#fff;cursor:pointer;text-decoration:none}
small{display:block;margin-top:16px;color:#6b7280;font-size:12px}</style></head><body><main>${inner}</main></body></html>`;
}

module.exports=async(req,res)=>{
  const html=(status,t,inner)=>{res.statusCode=status;res.setHeader("Content-Type","text/html; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(page(t,inner))};
  try{
    const q=new URL(req.url,"https://x").searchParams;
    const lid=String(q.get("l")||"");
    if(!/^[0-9a-f-]{36}$/i.test(lid))return html(400,"Payment","<h1>That payment link isn't complete.</h1><p>Go back and try the button again.</p>");
    const key=await stripeKey();
    if(!key||!SB_SERVICE)return html(503,"Payment","<h1>Card payments aren't available right now.</h1><p>Please use one of the other ways to pay.</p>");
    const [[lodge],[row]]=await Promise.all([sb(`/rest/v1/lodges?select=slug,name,number&id=eq.${lid}`),sb(`/rest/v1/lodge_stripe?select=account_id,charges_enabled&lodge_id=eq.${lid}`)]);
    if(!lodge)return html(404,"Payment","<h1>That organization isn't on LodgeNet.</h1>");
    const name=lodge.name+(lodge.number&&!/club|valley/i.test(lodge.name)?" No. "+lodge.number:"");
    const back=safeBack(q.get("r"))||`${SITE}/site/${lodge.slug}`;

    if(q.get("done")){
      return html(200,"Thank you",`<h1>Thank you.</h1><p>Your payment to ${esc(name)} went through. Stripe emails you a receipt.</p><a class="btn" href="${esc(back)}">Back to ${esc(name)}</a>`);
    }
    if(!row||!row.charges_enabled)return html(409,"Payment",`<h1>${esc(name)} isn't taking cards yet.</h1><p>Please use one of the other ways to pay on their page.</p><a class="btn" href="${esc(back)}">Back</a>`);

    const note=String(q.get("n")||"").replace(/\s+/g," ").trim().slice(0,200);
    const raw=q.get("a");
    const amt=Math.round((+String(raw||"").replace(/[$,\s]/g,"")||0)*100)/100;
    if(!raw||!(amt>=MIN&&amt<=MAX)){
      const err=raw?`<p style="color:#a33">Enter an amount from $${MIN} to $${MAX.toLocaleString()}.</p>`:"";
      return html(raw?400:200,"Pay "+name,`<h1>Pay ${esc(name)}</h1><p>${esc(note||"Pay by card through Stripe.")}</p>${err}
        <form method="get" action="/api/pay"><input type="hidden" name="l" value="${esc(lid)}"><input type="hidden" name="r" value="${esc(back)}">
        <label for="a">Amount</label><div class="amt"><span>$</span><input id="a" name="a" inputmode="decimal" required autofocus placeholder="25.00" value="${raw&&err?"":esc(raw||"")}"></div>
        <label for="n">What it's for</label><input id="n" name="n" maxlength="200" value="${esc(note)}" placeholder="Donation">
        <button type="submit">Continue to card payment</button></form><small>Payments go straight to ${esc(name)} through Stripe.</small>`);
    }

    const cents=Math.round(amt*100),pct=Math.max(0,Math.min(10,+e.LODGENET_CARD_FEE_PCT||0));
    const fee=pct?Math.round(cents*pct/100):0;
    const what=note||"Payment to "+name;
    const s=await stripe(key,"/checkout/sessions",{mode:"payment",submit_type:/donat|gift|give/i.test(what)?"donate":"pay",
      line_items:{0:{quantity:1,price_data:{currency:"usd",unit_amount:cents,product_data:{name:what.slice(0,120),description:"Paid to "+name}}}},
      payment_intent_data:{on_behalf_of:row.account_id,transfer_data:{destination:row.account_id},...(fee?{application_fee_amount:fee}:{}),
        description:(what+" · "+name).slice(0,350),metadata:{lodge_id:lid,note:what.slice(0,200)}},
      metadata:{lodge_id:lid},
      success_url:`${SITE}/api/pay?done=1&l=${lid}&r=${encodeURIComponent(back)}`,cancel_url:back});
    res.statusCode=303;res.setHeader("Location",s.url);res.setHeader("Cache-Control","no-store");return res.end();
  }catch(err){
    console.error("pay:",String(err.message).replace(/rk_(live|test)_[^'\s]*/g,"rk_…"));
    return html(502,"Payment","<h1>Card payments didn't start.</h1><p>Please try again in a minute, or use another way to pay.</p>");
  }
};
