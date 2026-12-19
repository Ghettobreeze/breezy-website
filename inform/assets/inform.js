/* Inform site: shared script for every page in /inform/ (config and URL keys, edit panel, brand swap, nav, sticky bar,
   shirt drawing, collection, size chart, order form). The designer lives in design.js (design.html only).
   NAME PLACEHOLDER: the brand name lives in DEF.brand. ?brand=NewName (or the ?edit=1 panel) previews another name
   everywhere it shows: wordmark, headings, buttons, texts, title, meta and JSON-LD. ?name= still works as an alias. */
(function(){
"use strict";
/* /inform (no slash) would break the relative links: GitHub Pages redirects it, the local server does not */
if(/\/inform$/.test(location.pathname)){location.replace(location.pathname+'/'+location.search+location.hash);return}
var NS='http://www.w3.org/2000/svg';
var q=new URLSearchParams(location.search);
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function $(id){return document.getElementById(id)}

/* ---------- brand details (defaults = Inform; override from the link, remembered on this device) ---------- */
var KEYS=['brand','phone','town','email','hours','ig','fb','tiktok','price','fit','turn','events','partners'];
var FLAGS=['edit','notes'];  /* carried on internal links while present, never saved */
var LONG={fit:300,turn:300,events:900,partners:600};
var DEF={brand:'Inform',phone:'7089172327',town:'Richton Park',
  fit:'Unisex, true to size; size down for a closer fit.',
  turn:'Most orders are ready about 1 to 2 weeks after you approve your proof. Group orders can take longer. We\'ll confirm your date by text.'};
var CFGK='inform-cfg-v1';
var cfg={};
function readCfg(src){KEYS.forEach(function(k){var v=(src[k]||(k==='brand'?src.name:'')||'').toString();
    cfg[k]=LONG[k]?v.split(/\r?\n/).map(function(x){return x.trim()}).filter(Boolean).join('\n').slice(0,LONG[k]):v.trim().slice(0,90)});
  cfg.phone=cfg.phone.replace(/\D/g,'').slice(-10);cfg.price=cfg.price.replace(/[^\d.]/g,'').slice(0,7);}
function loadSavedCfg(){try{var o=JSON.parse(localStorage.getItem(CFGK)||'{}');return o&&typeof o==='object'?o:{}}catch(e){return {}}}
function saveCfg(){try{var o={};KEYS.forEach(function(k){if(cfg[k])o[k]=cfg[k]});localStorage.setItem(CFGK,JSON.stringify(o))}catch(e){}}
(function(){
  if(q.get('reset')==='1'){try{localStorage.removeItem(CFGK)}catch(e){}}
  var src=q.get('reset')==='1'?{}:loadSavedCfg(),fromUrl=false;
  KEYS.concat(['name']).forEach(function(k){if(q.has(k)){src[k==='name'&&!q.has('brand')?'brand':k]=q.get(k);fromUrl=true}});
  readCfg(src);if(fromUrl)saveCfg();
})();
if(q.get('edit')==='1'||q.get('notes')==='1')document.documentElement.classList.add('notes');
function fmt(p){return '('+p.slice(0,3)+') '+p.slice(3,6)+'-'+p.slice(6)}
function safeUrl(u){return /^https?:\/\//i.test(u)?u:(u?'https://'+u.replace(/^\/+/,''):'')}
function nm(){return cfg.brand||DEF.brand}
function ph(){return cfg.phone.length===10?cfg.phone:DEF.phone}
function sms(body){return 'sms:+1'+ph()+(body?'?&body='+encodeURIComponent(body):'')}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}

/* ---------- keys travel with internal links, so /inform/?brand=X&phone=Y keeps working as people click through ---------- */
function keyParams(){var p=[];KEYS.forEach(function(k){if(cfg[k])p.push([k,cfg[k]])});FLAGS.forEach(function(k){if(q.get(k)==='1')p.push([k,'1'])});return p}
function isSite(u){return u.protocol===location.protocol&&u.host===location.host&&/\/inform\/(?:[a-z-]+(?:\.html)?)?$/.test(u.pathname)}
function carry(a){var h=a.getAttribute('data-h0');if(h===null){h=a.getAttribute('href');if(!h||/^(#|[a-z]+:)/i.test(h))return;a.setAttribute('data-h0',h)}
  var u;try{u=new URL(h,location.href)}catch(e){return}if(!isSite(u))return;
  var m=h.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/),sp=new URLSearchParams(m[2]||'');
  KEYS.concat(FLAGS).forEach(function(k){sp.delete(k)});keyParams().forEach(function(p){sp.set(p[0],p[1])});
  var qs=sp.toString();a.setAttribute('href',m[1]+(qs?'?'+qs:'')+(m[3]||''))}
function carryAll(){document.querySelectorAll('a[href]').forEach(carry)}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a)carry(a)},true);

var BASE={};  /* the page's own title/description, before any brand or town swap */
function swapText(s){var town=cfg.town||DEF.town;return s.replace(/\bInform\b/g,nm()).replace(/Richton Park/g,town)}
function applyCfg(){
  var set=function(f,fn){document.querySelectorAll('[data-f="'+f+'"]').forEach(fn)};
  set('name',function(e){e.textContent=nm()});
  set('brand',function(e){var n=nm();e.innerHTML=n.toLowerCase()==='inform'?'In<i>form</i>':esc(n)});
  set('fit',function(e){e.textContent=cfg.fit||DEF.fit});
  set('turn',function(e){e.textContent=cfg.turn||DEF.turn});
  set('smsDrops',function(e){e.href=sms('Add me to drop alerts');e.setAttribute('aria-label','Text me drop alerts (opens your text app)')});
  set('town',function(e){e.textContent=cfg.town||DEF.town});
  set('phone',function(e){e.textContent=fmt(ph())});
  set('phoneLink',function(e){e.href='tel:+1'+ph()});
  set('smsLink',function(e){e.href=sms('')});
  set('smsEvent',function(e){e.href=sms('Hi '+nm()+'! I\'d like to talk about bringing '+nm()+' to an event.\nEvent:\nDate:\nPlace:')});
  set('smsGroup',function(e){e.href=sms('Hi '+nm()+'! I\'d like to ask about a group order.\nGroup:\nAbout how many shirts:\nNeed them by:')});
  set('email',function(e){e.textContent=cfg.email});
  set('emailLink',function(e){e.href='mailto:'+cfg.email+'?subject='+encodeURIComponent(nm()+' tees')});
  set('hours',function(e){e.textContent=cfg.hours});
  set('igLink',function(e){e.href=safeUrl(cfg.ig)});
  set('fbLink',function(e){e.href=safeUrl(cfg.fb)});
  set('tiktokLink',function(e){e.href=safeUrl(cfg.tiktok)});
  set('mapLink',function(e){e.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((cfg.town||DEF.town)+', IL')});
  var lines=function(v){return v?v.split('\n'):[]};
  var el=$('eventList');if(el)el.innerHTML=lines(cfg.events).map(function(l){var p=l.split('|').map(function(x){return x.trim()});
    return '<li>'+(p.length>1?'<b>'+esc(p[0])+'</b>'+esc(p.slice(1).filter(Boolean).join(', ')):esc(p[0]))+'</li>'}).join('');
  el=$('partnerList');if(el)el.innerHTML=lines(cfg.partners).map(function(l){return '<li>'+esc(l)+'</li>'}).join('');
  var show={email:!!cfg.email,hours:!!cfg.hours,ig:!!cfg.ig,fb:!!cfg.fb,tiktok:!!cfg.tiktok,social:!!(cfg.ig||cfg.fb||cfg.tiktok),events:!!cfg.events,partners:!!cfg.partners,
    noevents:!cfg.events&&!cfg.partners};
  document.querySelectorAll('[data-show]').forEach(function(e){e.hidden=!show[e.dataset.show]});
  var town=cfg.town||DEF.town;
  document.title=swapText(BASE.title);
  var meta=function(sel,v){var m=document.querySelector(sel);if(m)m.setAttribute('content',v)};
  meta('meta[name="description"]',swapText(BASE.desc));meta('meta[property="og:title"]',swapText(BASE.title));meta('meta[name="twitter:title"]',swapText(BASE.title));
  meta('meta[property="og:description"]',swapText(BASE.ogd));meta('meta[property="og:site_name"]',nm());
  /* JSON-LD (home page): only true fields. Phone and social links only when set in the link (edit keys). */
  var ldEl=$('ld');if(ldEl){var ld={'@context':'https://schema.org','@type':'ClothingStore',name:nm(),description:'Conscious message tees and custom group shirts.',
    address:{'@type':'PostalAddress',addressLocality:town,addressRegion:'IL',addressCountry:'US'},areaServed:town+', IL'};
    if(cfg.phone.length===10)ld.telephone='+1-'+cfg.phone.slice(0,3)+'-'+cfg.phone.slice(3,6)+'-'+cfg.phone.slice(6);
    if(cfg.email)ld.email=cfg.email;
    var same=[cfg.ig,cfg.fb,cfg.tiktok].filter(Boolean).map(safeUrl);if(same.length)ld.sameAs=same;
    ldEl.textContent=JSON.stringify(ld)}
  document.querySelectorAll('.tee').forEach(function(t){t._sync&&t._sync()});
  if(window.Inform&&Inform.onCfg)Inform.onCfg.forEach(function(f){f()});
  carryAll();
}

/* ---------- text measuring ---------- */
var cv=document.createElement('canvas').getContext('2d');
var FONTS={anton:['Anton','400','Impact,sans-serif'],archivo:['Archivo Black','400','"Arial Black",sans-serif'],fira:['Fira Sans','900','"Arial Black",sans-serif'],script:['Great Vibes','400','"Brush Script MT",cursive'],block:['Big Shoulders Display','900','Impact,sans-serif'],classic:['Georgia','700','serif'],serif:['Georgia','400','serif']};
function fam(k){return '\''+FONTS[k][0]+'\','+FONTS[k][2]}
function mw(s,k,size,style){cv.font=(style||'')+' '+FONTS[k][1]+' '+size+'px '+fam(k);return cv.measureText(s).width}
function T(s,k,size,x,y,fill,extra,anchor){return '<text x="'+x+'" y="'+y+'" font-family="'+esc(fam(k))+'" font-weight="'+FONTS[k][1]+'" font-size="'+size+'" text-anchor="'+(anchor||'middle')+'" fill="'+fill+'" '+(extra||'')+'>'+esc(s)+'</text>'}
function fitSize(s,k,size,maxW,style){var w=mw(s,k,size,style);return w>maxW?size*maxW/w:size}
function arc(s,k,size,r,cy,fill,top,track,extra,maxAng){
  var W=function(sz){return s.split('').map(function(c){return mw(c,k,sz)+track})};
  var ws=W(size),L=ws.reduce(function(a,b){return a+b},0)-track;
  if(maxAng&&L/r>maxAng){size=size*maxAng*r/L;ws=W(size);L=ws.reduce(function(a,b){return a+b},0)-track}
  var a0=-L/(2*r),cum=0,out='';
  s.split('').forEach(function(c,i){var w=ws[i],a=a0+(cum+(w-track)/2)/r;cum+=w;if(c===' ')return;
    var x=2250+r*Math.sin(a),y=top?cy-r*Math.cos(a):cy+r*Math.cos(a),rot=(top?1:-1)*a*180/Math.PI;
    out+=T(c,k,size.toFixed(1),x.toFixed(1),y.toFixed(1),fill,'transform="rotate('+rot.toFixed(2)+' '+x.toFixed(1)+' '+y.toFixed(1)+')" '+(extra||''))});
  return out;
}
function lum(h){var r=parseInt(h.substr(1,2),16),g=parseInt(h.substr(3,2),16),b=parseInt(h.substr(5,2),16);return (r*299+g*587+b*114)/1000}

/* Inform ink: light shirts get ink black + Pan-African red, dark shirts get white + gold.
   The swipe behind words is gold; on a gold or ochre shirt it turns ink black and the words knock out to the shirt color. */
function inks(shirt){var dark=lum(shirt)<140,s=shirt.toLowerCase(),warm=s==='#e8b51c'||s==='#cc8a2e';
  return {ink:dark?'#ffffff':'#1b1510',acc:dark?'#f2b51d':'#b3241b',mk:warm?'#1b1510':'#f2b51d',onmk:warm?shirt:'#1b1510'}}
/* a hand-drawn marker swipe behind text */
function swipe(x,y,w,h,fill){var j=h*.08;return '<path d="M'+(x).toFixed(0)+' '+(y+j).toFixed(0)+' L'+(x+w).toFixed(0)+' '+(y).toFixed(0)+' L'+(x+w-40).toFixed(0)+' '+(y+h-j).toFixed(0)+' L'+(x+30).toFixed(0)+' '+(y+h).toFixed(0)+' Z" fill="'+fill+'"/>'}
var CX=2250;

/* ---------- the collection: SAMPLE message designs (placeholders for Inform's real art) ---------- */
var COLL=[
  {id:'stay',price:'',name:'Stay Informed',says:'STAY INFORMED',colors:['#1d1d1f','#ece3cf','#b3241b'],
   draw:function(sh){var c=inks(sh),o='',s=fitSize('INFORMED','block',1500,3900),w=mw('INFORMED','block',s);
     o+=T('STAY','block',1500,CX,1650,c.ink,'letter-spacing="60"');
     var base=1650+480+s*.76;o+=swipe(CX-w/2-140,base-s*.76,w+280,s*.88,c.mk);
     o+=T('INFORMED','block',s.toFixed(0),CX,base.toFixed(0),c.onmk);
     o+=T('READ  \u00B7  ASK  \u00B7  SHARE','fira',220,CX,(base+650).toFixed(0),c.ink,'letter-spacing="50"');return o}},
  {id:'define',price:'',name:'The Definition',says:'in\u00B7form, verb: 1. to share what you know 2. to help someone see clearly 3. to show up, then speak up',colors:['#ece3cf','#ffffff','#1f2a4d'],
   draw:function(sh){var c=inks(sh),o='',L=420,s=fitSize('in\u00B7form','classic',1250,3600,'italic');
     o+=T('in\u00B7form','classic',s.toFixed(0),L,1500,c.ink,'font-style="italic"','start');
     o+=T('/ in-FORM /   verb','fira',200,L+20,1950,c.acc,'letter-spacing="24"','start');
     o+='<rect x="'+L+'" y="2140" width="3660" height="26" fill="'+c.ink+'"/>';
     [['1.','to share what you know'],['2.','to help someone see clearly'],['3.','to show up, then speak up']].forEach(function(d,i){var y=2700+i*620;
       o+=T(d[0],'archivo',280,L,y,c.acc,'','start');o+=T(d[1],'serif',fitSize(d[1],'serif',330,3260).toFixed(0),L+400,y,c.ink,'','start')});
     return o}},
  {id:'worth',price:'',name:'Not Up for Debate',says:'MY WORTH IS NOT UP FOR DEBATE',colors:['#b3241b','#ffffff','#1d1d1f'],
   draw:function(sh){var c=inks(sh),o='',s1=fitSize('MY WORTH','block',1400,3900),s2=fitSize('DEBATE','block',1400,3900),w2=mw('DEBATE','block',s2);
     o+=T('MY WORTH','block',s1.toFixed(0),CX,(700+s1*.74).toFixed(0),c.ink);
     var by=700+s1*.74+200;o+='<rect x="450" y="'+by.toFixed(0)+'" width="3600" height="520" fill="'+c.ink+'"/>';
     o+=T('IS NOT UP FOR','fira',fitSize('IS NOT UP FOR','fira',300,3200).toFixed(0),CX,(by+370).toFixed(0),sh,'letter-spacing="40"');
     var b2=by+520+260+s2*.8;o+=T('DEBATE','block',s2.toFixed(0),CX,b2.toFixed(0),c.ink);
     o+='<rect x="'+(CX-w2/2-120).toFixed(0)+'" y="'+(b2-s2*.42).toFixed(0)+'" width="'+(w2+240).toFixed(0)+'" height="130" fill="'+c.acc+'" transform="rotate(-4 '+CX+' '+(b2-s2*.36).toFixed(0)+')"/>';return o}},
  {id:'questions',price:'',name:'Better Questions',says:'ASK BETTER QUESTIONS',colors:['#cc8a2e','#ffffff','#6d1f2e'],
   draw:function(sh){var c=inks(sh),o='';
     o+='<path d="M520 900 H3980 Q4180 900 4180 1100 V4100 Q4180 4300 3980 4300 H1500 L900 4900 L1000 4300 H520 Q320 4300 320 4100 V1100 Q320 900 520 900 Z" fill="none" stroke="'+c.ink+'" stroke-width="70" stroke-linejoin="round"/>';
     o+=T('ASK','block',1050,CX,1950,c.acc,'letter-spacing="80"');
     var s=fitSize('BETTER','block',1250,3900);s=Math.min(s,1000);o+=T('BETTER','block',s.toFixed(0),CX,3000,c.ink);
     var s2=Math.min(fitSize('QUESTIONS','block',1250,3500),1000);o+=T('QUESTIONS','block',s2.toFixed(0),CX,(3000+130+s2*.78).toFixed(0),c.ink);return o}},
  {id:'neighbors',price:'',name:'Neighbors First',says:'NEIGHBORS FIRST, EVERY BLOCK, EVERY DAY',colors:['#0a6a3b','#ece3cf','#1d1d1f'],
   draw:function(sh){var c=inks(sh),o='',cy=2500;
     o+='<circle cx="'+CX+'" cy="'+cy+'" r="1720" fill="none" stroke="'+c.ink+'" stroke-width="70"/><circle cx="'+CX+'" cy="'+cy+'" r="1560" fill="none" stroke="'+c.ink+'" stroke-width="22"/>';
     o+=arc('NEIGHBORS FIRST','archivo',330,1250,cy,c.ink,true,26,'',2.3);
     o+=arc('EVERY BLOCK \u00B7 EVERY DAY','fira',210,1330,cy,c.acc,false,30,'',2.1);
     [[-760,560,620],[0,760,800],[760,560,620]].forEach(function(h){var x=CX+h[0],w=h[1],ht=h[2],gy=cy+520;
       o+='<rect x="'+(x-w/2)+'" y="'+(gy-ht)+'" width="'+w+'" height="'+ht+'" fill="'+c.ink+'"/>';
       o+='<path d="M'+(x-w/2-80)+' '+(gy-ht+10)+' L'+x+' '+(gy-ht-w*.55)+' L'+(x+w/2+80)+' '+(gy-ht+10)+' Z" fill="'+c.acc+'"/>';
       o+='<rect x="'+(x-w*.13)+'" y="'+(gy-ht*.48)+'" width="'+(w*.26)+'" height="'+(ht*.48)+'" fill="'+sh+'"/>';
       o+='<rect x="'+(x-w*.13)+'" y="'+(gy-ht*.86)+'" width="'+(w*.26)+'" height="'+(w*.2)+'" fill="'+c.mk+'"/>'});
     o+='<rect x="'+(CX-1250)+'" y="'+(cy+520)+'" width="2500" height="40" fill="'+c.ink+'"/>';return o}},
  {id:'pass',price:'',name:'Pass It On',says:'LEARN IT. LIVE IT. PASS IT ON.',colors:['#e8b51c','#ffffff','#1d1d1f'],
   draw:function(sh){var c=inks(sh),o='',lines=['LEARN IT.','LIVE IT.','PASS IT ON.'];
     var s=Math.min(fitSize('PASS IT ON.','block',1000,3700),1000);
     lines.forEach(function(t,i){var y=1450+i*1320,w=mw(t,'block',s);
       if(i===2)o+=swipe(CX-w/2-140,y-s*.76,w+280,s*.88,c.mk);
       o+=T(t,'block',s.toFixed(0),CX,y,i===2?c.onmk:c.ink);
       if(i<2)o+='<path d="M'+(CX-150)+' '+(y+190)+' L'+CX+' '+(y+310)+' L'+(CX+150)+' '+(y+190)+'" fill="none" stroke="'+c.acc+'" stroke-width="60" stroke-linecap="round" stroke-linejoin="round"/>'});
     return o}}
];
var SIZES=['S','M','L','XL','2XL','3XL'];
/* prices: none yet. Set a tee's price:'25' above, or one price for every tee with ?price=25 (see ?edit=1). Empty shows "Text us for a quote". */
function teePrice(t){var p=String(t.price||cfg.price||'').replace(/[^\d.]/g,'');return p?'$'+p:''}


/* ---------- the shirt (T-shirt, long sleeve, hoodie, crewneck) ---------- */
var uidN=0;
var SWEAT='L58 34 Q38 42 32 68 L10 252 L42 258 L64 132 L62 306 L238 306 L236 132 L258 258 L290 252 L268 68 Q262 42 242 34 L204 22';
var GARB={
  tee:{label:'T-shirt',out:'L60 34 L12 74 L40 118 L66 102 L66 304 L234 304 L234 102 L260 118 L288 74 L240 34 L204 22',hem:'M66 294 L234 294 M24 92 L52 76 M276 92 L248 76'},
  long:{label:'Long sleeve',out:'L60 34 Q42 42 36 66 L12 250 L40 256 L66 128 L66 304 L234 304 L234 128 L260 256 L288 250 L264 66 Q258 42 240 34 L204 22',hem:'M66 294 L234 294 M14 236 L42 242 M286 236 L258 242'},
  hoodie:{label:'Hoodie',out:SWEAT,rib:'M63 290 L237 290 M12 234 L44 240 M288 234 L256 240',hood:true},
  crew:{label:'Crewneck',out:SWEAT,rib:'M63 290 L237 290 M12 234 L44 240 M288 234 L256 240'}
};
function lineCol(c){return lum(c)<140?'rgba(255,255,255,.22)':'rgba(14,15,26,.85)'}
function guideCol(c){return lum(c)<140?'#f2b51d':'#b3241b'}
/* o: {g: garment, rect: art box in shirt units, tf: art transform, ui: add drag target + print-area guide, key} */
function shirtSVG(color,side,art,o){o=o||{};var G=GARB[o.g]||GARB.tee,u='s'+(uidN++),back=side==='back',line=lineCol(color);
  var bodyB='M96 22 '+G.out+' '+(back?'C190 32 172 36 150 36 C128 36 110 32 96 22':'C196 44 176 56 150 56 C124 56 104 44 96 22')+' Z';
  var neck=back?'M96 22 C110 32 128 36 150 36 C172 36 190 32 204 22':'M96 22 C104 44 124 56 150 56 C176 56 196 44 204 22';
  var R=o.rect||{x:90,y:back?54:68,w:120,h:144},top='',hoodF='M90 26 C88 8 118 2 150 2 C182 2 212 8 210 26 C200 52 178 66 150 66 C122 66 100 52 90 26 Z',hoodB='M92 24 C96 70 120 92 150 94 C180 92 204 70 208 24 C190 34 172 38 150 38 C128 38 110 34 92 24 Z';
  if(G.hood&&back)top='<path class="sc" d="'+hoodB+'" fill="'+color+'"/><path d="'+hoodB+'" fill="#000" opacity=".1"/><path class="ln" d="'+hoodB+' M150 40 L150 93" fill="none" stroke="'+line+'" stroke-width="1.4" stroke-linejoin="round"/>';
  else if(G.hood)top='<path class="sc" d="'+hoodF+'" fill="'+color+'"/><path d="M106 28 C112 46 130 58 150 58 C170 58 188 46 194 28 C180 20 166 18 150 18 C134 18 120 20 106 28 Z" fill="#000" opacity=".32"/><path class="ln" d="'+hoodF+'" fill="none" stroke="'+line+'" stroke-width="1.4"/>'+
    '<path class="ln" d="M140 62 L138 112 M160 62 L162 108" stroke="'+line+'" stroke-width="2.2" stroke-linecap="round"/><path class="ln" d="M98 224 L202 224 L220 288 L80 288 Z" fill="none" stroke="'+line+'" stroke-opacity=".55" stroke-width="1.3" stroke-linejoin="round"/>';
  else if(back)top='';
  else top='<path class="sc" d="M96 22 C110 32 128 36 150 36 C172 36 190 32 204 22 C196 44 176 56 150 56 C124 56 104 44 96 22 Z" fill="'+color+'"/><path d="M96 22 C110 32 128 36 150 36 C172 36 190 32 204 22 C196 44 176 56 150 56 C124 56 104 44 96 22 Z" fill="#000" opacity=".22"/>';
  var collar=G.hood?'':'<path class="scs" d="'+neck+'" fill="none" stroke="'+color+'" stroke-width="'+(G.rib?10:7)+'"/><path d="'+neck+'" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="'+(G.rib?10:7)+'"/>';
  var f=function(n){return (+n).toFixed(1)};
  return '<svg xmlns="'+NS+'" viewBox="0 0 300 320"'+(o.key?' data-k="'+esc(o.key)+'"':'')+'><defs>'+
   '<clipPath id="c'+u+'"><path d="'+bodyB+'"/></clipPath>'+
   '<linearGradient id="g'+u+'" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>'+
   '<radialGradient id="h'+u+'" cx=".45" cy=".25" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'+
   '</defs>'+
   '<ellipse cx="150" cy="310" rx="110" ry="7" fill="#000" opacity=".08"/>'+
   '<path class="sc" d="'+bodyB+'" fill="'+color+'"/>'+
   '<g clip-path="url(#c'+u+')">'+
     '<rect width="300" height="320" fill="url(#g'+u+')"/><rect width="300" height="320" fill="url(#h'+u+')"/>'+
     '<path d="M66 102 C70 80 72 60 70 40 M234 102 C230 80 228 60 230 40" stroke="#000" stroke-opacity=".12" stroke-width="2" fill="none"/>'+
     '<path d="M100 300 C112 270 108 250 114 232" stroke="#000" stroke-opacity=".035" stroke-width="6" fill="none" stroke-linecap="round"/>'+
     (G.hem?'<path class="ln" d="'+G.hem+'" stroke="'+line+'" stroke-opacity=".35" stroke-width="1" stroke-dasharray="3 2" fill="none"/>':'')+
     (G.rib?'<path class="ln" d="'+G.rib+'" stroke="'+line+'" stroke-opacity=".5" stroke-width="1.2" fill="none"/>':'')+
   '</g>'+top+collar+
   '<path class="ln" d="'+bodyB+'" fill="none" stroke="'+line+'" stroke-width="1.6" stroke-linejoin="round"/>'+
   '<svg x="'+f(R.x)+'" y="'+f(R.y)+'" width="'+f(R.w)+'" height="'+f(R.h)+'" viewBox="0 0 4500 5400" preserveAspectRatio="xMidYMin meet" overflow="hidden"><g class="art"'+(o.tf?' transform="'+o.tf+'"':'')+'>'+art+'</g></svg>'+
   (o.ui?'<rect class="pa" x="'+f(R.x)+'" y="'+f(R.y)+'" width="'+f(R.w)+'" height="'+f(R.h)+'" fill="none" stroke="'+guideCol(color)+'" stroke-width="1.2" stroke-dasharray="4 3" pointer-events="none"/>'+
     '<rect class="hit" x="'+f(R.x)+'" y="'+f(R.y)+'" width="'+f(R.w)+'" height="'+f(R.h)+'" fill="none" pointer-events="all"/>':'')+
   '</svg>';
}
function renderTee(el,t,color){el.innerHTML=shirtSVG(color,'front',t.draw(color))}
/* shirt blanks: everyday colors plus Pan-African red, green and gold and earth tones (natural, ochre, clay) */
var COLORS=[['White','#ffffff'],['Natural','#ece3cf'],['Heather gray','#b9b8b4'],['Black','#1d1d1f'],['Red','#b3241b'],['Kelly green','#0a6a3b'],['Gold','#e8b51c'],['Ochre','#cc8a2e'],['Clay','#8e3b22'],['Forest green','#1f5b3a'],['Maroon','#6d1f2e'],['Navy','#1f2a4d'],['Sand','#e6d6b8']];
function cname(hex){return (COLORS.filter(function(x){return x[1]===hex})[0]||['Custom'])[0]}


function teeById(id){return COLL.filter(function(t){return t.id===id})[0]}

/* ---------- header menu (phones): button with aria-expanded, Esc closes, focus goes back to the button ---------- */
(function(){var btn=$('menuBtn'),nav=$('site-nav');if(!btn||!nav)return;
  var root=document.documentElement;
  function setOpen(o,focusBtn){root.classList.toggle('menu-open',o);btn.setAttribute('aria-expanded',o);btn.querySelector('.mtxt').textContent=o?'Close':'Menu';
    if(o){var f=nav.querySelector('a');f&&f.focus()}else if(focusBtn)btn.focus()}
  btn.addEventListener('click',function(){setOpen(btn.getAttribute('aria-expanded')!=='true')});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&root.classList.contains('menu-open')){setOpen(false,true)}});
  document.addEventListener('click',function(e){if(root.classList.contains('menu-open')&&!nav.contains(e.target)&&!btn.contains(e.target))setOpen(false)});
  nav.addEventListener('focusout',function(e){if(root.classList.contains('menu-open')&&e.relatedTarget&&!nav.contains(e.relatedTarget)&&e.relatedTarget!==btn)setOpen(false)});
  var mq=matchMedia('(min-width:981px)');var off=function(){if(mq.matches)setOpen(false)};mq.addEventListener?mq.addEventListener('change',off):mq.addListener(off);
})();

/* ---------- ticker (home) ---------- */
(function(){var tk=$('ticker');if(!tk)return;var words=COLL.map(function(t){return t.name}).concat(['Conscious tees','Order by text']);var h='';
  for(var i=0;i<2;i++)words.forEach(function(w){h+='<span>'+esc(w)+'</span>'});tk.innerHTML=h})();

/* ---------- collection cards (shop) ---------- */
var coll=$('coll');
function buildColl(){if(!coll)return;coll.innerHTML='';
  COLL.forEach(function(t,i){var a=document.createElement('article');a.className='tee';a.id='tee-'+t.id;
    var st={color:t.colors[0],size:'M'};
    a.innerHTML='<div class="tee-img" role="img"></div><div class="tee-body"><div><h2>'+esc(t.name)+'</h2><p class="says">Says: \u201C'+esc(t.says)+'\u201D</p></div>'+
      '<button type="button" class="tee-more" aria-expanded="false" aria-controls="opts-'+t.id+'">Choose size &amp; order</button><div class="tee-opts" id="opts-'+t.id+'">'+'<p class="price"></p>'+
      '<div><span class="lab grp-lab" id="cl-'+t.id+'">Color: <span class="colname"></span></span><div class="sws" role="group" aria-labelledby="cl-'+t.id+'"></div></div>'+
      '<div><div class="szrow"><span class="lab" aria-hidden="true">Size: <span class="szname">M</span></span><button type="button" class="linkbtn" data-chart="'+t.id+'" aria-label="Size chart for '+esc(t.name)+'">Size chart</button></div>'+
      '<fieldset class="szpick"><legend class="vh">Size for '+esc(t.name)+'</legend>'+
      '<div class="szb">'+SIZES.map(function(z){return '<label><input type="radio" name="sz-'+t.id+'" value="'+z+'"'+(z==='M'?' checked':'')+'><span>'+z+'</span></label>'}).join('')+'</div></fieldset></div>'+
      '<a class="btn solid" href="#">Order by text</a></div></div>';
    var img=a.querySelector('.tee-img'),sws=a.querySelector('.sws'),btn=a.querySelector('.btn');
    var no=document.createElement('span');no.className='no';no.setAttribute('aria-hidden','true');no.textContent='No. 0'+(i+1);
    var mk=document.createElement('span');mk.className='mock';mk.setAttribute('aria-hidden','true');mk.textContent='Mockup';
    function sync(){renderTee(img,t,st.color);img.appendChild(no);img.appendChild(mk);var pr=teePrice(t),pe=a.querySelector('.price');pe.textContent=pr||'Text us for a quote';pe.classList.toggle('set',!!pr);
      img.setAttribute('aria-label','Mockup of the '+t.name+' tee in '+cname(st.color).toLowerCase()+'. Sample design that says '+t.says);
      a.querySelector('.colname').textContent=cname(st.color);a.querySelector('.szname').textContent=st.size;
      sws.querySelectorAll('.sw').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.c===st.color)});
      btn.href=sms('Hi '+nm()+'! I\'d like to order:\n'+t.name+' tee\nColor: '+cname(st.color)+'\nSize: '+st.size+'\nHow many: 1\n(From your website)');
      btn.setAttribute('aria-label','Order '+t.name+', '+cname(st.color)+', size '+st.size+' by text')}
    t.colors.forEach(function(c){var b=document.createElement('button');b.type='button';b.className='sw';b.dataset.c=c;b.style.background=c;b.title=cname(c);b.setAttribute('aria-label',cname(c));
      b.onclick=function(){st.color=c;sync()};sws.appendChild(b)});
    a.querySelectorAll('.szb input').forEach(function(r){r.onchange=function(){st.size=r.value;sync()}});
    var more=a.querySelector('.tee-more');a._open=function(){a.classList.add('open');more.setAttribute('aria-expanded','true');more.textContent='Hide options'};
    more.onclick=function(){if(a.classList.contains('open')){a.classList.remove('open');more.setAttribute('aria-expanded','false');more.textContent='Choose size & order'}else{a._open();a.scrollIntoView({block:'nearest'})}};
    a._sync=sync;a._set=function(c){if(t.colors.indexOf(c)>-1){st.color=c;sync()}};a._size=function(){return st.size};sync();coll.appendChild(a)});
  /* came from a "Shop it" link: show that tee in the color that was on screen */
  try{var pk=JSON.parse(sessionStorage.getItem('inform-pick')||'null');sessionStorage.removeItem('inform-pick');
    if(pk&&location.hash==='#tee-'+pk.id){var card=$('tee-'+pk.id);if(card&&card._set){card._set(pk.c);card._open()}}}catch(e){}}

/* ---------- featured strip (home): three tees that link to the shop ---------- */
function buildFeat(){var el=$('feat');if(!el)return;
  el.querySelectorAll('[data-tee]').forEach(function(a){var t=teeById(a.dataset.tee),c=a.dataset.c||t.colors[0],box=a.querySelector('.fimg');
    renderTee(box,t,c);box.setAttribute('aria-hidden','true')})}
/* "make your own" teaser art (home): the Your words layout with its starter text */
function buildTeaser(){var el=$('teaseShirt');if(!el)return;var s=fitSize('WE RISE TOGETHER','block',900,4000);
  el.innerHTML=shirtSVG('#0a6a3b','front',T('WE RISE TOGETHER','block',s.toFixed(0),2250,1500,'#f2b51d')+T('CLASS OF 2027','fira',360,2250,2080,'#ffffff','letter-spacing="20"'))}

/* ---------- size chart (Bella+Canvas 3001, see the comment in the dialog) ---------- */
var CHART={S:[18,28],M:[20,29],L:[22,30],XL:[24,31],'2XL':[26,32],'3XL':[28,33]},unit='in',chartFrom=null,chartPick=null;
var dlg=$('sizeChart');
function chartRows(){var cm=unit==='cm',f=function(n){return cm?Math.round(n*2.54)+' cm':n+' in'};
  $('chartBody').innerHTML=SIZES.map(function(z){var m=CHART[z];return '<tr'+(z===chartPick?' class="pick"':'')+'><th scope="row">'+z+(z===chartPick?' <span class="vh">(your pick)</span>':'')+'</th><td>'+f(m[0])+'</td><td>'+f(m[1])+'</td></tr>'}).join('')}
if(dlg){
  document.addEventListener('click',function(e){var b=e.target.closest('[data-chart]');if(!b)return;chartFrom=b;
    var card=b.dataset.chart&&$('tee-'+b.dataset.chart);chartPick=card&&card._size?card._size():null;chartRows();
    if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','')});
  $('chartX').onclick=function(){dlg.close?dlg.close():dlg.removeAttribute('open')};
  dlg.addEventListener('click',function(e){if(e.target===dlg)dlg.close()});
  dlg.addEventListener('close',function(){if(chartFrom&&document.contains(chartFrom))chartFrom.focus()});
  dlg.querySelectorAll('[data-unit]').forEach(function(b){b.onclick=function(){unit=b.dataset.unit;dlg.querySelectorAll('[data-unit]').forEach(function(x){x.setAttribute('aria-pressed',x===b)});chartRows()}});
  chartRows();
  if(location.hash==='#size-chart')requestAnimationFrame(function(){var b=document.querySelector('[data-chart]');if(b)b.click()});
}

/* ---------- hero (home): Inform tees that rotate ---------- */
var stage=$('stage'),cap=$('stageCap');
var SHOW=[['stay','#1d1d1f'],['worth','#b3241b'],['define','#ece3cf'],['neighbors','#0a6a3b'],['questions','#ffffff'],['pass','#1d1d1f']];
var shots=[],cur=0;
function capHTML(){var s=SHOW[cur];return esc(teeById(s[0]).name)+' \u00B7 <a href="shop.html#tee-'+s[0]+'" data-load="'+cur+'">Shop it</a>'}
function drawHero(){if(!stage)return;stage.innerHTML='';shots=SHOW.map(function(s,i){var div=document.createElement('div');div.className='shot'+(i===cur?' on':'');renderTee(div,teeById(s[0]),s[1]);stage.appendChild(div);return div});cap.innerHTML=capHTML();carryAll()}
function step(){if(document.hidden||!shots.length)return;shots[cur].classList.remove('on');cur=(cur+1)%shots.length;shots[cur].classList.add('on');cap.innerHTML=capHTML();cap.querySelectorAll('a').forEach(carry)}
if(cap)cap.addEventListener('click',function(e){var a=e.target.closest('[data-load]');if(!a)return;var s=SHOW[+a.dataset.load];
  try{sessionStorage.setItem('inform-pick',JSON.stringify({id:s[0],c:s[1]}))}catch(_){}});

/* ---------- order form (order page) ---------- */
var oFor=$('oFor'),oDesign=$('oDesign');
if(oDesign){
  oDesign.innerHTML=COLL.map(function(t){return '<option>'+esc(t.name)+'</option>'}).join('')+'<option>Custom design (my own message)</option><option selected>Not sure yet</option>';
  var pickFor=function(v){if(!v)return;[].slice.call(oFor.options).forEach(function(o){if(o.text===v)oFor.value=v});
    if(v==='Community partnership'){oDesign.value='Not sure yet';var d=$('oDesc');if(!d.value)d.placeholder='Your school, church or group, and what you have in mind'}};
  pickFor(q.get('for'));
  document.querySelectorAll('[data-for]').forEach(function(a){a.addEventListener('click',function(){pickFor(a.dataset.for)})});
  /* sent here from the designer's "Use the order form instead" */
  try{var pf=JSON.parse(sessionStorage.getItem('inform-prefill')||'null');if(pf){sessionStorage.removeItem('inform-prefill');
    $('oDesc').value=pf.desc||'';$('oSizes').value=pf.sizes||'';if(pf.date)$('oDate').value=pf.date;if(pf.for)oFor.value=pf.for;oDesign.value='Custom design (my own message)';
    var pn=$('prefillNote');if(pn)pn.hidden=false}}catch(e){}
  $('of').addEventListener('submit',function(e){e.preventDefault();var v=function(id){return $(id).value.trim()};
    var body='Hi '+nm()+'! Order request from your website\nName: '+v('oName')+'\nPhone: '+v('oPhone')+'\nFor: '+v('oFor')+'\nDesign: '+v('oDesign')+'\nSizes and how many: '+(v('oSizes')||'not set')+'\nNeed by: '+(v('oDate')||'not set')+'\nNotes: '+(v('oDesc')||'none');
    var url=sms(body),m=$('orderMsg');
    m.innerHTML='Opening your text app. Attach a logo or photo if you have one, then send. Didn\'t open? <a href="'+esc(url)+'" style="color:#fff">Tap here to text it</a>.';
    location.href=url});
}

/* ---------- edit panel: add ?edit=1 to any page ---------- */
var EDIT_HTML='<h2 id="epH">Personalize this site</h2>'+
  '<p>Only Breezy sees this box. Fill in what you know and tap Update. Empty boxes keep the default or stay hidden. Your changes are remembered on this device and carried to every page.</p>'+
  '<label>Brand name <small>Changes every place the name shows</small><input id="e_brand" placeholder="Inform"></label>'+
  '<label>Phone<input id="e_phone" inputmode="tel" placeholder="7089172327"></label>'+
  '<label>Town<input id="e_town" placeholder="Richton Park"></label>'+
  '<label>Email<input id="e_email" inputmode="email"></label>'+
  '<label>Hours<input id="e_hours" placeholder="Text anytime"></label>'+
  '<label>Instagram link<input id="e_ig"></label>'+
  '<label>Facebook link<input id="e_fb"></label>'+
  '<label>TikTok link<input id="e_tiktok"></label>'+
  '<fieldset><legend>Fit and timing</legend>'+
    '<label>Fit note<textarea id="e_fit" placeholder="Unisex, true to size; size down for a closer fit."></textarea></label>'+
    '<label>Turnaround<textarea id="e_turn" placeholder="Most orders are ready about 1 to 2 weeks after you approve your proof..."></textarea></label>'+
  '</fieldset>'+
  '<fieldset><legend>Community (real ones only)</legend>'+
    '<label>Upcoming events <small>One per line: date | place | what</small><textarea id="e_events" placeholder="Sat, Jun 6 | Richton Park Library | Pop-up table"></textarea></label>'+
    '<label>Partners <small>One per line, only with their OK</small><textarea id="e_partners"></textarea></label>'+
  '</fieldset>'+
  '<label>Tee price (optional) <input id="e_price" inputmode="decimal" placeholder="Leave empty to show Text us for a quote"></label>'+
  '<div class="row2"><button type="button" id="eApply">Update site</button><button type="button" class="ghost" id="eCopy">Copy link</button><button type="button" class="ghost" id="eHide" aria-expanded="true">Hide</button></div>'+
  '<output id="eLink"></output>';
function homeLink(src){var u=new URL('./',location.href);KEYS.forEach(function(k){var x=(src[k]||'').trim();if(k==='phone')x=x.replace(/\D/g,'');if(x)u.searchParams.set(k,x)});return u.toString()}
if(q.get('edit')==='1'){var P=document.createElement('aside');P.id='editPanel';P.className='on';P.setAttribute('aria-labelledby','epH');P.innerHTML=EDIT_HTML;document.body.appendChild(P);
  KEYS.forEach(function(k){$('e_'+k).value=cfg[k]||''});
  var form=function(){var o={};KEYS.forEach(function(k){o[k]=$('e_'+k).value});return o};
  $('eApply').onclick=function(){readCfg(form());saveCfg();applyCfg();$('eLink').textContent=homeLink(cfg);
    try{var u=new URL(location.href);KEYS.forEach(function(k){u.searchParams.delete(k)});keyParams().forEach(function(p){u.searchParams.set(p[0],p[1])});history.replaceState(null,'',u)}catch(e){}};
  $('eCopy').onclick=function(){var l=homeLink(form());$('eLink').textContent=l;if(navigator.clipboard)navigator.clipboard.writeText(l).then(function(){$('eLink').textContent='Copied: '+l}).catch(function(){})};
  $('eHide').onclick=function(){var c=P.classList.toggle('min');this.textContent=c?'Show':'Hide';this.setAttribute('aria-expanded',!c)}}

/* ---------- keep keyboard focus clear of the sticky Call/Text/Shop bar (WCAG 2.4.11) ---------- */
var bar=document.querySelector('.bar');
if(bar)document.addEventListener('focusin',function(e){var t=e.target;if(!t||bar.contains(t)||t.closest('dialog,#editPanel,.deditor.sheet'))return;
  var r=t.getBoundingClientRect(),b=bar.getBoundingClientRect();
  if(r.bottom>b.top-8&&r.top<b.bottom&&r.right>b.left&&r.left<b.right)window.scrollBy({top:r.bottom-b.top+24,behavior:'instant'})});

/* ---------- start ---------- */
BASE.title=document.title;
BASE.desc=(document.querySelector('meta[name="description"]')||{}).content||'';
BASE.ogd=(document.querySelector('meta[property="og:description"]')||{}).content||'';
var FACES=['400 40px "Anton"','400 40px "Archivo Black"','400 40px "Great Vibes"','900 40px "Big Shoulders Display"','900 40px "Fira Sans"'];
var fontsDone=document.fonts&&document.fonts.load?Promise.all(FACES.map(function(f){return document.fonts.load(f)})):Promise.resolve();
window.Inform={NS:NS,q:q,reduce:reduce,cfg:cfg,DEF:DEF,KEYS:KEYS,nm:nm,ph:ph,sms:sms,esc:esc,fmt:fmt,applyCfg:applyCfg,carryAll:carryAll,
  FONTS:FONTS,fam:fam,mw:mw,T:T,fitSize:fitSize,arc:arc,lum:lum,inks:inks,swipe:swipe,CX:CX,COLL:COLL,SIZES:SIZES,teeById:teeById,
  GARB:GARB,shirtSVG:shirtSVG,lineCol:lineCol,guideCol:guideCol,renderTee:renderTee,COLORS:COLORS,cname:cname,fontsDone:fontsDone,onCfg:[]};
buildColl();buildFeat();buildTeaser();applyCfg();drawHero();
fontsDone.then(function(){drawHero();buildFeat();buildTeaser();document.querySelectorAll('.tee').forEach(function(t){t._sync()})}).catch(function(){});
requestAnimationFrame(function(){requestAnimationFrame(function(){document.body.classList.remove('loading')})});
var pb=$('pauseBtn');
if(pb){var paused=false,rot=reduce||!stage?null:setInterval(step,3800);
  pb.onclick=function(){paused=!paused;document.body.classList.toggle('paused',paused);pb.setAttribute('aria-pressed',paused);pb.textContent=paused?'Play':'Pause';
    pb.setAttribute('aria-label',paused?'Play the moving banner and shirt slideshow':'Pause the moving banner and shirt slideshow');
    if(paused){clearInterval(rot);rot=null}else if(!reduce&&!rot)rot=setInterval(step,3800)};
  pb.setAttribute('aria-label','Pause the moving banner and shirt slideshow')}
})();
