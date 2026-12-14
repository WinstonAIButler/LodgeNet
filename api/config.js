// Hands the browser the Supabase project URL and its public (anon / publishable) key.
// Both are meant to be public: Row Level Security in supabase/schema.sql is what guards the data.
// Never add the service role key here.
const PUBLIC=require("./_public");
module.exports=(req,res)=>{
  const e=process.env;
  const url=e.SUPABASE_URL||e.NEXT_PUBLIC_SUPABASE_URL||PUBLIC.url;
  const key=e.SUPABASE_ANON_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY||e.SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||(url===PUBLIC.url?PUBLIC.key:"");
  res.setHeader("Content-Type","application/json");
  res.setHeader("Cache-Control","no-store");
  /* billing: api/billing.js can run (it also needs a Stripe key, from Vercel or the owner's hub) */
  const billing=!!(e.SUPABASE_SERVICE_ROLE_KEY||e.SUPABASE_SECRET_KEY);
  /* ai: api/minutes.js can have Claude fill in the minutes from a recorded meeting */
  /* plaid: api/plaid.js can connect bank accounts to Treasury */
  const plaid=!!(e.PLAID_CLIENT_ID&&e.PLAID_SECRET&&billing);
  /* mail: api/mail.js can send from Gmail, Outlook or LodgeNet mail (the Email tab asks api/mail.js for the details) */
  const mail=!!(billing&&((e.GOOGLE_CLIENT_ID&&e.GOOGLE_CLIENT_SECRET)||(e.MICROSOFT_CLIENT_ID&&e.MICROSOFT_CLIENT_SECRET)||(e.RESEND_API_KEY&&e.MAIL_FROM)));
  res.end(JSON.stringify(url&&key?{url,key,billing,ai:!!require("./_anthropic")(),plaid,mail,plaidEnv:plaid?(/^prod/i.test(e.PLAID_ENV||"")?"production":"sandbox"):undefined}:{}));
};
