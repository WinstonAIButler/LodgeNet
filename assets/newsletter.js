/* The "Newsletter" layout for a lodge's own tabs (custom-tabs.js): letter-size newsletter issues in the lodge's own look.
   Each issue has a masthead (month, issue number, title over a colored banner with the lodge's badge) and sections laid
   out two to a row the way the Waccamaw SRC newsletter is:
     story    a heading and writing, with a picture beside it (full width) or on its own (half width)
     brother  "Meet Your Brother": name, lodge, bio, his own words and a portrait
     dates    important dates and events: a list of dates plus a note (full width)
     photo    a picture with a caption
   Any section can start a new page; later pages carry a small header with the lodge's name and badge.
   The look comes from the lodge's brand (data.districtFormBrand: badge and colors), else its LodgeNet color, and can be
   changed under Look. Content lives in the tab's own data (t.c.newsletter). Pictures are kept as small JPEGs, like the
   Blue Book's. Print / Save as PDF opens the issue alone in a window and uses the browser's print. */
(function(){
  const PIC_W=1100,PIC_Q=.75,PAGE_W=816,PAGE_H=1056,CONTENT_W=PAGE_W-96;
  const FONTS="https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400;1,8..60,600&display=swap";
  /* fonts the ribbon can use: name -> [Google Fonts spec ("" = already loaded or on every computer), fallback] */
  const FACES={"Oswald":["","'Arial Narrow',sans-serif"],"Source Serif 4":["","Georgia,serif"],
    "Anton":["Anton","Impact,sans-serif"],"Bebas Neue":["Bebas+Neue","Impact,sans-serif"],"Montserrat":["Montserrat:ital,wght@0,400;0,700;1,400;1,700","Arial,sans-serif"],
    "Raleway":["Raleway:ital,wght@0,400;0,700;1,400;1,700","Arial,sans-serif"],"Cinzel":["Cinzel:wght@400;700","Georgia,serif"],
    "Cinzel Decorative":["Cinzel+Decorative:wght@400;700","Georgia,serif"],"Playfair Display":["Playfair+Display:ital,wght@0,400;0,700;1,400;1,700","Georgia,serif"],
    "EB Garamond":["EB+Garamond:ital,wght@0,400;0,700;1,400;1,700","Georgia,serif"],"Cormorant Garamond":["Cormorant+Garamond:ital,wght@0,400;0,700;1,400;1,700","Georgia,serif"],
    "Libre Baskerville":["Libre+Baskerville:ital,wght@0,400;0,700;1,400","Georgia,serif"],"Merriweather":["Merriweather:ital,wght@0,400;0,700;1,400;1,700","Georgia,serif"],
    "Lora":["Lora:ital,wght@0,400;0,700;1,400;1,700","Georgia,serif"],"Roboto Slab":["Roboto+Slab:wght@400;700","Georgia,serif"],
    "UnifrakturMaguntia":["UnifrakturMaguntia","serif"],"Great Vibes":["Great+Vibes","cursive"],
    "Georgia":["","serif"],"Arial":["","sans-serif"],"Times New Roman":["","serif"]};
  const face=n=>FACES[n]?`'${n}',${FACES[n][1]}`:`Oswald,'Arial Narrow',sans-serif`;
  const GZF="Playfair+Display:ital,wght@0,400;0,700;0,900;1,400;1,700";
  const fontsURL=b=>{const x=[...new Set([b.rtf,b.rsf])].map(n=>FACES[n]&&FACES[n][0]).concat(b.fq?b.fq.replace(/^family=/,"").split("&family="):[],b.gz?[GZF]:[]).filter(Boolean);return x.length?FONTS.replace("&display",x.map(s=>"&family="+s).join("")+"&display"):FONTS};
  const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
  const KINDS=[["story","Story"],["brother","Meet Your Brother"],["dates","Dates & events"],["cal","Calendar month"],["photo","Picture"],["quote","Pull quote"],["line","Line"],["summary","Meeting summary"]];
  const KN=Object.fromEntries(KINDS);
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const hex=v=>/^#[0-9a-f]{6}$/i.test(String(v||""))?v:"";
  const st={};const S=id=>st[id]||(st[id]={sel:null,open:null,look:false});

  /* writing: blank line = new paragraph, **bold**, *italic*, web addresses become links */
  function inline(s){
    return esc(s).replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g,"$1<i>$2</i>")
      .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g,'<a href="$1">$1</a>')
      .replace(/(^|[\s(])((?:www\.)?[a-z0-9-]+\.(?:org|com|net|club|app)(?:\/[^\s<]*)?)(?=[\s.,;:!?)]|$)/gi,(m,a,u)=>`${a}<a href="https://${u}">${u}</a>`);
  }
  const prose=s=>String(s||"").trim().split(/\n\s*\n/).map(p=>`<p>${inline(p.trim()).replace(/\n/g,"<br>")}</p>`).join("");

  /* ---------- the lodge's look ---------- */
  function brand(N){
    const A=window.LodgeNetApp,CFG=(A&&A.CFG)||{},B=CFG.districtFormBrand||{},L=N.look||{};
    /* the organization's brand (Settings → Branding guide, assets/brand.js) comes before LodgeNet's own look; the issue's own look still wins */
    const BR=window.LodgeNetBrand,OB=BR&&BR.get()||{},fc=BR&&BR.faces();
    if(fc){if(!FACES[fc.head])FACES[fc.head]=["","Georgia,serif"];if(!FACES[fc.body])FACES[fc.body]=["","system-ui,sans-serif"]}
    const orgLogo=A&&A.pics&&A.pics.logo;
    const name=L.name||B.name||(CFG.form&&CFG.form["f-name"])||CFG.name||"Our Lodge";
    return {name,logo:L.logo||B.logo||orgLogo||"/assets/brand/lodgenet-crest.webp",
      main:hex(L.main)||hex(OB.color)||hex(B.color)||hex(CFG.color)||"#8FC3E8",dark:hex(L.dark)||hex(OB.heading)||hex(B.dark)||"#0B1320",accent:hex(L.accent)||hex(OB.accent)||"#F5B51B",
      hf:fc?`'${fc.head}',Georgia,serif`:"Oswald,'Arial Narrow',sans-serif",bf:fc?`'${fc.body}',system-ui,sans-serif`:"'Source Serif 4',Georgia,serif",fq:fc?fc.q:"",
      /* the ribbon (the banner across the top of page 1): its own background and text colors, the badge on or off,
         or a picture of the lodge's own to use as the whole ribbon */
      rbg:hex(L.rbg),rtitle:hex(L.rtitle),rsub:hex(L.rsub),rbadge:L.rbadge!==false,rpic:typeof L.rpic==="string"?L.rpic:"",
      rbgk:["solid","fade","behind","only"].includes(L.rbgk)?L.rbgk:(L.rpic?"only":"solid"),rbg2:hex(L.rbg2),rdim:num(L.rdim,0,85,45),
      rlogo:typeof L.rlogo==="string"?L.rlogo:"",rlsize:num(L.rlsize,40,160,92),rlside:L.rlside==="right"?"right":"left",
      rtf:FACES[L.rtf]?L.rtf:fc?fc.head:"Oswald",rts:num(L.rts,20,72,42),rtcaps:L.rtcaps!==false,rtbold:L.rtbold!==false,
      rsf:FACES[L.rsf]?L.rsf:fc?fc.body:"Source Serif 4",rss:num(L.rss,10,40,24),rsit:L.rsit!==false,rsbold:!!L.rsbold,
      ralign:["left","center","right"].includes(L.ralign)?L.ralign:"left",rpad:num(L.rpad,4,48,12),rstripe:hex(L.rstripe),rsth:num(L.rsth,0,16,5),
      rtop:num(L.rtop,0,30,10),
      /* the Gazette style (Justin, 2026-12-19): an old-newspaper page, the emblem centred over a one-line title */
      gz:L.style==="gazette",gzlogo:typeof L.gzlogo==="string"?L.gzlogo:"",gzts:num(L.gzts,18,64,0),gzline:typeof L.gzline==="string"?L.gzline:"",gzlsize:num(L.gzlsize,50,180,104),gzbw:L.gzbw===true,gzemail:typeof L.gzemail==="string"?L.gzemail:"",gzmotto:typeof L.gzmotto==="string"?L.gzmotto:""};
  }
  /* dates & events: space between the date and the details, the date column's width (fixed widths let long dates wrap),
     and the space between one date and the next */
  const dlStyle=x=>{const g=num(x.dgap,4,120,16),w=num(x.dw,80,360,0),r=num(x.drow,2,40,4);
    return `grid-template-columns:${w?w+"px":"auto"} 1fr;gap:${r}px ${g}px;align-items:${x.dal==="top"?"baseline":"center"}`+(w?";--nl-dwrap:normal":"")};
  /* columns for any section (Justin, 2026-12-19): writing flows in 2 or 3 columns with a rule between; a list of dates
     becomes one row per date so the rows flow down the columns without splitting */
  const TC=x=>num(x.tc,1,4,1);
  const colCss=x=>TC(x)>1?`column-count:${TC(x)};column-gap:22px;column-rule:1px solid rgba(0,0,0,.3)`:"";
  const colB=x=>TC(x)>1?` style="${colCss(x)}"`:"";
  function colsDL(h,x){if(TC(x)<2)return h;const w=num(x.dw,80,360,0),g=num(x.dgap,4,120,16),r=num(x.drow,2,40,4);
    const row=`display:grid;grid-template-columns:${w?w+"px":"minmax(0,38%)"} minmax(0,1fr);column-gap:${g}px;break-inside:avoid;margin-bottom:${r}px;align-items:${x.dal==="top"?"baseline":"center"}`;
    return h.replace(/<div class="nl-dl"( style="[^"]*")?>([\s\S]*?)<\/div>/,(m0,st,inner)=>`<div class="nl-dl nl-dlc" style="display:block;${colCss(x)}">`+inner.replace(/<b([^>]*)>([\s\S]*?)<\/b><span([^>]*)>([\s\S]*?)<\/span>/g,`<div class="nl-dlr" style="${row}"><b$1 style="white-space:normal">$2</b><span$3>$4</span></div>`)+"</div>")}
  const num=(v,lo,hi,d)=>{v=v===""||v==null?NaN:+v;return v>=lo&&v<=hi?v:d};
  /* the ribbon (the banner across the top of page 1): its own background, logo, fonts and layout */
  function ribbonCSS(b){
    const bg=b.rbg||b.dark;
    const back=b.rbgk==="fade"?`linear-gradient(90deg,${bg},${b.rbg2||b.main})`
      :b.rbgk==="behind"&&b.rpic?`linear-gradient(rgba(0,0,0,${b.rdim/100}),rgba(0,0,0,${b.rdim/100})),url("${b.rpic}") center/cover,${bg}`:bg;
    return `.nl-ban{margin-top:${b.rtop}px;background:${back};display:flex;flex-direction:${b.rlside==="right"?"row-reverse":"row"};align-items:center;gap:20px;padding:${b.rpad}px 22px;position:relative;text-align:${b.ralign}}
.nl-ban>div{flex:1;min-width:0}
.nl-ban img{width:${b.rlsize}px;height:${b.rlsize}px;object-fit:contain;flex:none}
.nl-ban .t{font:${b.rtbold?700:400} ${b.rts}px/1.05 ${face(b.rtf)};letter-spacing:${b.rtcaps?".04em":".01em"};color:${b.rtitle||b.main};text-transform:${b.rtcaps?"uppercase":"none"}}
.nl-ban .s{font:${b.rsit?"italic ":""}${b.rsbold?700:400} ${b.rss}px/1.2 ${face(b.rsf)};color:${b.rsub||"#fff"};margin-top:8px}
.nl-gold{height:${b.rsth}px;background:${b.rstripe||b.accent}}.nl-rpic{display:block;width:100%;max-height:240px;object-fit:cover;margin-top:${b.rtop}px}`;
  }
  function ribbonHTML(I,b,logo){
    const lg=b.rlogo||logo;
    return (b.rbgk==="only"&&b.rpic?`<img class="nl-rpic" src="${b.rpic}" alt="${esc(I.title||"Newsletter")}">`
      :`<div class="nl-ban">${b.rbadge?`<img src="${esc(lg)}" alt="">`:""}<div><div class="t">${esc(I.title||"Newsletter")}</div>${I.sub?`<div class="s">${esc(I.sub)}</div>`:""}</div></div>`)+`<div class="nl-gold"></div>`;
  }
  /* the Gazette title stays on one line: once the fonts are in, shrink any title that runs past its line */
  const GZFIT=`function gzFit(r){r=r||document;r.querySelectorAll(".nl-g:not(.nl-free)").forEach(g=>{const K=[...g.children].filter(c=>c.offsetHeight),rows=[];K.forEach(c=>{c.classList.remove("gz-colr","gz-rowt","gz-first","gz-last");const t=c.offsetTop,w=rows.find(z=>Math.abs(z.t-t)<6);w?w.c.push(c):rows.push({t,c:[c]})});
    rows.forEach((w,i)=>{const hh=Math.max(...w.c.map(c=>c.offsetHeight)),L=Math.min(...w.c.map(c=>c.offsetLeft)),Rr=Math.max(...w.c.map(c=>c.offsetLeft));
      w.c.forEach(c=>{if(c.offsetLeft>L+4){c.classList.add("gz-colr");c.style.setProperty("--gzrh",hh+"px")}if(i&&rows[i-1].c.length>1){c.classList.add("gz-rowt");if(c.offsetLeft<=L+4)c.classList.add("gz-first");if(c.offsetLeft>=Rr-4)c.classList.add("gz-last")}})})});
  r.querySelectorAll(".gz-t").forEach(t=>{if(t.dataset.fixed)return;let z=parseFloat(t.style.fontSize)||36;while(z>14&&t.scrollWidth>t.parentNode.clientWidth+1){z-=.5;t.style.fontSize=z+"px"}})}`;
  const gzFit=new Function("r",GZFIT+";gzFit(r)");
  const abs=u=>{try{return new URL(u,location.href).href}catch(e){return u}};

  /* ---------- an issue, as pages of HTML (the same for the screen and for printing) ---------- */
  const CSS=b=>`
.nl-free>*{box-sizing:border-box}.nl-pg{width:${PAGE_W}px;height:${PAGE_H}px;background:#fff;color:${b.dark};position:relative;overflow:hidden;box-sizing:border-box;padding:34px 48px 44px;font:13.5px/1.45 ${b.bf};text-align:left}
.nl-pg *{box-sizing:border-box}
.nl-top{display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:12px;padding-bottom:8px;border-bottom:2px solid ${b.dark};font:600 13px ${b.hf};letter-spacing:.18em;text-transform:uppercase}
.nl-top .c{font:700 19px ${b.hf};letter-spacing:.08em;text-align:center}.nl-top .r{text-align:right}
${ribbonCSS(b)}
.nl-hd{display:flex;align-items:center;justify-content:space-between;padding-bottom:8px;border-bottom:2px solid ${b.dark}}
.nl-hd b{font:700 19px ${b.hf};letter-spacing:.08em;text-transform:uppercase}.nl-hd img{width:54px;height:54px;object-fit:contain}
.nl-hd span{font:600 12px ${b.hf};letter-spacing:.18em;text-transform:uppercase;color:#3C5A78}
.nl-g{display:flex;flex-wrap:wrap;gap:16px 28px;margin-top:18px;align-items:flex-start}
.nl-g>*{width:calc(50% - 14px);min-width:0}.nl-g>.nl-full{width:100%}.nl-pair{display:grid;grid-template-columns:1fr 1fr;gap:30px;align-items:start}
.nl-h{font:700 20px/1.15 ${b.hf};letter-spacing:.04em;text-transform:uppercase;margin:0 0 4px;color:${b.dark}}
.nl-r{height:3px;width:46px;background:${b.accent};margin:0 0 10px}
.nl-b p{margin:0 0 7px}.nl-b a{color:#2E7BA6}
.nl-pic{width:100%;display:block;object-fit:cover;border:1px solid #dde3ea}
.nl-wrap{display:flow-root}.nl-fl .nl-pic,.nl-pair .nl-pic{height:auto}.nl-fl{float:right;margin:2px 0 8px 22px}.nl-fl.left{float:left;margin:2px 22px 8px 0}
.nl-cap{font:italic 12.5px/1.4 ${b.bf};color:#3C5A78;margin-top:5px}
.nl-bro{border-top:3px solid ${b.main};background:#F7F9FB;padding:12px 14px}
.nl-bro .por{float:right;width:104px;height:auto;margin:0 0 8px 14px;border:3px solid #fff;box-shadow:0 0 0 1px #dde3ea}
.nl-bro .k{font-weight:700}.nl-bro q{font-style:italic;quotes:"\\201C" "\\201D"}
.nl-dates{border-top:3px solid ${b.main};padding-top:12px}
.nl-dl{display:grid;grid-template-columns:auto 1fr;gap:4px 16px;margin:2px 0 10px}.nl-dl b{font:600 14px ${b.hf};letter-spacing:.06em;text-transform:uppercase;white-space:var(--nl-dwrap,nowrap);color:#2E7BA6}
.nl-foot{position:absolute;left:52px;right:52px;bottom:18px;display:flex;justify-content:space-between;font:500 10.5px ${b.hf};letter-spacing:.18em;text-transform:uppercase;color:#7b8a99;border-top:1px solid #dde3ea;padding-top:6px}
.nl-calm{font:600 15px ${b.hf};letter-spacing:.14em;text-transform:uppercase;color:${b.dark};margin:2px 0 8px}
.nl-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-top:1px solid #c9d3dd;border-left:1px solid #c9d3dd}
.nl-cal>i{font:600 10.5px ${b.hf};letter-spacing:.14em;text-transform:uppercase;font-style:normal;text-align:center;padding:4px 0;background:${b.main};color:#fff;border-right:1px solid #c9d3dd}
.nl-cal>div{min-height:64px;padding:3px 4px;border-right:1px solid #c9d3dd;border-bottom:1px solid #c9d3dd;display:flex;flex-direction:column;gap:1px;min-width:0}
.nl-cal>div>b{font:600 11px ${b.hf}}.nl-cal>div>span{font-size:9.5px;line-height:1.2;border-left:2px solid ${b.main};padding-left:3px;overflow-wrap:anywhere}
.nl-sumd{margin:0 0 6px}.nl-k{font:700 11px ${b.hf};letter-spacing:.14em;text-transform:uppercase;color:${b.main};margin:0 0 2px}
.nl-deck{font-style:italic;margin:0 0 6px;font-size:1.08em}.nl-by{display:flex;align-items:center;gap:10px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;margin:0 0 10px}.nl-by::before,.nl-by::after{content:"";flex:1;border-top:1px solid currentColor;opacity:.6}
.nl-hs-l>.nl-h,.nl-hs-l .nl-h{font-size:26px}.nl-hs-xl>.nl-h,.nl-hs-xl .nl-h{font-size:36px;text-align:center}.nl-hs-xl .nl-deck,.nl-hs-xl .nl-k{text-align:center}
.nl-dc .nl-b>p:first-child::first-letter{float:left;font:700 3.4em/.8 ${b.hf};padding:4px 6px 0 0;color:${b.main}}
.nl-quote{margin:0;padding:10px 4px;border-top:1px solid ${b.dark};border-bottom:1px solid ${b.dark};text-align:center}.nl-quote p{font:italic 600 17px/1.3 ${b.hf};margin:0 0 4px}.nl-quote cite{font:600 11px ${b.bf};font-style:normal;letter-spacing:.12em;text-transform:uppercase}
.nl-boxed{border:1.5px solid ${b.dark};padding:0 12px 8px}.nl-boxed>div>.nl-h{margin:8px 0;text-align:center;font-size:15px;padding:0 0 4px;border-bottom:1px solid ${b.dark}}.nl-boxed .nl-r{display:none}
.nl-col{display:flex;flex-direction:column;gap:14px;min-width:0}.nl-g>.nl-col>*{width:100%}
.nl-bw .nl-pic,.nl-bw .por,.nl-bw.nl-sec .nl-pic{filter:grayscale(1) contrast(1.1)!important}.nl-color .nl-pic,.nl-color .por{filter:none!important}
.nl-line{display:flex;justify-content:center;color:${b.dark};box-sizing:border-box}.nl-line.v{min-height:160px}.nl-line.v>i{display:block}.nl-line.h{flex-direction:column;min-height:12px}.nl-line.h>i{display:block;width:100%}
.nl-bar{position:absolute;left:0;right:0;bottom:0;height:8px;background:linear-gradient(90deg,${b.main} 0 75%,${b.accent} 75%)}`+(b.gz?GZ(b):"");
  /* the Gazette: cream newsprint, Playfair headlines, thin rules between items, boxed notices, a ruled footer */
  const GZ=b=>{const ink="#1d1416",rule="#b7a98c",H="'Playfair Display','Bodoni 72',Didot,Georgia,serif";return `
.nl-pg{background:#F5EFE1;background-image:radial-gradient(rgba(120,90,40,.05) 1px,transparent 1.2px),radial-gradient(rgba(120,90,40,.035) 1px,transparent 1.2px);background-size:7px 7px,11px 11px;background-position:0 0,3px 5px;color:${ink};padding:22px 44px 52px}
.gz-top{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;font:12px ${b.bf};font-variant:small-caps;letter-spacing:.08em;padding-bottom:4px;border-bottom:1px solid ${ink}}.gz-top .r{text-align:right}
.gz-mast{display:grid;justify-items:center;gap:1px;padding:4px 0 0}.gz-mast img{width:${b.gzlsize}px;height:auto;display:block}
.gz-t{font-family:${H};font-weight:700;line-height:1.02;color:${b.dark};white-space:nowrap;letter-spacing:-.005em;text-align:center}
.gz-s{font:italic 14px ${b.bf};text-align:center;padding:2px 0 6px}
.gz-rule{border-top:3px solid ${b.dark};border-bottom:1px solid ${b.dark};height:6px;margin-bottom:4px}
.nl-g{gap:12px 26px;margin-top:8px}.nl-col{gap:10px}
.nl-sec{position:relative}.nl-col{position:relative}
.gz-colr::before{content:"";position:absolute;left:-13.5px;top:0;height:var(--gzrh,100%);border-left:1px solid ${rule}}
.gz-rowt::after{content:"";position:absolute;left:-13px;right:-13px;top:-8px;border-top:1px solid ${rule}}.gz-rowt.gz-first::after{left:0}.gz-rowt.gz-last::after{right:0}
.nl-k{font:700 12px ${b.bf};font-variant:small-caps;text-transform:none;letter-spacing:.1em;color:color-mix(in srgb,${b.dark} 65%,#b0569f)}
.nl-deck{font:italic 15px/1.3 ${b.bf};color:${ink}}.nl-by{font:12px ${b.bf};font-variant:small-caps;text-transform:none;letter-spacing:.1em;color:${ink}}
.nl-hs-xl>.nl-h,.nl-hs-xl .nl-h{font:700 35px/1.05 ${H};letter-spacing:-.01em;margin-bottom:3px}.nl-hs-l>.nl-h,.nl-hs-l .nl-h{font:700 26px/1.1 ${H}}
.nl-dc .nl-b>p:first-child::first-letter{font:700 46px/.8 ${H};color:${b.dark}}
.nl-quote{border-color:${ink}}.nl-quote p{font:italic 600 17px/1.3 ${H};color:${b.dark}}.nl-quote cite{font:12px ${b.bf};font-variant:small-caps;text-transform:none;letter-spacing:.1em;color:color-mix(in srgb,${b.dark} 65%,#b0569f)}
.nl-dlr>*{padding:3px 0;border-bottom:1px dotted ${rule}}.nl-dates .nl-dl{row-gap:0!important}.nl-dates .nl-dl>*{padding:3px 0;border-bottom:1px dotted ${rule}}.nl-dates .nl-dl>:nth-last-child(-n+2){border-bottom:0}
.gz-foot{display:grid;grid-template-columns:auto 1fr auto 1fr auto;align-items:center;gap:14px;bottom:10px;border-top:3px solid ${b.dark};padding-top:4px}.gz-foot img{width:30px;height:30px;object-fit:contain}.gz-foot b{font:700 18px ${H};letter-spacing:0;color:${b.dark};text-align:center}.gz-foot span{text-align:center}
.nl-h{font:700 19px/1.12 ${H};letter-spacing:0;text-transform:none;color:${ink};margin:0 0 5px}.nl-r{display:none}
.nl-pg{font-size:12px;line-height:1.36}.nl-b p{text-align:justify;hyphens:auto;margin:0 0 5px}.nl-dl b{white-space:normal}.nl-b a{color:${b.dark}}
.nl-pic{border:1px solid ${ink};padding:3px;background:#fff;box-sizing:border-box${b.gzbw?";filter:grayscale(1) contrast(1.12)":""}}.nl-cap{color:#3a2c30;font-size:11.5px;font-style:italic}${b.gzbw?`.nl-bro .por{filter:grayscale(1) contrast(1.1)}`:""}
.nl-bro{border:0;background:transparent;padding:0}.nl-bro .por{border:1px solid ${ink};box-shadow:none;padding:2px;background:#fff}
.nl-boxed{border:0;background:transparent;padding:0}.nl-boxed .nl-b p{text-align:left;hyphens:manual}
.nl-bro>.nl-h,.nl-dates>.nl-h,.nl-calsec>.nl-h,.nl-boxed>div>.nl-h{margin:0 0 5px;background:none;color:${ink};text-align:left;font:700 19px/1.12 ${H};letter-spacing:0;text-transform:none;padding:0;border:0}
.nl-dates{border:0;background:transparent;padding:0}.nl-dl b{font:700 13px ${b.bf};letter-spacing:0;text-transform:none;color:${b.dark}}
.nl-calsec{border:0;padding:0}.nl-calm{font:700 16px ${H};letter-spacing:0;text-transform:none}.nl-cal>i{background:${ink}}.nl-cal>div>span{border-left-color:${b.accent}}
.nl-hd{border-bottom:0;padding-bottom:0}.nl-hd b{font:700 22px ${H};letter-spacing:0;text-transform:none;color:${b.dark}}.nl-hd span{font:12px ${b.bf};font-variant:small-caps;letter-spacing:.08em;text-transform:none;color:${ink}}
.nl-hd+.nl-g{border-top:3px double ${b.dark};padding-top:10px}
.nl-foot{left:44px;right:44px;bottom:14px;border-top:3px solid ${b.dark};color:${ink};font:12px ${b.bf};font-variant:small-caps;letter-spacing:.08em;text-transform:none;padding-top:5px}.nl-bar{display:none}`};

  const pic=(p,h,cls="nl-pic")=>p&&p.pic?`<img class="${cls}" src="${p.pic}" alt=""${h?` style="height:${h}px"`:""}>`:"";
  /* Calendar month: drawn from the Event Calendar tab every time the issue is shown or printed, so it is always current.
     The month after the issue's (or the issue's own); everything on the calendar or only the lodge's own events. */
  function calItems(I,x){
    const a=issueStart(I||{}),y=a.getFullYear(),m=a.getMonth()+(x.mon==="this"?0:1),d0=new Date(y,m,1),Y=d0.getFullYear(),M=d0.getMonth(),EV=window.LodgeNetEvents,out={};
    if(EV&&EV._test&&EV.data){const all=EV._test.monthAll(EV.data(),Y,M);
      Object.keys(all).forEach(d=>{const L=all[d].filter(i=>x.show!=="ours"||i.src!=="org");if(L.length)out[d]=L.map(i=>({s:i.t,t:i.t,time:i.time||"",c:i.color}))})}
    else{const A=window.LodgeNetApp||{};(A.events||[]).forEach(e=>{const d=pISO(e.d);if(d&&d.getFullYear()===Y&&d.getMonth()===M)(out[d.getDate()]=out[d.getDate()]||[]).push({s:e.t,t:e.t,time:e.time||"",c:""})})}
    return {Y,M,out}}
  function calHTML(I,x){
    const {Y,M,out}=calItems(I,x),first=new Date(Y,M,1).getDay(),len=new Date(Y,M+1,0).getDate(),tm=s=>s&&!/not set|to be announced/i.test(s)?s:"";
    const cap=`<div class="nl-calm">${MONTHS[M]} ${Y}</div>`;
    if(x.lay==="list"){const ds=Object.keys(out).map(Number).sort((a,b)=>a-b);
      return cap+(ds.length?`<div class="nl-dl">${ds.map(d=>{const dt=new Date(Y,M,d);return `<b>${DOW[dt.getDay()]}, ${MONTHS[M].slice(0,3)} ${d}</b><span>${out[d].map(i=>esc(i.t)+(tm(i.time)?" · "+esc(tm(i.time)):"")).join("<br>")}</span>`}).join("")}</div>`:'<p class="nl-b">Nothing on the calendar yet.</p>')}
    let h=`<div class="nl-cal">${DOW.map(d=>`<i>${d}</i>`).join("")}`;for(let i=0;i<first;i++)h+="<div></div>";
    for(let d=1;d<=len;d++)h+=`<div><b>${d}</b>${(out[d]||[]).map(i=>`<span${i.c?` style="border-color:${i.c}"`:""}>${esc(i.s)}</span>`).join("")}</div>`;
    for(let i=(first+len)%7;i%7;i++)h+="<div></div>";
    return cap+h+"</div>"}
  /* Meeting summary (Justin, 2026-12-19): the written summary of the meeting picked by its date, from the Communications
     tab's minutes (the "Summary of the meeting" box), not the whole minutes. Read each time, so an edit there shows here. */
  /* editing on the page (Justin, 2026-12-19): while the editor draws the pages, each piece of writing is tagged with the
     field it came from, so a double-click there edits it in place */
  let EDIT=false;
  const E=(k,m)=>EDIT?` data-ed="${k}"${m?` data-edm="${m}"`:""}`:"";
  function sumStory(x){const C=commsData(),m=C.mins.find(z=>String(z.id)===String(x.min))||null,d=m&&pISO(m.date);
    /* x.text: the newsletter's own copy of the summary, edited for the public. It never changes the minutes, and once it
       exists a later change in the minutes doesn't show here (Justin, 2026-12-19). */
    const own=typeof x.text==="string"&&x.text.trim(),t=own?x.text.trim():m&&m.s?String(m.s["summary.text"]||"").trim():"";
    const date=t&&x.sd!==false&&d?`${longD(d)}, ${d.getFullYear()}`:"";
    if(!m&&!own)return Object.assign({},x,{k:"story",body:"*Pick the meeting in this section's settings.*",_ro:1});
    if(!t)return Object.assign({},x,{k:"story",body:`*The ${d?longD(d):""} meeting has no summary yet. Write it in the Communications tab, in "Summary of the meeting".*`,_ro:1});
    return Object.assign({},x,{k:"story",body:t,_sum:1,_date:date})}
  const minSum=x=>{const m=commsData().mins.find(z=>String(z.id)===String(x.min));return m&&m.s?String(m.s["summary.text"]||"").trim():""};
  function section(x,b,I){
    if(x.k==="summary")return section(sumStory(x),b,I);
    /* a small label over the heading, the heading, a line under it and a byline (Justin, 2026-12-19) */
    const H=(x.kick?`<div class="nl-k"${E("kick")}>${esc(x.kick)}</div>`:"")+(x.h?`<h3 class="nl-h"${E("h")}>${esc(x.h)}</h3><div class="nl-r"></div>`:"")
      +(x.deck?`<p class="nl-deck"${E("deck","il")}>${inline(x.deck)}</p>`:"")+(x.by?`<div class="nl-by"><span${E("by")}>${esc(x.by)}</span></div>`:"");
    const BE=x._ro?"":x._sum?E("text","md"):E("body","md");
    /* a line to put between columns or across the page (Justin, 2026-12-19) */
    if(x.k==="line"){const v=x.dir!=="h",w=num(x.lw,1,4,1),st=x.ls==="double"?"double":"solid",t=st==="double"?Math.max(3,w*3):w;
      return `<div class="nl-sec nl-line ${v?"v":"h"}"><i style="border-${v?"left":"top"}:${t}px ${st} currentColor"></i></div>`}
    if(x.k==="quote")return `<blockquote class="nl-sec nl-quote">${H}<p${colB(x)}${E("body","il")}>${inline(x.body||"")}</p>${x.who?`<cite${E("who")}>${esc(x.who)}</cite>`:""}</blockquote>`;
    if(x.k==="cal")return `<div class="nl-full nl-sec nl-calsec">${H}${x.lay==="list"?colsDL(calHTML(I,x),x):calHTML(I,x)}${x.body?`<div class="nl-b"${colB(x)}>${prose(x.body)}</div>`:""}</div>`;
    if(x.k==="story"){
      const cst=colB(x);
      const text=`<div>${H}${x._date?`<p class="nl-sumd"><i>${esc(x._date)}</i></p>`:""}<div class="nl-b"${cst}${BE}>${prose(x.body)}</div></div>`;
      if(!x.pic)return `<div class="${x.wide?"nl-full ":""}${x.box?"nl-boxed ":""}nl-sec">${text}</div>`;
      if(x.lay!=="beside"){const pw=num(x.pw,15,70,45);
        /* the picture floats in the corner and the heading and writing flow around it (Justin, 2026-12-17) */
        return `<div class="nl-full nl-wrap nl-sec"><figure class="nl-fl${x.side==="left"?" left":""}" style="width:${pw}%">${pic(x,0)}${x.cap?`<figcaption class="nl-cap"${E("cap")}>${esc(x.cap)}</figcaption>`:""}</figure>${H}<div class="nl-b"${BE}>${prose(x.body)}</div></div>`}
      /* two columns: the picture's column is its size, and the picture keeps its shape */
      const pw=num(x.pw,15,70,50),ph=`<figure style="margin:0">${pic(x,0)}${x.cap?`<figcaption class="nl-cap"${E("cap")}>${esc(x.cap)}</figcaption>`:""}</figure>`;
      return `<div class="nl-full nl-pair nl-sec" style="grid-template-columns:${x.side==="left"?`${pw}fr ${100-pw}fr`:`${100-pw}fr ${pw}fr`}">${x.side==="left"?ph+text:text+ph}</div>`;
    }
    if(x.k==="brother")return `<div class="${x.wide?"nl-full ":""}nl-bro nl-sec">${H}${x.pic?`<img class="por" src="${x.pic}" alt="" style="width:${num(x.pz,60,320,104)}px">`:""}<div class="nl-b"${colB(x)}>
      ${x.name?`<p><span class="k">Name:</span> <span${E("name")}>${esc(x.name)}</span></p>`:""}${x.lodge?`<p><span class="k">Lodge:</span> <span${E("lodge")}>${esc(x.lodge)}</span></p>`:""}
      ${x.bio?`<p><span class="k">Bio:</span> <span${E("bio","il")}>${inline(x.bio)}</span></p>`:""}${x.words?`<p><span class="k">In his own words:</span> <q><span${E("words","il")}>${inline(x.words)}</span></q></p>`:""}</div></div>`;
    if(x.k==="dates"){const it=(x.items||[]).filter(i=>i&&(i.d||i.w));
      return `<div class="nl-full nl-dates nl-sec">${H}${it.length?colsDL(`<div class="nl-dl" style="${dlStyle(x)}">${(x.items||[]).map((i,j)=>i&&(i.d||i.w)?`<b${E("items."+j+".d")}>${esc(i.d)}</b><span${E("items."+j+".w","il")}>${inline(i.w)}</span>`:"").join("")}</div>`,x):""}<div class="nl-b"${colB(x)}${E("body","md")}>${prose(x.body)}</div></div>`}
    if(x.k==="photo")return `<figure class="${x.wide?"nl-full ":""}nl-sec" style="margin:0">${x.pic?`<img class="nl-pic" src="${x.pic}" alt="" style="width:${x.pw?`${num(x.pw,15,100,100)/100*CONTENT_W}px;max-width:100%`:"100%"};height:auto;margin:0 auto">`:'<div class="nl-cap">Picture to come</div>'}${x.cap?`<figcaption class="nl-cap"${E("cap")}>${esc(x.cap)}</figcaption>`:""}</figure>`;
    return "";
  }
  /* sections split into pages wherever one is marked "starts a new page" */
  function pagesOf(I){const P=[[]];(I.blocks||[]).forEach((x,i)=>{if(x.pb&&P[P.length-1].length)P.push([]);P[P.length-1].push(x)});return P}
  /* a section marked "under" stacks below the one before it, in the same column */
  function cols(secs){const G=[];secs.forEach((x,i)=>{if(x.under&&i&&G.length)G[G.length-1].push(x);else G.push([x])});return G}
  function issueHTML(I,b,o={}){EDIT=!!o.edit;try{return issueHTML0(I,b,o)}finally{EDIT=false}}
  function issueHTML0(I,b,o){
    const logo=o.abs?abs(b.logo):b.logo,P=pagesOf(I),when=esc(I.when||""),no=I.no?(/^\d+$/.test(String(I.no).trim())?`Issue No. ${esc(I.no)}`:esc(I.no)):"";
    const gzt=I.title||"Newsletter",gzs=b.gzts||Math.max(20,Math.min(56,Math.floor(CONTENT_W/(gzt.length*.47))));
    const gzHead=()=>`<div class="gz-top"><span>${no}</span><span>${esc(b.gzline||b.name)}</span><span class="r">${when}</span></div>
      <div class="gz-mast">${b.rbadge?`<img src="${esc(o.abs?abs(b.gzlogo||b.logo):b.gzlogo||b.logo)}" alt="">`:""}<div class="gz-t" style="font-size:${gzs}px"${b.gzts?' data-fixed="1"':""}>${esc(gzt)}</div>${I.sub?`<div class="gz-s">${esc(I.sub)}</div>`:""}</div><div class="gz-rule"></div>`;
    return P.map((secs,n)=>`<div class="nl-pg">${n===0&&b.gz?gzHead():n===0?`<div class="nl-top"><span>${when}</span><span class="c">${esc(b.name)}</span><span class="r">${no}</span></div>
      ${ribbonHTML(I,b,logo)}`
      :`<div class="nl-hd"><b>${esc(b.name)}</b><span>${[when,no].filter(Boolean).join(" · ")}</span><img src="${esc(logo)}" alt=""></div>`}
      <div class="nl-g${I.free?" nl-free":""}">${(I.free?secs.map(x=>[x]):cols(secs)).map(G=>{const one=x=>{const h=section(x,b,I),sw=G.length>1?0:num(x.sw,20,100,0)||(x.k==="photo"&&x.pic&&+x.pw>50&&!x.wide?Math.min(100,+x.pw):0);
          /* width, a set height (never shorter than the writing: the type keeps its size and the words re-flow), heading size, drop cap */
          /* placed freely: where it was dragged on the page, in page pixels */
          const fr=I.free&&x.fx!=null;
          const css=[fr?`position:absolute;margin:0;left:${num(x.fx,0,PAGE_W,0)}px;top:${num(x.fy,0,PAGE_H,0)}px;width:${num(x.fw,4,PAGE_W,300)}px`:sw?`width:calc(${sw}% - ${(28*(1-sw/100)).toFixed(2)}px)`:"",+x.sh?`min-height:${num(x.sh,20,1000,0)}px`:""].filter(Boolean).join(";");
          const cls=[x.hs==="l"?"nl-hs-l":x.hs==="xl"?"nl-hs-xl":"",x.dc?"nl-dc":"",x.bw==="bw"?"nl-bw":x.bw==="color"?"nl-color":""].filter(Boolean).join(" ");
          let t=h;if(cls)t=t.replace(/^(<\w+[^>]*?class=")/,`$1${cls} `);
          const tag=(t.match(/^<[^>]*>/)||[""])[0];
          if(css&&/ style="/.test(tag))t=t.replace(/ style="/,` style="${css};`);else if(css)t=t.replace(/^(<\w+)/,`$1 style="${css}"`);
          return o.edit?t.replace(/^(<\w+)/,`$1 data-nid="${esc(x.id)}"`):t};
        if(G.length===1)return one(G[0]);
        /* sections stacked in one column share the first one's width */
        const sw=num(G[0].sw,20,100,0)||50;
        return `<div class="nl-col"${o.edit?` data-cw="${esc(G[0].id)}"`:""} style="width:calc(${sw}% - ${(28*(1-sw/100)).toFixed(2)}px)">${G.map(one).join("")}</div>`}).join("")}</div>
      ${b.gz&&(b.gzemail||b.gzmotto)?`<div class="nl-foot gz-foot"><img src="${esc(logo)}" alt=""><span>${b.gzemail?"Connect with us":esc(b.name)}</span><b>${esc(b.gzemail)}</b><span>${esc(b.gzmotto)}${P.length>1?` · Page ${n+1} of ${P.length}`:""}</span><img src="${esc(logo)}" alt=""></div>`:`<div class="nl-foot"><span>${esc(b.name)}</span><span>${esc(I.title||"Newsletter")}${when?" · "+when:""}</span><span>${n+1}${P.length>1?" of "+P.length:""}</span></div>`}<div class="nl-bar"></div></div>`).join("");
  }

  /* what was typed on the page, back to the field's plain text: paragraphs, line breaks, **bold** and *italic* */
  function toMd(el,multi){
    const walk=n=>[...n.childNodes].map(c=>{if(c.nodeType===3)return c.nodeValue.replace(/\u00a0/g," ");if(c.nodeType!==1)return "";
      const t=c.tagName,inn=walk(c);
      if(t==="BR")return "\n";if(t==="B"||t==="STRONG")return inn.trim()?`**${inn}**`:inn;if(t==="I"||t==="EM")return inn.trim()?`*${inn}*`:inn;
      if((t==="P"||t==="DIV")&&multi)return "\u0001"+inn+"\u0001";return inn}).join("");
    let v=walk(el);
    v=multi?v.split(/\u0001+/).map(p=>p.replace(/[ \t]+\n/g,"\n").trim()).filter(Boolean).join("\n\n"):v.replace(/\u0001/g,"").replace(/\s*\n\s*/g," ");
    return v.replace(/[ \t]{2,}/g," ").trim()}

  /* ---------- pictures: shrunk to a small JPEG so the lodge's data stays light ---------- */
  function shrink(file,max){return new Promise((ok,no)=>{const img=new Image(),url=URL.createObjectURL(file);
    img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
      const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);ok(c.toDataURL("image/jpeg",PIC_Q))};
    img.onerror=()=>{URL.revokeObjectURL(url);no(new Error("That picture couldn't be read."))};img.src=url})}
  function pngOf(file){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(file)})}

  /* ---------- a new issue: next month and number, with the sections of the last one emptied ---------- */
  function nextWhen(w){const m=String(w||"").match(/([A-Za-z]+)\s+(\d{4})/);const now=new Date();
    if(!m)return MONTHS[now.getMonth()]+" "+now.getFullYear();
    const i=MONTHS.findIndex(x=>x.toLowerCase()===m[1].toLowerCase());if(i<0)return MONTHS[now.getMonth()]+" "+now.getFullYear();
    const d=new Date(+m[2],i+1,1);return MONTHS[d.getMonth()]+" "+d.getFullYear()}
  function blank(k){return {id:"s-"+uid(),k,h:{story:"New story",brother:"Meet Your Brother",dates:"Important Dates & Events",cal:"Calendar of Events",photo:"",quote:"",line:"",summary:"Summary of the Meeting"}[k],body:"",items:k==="dates"?[{d:"",w:""}]:undefined,...(k==="cal"?{mon:"next",show:"all",lay:"grid"}:{}),...(k==="line"?{dir:"v",sh:420}:{}),...(k==="summary"?{min:(()=>{const M=commsData().mins;return ((M.find(m=>m.s&&String(m.s["summary.text"]||"").trim())||M[0]||{}).id)})()}:{})}}
  function newIssue(N){
    const last=N.issues[N.issues.length-1];
    const I={id:"i-"+uid(),when:nextWhen(last&&last.when),no:last?(+last.no||N.issues.length)+1:1,title:last?last.title:"Newsletter",sub:last?last.sub:"",
      blocks:last?last.blocks.map(x=>({id:"s-"+uid(),k:x.k,h:x.h,pb:x.pb,side:x.side,wide:x.wide,ph:x.ph,dgap:x.dgap,drow:x.drow,dw:x.dw,dal:x.dal,mon:x.mon,show:x.show,lay:x.lay,body:"",items:x.k==="dates"?[{d:"",w:""}]:undefined})):[blank("story"),blank("story"),blank("brother"),blank("dates")]};
    N.issues.push(I);return I;
  }

  /* ---------- From Communications: the Communications tab's write-ups, announcements and calendar, made into sections ----------
     Each collected section is marked from:"<part>", so collecting again replaces it in place and leaves everything else alone. */
  const PARTS=[["report","Meeting report"],["edu","Masonic education"],["ann","Announcements"],["sick","Sick & distressed"],["dates","Dates & events"]];
  const DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const pISO=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s||"");return m?new Date(+m[1],+m[2]-1,+m[3]):null};
  const longD=d=>`${["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
  function commsData(){const A=window.LodgeNetApp||{},D=window.LodgeNetDash;
    return {mins:(A.minutes||[]).slice().sort((a,b)=>a.date<b.date?1:-1),events:A.events||[],
      anns:D&&D.snapshot?(D.snapshot().announcements||[]):[],who:id=>{const m=id&&A.member?A.member(+id):null;return m?m.name:""}}}
  const issueStart=I=>{const m=/([A-Za-z]+)\s+(\d{4})/.exec(I.when||""),i=m?MONTHS.findIndex(x=>x.toLowerCase()===m[1].toLowerCase()):-1;
    const n=new Date();return i>=0?new Date(+m[2],i,1):new Date(n.getFullYear(),n.getMonth(),1)};
  function collect(I,o){
    const C=commsData(),m=C.mins.find(x=>String(x.id)===String(o.min))||null,v=k=>{const x=m&&m.s&&m.s[k];return Array.isArray(x)?x.filter(r=>r&&Object.values(r).some(Boolean)):String(x||"").trim()},out={};
    if(o.report&&m){const d=pISO(m.date),sum=v("summary.text"),P=[];
      if(sum)P.push(sum);else{
        const tot=v("attend.total"),vis=v("attend.visitors");if(tot)P.push(`${tot} brothers attended${vis&&vis!=="0"?`, including ${vis} visitor${vis==="1"?"":"s"}`:""}.`);
        ["old.notes","new.notes","mw.notes","ann.notes"].forEach(k=>{const x=v(k);if(x)P.push(x)});
        const mo=[...(Array.isArray(v("old.motions"))?v("old.motions"):[]),...(Array.isArray(v("new.motions"))?v("new.motions"):[])].filter(r=>r.text&&(!r.result||r.result==="carried"));
        if(mo.length)P.push(mo.map(r=>`The lodge voted to ${r.text.replace(/\.$/,"")}.`).join(" "));
        const dg=v("degree.deg"),dc=v("degree.cands");if(dg&&dc)P.push(`The ${dg} degree was conferred on ${dc}. Congratulations, brethren.`);
        const cw=v("close.wm");if(cw)P.push(`The Worshipful Master ${cw.charAt(0).toLowerCase()+cw.slice(1)}`)}
      if(P.length)out.report={k:"story",wide:true,h:"From the "+(d?MONTHS[d.getMonth()]:"")+" Stated Communication",body:(d?`*${longD(d)}*\n\n`:"")+P.join("\n\n")}}
    if(o.edu&&m){const by=C.who(v("edu.by")),tp=v("edu.topic"),n=v("edu.notes");
      if(by||tp||n)out.edu={k:"story",h:"Masonic Education",body:[(by||tp)&&`${by||"A brother"} presented ${tp?"on "+tp:"the Masonic Education"}.`,n].filter(Boolean).join("\n\n")}}
    if(o.ann){const since=pISO(o.since)||new Date(0),L=C.anns.filter(a=>a.status==="Posted"&&(!a.d||(pISO(a.d)||new Date())>=since));
      if(L.length)out.ann={k:"story",wide:L.length>1,h:"Announcements",body:L.map(a=>`**${a.subject||"Notice"}**\n${a.body||""}`.trim()).join("\n\n")}}
    if(o.sick&&m){const L=v("sick.items");if(Array.isArray(L)&&L.length)out.sick={k:"story",h:"Sick & Distressed",
      body:"Please keep these brethren and their families in your thoughts:\n\n"+L.map(r=>`**${r.name||""}**${r.note?" – "+r.note:""}`).join("\n")}}
    if(o.dates){const a=issueStart(I),b=new Date(a.getFullYear(),a.getMonth()+(+o.months||2),1);
      const L=C.events.map(e=>({e,d:pISO(e.d)})).filter(x=>x.d&&x.d>=a&&x.d<b).sort((x,y)=>x.d-y.d);
      if(L.length)out.dates={k:"dates",h:"Important Dates & Events",items:L.map(({e,d})=>({d:`${DOW[d.getDay()]}, ${MONTHS[d.getMonth()].slice(0,3)} ${d.getDate()}`,
        w:[e.t,e.time&&!/not set|to be announced/i.test(e.time)?e.time:""].filter(Boolean).join(" · ")}))}}
    /* put them in: replace last time's copy where it was, drop the empty sections a new issue starts with, add the rest */
    const empty=x=>x.k!=="cal"&&!x.from&&!x.pic&&!String(x.body||"").trim()&&!(x.items||[]).some(i=>i.d||i.w)&&!x.name&&!x.bio&&!x.words&&x.k!=="photo";
    I.blocks=I.blocks.filter(x=>!empty(x)||x.k==="brother");let n=0;const top=[];
    for(const [p] of PARTS){if(!o[p])continue;const x=out[p],i=I.blocks.findIndex(z=>z.from===p);
      if(!x){if(i>=0)I.blocks.splice(i,1);continue}
      const blk={id:i>=0?I.blocks[i].id:"s-"+uid(),from:p,body:"",...x};n++;
      if(i>=0)I.blocks[i]={...I.blocks[i],...blk,pic:I.blocks[i].pic};else if(p==="dates")I.blocks.push(blk);else top.push(blk)}
    I.blocks.unshift(...top);
    return {n,missing:PARTS.filter(([p])=>o[p]&&!out[p]).map(([,l])=>l)};
  }

  /* ---------- the tab ---------- */
  function mount(box,t,data,o){
    const N=data,s=S(t.id),canEdit=!!o.canEdit,save=o.save;
    N.issues=Array.isArray(N.issues)?N.issues:[];N.look=N.look||{};
    if(!N.issues.some(i=>i.id===s.sel))s.sel=N.issues.length?N.issues[N.issues.length-1].id:null;
    if(!document.getElementById("nl-fonts")){const l=document.createElement("link");l.id="nl-fonts";l.rel="stylesheet";l.href=fontsURL(brand(N));document.head.appendChild(l)}
    const $=q=>box.querySelector(q),cur=()=>N.issues.find(i=>i.id===s.sel);
    const b0=brand(N);
    box.innerHTML=`<div class="nl" style="--nl-main:${b0.main};--nl-dark:${b0.dark}">
      <div class="nl-barr">
        <select class="nl-pick" aria-label="Issue"></select><span class="nl-sp"></span>
        ${canEdit?'<button type="button" class="btn line sm" data-comms aria-expanded="false">From Communications</button><button type="button" class="btn line sm" data-look aria-expanded="false">Look</button><button type="button" class="btn line sm" data-new>+ New issue</button>':""}
        <button type="button" class="btn line sm" data-mail>Email edition</button>
        <button type="button" class="btn sm" data-print>Print / Save as PDF</button>
      </div>
      <p class="hint nl-msg" role="status"></p>
      ${canEdit?'<div class="nl-look nl-comms" hidden></div><div class="nl-look" data-lk hidden></div>':""}
      <div class="nl-main">${canEdit?'<div class="nl-ed"></div>':""}<div class="nl-prev" aria-label="Preview"></div></div></div>`;
    const msg=m=>{$(".nl-msg").textContent=m||""};
    let sT=0;const changed=()=>{save();clearTimeout(sT);sT=setTimeout(preview,250)};

    function picker(){
      const p=$(".nl-pick");
      p.innerHTML=N.issues.length?N.issues.slice().reverse().map(i=>`<option value="${esc(i.id)}"${i.id===s.sel?" selected":""}>${esc(i.when||"Undated")}${i.no?" · "+(/^\d+$/.test(String(i.no).trim())?"Issue No. ":"")+esc(i.no):""}</option>`).join(""):'<option>No issues yet</option>';
      p.disabled=!N.issues.length;$("[data-print]").disabled=!N.issues.length;$("[data-mail]").disabled=!N.issues.length;
    }
    $(".nl-pick").addEventListener("change",e=>{s.sel=e.target.value;s.open=null;draw()});
    $("[data-print]").addEventListener("click",()=>printIssue(cur(),brand(N)));
    $("[data-mail]").addEventListener("click",()=>mailIssue(cur(),brand(N),t.id));
    if(canEdit){
      $("[data-new]").addEventListener("click",()=>{const I=newIssue(N);s.sel=I.id;s.open=null;save();draw();msg(`${I.when}, Issue No. ${I.no} started with the same sections as the last issue, emptied for new writing.`)});
      $("[data-look]").addEventListener("click",e=>{s.look=!s.look;e.target.setAttribute("aria-expanded",String(s.look));look()});
      $("[data-comms]").addEventListener("click",e=>{const P=$(".nl-comms"),open=P.hidden;P.hidden=!open;e.target.setAttribute("aria-expanded",String(open));if(open)commsPanel()});
    }
    /* From Communications: pick the write-up and the parts, then build them into this issue */
    function commsPanel(){
      const P=$(".nl-comms"),C=commsData(),I=cur();
      if(!I){P.innerHTML='<p class="hint">Start an issue first (<b>+ New issue</b>), then collect into it.</p>';return}
      const m0=C.mins[0],prev=C.mins[1];
      P.innerHTML=`<h4 style="margin:0 0 6px">Build this issue from the Communications tab</h4>
        <p class="hint" style="margin:0 0 10px">Takes the meeting write-up (its summary when there is one), posted announcements and the calendar, and lays them out as sections of <b>${esc(I.when||"this issue")}</b>. Collecting again updates those sections in place; your own sections are left alone.</p>
        <div class="nl-cgrid"><div class="field"><label>Meeting write-up</label><select data-cm>${C.mins.length?C.mins.map(x=>{const d=pISO(x.date);return `<option value="${esc(x.id)}">${d?longD(d)+", "+d.getFullYear():esc(x.date)} · ${esc(x.status||"")}${x.s&&x.s["summary.text"]?" · has a summary":""}</option>`}).join(""):'<option value="">No write-ups yet</option>'}</select></div>
          <div class="field"><label>Announcements posted since</label><input type="date" data-cs value="${esc(prev?prev.date:"")}"></div>
          <div class="field"><label>Dates for</label><select data-cmo><option value="1">The issue's month</option><option value="2" selected>The issue's month and the next</option><option value="3">Three months</option></select></div></div>
        <div class="nl-cparts">${PARTS.map(([k,l])=>`<label class="check"><input type="checkbox" data-cp="${k}" checked> ${l}</label>`).join("")}</div>
        <div class="row-acts" style="margin-top:10px"><button type="button" class="btn sm" data-cgo>Put it in this issue</button></div>`;
      P.querySelector("[data-cgo]").addEventListener("click",()=>{const o={min:P.querySelector("[data-cm]").value,since:P.querySelector("[data-cs]").value,months:+P.querySelector("[data-cmo]").value};
        P.querySelectorAll("[data-cp]").forEach(c=>o[c.dataset.cp]=c.checked);
        const r=collect(I,o);s.open=null;changed();editor();
        msg(r.n?`Put ${r.n} section${r.n===1?"":"s"} from Communications in this issue: check the writing and move them where you want them.`+(r.missing.length?` Nothing to use for: ${r.missing.join(", ").toLowerCase()}.`:"")
          :"There was nothing in Communications to use for the parts you picked.")});
    }

    /* the ribbon's own settings: logo, background, title and second-line fonts, layout */
    function ribbonEditor(b,L){
      const opts=(k,list,v)=>`<select data-r="${k}">${list.map(([x,n])=>`<option value="${esc(x)}"${x===v?" selected":""}>${esc(n)}</option>`).join("")}</select>`;
      const fonts=Object.keys(FACES).map(n=>[n,n]);
      const col=(k,n,v)=>`<div class="field nl-col"><label>${n}</label><input type="color" data-r="${k}" value="${v}"></div>`;
      const rng=(k,n,lo,hi,v,u)=>`<div class="field nl-rng"><label>${n} <output>${v}${u||""}</output></label><input type="range" data-r="${k}" min="${lo}" max="${hi}" value="${v}"></div>`;
      const chk=(k,n,v)=>`<label class="check"><input type="checkbox" data-r="${k}"${v?" checked":""}> ${n}</label>`;
      const pic=b.rbgk==="behind"||b.rbgk==="only";
      return `<div class="nl-rgrid">
        <fieldset><legend>Logo</legend>
          ${chk("rbadge","Show a logo",b.rbadge)}
          <div class="nl-lk"><img src="${esc(b.rlogo||b.logo)}" alt="" class="nl-lkimg"><label class="btn line sm">Change the ribbon logo<input type="file" accept="image/*" hidden data-rlogo></label>
          ${b.rlogo?'<button type="button" class="link-btn" data-unrlogo>Use the badge</button>':""}</div>
          ${rng("rlsize","Size",40,160,b.rlsize,"px")}
          <div class="field"><label>Side</label>${opts("rlside",[["left","Left of the words"],["right","Right of the words"]],b.rlside)}</div>
        </fieldset>
        <fieldset><legend>Background</legend>
          <div class="field"><label>Style</label>${opts("rbgk",[["solid","One color"],["fade","Two colors, fading"],["behind","Picture behind the words"],["only","Picture only (no words)"]],b.rbgk)}</div>
          ${b.rbgk!=="only"?col("rbg",b.rbgk==="fade"?"From":"Color",b.rbg||b.dark):""}${b.rbgk==="fade"?col("rbg2","To",b.rbg2||b.main):""}
          ${pic?`<div class="nl-lk">${b.rpic?`<img src="${b.rpic}" alt="" class="nl-rthumb">`:""}<label class="btn line sm">${b.rpic?"Change the picture":"Choose a picture"}<input type="file" accept="image/*" hidden data-rpic></label></div>
            ${b.rbgk==="behind"?rng("rdim","Darken the picture",0,85,b.rdim,"%"):'<p class="hint">A wide banner works best, about 2100 × 450 pixels.</p>'}`:""}
          ${col("rstripe","Stripe under it",b.rstripe||b.accent)}${rng("rsth","Stripe thickness",0,16,b.rsth,"px")}
        </fieldset>
        <fieldset><legend>Title</legend>
          <div class="field"><label>Font</label>${opts("rtf",fonts,b.rtf)}</div>
          ${rng("rts","Size",20,72,b.rts,"px")}${col("rtitle","Color",b.rtitle||b.main)}
          ${chk("rtcaps","ALL CAPITALS",b.rtcaps)}${chk("rtbold","Bold",b.rtbold)}
        </fieldset>
        <fieldset><legend>Second line</legend>
          <div class="field"><label>Font</label>${opts("rsf",fonts,b.rsf)}</div>
          ${rng("rss","Size",10,40,b.rss,"px")}${col("rsub","Color",b.rsub||"#ffffff")}
          ${chk("rsit","Italic",b.rsit)}${chk("rsbold","Bold",b.rsbold)}
        </fieldset>
        <fieldset><legend>Layout</legend>
          <div class="field"><label>Words</label>${opts("ralign",[["left","Left"],["center","Centered"],["right","Right"]],b.ralign)}</div>
          ${rng("rpad","Height (space above and below)",4,48,b.rpad,"px")}${rng("rtop","Gap under the top line",0,30,b.rtop,"px")}
        </fieldset></div>
        <p class="hint">The title and second line are typed per issue (Title on the banner, Under the title). <button type="button" class="link-btn" data-unrib>Back to the standard ribbon</button></p>`;
    }
    const RKEYS=["rbg","rbg2","rbgk","rdim","rtitle","rsub","rbadge","rpic","rlogo","rlsize","rlside","rtf","rts","rtcaps","rtbold","rsf","rss","rsit","rsbold","ralign","rpad","rstripe","rsth","rtop"];
    function ribbonPreview(P){
      const R=P.querySelector(".nl-rprev");if(!R)return;const I=cur()||{title:"Newsletter",sub:""},b=brand(N);
      R.innerHTML=`<style>${CSS(b)}</style><div class="nl-pg nl-rpg">${ribbonHTML(I,b,b.logo)}</div>`;
      const pg=R.firstElementChild.nextElementSibling,k=Math.min(1,(R.clientWidth||PAGE_W)/PAGE_W);
      pg.style.transform=`scale(${k})`;R.style.height=Math.ceil(pg.scrollHeight*k)+"px";
    }
    function wireRibbon(P,L){
      ribbonPreview(P);
      const redraw=new Set(["rbgk","rbadge"]);
      P.querySelectorAll("[data-r]").forEach(el=>el.addEventListener(el.type==="range"||el.type==="color"?"input":"change",()=>{
        const k=el.dataset.r;L[k]=el.type==="checkbox"?el.checked:el.type==="range"?+el.value:el.value;
        const o=el.parentNode.querySelector("output");if(o)o.textContent=el.value+(o.textContent.match(/[a-z%]+$/)||[""])[0];
        changed();if(redraw.has(k))look();else ribbonPreview(P)}));
      const rl=P.querySelector("[data-rlogo]");if(rl)rl.addEventListener("change",async()=>{const f=rl.files[0];if(!f)return;
        try{L.rlogo=/png|svg/.test(f.type)&&f.size<400000?await pngOf(f):await shrink(f,600);changed();look()}catch(e){msg(e.message)}});
      const url=P.querySelector("[data-unrlogo]");if(url)url.addEventListener("click",()=>{delete L.rlogo;changed();look()});
      const rp=P.querySelector("[data-rpic]");if(rp)rp.addEventListener("change",async()=>{const f=rp.files[0];if(!f)return;msg("Adding the picture…");
        try{L.rpic=await shrink(f,PIC_W*2);changed();look();msg("")}catch(e){msg(e.message)}});
      const ur=P.querySelector("[data-unrib]");if(ur)ur.addEventListener("click",()=>{if(!confirm("Put the ribbon back to the standard look?"))return;RKEYS.forEach(k=>delete L[k]);changed();look()});
    }

    /* Look: badge, colors and the name on the masthead */
    function look(){
      const P=$("[data-lk]");if(!P)return;P.hidden=!s.look;if(!s.look)return;
      const b=brand(N),L=N.look;
      P.innerHTML=`<div class="nl-lk"><img src="${esc(b.logo)}" alt="" class="nl-lkimg">
        <div class="field"><label>Name on the masthead</label><input data-l="name" value="${esc(L.name||"")}" placeholder="${esc(b.name)}"></div>
        <label class="btn line sm">Change the badge<input type="file" accept="image/*" hidden data-logo></label>
        ${L.logo?'<button type="button" class="link-btn" data-unlogo>Use the lodge\'s badge</button>':""}
        ${[["main","Main color"],["dark","Dark color"],["accent","Accent"]].map(([k,n])=>`<div class="field nl-col"><label>${n}</label><input type="color" data-c="${k}" value="${b[k]}"></div>`).join("")}
        ${L.main||L.dark||L.accent?'<button type="button" class="link-btn" data-uncol>Use the lodge\'s colors</button>':""}</div>
        <p class="hint">The badge and colors come from the lodge's brand. Change them here for the newsletter only.</p>
        <div class="field" style="max-width:420px;margin-top:10px"><label>Style</label><select data-gz><option value="gazette"${b.gz?" selected":""}>Gazette: an old newspaper page, the emblem over the title</option><option value=""${b.gz?"":" selected"}>Ribbon: a colored banner across the top</option></select></div>
        ${b.gz?`<h4 class="nl-lkh">Gazette masthead</h4><div class="nl-lk"><img src="${esc(b.gzlogo||b.logo)}" alt="" class="nl-lkimg"><label class="btn line sm">Change the emblem over the title<input type="file" accept="image/*" hidden data-gzlogo></label>
          ${b.gzlogo?'<button type="button" class="link-btn" data-ungzlogo>Use the badge</button>':""}
          <div class="field nl-rng"><label>Emblem size <output>${b.gzlsize}px</output></label><input type="range" data-gzn="gzlsize" min="50" max="180" value="${b.gzlsize}"></div>
          <div class="field nl-rng"><label>Title size <output>${b.gzts?b.gzts+"px":"fits the line"}</output></label><input type="range" data-gzn="gzts" min="18" max="64" value="${b.gzts||36}"></div>
          ${b.gzts?'<button type="button" class="link-btn" data-gzfit>Fit the title to the line</button>':""}</div>
          <div class="field" style="max-width:520px"><label>Line across the top, between the issue number and the date</label><input data-l="gzline" value="${esc(L.gzline||"")}" placeholder="${esc(b.name)}"></div>
          <div class="nl-two" style="max-width:640px"><div class="field"><label>Email in the footer</label><input data-l="gzemail" value="${esc(L.gzemail||"")}" placeholder="club@example.com"></div>
          <div class="field"><label>Motto in the footer</label><input data-l="gzmotto" value="${esc(L.gzmotto||"")}" placeholder="Spes mea in Deo est"></div></div>
          <label class="check"><input type="checkbox" data-gzbw${b.gzbw?" checked":""}> Black-and-white pictures, like newsprint (off: pictures stay in color; each picture can also be set on its own)</label>
          <p class="hint">The title and the line under it are typed per issue (Title on the banner, Under the title). The title stays on one line.</p>`
        :`<h4 class="nl-lkh">Ribbon at the top</h4>
        <div class="nl-rprev" aria-label="Ribbon preview"></div>
        ${ribbonEditor(b,L)}`}`;
      const gzs=P.querySelector("[data-gz]");gzs.addEventListener("change",()=>{if(gzs.value)L.style="gazette";else delete L.style;changed();look()});
      const gzl=P.querySelector("[data-gzlogo]");if(gzl)gzl.addEventListener("change",async()=>{const f=gzl.files[0];if(!f)return;
        try{L.gzlogo=/png|svg/.test(f.type)&&f.size<400000?await pngOf(f):await shrink(f,600);changed();look()}catch(e){msg(e.message)}});
      const bw=P.querySelector("[data-gzbw]");if(bw)bw.addEventListener("change",()=>{L.gzbw=bw.checked;changed()});
      const ugz=P.querySelector("[data-ungzlogo]");if(ugz)ugz.addEventListener("click",()=>{delete L.gzlogo;changed();look()});
      P.querySelectorAll("[data-gzn]").forEach(el=>{const out=el.parentNode.querySelector("output");el.addEventListener("input",()=>{out.textContent=el.value+"px";L[el.dataset.gzn]=+el.value;changed()});el.addEventListener("change",look)});
      const gzf=P.querySelector("[data-gzfit]");if(gzf)gzf.addEventListener("click",()=>{delete L.gzts;changed();look()});
      P.querySelectorAll("[data-l]").forEach(el=>el.addEventListener("input",()=>{L[el.dataset.l]=el.value.trim();changed()}));
      P.querySelectorAll("[data-c]").forEach(el=>el.addEventListener("input",()=>{L[el.dataset.c]=el.value;changed()}));
      const lg=P.querySelector("[data-logo]");lg.addEventListener("change",async()=>{const f=lg.files[0];if(!f)return;
        try{L.logo=/png|svg/.test(f.type)&&f.size<400000?await pngOf(f):await shrink(f,600);changed();look()}catch(e){msg(e.message)}});
      const ul=P.querySelector("[data-unlogo]");if(ul)ul.addEventListener("click",()=>{delete L.logo;changed();look()});
      const uc=P.querySelector("[data-uncol]");if(uc)uc.addEventListener("click",()=>{delete L.main;delete L.dark;delete L.accent;changed();look()});
      wireRibbon(P,L);
    }

    /* the editor: the issue's masthead, then each section */
    /* start free placement from where everything sits now, so nothing jumps */
    function freeOn(I){$(".nl-prev").querySelectorAll("[data-nid]").forEach(el=>{const x=I.blocks.find(b=>b.id===el.dataset.nid),pg=el.closest(".nl-pg");if(!x||!pg)return;
      const k=el.getBoundingClientRect().width/el.offsetWidth||1,r=el.getBoundingClientRect(),q=pg.getBoundingClientRect();
      x.fx=Math.round((r.left-q.left)/k);x.fy=Math.round((r.top-q.top)/k);x.fw=Math.round(r.width/k)});I.free=true}
    function editor(){
      const E=$(".nl-ed");if(!E)return;const I=cur();
      if(!I){E.innerHTML='<p class="hint">No issues yet. Choose <b>+ New issue</b> to start the first one.</p>';return}
      E.innerHTML=`<div class="nl-mast">
          <div class="field"><label>Month</label><input data-i="when" value="${esc(I.when)}" placeholder="April 2026"></div>
          <div class="field nl-no"><label>Issue No.</label><input data-i="no" title="A number, or your own wording such as Vol. I · No. 1" value="${esc(I.no)}"></div>
          <div class="field nl-wide"><label>Title on the banner</label><input data-i="title" value="${esc(I.title)}" placeholder="29th Masonic District"></div>
          <div class="field nl-wide"><label>Under the title</label><input data-i="sub" value="${esc(I.sub)}" placeholder="Newsletter"></div></div>
        <div class="nl-freebar"><label class="check"><input type="checkbox" data-free${I.free?" checked":""}> Place sections freely: drag them anywhere on the page</label>
          ${I.free?'<button type="button" class="link-btn" data-unfree>Line them up again</button>':""}</div>
        <ol class="nl-secs">${I.blocks.map((x,i)=>`<li class="nl-si${s.open===x.id?" open":""}" data-s="${esc(x.id)}">
          <div class="nl-sh"><span class="nl-grip" draggable="true" title="Drag to move" aria-hidden="true">⠿</span><button type="button" class="nl-st" data-open aria-expanded="${s.open===x.id}"><small>${esc(KN[x.k])}${x.pb&&i?" · new page":""}</small><b>${esc(x.h||x.name||x.cap||"(no heading)")}</b></button>
          <span class="nl-sb"><button type="button" class="btn line sm" data-mv="-1"${i?"":" disabled"} aria-label="Move up">↑</button><button type="button" class="btn line sm" data-mv="1"${i<I.blocks.length-1?"":" disabled"} aria-label="Move down">↓</button></span></div>
          ${s.open===x.id?fields(x,i):""}</li>`).join("")}</ol>
        <div class="nl-adds">${KINDS.map(([k,n])=>`<button type="button" class="btn line sm" data-add="${k}">+ ${n}</button>`).join("")}</div>
        <button type="button" class="link-btn nl-del" data-delissue>Delete this issue</button>`;
      const fz=E.querySelector("[data-free]");fz.addEventListener("change",()=>{if(fz.checked)freeOn(I);else I.free=false;changed();editor()});
      const ufz=E.querySelector("[data-unfree]");if(ufz)ufz.addEventListener("click",()=>{I.free=false;I.blocks.forEach(x=>{delete x.fx;delete x.fy;delete x.fw});changed();editor()});
      E.querySelectorAll("[data-i]").forEach(el=>el.addEventListener("input",()=>{I[el.dataset.i]=el.value;changed();if(el.dataset.i!=="title"&&el.dataset.i!=="sub")picker()}));
      E.querySelectorAll(".nl-si").forEach(li=>{const x=I.blocks.find(b=>b.id===li.dataset.s),i=I.blocks.indexOf(x);
        li.querySelector("[data-open]").addEventListener("click",()=>{s.open=s.open===x.id?null:x.id;editor()});
        const gr=li.querySelector(".nl-grip");
        gr.addEventListener("dragstart",e=>{e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",x.id);li.classList.add("nl-lift");s.dragId=x.id});
        gr.addEventListener("dragend",()=>{li.classList.remove("nl-lift");E.querySelectorAll(".nl-dropb,.nl-dropa").forEach(z=>z.classList.remove("nl-dropb","nl-dropa"));s.dragId=null});
        li.addEventListener("dragover",e=>{if(!s.dragId||s.dragId===x.id)return;e.preventDefault();const r=li.getBoundingClientRect(),a=e.clientY>r.top+r.height/2;
          li.classList.toggle("nl-dropa",a);li.classList.toggle("nl-dropb",!a)});
        li.addEventListener("dragleave",()=>li.classList.remove("nl-dropb","nl-dropa"));
        li.addEventListener("drop",e=>{if(!s.dragId)return;e.preventDefault();const a=li.classList.contains("nl-dropa");li.classList.remove("nl-dropb","nl-dropa");
          if(moveSec(I,s.dragId,x.id,a)){s.dragId=null;changed();editor()}});
        li.querySelectorAll("[data-mv]").forEach(btn=>btn.addEventListener("click",()=>{const j=i+ +btn.dataset.mv;[I.blocks[i],I.blocks[j]]=[I.blocks[j],I.blocks[i]];changed();editor()}));
        li.querySelectorAll("[data-f]").forEach(el=>el.addEventListener(el.type==="checkbox"||el.tagName==="SELECT"?"change":"input",()=>{
          if(el.dataset.f==="min"&&typeof x.text==="string"&&x.text.trim()){if(!confirm("Switch meetings? Your newsletter copy of this summary will be replaced by the other meeting's summary.")){el.value=x.min;return}delete x.text}
          const f=el.dataset.f;x[f]=el.type==="checkbox"?el.checked:el.type==="range"?+el.value:el.value;changed();
          const o=el.type==="range"&&el.closest(".field").querySelector("output");if(o)o.textContent=f==="sh"&&!+el.value?"fits the writing":el.value+(o.dataset.u||"px");
          if(f==="sh"&&!+el.value)delete x.sh;
          if(el.hasAttribute("data-re"))editor();
          if(["h","name","cap"].includes(f)){const t2=li.querySelector(".nl-st b");if(t2)t2.textContent=x.h||x.name||x.cap||"(no heading)"}}));
        li.querySelectorAll("[data-d]").forEach(el=>el.addEventListener("input",()=>{const [r,f]=el.dataset.d.split(":");x.items[+r][f]=el.value;changed()}));
        const ad=li.querySelector("[data-adddate]");if(ad)ad.addEventListener("click",()=>{(x.items=x.items||[]).push({d:"",w:""});changed();editor()});
        li.querySelectorAll("[data-deldate]").forEach(btn=>btn.addEventListener("click",()=>{x.items.splice(+btn.dataset.deldate,1);changed();editor()}));
        const pf=li.querySelector("[data-pic]");if(pf)pf.addEventListener("change",async()=>{const f=pf.files[0];if(!f)return;msg("Adding the picture…");
          try{x.pic=await shrink(f,x.k==="brother"?700:PIC_W);changed();editor();msg("")}catch(e){msg(e.message)}});
        const rp=li.querySelector("[data-unpic]");if(rp)rp.addEventListener("click",()=>{delete x.pic;changed();editor()});
        const sm=li.querySelector("[data-sum]");if(sm)sm.addEventListener("input",()=>{x.text=sm.value;if(!sm.value.trim())delete x.text;changed()});
        if(sm)sm.addEventListener("change",()=>editor());
        const smr=li.querySelector("[data-sumreset]");if(smr)smr.addEventListener("click",()=>{delete x.text;changed();editor()});
        const swr=li.querySelector("[data-swreset]");if(swr)swr.addEventListener("click",()=>{delete x.sw;changed();editor()});
        const del=li.querySelector("[data-delsec]");if(del)del.addEventListener("click",()=>{if(!confirm(`Remove "${x.h||KN[x.k]}" from this issue?`))return;I.blocks.splice(i,1);changed();editor()});
      });
      E.querySelectorAll("[data-add]").forEach(btn=>btn.addEventListener("click",()=>{const x=blank(btn.dataset.add);
        /* a line is placed by hand, so it turns on free placement; in free placement a new section lands where it can be seen */
        if(x.k==="line"&&!I.free)freeOn(I);
        if(I.free){const pg=I.blocks.filter(b=>b.pb).length;if(x.k==="line"){x.fx=Math.round(PAGE_W/2-7);x.fy=300;x.fw=x.dir==="h"?400:14}else{x.fx=60;x.fy=300;x.fw=320}}
        I.blocks.push(x);s.open=x.id;changed();editor()}));
      E.querySelector("[data-delissue]").addEventListener("click",()=>{if(!confirm(`Delete the ${I.when||""} issue and everything in it? This can't be undone.`))return;
        N.issues=N.issues.filter(z=>z!==I);s.sel=N.issues.length?N.issues[N.issues.length-1].id:null;save();draw()});
    }
    function fields(x,i){
      const f=(k,n,v,type)=>`<div class="field"><label>${n}</label>${type==="area"?`<textarea data-f="${k}" rows="${k==="body"?7:3}">${esc(v||"")}</textarea>`:`<input data-f="${k}" value="${esc(v||"")}">`}</div>`;
      const P=`<div class="nl-pf">${x.pic?`<img src="${x.pic}" alt="">`:""}<label class="btn line sm">${x.pic?"Change":"Add"} the ${x.k==="brother"?"portrait":"picture"}<input type="file" accept="image/*" hidden data-pic></label>${x.pic?'<button type="button" class="link-btn" data-unpic>Remove</button>':""}</div>`;
      const H=["story","dates","photo"].includes(x.k)?`<div class="field"><label>Picture height</label><select data-f="ph">${(()=>{const O=[["200","Short"],["260","Medium"],["320","Tall"],["400","Very tall"]],v0=+x.ph||260,near=O.reduce((m,o)=>Math.abs(+o[0]-v0)<Math.abs(+m[0]-v0)?o:m)[0];
        return O.map(([v,n])=>`<option value="${v}"${near===v?" selected":""}>${n}</option>`).join("")})()}</select></div>`:"";
      const HF=()=>f("kick","Small label over the heading (optional)",x.kick)+f("h","Heading",x.h)
        +(x.k==="story"||x.k==="quote"||x.k==="summary"?f("deck","Line under the heading (optional)",x.deck)+f("by","Byline, between two rules (optional)",x.by):"");
      let body="";
      if(x.k==="summary"){const M=commsData().mins;
        body=HF()+`<div class="field"><label>Meeting</label><select data-f="min" data-re>${M.length?M.map(m=>{const d=pISO(m.date),has=m.s&&String(m.s["summary.text"]||"").trim();
            return `<option value="${esc(m.id)}"${String(m.id)===String(x.min)?" selected":""}>${esc(d?longD(d)+", "+d.getFullYear():m.date||"Undated")}${has?"":" (no summary yet)"}</option>`}).join(""):'<option value="">No meetings in Communications yet</option>'}</select></div>
          <label class="check"><input type="checkbox" data-f="sd"${x.sd!==false?" checked":""}> Show the meeting's date over the summary</label>
          <div class="field"><label>The summary as it reads in the newsletter</label><textarea data-sum rows="8">${esc(typeof x.text==="string"&&x.text.trim()?x.text:minSum(x))}</textarea></div>
          ${typeof x.text==="string"&&x.text.trim()?`<p class="hint"><b>Edited for the newsletter.</b> The minutes are unchanged, and changes made to the minutes later won't show here. <button type="button" class="link-btn" data-sumreset>Use the minutes' summary again</button></p>`
            :`<p class="hint">Only the meeting's summary goes in, not the whole minutes. Change the words here or on the page to leave out anything the public shouldn't see: that changes the newsletter only, never the minutes.</p>`}`}
      if(x.k==="line")body=`<div class="nl-two"><div class="field"><label>Direction</label><select data-f="dir" data-re><option value="v"${x.dir!=="h"?" selected":""}>Up and down, between columns</option><option value="h"${x.dir==="h"?" selected":""}>Across</option></select></div>
        <div class="field"><label>Line</label><select data-f="ls"><option value=""${x.ls!=="double"?" selected":""}>Single</option><option value="double"${x.ls==="double"?" selected":""}>Double</option></select></div></div>
        <div class="field nl-rng"><label>Thickness <output>${num(x.lw,1,4,1)}px</output></label><input type="range" data-f="lw" min="1" max="4" value="${num(x.lw,1,4,1)}"></div>
        <p class="hint">Drag the line on the page to place it, and drag its ends to make it longer or shorter.</p>`;
      if(x.k==="quote")body=HF()+f("body","The quote",x.body,"area")+f("who","Who said it",x.who);
      if(x.k==="story")body=HF()+f("body","Writing",x.body,"area")+P+(x.pic?`<div class="field"><label>Picture and writing</label><select data-f="lay" data-re><option value="wrap"${x.lay!=="beside"?" selected":""}>Writing flows around the picture</option><option value="beside"${x.lay==="beside"?" selected":""}>Picture beside the writing, in two columns</option></select></div>
          <div class="nl-two"><div class="field"><label>Picture goes</label><select data-f="side"><option value="right"${x.side!=="left"?" selected":""}>On the right</option><option value="left"${x.side==="left"?" selected":""}>On the left</option></select></div></div>
          ${x.lay!=="beside"?`<div class="field nl-rng"><label>Picture size <output data-u="%">${num(x.pw,15,70,45)}%</output></label><input type="range" data-f="pw" min="15" max="70" step="1" value="${num(x.pw,15,70,45)}"><p class="hint" style="margin:2px 0 0">The whole picture grows or shrinks and keeps its shape; nothing is cut off or squashed.</p></div>`:`<div class="field nl-rng"><label>Picture size <output data-u="%">${num(x.pw,15,70,50)}%</output></label><input type="range" data-f="pw" min="15" max="70" step="1" value="${num(x.pw,15,70,50)}"><p class="hint" style="margin:2px 0 0">The whole picture grows or shrinks and keeps its shape; nothing is cut off or squashed.</p></div>`}`+f("cap","Caption (optional)",x.cap):`<label class="check"><input type="checkbox" data-f="wide"${x.wide?" checked":""}> Full width (without a picture, a story takes half the page)</label>`);
      if(x.k==="brother")body=HF()+f("name","Name",x.name)+f("lodge","Lodge",x.lodge)+f("bio","Bio",x.bio,"area")+f("words","In his own words",x.words,"area")+P+(x.pic?`<div class="field nl-rng"><label>Portrait size <output data-u="px">${num(x.pz,60,320,104)}px</output></label><input type="range" data-f="pz" min="60" max="320" step="1" value="${num(x.pz,60,320,104)}"><p class="hint" style="margin:2px 0 0">The whole picture grows or shrinks and keeps its shape; nothing is cut off or squashed.</p></div>`:"");
      if(x.k==="dates")body=HF()+`<div class="nl-dates-ed">${(x.items||[]).map((r,j)=>`<div class="nl-dr"><input data-d="${j}:d" value="${esc(r.d)}" placeholder="Tue, Jan 12" aria-label="Date"><input data-d="${j}:w" value="${esc(r.w)}" placeholder="What and where" aria-label="What"><button type="button" class="link-btn" data-deldate="${j}" aria-label="Remove this date">×</button></div>`).join("")}<button type="button" class="btn line sm" data-adddate>+ Add a date</button></div>`
        +`<div class="nl-two"><div class="field nl-rng"><label>Space between date and details <output>${num(x.dgap,4,120,16)}px</output></label><input type="range" data-f="dgap" min="4" max="120" value="${num(x.dgap,4,120,16)}"></div>
          <div class="field nl-rng"><label>Space between dates <output>${num(x.drow,2,40,4)}px</output></label><input type="range" data-f="drow" min="2" max="40" value="${num(x.drow,2,40,4)}"></div></div>
          <div class="field"><label>Date lines up with the details</label><select data-f="dal"><option value="middle"${x.dal!=="top"?" selected":""}>In the middle (even space above and below)</option><option value="top"${x.dal==="top"?" selected":""}>At the top line</option></select></div>
          <div class="field"><label>Date column</label><select data-f="dw">${[["0","As wide as the longest date"],["120","Narrow (long dates wrap)"],["170","Medium"],["220","Wide"],["280","Extra wide"]].map(([v,n])=>`<option value="${v}"${String(num(x.dw,80,360,0))===v?" selected":""}>${n}</option>`).join("")}</select></div>`
        +f("body","Note under the dates",x.body,"area");
      if(x.k==="cal"){const sel=(k,o)=>`<select data-f="${k}"${k==="lay"?" data-re":""}>${o.map(([v,n])=>`<option value="${v}"${(x[k]||o[0][0])===v?" selected":""}>${n}</option>`).join("")}</select>`;
        body=HF()+`<div class="nl-two"><div class="field"><label>Month</label>${sel("mon",[["next","The month after this issue"],["this","This issue's month"]])}</div>
          <div class="field"><label>Show</label>${sel("show",[["all","Everything on the Event Calendar"],["ours","Only our lodge's own events"]])}</div></div>
          <div class="field"><label>Layout</label>${sel("lay",[["grid","A month calendar"],["list","A list of dates"]])}</div>`+f("body","Note under it (optional)",x.body,"area")
          +'<p class="hint">Filled in from the Event Calendar tab each time the issue is shown or printed, so it stays up to date.</p>'}
      if(x.k==="photo")body=P+(x.pic?`<div class="field nl-rng"><label>Picture size, of the page width <output data-u="%">${num(x.pw,15,100,100)}%</output></label><input type="range" data-f="pw" min="15" max="100" step="1" value="${num(x.pw,15,100,100)}"><p class="hint" style="margin:2px 0 0">The whole picture grows or shrinks and keeps its shape; nothing is cut off or squashed.</p></div>`:"")+f("cap","Caption",x.cap)+`<label class="check"><input type="checkbox" data-f="wide"${x.wide?" checked":""}> Full width</label>`;
      const defW=x.k==="cal"||x.k==="dates"||(x.k==="story"&&x.pic)||x.wide?100:50,sw=num(x.sw,20,100,0)||defW;
      body+=`<div class="field nl-rng"><label>Section width <output data-u="%">${sw}%</output>${x.sw?' <button type="button" class="link-btn" data-swreset>Back to the usual width</button>':""}</label><input type="range" data-f="sw" min="20" max="100" step="1" value="${sw}">
        <p class="hint" style="margin:2px 0 0">Or drag the section's right edge on the page. Sections side by side share a row when their widths add up to 100%.</p></div>`;
      if(x.pic&&["photo","story","brother"].includes(x.k))body+=`<div class="field"><label>Picture colors</label><select data-f="bw"><option value=""${!x.bw?" selected":""}>Same as the newsletter (Look)</option><option value="color"${x.bw==="color"?" selected":""}>In color</option><option value="bw"${x.bw==="bw"?" selected":""}>Black and white</option></select></div>`;
      if(!["photo","line"].includes(x.k)&&!(x.k==="cal"&&x.lay!=="list"))body+=`<div class="field"><label>${x.k==="dates"||x.k==="cal"?"Dates in columns":"Writing in columns"}</label><select data-f="tc">${[1,2,3].map(n=>`<option value="${n}"${TC(x)===n?" selected":""}>${n===1?"One column":n+" columns, with a line between"}</option>`).join("")}</select></div>`;
      else if(x.k==="cal")body+=`<p class="hint">For columns, set Layout to "A list of dates".</p>`;
      if(x.k!=="photo"&&x.k!=="line")body+=`<div class="nl-two"><div class="field"><label>Heading size</label><select data-f="hs"><option value=""${!x.hs?" selected":""}>Normal</option><option value="l"${x.hs==="l"?" selected":""}>Large</option><option value="xl"${x.hs==="xl"?" selected":""}>Front-page headline</option></select></div>
        <div class="field nl-rng"><label>Height <output>${+x.sh?x.sh+"px":"fits the writing"}</output></label><input type="range" data-f="sh" min="0" max="900" step="5" value="${+x.sh||0}"></div></div>
        ${x.k==="story"||x.k==="summary"?`<label class="check"><input type="checkbox" data-f="dc"${x.dc?" checked":""}> Start with a big first letter</label>`+(x.pic?"":`<label class="check"><input type="checkbox" data-f="box"${x.box?" checked":""}> Put it in a box, the heading on a bar</label>`):""}`;
      body+=`<label class="check"><input type="checkbox" data-f="under"${x.under?" checked":""}${i?"":" disabled"}> Stack under the section before it, in the same column</label>`;
      return `<div class="nl-sf">${body}<label class="check"><input type="checkbox" data-f="pb"${x.pb?" checked":""}${i?"":" disabled"}> Start a new page with this section</label>
        <p class="hint">Blank line = new paragraph. **Two stars** for bold, *one* for italic. Web addresses become links.</p>
        <button type="button" class="link-btn" data-delsec>Remove this section</button></div>`;
    }

    /* the preview: real letter pages, scaled to fit, with a note when a page runs long */
    function preview(){
      if(box.querySelector('.nl-prev [contenteditable="true"]')){clearTimeout(sT);sT=setTimeout(preview,400);return}
      const V=$(".nl-prev"),I=cur(),b=brand(N);
      box.querySelector(".nl").style.setProperty("--nl-main",b.main);
      const fl=document.getElementById("nl-fonts");if(fl&&fl.href!==fontsURL(b))fl.href=fontsURL(b);
      if(!I){V.innerHTML="";return}
      V.innerHTML=`<style>${CSS(b)}</style><div class="nl-pages">${issueHTML(I,b,{edit:canEdit})}</div>`;
      if(canEdit)dragOnPage(V,I);
      if(b.gz){gzFit(V);if(document.fonts)document.fonts.ready.then(()=>gzFit(V))}
      const fit=()=>{const w=V.clientWidth||PAGE_W,k=Math.min(1,w/PAGE_W);V.style.setProperty("--nlik",(1/k).toFixed(3));V.querySelectorAll(".nl-pg").forEach(p=>{p.style.transform=`scale(${k})`;p.style.transformOrigin="top left";p.style.marginBottom=`${(k-1)*PAGE_H+16}px`;p.style.marginRight=`${(k-1)*PAGE_W}px`})};
      fit();
      const long=[...V.querySelectorAll(".nl-pg")].map((p,n)=>{const g=p.querySelector(".nl-g");const bot=Math.max(g?g.offsetTop+g.scrollHeight:0,...[...p.querySelectorAll(".nl-g>*")].map(c=>c.offsetParent===p?c.offsetTop+c.offsetHeight:0));return bot>PAGE_H-52?n+1:0}).filter(Boolean);
      const note=V.querySelector(".nl-long")||V.appendChild(document.createElement("p"));note.className="hint nl-long";
      note.textContent=long.length?`Page ${long.join(" and ")} runs past the bottom. Shorten the writing, make a picture shorter, or tick "Start a new page" on a section lower down.`:"";
      V.prepend(note);
      if(canEdit){const tip=document.createElement("p");tip.className="hint";tip.textContent="Click a section, then click its words to change them right on the page (or double-click them) (Enter or a click off saves, Esc undoes). Click a section to pick it: it stays picked until you click off it (or press Esc). Then drag it to move it, or drag the white handles on its sides and corner to resize it. Hold Option/Alt while dragging to turn off snapping"+(cur()&&cur().free?"; the arrow keys nudge it 1px (Shift: 10px).":".");if(0)tip.textContent=cur()&&cur().free?"Drag a section anywhere on its page: its edges catch the margins, the middle of the page and the edges of the other sections. Drag its left, right or bottom edge to resize it: the type stays the same size and the words re-flow. Use + Line for a rule between columns.":"Drag a section to move it. Drop it on the bottom edge of another to stack it in that column. Drag its left, right or bottom edge to resize it: the type stays the same size and the words re-flow.";V.prepend(tip)}
    }
    /* move a section before or after another. A section that started a page hands that to the one after it, and one
       dropped in front of a page's first section takes that page's start, so it lands on the page it was dropped on. */
    function moveSec(I,id,toId,after){
      const L=I.blocks,i=L.findIndex(b=>b.id===id);if(i<0||id===toId)return false;const x=L[i];
      L.splice(i,1);if(x.pb&&L[i]&&!L[i].pb)L[i].pb=true;x.pb=false;
      let j=L.findIndex(b=>b.id===toId);if(j<0){L.splice(i,0,x);return false}
      if(after)j++;else if(L[j].pb){L[j].pb=false;x.pb=true}
      L.splice(j,0,x);if(L[0])L[0].pb=false;return true;
    }
    /* on the pages: click a section to open it, drag it onto another section to move it there */
    /* free placement: drag a section anywhere on its page. Its edges catch the page margins, the middle of the page and
       the edges of the other sections, so they line up and fit together. */
    function freeMove(el,x,e){const pg=el.closest(".nl-pg"),k=el.getBoundingClientRect().width/el.offsetWidth||1,sx=e.clientX,sy=e.clientY,l0=el.offsetLeft,t0=el.offsetTop,W=el.offsetWidth,H=el.offsetHeight;
      const cs=getComputedStyle(pg),pl=parseFloat(cs.paddingLeft),pr=PAGE_W-parseFloat(cs.paddingRight),GAP=14;
      const O=[...pg.querySelectorAll(".nl-g>*")].filter(c=>c!==el&&c.offsetParent===pg).map(c=>({l:c.offsetLeft,r:c.offsetLeft+c.offsetWidth,t:c.offsetTop,b:c.offsetTop+c.offsetHeight}));
      const XS=[pl,pr,PAGE_W/2,...O.flatMap(o=>[o.l,o.r,o.l-GAP,o.r+GAP])],YS=O.flatMap(o=>[o.t,o.b,o.b+GAP,o.t-GAP]);
      let free=false;const snap=(v,size,L)=>{if(free)return Math.round(v);let best=null;for(const c of L)for(const off of [0,size,size/2]){const d=Math.abs(v+off-c);if(d<5&&(!best||d<best.d))best={d,v:c-off}}return Math.round(best?best.v:v)};
      let on=false,nl=l0,nt=t0;const out=document.createElement("b");out.className="nl-rsv";
      const mv=ev=>{if(!on&&Math.hypot(ev.clientX-sx,ev.clientY-sy)<8)return;if(!on){on=true;el.classList.add("nl-moving");el.appendChild(out)}free=ev.altKey;
        nl=Math.max(Math.min(pl,l0),Math.min(Math.max(pr-W,l0),snap(l0+(ev.clientX-sx)/k,W,XS)));nt=Math.max(0,Math.min(PAGE_H-H,snap(t0+(ev.clientY-sy)/k,H,YS)));
        el.style.left=nl+"px";el.style.top=nt+"px";out.textContent=`${nl}, ${nt}`};
      const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);document.removeEventListener("pointercancel",up);out.remove();el.classList.remove("nl-moving");
        if(!on){s.open=x.id;editor();const li=box.querySelector(`.nl-si[data-s="${x.id}"]`);if(li)li.scrollIntoView({block:"nearest",behavior:"smooth"});return}
        x.fx=nl;x.fy=nt;changed();editor()};
      document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);document.addEventListener("pointercancel",up)}
    /* change the words right on the page: double-click a heading, the writing, a date or a caption */
    function editHere(t,el,ev){
      const I=cur(),x=I&&I.blocks.find(b=>b.id===el.dataset.nid);if(!x||t.isContentEditable)return;
      if(s.pick!==x.id)pick(x.id);
      const path=t.dataset.ed.split("."),m=t.dataset.edm||"",before=t.innerHTML;
      t.contentEditable="true";t.classList.add("nl-editing");el.classList.add("nl-texting");t.focus();
      const r=document.caretRangeFromPoint&&document.caretRangeFromPoint(ev.clientX,ev.clientY);if(r){const sel=getSelection();sel.removeAllRanges();sel.addRange(r)}
      const key=e=>{if(e.key==="Escape"){e.preventDefault();t.innerHTML=before;t.blur()}else if(e.key==="Enter"&&m!=="md"){e.preventDefault();t.blur()}};
      const paste=e=>{e.preventDefault();document.execCommand("insertText",false,(e.clipboardData||window.clipboardData).getData("text/plain"))};
      t.addEventListener("keydown",key);t.addEventListener("paste",paste);
      t.addEventListener("blur",()=>{t.removeEventListener("keydown",key);t.removeEventListener("paste",paste);t.contentEditable="false";t.classList.remove("nl-editing");el.classList.remove("nl-texting");
        const v=toMd(t,m==="md");let o=x;for(let i=0;i<path.length-1;i++)o=o[path[i]];
        const k=path[path.length-1];if(k==="text"&&x.k==="summary"&&!x.text&&v===minSum(x))return;if(String(o[k]||"")!==v){o[k]=v;changed();editor()}},{once:true});
    }
    /* a click picks a section and it stays picked, with its handles showing, until you click off it or press Esc
       (Justin, 2026-12-19). Only a picked section moves, so a click can't nudge it by accident. */
    function pick(id){s.pick=id;const V=$(".nl-prev");V.querySelectorAll(".nl-on").forEach(z=>z.classList.remove("nl-on"));
      const el=id&&V.querySelector(`.nl-sec[data-nid="${id}"]`);if(el)el.classList.add("nl-on");
      if(id&&s.open!==id){s.open=id;editor();const li=box.querySelector(`.nl-si[data-s="${id}"]`);if(li)li.scrollIntoView({block:"nearest",behavior:"smooth"})}}
    function dragOnPage(V,I){
      V.querySelectorAll(".nl-sec[data-nid]").forEach(el=>{el.classList.add("nl-dragme");el.classList.toggle("nl-on",el.dataset.nid===s.pick);
        el.title="Click to pick this section. Then drag it to move it, or drag its handles to resize it.";
        /* handles on the left, right and bottom edges and the corner. Width and height change; the type stays the same size
           and the words re-flow. A section can't be made shorter than its writing. */
        ["l","r","b","br"].forEach(side=>{const hd=document.createElement("i");hd.className="nl-rs nl-rs-"+side;
          hd.title=side==="b"?"Drag to make this section taller or shorter":side==="br"?"Drag to change the width and height":"Drag to make this section wider or narrower";el.appendChild(hd);
          hd.addEventListener("pointerdown",e=>{if(e.button)return;e.preventDefault();e.stopPropagation();hd.setPointerCapture(e.pointerId);
            const col=el.parentNode.classList.contains("nl-col")?el.parentNode:null,W=col||el,wid=col?col.dataset.cw:el.dataset.nid;
            const x=I.blocks.find(b=>b.id===el.dataset.nid),xw=I.blocks.find(b=>b.id===wid),g=W.parentNode,G=g.offsetWidth,k=el.getBoundingClientRect().width/el.offsetWidth||1;
            const w0=W.offsetWidth,h0=el.offsetHeight,x0=e.clientX,y0=e.clientY,mh=el.style.minHeight;el.style.minHeight="";const hn=el.offsetHeight;el.style.minHeight=mh;
            const fr=I.free&&x&&x.fx!=null,l0=el.offsetLeft;let fw=null,fl=null;
            let pct=null,hh=null;const out=document.createElement("b");out.className="nl-rsv";el.appendChild(out);
            const mv=ev=>{const say=[];
              if(fr&&side!=="b"){const dx=(ev.clientX-x0)/k;fw=Math.max(x.k==="line"?8:60,Math.round(side==="l"?w0-dx:w0+dx));fl=side==="l"?Math.round(l0+w0-fw):l0;
                el.style.width=fw+"px";el.style.left=fl+"px";say.push(fw+"px wide")}
              else if(side!=="b"){const dx=(ev.clientX-x0)/k*(side==="l"?-1:1),w=Math.max(G*.18,Math.min(G,w0+dx));pct=Math.round((w+28)/(G+28)*100);
                if(!ev.altKey)for(const snap of [25,33,50,67,75,100])if(Math.abs(pct-snap)<=1)pct=snap;
                W.style.width=`calc(${pct}% - ${(28*(1-pct/100)).toFixed(2)}px)`;say.push(pct+"% wide")}
              if(side==="b"||side==="br"){hh=Math.max(hn,Math.round(h0+(ev.clientY-y0)/k));el.style.minHeight=hh+"px";say.push(hh<=hn+2?"fits the writing":hh+"px tall")}
              out.textContent=say.join(" · ")};
            const up=()=>{hd.removeEventListener("pointermove",mv);hd.removeEventListener("pointerup",up);hd.removeEventListener("pointercancel",up);out.remove();
              let ch=false;if(fw!=null){x.fw=fw;x.fx=fl;ch=true}if(pct!=null&&xw&&!fr){xw.sw=pct;ch=true}
              if(hh!=null&&x){if(hh<=hn+2)delete x.sh;else x.sh=hh;ch=true}
              if(ch){changed();editor()}};
            hd.addEventListener("pointermove",mv);hd.addEventListener("pointerup",up);hd.addEventListener("pointercancel",up)})});
        el.querySelectorAll("[data-ed]").forEach(t=>{t.title="Double-click to change the words here";t.addEventListener("dblclick",ev=>{ev.preventDefault();ev.stopPropagation();editHere(t,el,ev)})});
        el.addEventListener("pointerdown",e=>{if(e.target.closest('[contenteditable="true"]'))return;if(e.button||e.target.closest("a"))return;e.preventDefault();
          if(s.pick!==el.dataset.nid){pick(el.dataset.nid);return}
          /* a click (no drag) on the words of the picked section edits them there */
          const tEd=e.target.closest("[data-ed]");if(tEd){const sx=e.clientX,sy=e.clientY;
            document.addEventListener("pointerup",u=>{if(Math.hypot(u.clientX-sx,u.clientY-sy)<8)setTimeout(()=>{if(tEd.isConnected)editHere(tEd,el,u)},0)},{once:true})}
          const fx=I.blocks.find(b=>b.id===el.dataset.nid);if(I.free&&fx&&fx.fx!=null){freeMove(el,fx,e);return}
          if(brand(N).gz&&fx){const e0=e;
            const mv0=ev=>{if(Math.hypot(ev.clientX-e0.clientX,ev.clientY-e0.clientY)<8)return;off();
              freeOn(I);changed();preview();editor();const ne=V.querySelector(`[data-nid="${fx.id}"]`);if(ne)freeMove(ne,fx,e0)};
            const up0=()=>{off();s.open=fx.id;editor();const li=box.querySelector(`.nl-si[data-s="${fx.id}"]`);if(li)li.scrollIntoView({block:"nearest",behavior:"smooth"})};
            const off=()=>{document.removeEventListener("pointermove",mv0);document.removeEventListener("pointerup",up0);document.removeEventListener("pointercancel",up0)};
            document.addEventListener("pointermove",mv0);document.addEventListener("pointerup",up0);document.addEventListener("pointercancel",up0);return}
          const id=el.dataset.nid,x0=e.clientX,y0=e.clientY;let on=false,tgt=null,after=false,under=false;
          const clear=()=>V.querySelectorAll(".nl-dropb,.nl-dropa,.nl-dropu,.nl-lift").forEach(z=>z.classList.remove("nl-dropb","nl-dropa","nl-dropu","nl-lift"));
          const mv=ev=>{if(!on&&Math.hypot(ev.clientX-x0,ev.clientY-y0)<8)return;on=true;el.classList.add("nl-lift");
            const u=document.elementFromPoint(ev.clientX,ev.clientY),t=u&&u.closest(".nl-sec[data-nid]");
            V.querySelectorAll(".nl-dropb,.nl-dropa").forEach(z=>z.classList.remove("nl-dropb","nl-dropa"));tgt=null;
            under=false;V.querySelectorAll(".nl-dropu").forEach(z=>z.classList.remove("nl-dropu"));
            if(t&&t!==el){const r=t.getBoundingClientRect(),full=r.width>V.clientWidth*.6;tgt=t.dataset.nid;
              /* dropped on the bottom of a section: it stacks under it, in the same column */
              if(!full&&ev.clientY>r.bottom-Math.min(60,r.height*.3)){under=true;after=true;t.classList.add("nl-dropu")}
              else{after=full?ev.clientY>r.top+r.height/2:ev.clientX>r.left+r.width/2;t.classList.add(after?"nl-dropa":"nl-dropb")}}};
          const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);document.removeEventListener("pointercancel",up);clear();
            if(!on){s.open=id;editor();const li=box.querySelector(`.nl-si[data-s="${id}"]`);if(li)li.scrollIntoView({block:"nearest",behavior:"smooth"});return}
            if(tgt){const L=I.blocks,mvd=L.find(b=>b.id===id),nx=L[L.indexOf(mvd)+1];
              /* what was stacked under the moved section stays where it was */
              if(nx&&nx.under)nx.under=!!mvd.under&&L.indexOf(mvd)>0;
              /* dropped beside a column: it goes before the column's top or after its bottom, not into it */
              if(!under){let j=L.findIndex(b=>b.id===tgt);if(after){while(L[j+1]&&L[j+1].under&&L[j+1]!==mvd)j++}else{while(j>0&&L[j].under)j--}tgt=L[j].id}
              if(tgt!==id&&moveSec(I,id,tgt,after)){mvd.under=under;changed();editor()}else editor()}};
          document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);document.addEventListener("pointercancel",up)})});
    }
    function draw(){picker();editor();look();preview()}
    if(canEdit){
      document.addEventListener("pointerdown",e=>{if(!box.isConnected||!s.pick)return;
        if(e.target.closest(".nl-sec[data-nid],.nl-rs,.nl-ed"))return;pick(null)},true);
      document.addEventListener("keydown",e=>{if(!box.isConnected||!s.pick)return;
        if(e.key==="Escape"){if(document.activeElement&&document.activeElement.isContentEditable)return;pick(null);return}
        const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d||/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||"")||(document.activeElement&&document.activeElement.isContentEditable))return;
        const I=cur(),x=I&&I.blocks.find(b=>b.id===s.pick);if(!I||!I.free||!x||x.fx==null)return;e.preventDefault();
        const st=e.shiftKey?10:1;x.fx=Math.max(0,Math.min(PAGE_W-20,x.fx+d[0]*st));x.fy=Math.max(0,Math.min(PAGE_H-20,x.fy+d[1]*st));
        const el=$(".nl-prev").querySelector(`.nl-sec[data-nid="${x.id}"]`);if(el){el.style.left=x.fx+"px";el.style.top=x.fy+"px"}save()});
    }
    draw();
    /* the pages are drawn at full size and scaled to the space they have */
    if(window.ResizeObserver){let w0=0;new ResizeObserver(()=>{const w=$(".nl-prev").clientWidth;if(Math.abs(w-w0)>4){w0=w;preview()}}).observe($(".nl-prev"))}
  }

  /* ---------- Email edition (Justin, 2026-12-19): the issue as one email-safe column, every style written on the tag,
     to copy and paste into a new Gmail or Outlook email. Pictures kept inside the newsletter are linked through signed
     LodgeNet addresses (api/mail.js ?p=), because email programs don't show pictures kept inside an email. ---------- */
  function emailHTML(I,b,P){
    const gz=b.gz,ink="#1d1416",paper=gz?"#F5EFE1":"#ffffff",F="Georgia,'Times New Roman',serif",dk=b.dark,soft=gz?"#b7a98c":"#dde3ea";
    const kick=gz?`color-mix(in srgb,${dk} 65%,#b0569f)`:b.main,KC=/^#/.test(kick)?kick:"#7e4075";
    const P_=h=>h.replace(/<p>/g,`<p style="margin:0 0 12px;font:16px/1.55 ${F};color:${ink}">`).replace(/<a /g,`<a style="color:${dk}" `);
    const pic=x=>P[x.id]||x.pic||"";
    const img=(x,w)=>pic(x)?`<img src="${esc(pic(x))}" alt="${esc(x.cap||x.h||"")}" width="${w||600}" style="display:block;width:100%;max-width:${w||600}px;height:auto;border:1px solid ${ink};margin:0 auto 6px${x.bw==="bw"||(gz&&b.gzbw&&x.bw!=="color")?";filter:grayscale(1)":""}">`:"";
    const cap=x=>x.cap?`<p style="margin:0 0 12px;font:italic 13px/1.4 ${F};color:#4a3d40">${esc(x.cap)}</p>`:"";
    const head=x=>(x.kick?`<p style="margin:0 0 2px;font:bold 12px ${F};letter-spacing:.12em;text-transform:uppercase;color:${KC}">${esc(x.kick)}</p>`:"")
      +(x.h?`<h2 style="margin:0 0 6px;font:bold ${x.hs==="xl"?30:x.hs==="l"?25:21}px/1.2 ${F};color:${ink}${x.hs==="xl"?";text-align:center":""}">${esc(x.h)}</h2>`:"")
      +(x.deck?`<p style="margin:0 0 8px;font:italic 17px/1.4 ${F};color:${ink}${x.hs==="xl"?";text-align:center":""}">${inline(x.deck)}</p>`:"")
      +(x.by?`<p style="margin:0 0 12px;padding:4px 0;border-top:1px solid ${ink};border-bottom:1px solid ${ink};text-align:center;font:12px ${F};letter-spacing:.12em;text-transform:uppercase;color:${ink}">${esc(x.by)}</p>`:"");
    /* no boxes: sections read like a newspaper column, the same as the page (Justin, 2026-12-19) */
    const boxed=h=>`<div>${h}</div>`;
    const sec=x=>{if(x.k==="summary"){x=sumStory(x);if(x._date)x.body=`*${x._date}*\n\n`+x.body}
      if(x.k==="line")return x.dir==="h"?`<hr style="border:0;border-top:${x.ls==="double"?"3px double":"1px solid"} ${ink};margin:4px 0">`:"";
      if(x.k==="quote")return `<p style="margin:0;padding:12px 6px;border-top:1px solid ${ink};border-bottom:1px solid ${ink};text-align:center;font:italic bold 19px/1.35 ${F};color:${dk}">${inline(x.body||"")}${x.who?`<br><span style="font:normal 12px ${F};letter-spacing:.12em;text-transform:uppercase;color:${KC}">${esc(x.who)}</span>`:""}</p>`;
      if(x.k==="photo")return img(x)+cap(x);
      if(x.k==="brother"){const k=t=>`<b>${t}:</b> `;return boxed(head(x)+(pic(x)?`<img src="${esc(pic(x))}" alt="" width="130" align="right" style="width:130px;height:auto;margin:0 0 8px 12px;border:1px solid ${ink}">`:"")
        +P_([x.name&&`<p>${k("Name")}${esc(x.name)}</p>`,x.lodge&&`<p>${k("Lodge")}${esc(x.lodge)}</p>`,x.bio&&`<p>${k("Bio")}${inline(x.bio)}</p>`,x.words&&`<p>${k("In his own words")}<i>“${inline(x.words)}”</i></p>`].filter(Boolean).join("")))}
      if(x.k==="dates"){const it=(x.items||[]).filter(i=>i&&(i.d||i.w));
        return boxed(head(x)+(it.length?`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${it.map(i=>`<tr><td valign="top" style="padding:6px 12px 6px 0;border-bottom:1px dotted ${soft};font:bold 15px ${F};color:${dk};white-space:nowrap">${esc(i.d)}</td><td valign="top" style="padding:6px 0;border-bottom:1px dotted ${soft};font:15px/1.45 ${F};color:${ink}">${inline(i.w)}</td></tr>`).join("")}</table>`:"")+(x.body?`<div style="margin-top:10px">${P_(prose(x.body))}</div>`:""))}
      if(x.k==="cal"){const h=calHTML(I,Object.assign({},x,{lay:"list"})).replace(/<div class="nl-dl">/g,"").replace(/<b>/g,`<p style="margin:8px 0 0;font:bold 15px ${F};color:${dk}">`).replace(/<\/b><span>/g,`</p><p style="margin:0;font:15px/1.45 ${F};color:${ink}">`).replace(/<\/span>/g,"</p>").replace(/<\/div>$/,"").replace(/class="[^"]*"/g,"");
        return boxed(head(x)+h+(x.body?P_(prose(x.body)):""))}
      /* a story */
      const body=P_(prose(x.body)),p=pic(x)?img(x)+cap(x):"";
      const inner=head(x)+(x.dc&&body?body.replace(/(<p[^>]*>)(\W*\w)/,`$1<span style="float:left;font:bold 52px/0.85 ${F};color:${dk};padding:4px 6px 0 0">$2</span>`):body);
      return x.box?boxed(inner):(x.side==="left"?p+inner:inner+p)};
    /* reading order: the order of the sections in the list on the left (drag them there to change it) */
    const order=I.blocks||[];
    const parts=order.map(sec).filter(Boolean);
    const logo=abs(b.logo),em=abs(gz?(b.gzlogo||b.logo):b.logo),when=esc(I.when||""),no=I.no?(/^\d+$/.test(String(I.no).trim())?"Issue No. "+esc(I.no):esc(I.no)):"";
    const mast=gz?`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid ${ink}"><tr>
        <td style="font:12px ${F};letter-spacing:.08em;text-transform:uppercase;color:${ink};padding:0 0 4px">${no}</td><td align="right" style="font:12px ${F};letter-spacing:.08em;text-transform:uppercase;color:${ink};padding:0 0 4px">${when}</td></tr></table>
      ${b.rbadge?`<p style="margin:10px 0 0;text-align:center"><img src="${esc(em)}" alt="" width="${Math.min(120,b.gzlsize)}" style="width:${Math.min(120,b.gzlsize)}px;height:auto"></p>`:""}
      <h1 style="margin:4px 0 2px;text-align:center;font:bold 32px/1.1 ${F};color:${dk}">${esc(I.title||"Newsletter")}</h1>
      ${I.sub?`<p style="margin:0 0 6px;text-align:center;font:italic 15px ${F};color:${ink}">${esc(I.sub)}</p>`:""}
      ${b.gzline?`<p style="margin:0 0 6px;text-align:center;font:12px ${F};letter-spacing:.1em;text-transform:uppercase;color:${ink}">${esc(b.gzline)}</p>`:""}
      <div style="border-top:3px solid ${dk};border-bottom:1px solid ${dk};height:3px;margin:0 0 18px;line-height:3px;font-size:1px">&nbsp;</div>`
      :`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${b.main}"><tr><td style="padding:14px 18px;width:70px"><img src="${esc(logo)}" alt="" width="64" style="width:64px;height:auto;display:block"></td>
        <td style="padding:14px 18px 14px 0;color:#fff;font:bold 26px/1.15 ${F}">${esc(I.title||b.name)}${I.sub?`<br><span style="font:16px ${F}">${esc(I.sub)}</span>`:""}</td></tr></table>
      <p style="margin:6px 0 18px;font:12px ${F};letter-spacing:.1em;text-transform:uppercase;color:${ink}">${[when,no].filter(Boolean).join(" · ")}</p>`;
    const foot=`<div style="border-top:3px solid ${dk};margin:22px 0 0;padding:10px 0 0;text-align:center;font:14px/1.6 ${F};color:${ink}">
      <img src="${esc(logo)}" alt="" width="56" style="width:56px;height:auto"><br><b>${esc(b.name)}</b>${b.gzemail?`<br>Connect with us: <a href="mailto:${esc(b.gzemail)}" style="color:${dk};font-weight:bold">${esc(b.gzemail)}</a>`:""}${b.gzmotto?`<br><i>${esc(b.gzmotto)}</i>`:""}</div>`;
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${paper}"><tr><td align="center" style="padding:20px 10px">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:${paper}"><tr><td style="padding:0 12px;text-align:left">
      ${mast}${parts.join(`<div style="height:22px;line-height:22px;font-size:1px;border-bottom:1px solid ${soft};margin:0 0 18px">&nbsp;</div>`)}${foot}
      </td></tr></table></td></tr></table>`;
  }
  async function mailIssue(I,b,tabId){
    if(!I)return;const w=window.open("","_blank");if(!w){alert("Allow pop-ups for LodgeNet to open the email edition.");return}
    w.document.write("<!doctype html><title>Email edition</title><p style='font:16px system-ui;padding:20px'>Getting the email edition ready…</p>");
    const A=window.LodgeNetApp||{},C=A.CLOUD,AU=window.LodgeNetAuth,ids=(I.blocks||[]).filter(x=>/^data:image/.test(x.pic||"")).map(x=>x.id);
    let P={},note="";
    if(ids.length){try{if(!(C&&C.lodgeId&&AU))throw 0;const se=await AU.session();
        const r=await fetch("/api/mail",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+(se&&se.access_token)},body:JSON.stringify({action:"nlpics",lodge_id:C.lodgeId,tab:tabId,issue:I.id,ids})});
        const d=await r.json();if(!r.ok)throw 0;P=d.urls||{}}
      catch(e){note="The pictures couldn't be linked from LodgeNet, so some email programs may not show them. Sign in as an officer and open the email edition again."}}
    const html=emailHTML(I,b,P),subj=[b.name,I.title&&I.title!==b.name?I.title:"",I.when].filter(Boolean).join(" · ");
    w.document.open();w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Email edition · ${esc(subj)}</title>
      <style>body{margin:0;background:#e9edf1;font:15px system-ui,sans-serif}.bar{position:sticky;top:0;z-index:2;background:#fff;border-bottom:1px solid #dde3ea;padding:12px 18px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}
      .bar button{font:600 14px system-ui;padding:8px 14px;border-radius:8px;border:1px solid ${b.dark};background:${b.dark};color:#fff;cursor:pointer}.bar button.l{background:#fff;color:${b.dark}}.bar p{margin:0;flex-basis:100%;color:#475467;font-size:13.5px}.ok{color:#16794a!important;font-weight:600}.warn{color:#b23a26!important}</style></head>
      <body><div class="bar"><button type="button" id="cp">Copy the email</button><button type="button" class="l" id="cs">Copy the subject</button><button type="button" class="l" id="ch">Copy the HTML code</button>
      <p>Open a new email in Gmail or Outlook, click in the message and paste (⌘V, or Ctrl+V). Subject: <b>${esc(subj)}</b></p>${note?`<p class="warn">${esc(note)}</p>`:""}<p id="st" role="status"></p></div>
      <div id="em">${html}</div>
      <script>const st=document.getElementById("st"),H=${JSON.stringify(html).replace(/</g,"\\u003c")},S=${JSON.stringify(subj).replace(/</g,"\\u003c")};
      const ok=m=>{st.textContent=m;st.className="ok"};
      document.getElementById("cp").onclick=async()=>{const el=document.getElementById("em");
        try{await navigator.clipboard.write([new ClipboardItem({"text/html":new Blob([el.innerHTML],{type:"text/html"}),"text/plain":new Blob([el.innerText],{type:"text/plain"})})]);ok("Copied. Paste it into the message of a new email.")}
        catch(e){const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);document.execCommand("copy");s.removeAllRanges();ok("Copied. Paste it into the message of a new email.")}};
      document.getElementById("cs").onclick=async()=>{try{await navigator.clipboard.writeText(S)}catch(e){}ok("Subject copied.")};
      document.getElementById("ch").onclick=async()=>{try{await navigator.clipboard.writeText(H)}catch(e){}ok("HTML code copied, for email programs that take HTML (Mailchimp and the like).")};<\/script></body></html>`);
    w.document.close();
  }

  /* ---------- Print / Save as PDF: the issue alone in a window, letter size, no margins ---------- */
  function printIssue(I,b){
    if(!I)return;const w=window.open("","_blank");if(!w){alert("Allow pop-ups for LodgeNet to print the newsletter.");return}
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(b.name)} ${esc(I.title||"Newsletter")} ${esc(I.when||"")}</title>
      <link rel="stylesheet" href="${fontsURL(b)}"><style>@page{size:letter;margin:0}html,body{margin:0;background:#e9edf1}
      .nl-pg{margin:16px auto;box-shadow:0 2px 10px rgba(0,0,0,.15)}@media print{html,body{background:#fff}.nl-pg{margin:0;box-shadow:none;break-after:page}.nl-pg:last-child{break-after:auto}}
      *{-webkit-print-color-adjust:exact;print-color-adjust:exact}${CSS(b)}</style></head><body>${issueHTML(I,b,{abs:true})}
      <script>${GZFIT}document.fonts.ready.then(()=>{gzFit();return Promise.all([...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r})))}).then(()=>setTimeout(()=>print(),200))<\/script></body></html>`);
    w.document.close();
  }

  /* dashboard styles for the editor around the pages */
  const st2=document.createElement("style");st2.textContent=`
.nl-barr{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.nl-sp{flex:1}.nl-pick{max-width:280px}
.nl-msg:empty{display:none}.nl-main{display:grid;grid-template-columns:minmax(280px,380px) minmax(0,1fr);gap:20px;margin-top:12px;align-items:start}
.nl-main:has(> .nl-prev:only-child){grid-template-columns:minmax(0,1fr)}
@media(max-width:1000px){.nl-main{grid-template-columns:minmax(0,1fr)}}
.nl-prev{min-width:0;background:var(--bg2,#eef1f4);padding:12px;border-radius:8px;overflow:hidden}.nl-pages{display:flex;flex-direction:column;align-items:flex-start}
.nl-prev .nl-pg{box-shadow:0 2px 10px rgba(0,0,0,.12)}.nl-long:empty{display:none}.nl-long{color:#b23a26;margin:0 0 8px}
.nl-mast{display:grid;grid-template-columns:1fr 90px;gap:0 10px}.nl-mast .nl-wide{grid-column:1/-1}
.nl-secs{list-style:none;margin:8px 0;padding:0;display:grid;gap:6px}.nl-si{border:1px solid var(--line,#dde3ea);border-radius:8px;background:var(--card,#fff)}
.nl-si.open{border-color:var(--nl-main)}.nl-sh{display:flex;align-items:center;gap:6px;padding:6px 8px}.nl-st{flex:1;min-width:0;background:none;border:0;text-align:left;cursor:pointer;color:inherit;font:inherit;padding:2px}
.nl-st small{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.7}.nl-st b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nl-sb{display:flex;gap:4px}
.nl-grip{cursor:grab;color:var(--muted,#5b6b7c);font-size:16px;line-height:1;padding:4px 2px;user-select:none}.nl-grip:active{cursor:grabbing}
.nl-si.nl-lift{opacity:.45}.nl-si.nl-dropb{box-shadow:0 -3px 0 var(--nl-main)}.nl-si.nl-dropa{box-shadow:0 3px 0 var(--nl-main)}
.nl-prev .nl-dragme{position:relative}
.nl-rs{position:absolute;display:none;z-index:4;--hs:calc(26px*var(--nlik,1))}
.nl-rs-r,.nl-rs-l{top:0;bottom:0;width:var(--hs);cursor:ew-resize}.nl-rs-r{right:calc(var(--hs)/-2 - 6px)}.nl-rs-l{left:calc(var(--hs)/-2 - 6px)}
.nl-rs-b{left:0;right:0;height:var(--hs);bottom:calc(var(--hs)/-2 - 6px);cursor:ns-resize}
.nl-rs-br{right:calc(var(--hs)/-2 - 6px);bottom:calc(var(--hs)/-2 - 6px);width:calc(var(--hs)*1.2);height:calc(var(--hs)*1.2);cursor:nwse-resize;z-index:5}
.nl-rs::after{content:"";position:absolute;top:50%;left:50%;border-radius:calc(4px*var(--nlik,1));background:#fff;border:calc(2px*var(--nlik,1)) solid var(--nl-main);box-shadow:0 1px 3px rgba(0,0,0,.25);transform:translate(-50%,-50%)}
.nl-rs-r::after,.nl-rs-l::after{width:calc(10px*var(--nlik,1));height:calc(44px*var(--nlik,1))}
.nl-rs-b::after{width:calc(44px*var(--nlik,1));height:calc(10px*var(--nlik,1))}
.nl-rs-br::after{width:calc(16px*var(--nlik,1));height:calc(16px*var(--nlik,1));background:var(--nl-main)}
.nl-prev .nl-on{outline:calc(2px*var(--nlik,1)) solid var(--nl-main)!important;outline-offset:6px;cursor:move;z-index:3}.nl-prev .nl-on>.nl-rs{display:block}
.nl-prev .nl-pg{user-select:none;-webkit-user-select:none}
.nl-prev .nl-on [data-ed]{cursor:text}.nl-prev .nl-on [data-ed]:hover{background:color-mix(in srgb,var(--nl-main) 8%,transparent)}
.nl-prev [contenteditable="true"]{user-select:text;-webkit-user-select:text;cursor:text;outline:calc(2px*var(--nlik,1)) dashed var(--nl-main);outline-offset:2px;background:rgba(255,255,255,.7)}
.nl-prev .nl-texting{cursor:default}.nl-prev .nl-texting>.nl-rs{display:none!important}
.nl-prev .nl-dropu{box-shadow:0 7px 0 -2px var(--nl-main)}.nl-prev .nl-moving{outline:2px solid var(--nl-main)!important;z-index:5;cursor:grabbing}.nl-freebar{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:4px 0 10px}
.nl-prev .nl-line{min-width:8px}.nl-prev .nl-line:hover{background:color-mix(in srgb,var(--nl-main) 10%,transparent)}
.nl-prev .nl-dragme{cursor:pointer}
.nl-rsv{position:absolute;top:-22px;right:-8px;background:var(--nl-main);color:#fff;font:600 13px system-ui,sans-serif;padding:2px 6px;border-radius:4px;z-index:3}
.nl-prev .nl-dragme{cursor:grab;outline:1px dashed transparent;outline-offset:4px;transition:outline-color .1s}
.nl-prev .nl-dragme:hover{outline-color:color-mix(in srgb,var(--nl-main) 55%,transparent)}
.nl-prev .nl-lift{opacity:.45;cursor:grabbing}
.nl-prev .nl-dropb{box-shadow:-6px 0 0 -2px var(--nl-main),0 -6px 0 -2px var(--nl-main)}.nl-prev .nl-dropa{box-shadow:6px 0 0 -2px var(--nl-main),0 6px 0 -2px var(--nl-main)}.nl-sf{padding:4px 10px 12px;display:grid;gap:6px}.nl-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.nl-pf{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.nl-pf img{width:72px;height:56px;object-fit:cover;border-radius:4px}
.nl-dr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr) auto;gap:6px;margin-bottom:6px}.nl-adds{display:flex;flex-wrap:wrap;gap:6px}.nl-del{margin-top:10px;color:#b23a26}
.nl-cgrid{display:grid;grid-template-columns:2fr 1fr 1fr;gap:10px}.nl-cgrid .field{margin:0}.nl-cparts{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:8px}.nl-cparts .check{display:flex;align-items:center;gap:6px;margin:0}.nl-cparts input{width:auto;margin:0}
@media(max-width:900px){.nl-cgrid{grid-template-columns:1fr}}
.nl-look{border:1px solid var(--line,#dde3ea);border-radius:8px;padding:12px;margin-top:10px}.nl-lk{display:flex;flex-wrap:wrap;gap:12px;align-items:end}.nl-lkimg{width:56px;height:56px;object-fit:contain}
.nl-col input{width:56px;height:34px;padding:2px}.nl-lkh{margin:14px 0 6px}.nl-rthumb{height:44px;max-width:220px;object-fit:cover;border-radius:4px}
.nl-rprev{overflow:hidden;margin:0 0 10px;border:1px dashed var(--line,#dde3ea)}.nl-rprev .nl-rpg{height:auto;padding:0 48px 2px;transform-origin:top left}
.nl-rgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}.nl-rgrid fieldset{border:1px solid var(--line,#dde3ea);border-radius:8px;padding:8px 12px 12px;margin:0;display:grid;gap:8px;align-content:start}
.nl-rgrid legend{font-weight:600;padding:0 4px}.nl-rgrid select{width:100%}.nl-rng input{width:100%}.nl-rng output{color:var(--muted,#5b6b7c);font-weight:400}
.nl-rgrid .nl-col{display:inline-grid;margin-right:8px}`;
  document.head.appendChild(st2);

  window.LodgeNetNewsletter={mount,issueHTML,brand,css:CSS,emailHTML};
})();
