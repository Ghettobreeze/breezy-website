/* Inform designer (design.html only). Needs inform.js first (window.Inform).
   Flow: a compact grid of design thumbnails -> tap one -> the enlarged editor (tabs: Shirt, Design, Words, Place, Sizes, Send).
   On phones the editor is a full-screen sheet; on desktop the shirt sits beside the options. */
(function(){
"use strict";
var I=window.Inform;if(!I||!document.getElementById('designer'))return;
var NS=I.NS,reduce=I.reduce,esc=I.esc,nm=I.nm,sms=I.sms,FONTS=I.FONTS,T=I.T,fitSize=I.fitSize,arc=I.arc,lum=I.lum,inks=I.inks,swipe=I.swipe,mw=I.mw,
  CX=I.CX,COLL=I.COLL,SIZES=I.SIZES,teeById=I.teeById,GARB=I.GARB,shirtSVG=I.shirtSVG,lineCol=I.lineCol,guideCol=I.guideCol,COLORS=I.COLORS,cname=I.cname;
var uidN=0;
/* ---------- custom group-order layouts (designer) ---------- */
var PAL={reunion:[['#0a6a3b','#b3241b'],['#f2b51d','#ffffff']],memorial:[['#1b1510'],['#ffffff']],team:[['#b3241b','#1b1510'],['#ffffff','#b3241b']],words:[['#1b1510','#b3241b'],['#ffffff','#f2b51d']],cause:[['#1b1510','#b3241b'],['#ffffff','#f2b51d']]};
function pal(d,shirt){return PAL[d][lum(shirt)<140?1:0]}
function split2(s){var w=s.split(/\s+/).filter(Boolean),mid=Math.ceil(w.length/2);return [w.slice(0,mid).join(' '),w.slice(mid).join(' ')]}
var DESIGNS={
  words:{label:'Your words',fields:[['l1','Big line','WE RISE TOGETHER'],['l2','Small line','CLASS OF 2027'],['l3','Third line (optional)','']],style:true,ink:true,
    draw:function(v,shirt){var p=pal('words',shirt),k=FONTS[v.style]?v.style:'block',sk=k==='script'?'script':'fira',ink=v.ink&&v.ink!=='auto'?v.ink:null,o='';
      var l1=v.l1||'',l2=v.l2||'',l3=v.l3||'',s1=fitSize(l1,k,k==='script'?1000:900,4000),s2=fitSize(l2,sk,360,3600),s3=fitSize(l3,sk,360,3600);
      if(l1)o+=T(l1,k,s1.toFixed(0),2250,1500,ink||p[0]);
      if(l2)o+=T(l2,sk,s2.toFixed(0),2250,2080,ink||p[1],'letter-spacing="20"');
      if(l3)o+=T(l3,sk,s3.toFixed(0),2250,(l2?2080+Math.max(s2,220)*1.45:2080).toFixed(0),ink||p[1],'letter-spacing="20"');
      return o}},
  cause:{label:'Cause or event',fields:[['group','Group or crew','Volunteer crew'],['event','Event or cause','Block cleanup day'],['date','Date','Saturday, May 15']],
    draw:function(v,shirt){var p=pal('cause',shirt),c=inks(shirt),o='',cy=2700;
      o+=arc(v.group.toUpperCase(),'archivo',260,2600,3400,p[0],true,22,'',.9);
      var L=split2(v.event.toUpperCase()),s=Math.min(fitSize(L[0],'block',1150,3900),L[1]?fitSize(L[1],'block',1150,3900):1150);
      var t0=1380+s*.78;o+=T(L[0],'block',s.toFixed(0),CX,t0.toFixed(0),p[0]);
      var y2=t0+140+s*.78;if(L[1])o+=T(L[1],'block',s.toFixed(0),CX,y2.toFixed(0),p[0]);else y2=t0;
      var by=y2+260;o+=swipe(650,by,3200,440,c.mk);
      o+=T(v.date.toUpperCase(),'fira',fitSize(v.date.toUpperCase(),'fira',240,2900).toFixed(0),CX,(by+310).toFixed(0),c.onmk,'letter-spacing="20"');
      o+=T('TOGETHER WE SHOW UP','fira',170,CX,(by+800).toFixed(0),p[1],'letter-spacing="40"');return o}},
  reunion:{label:'Family reunion',fields:[['fam','Family name','Johnson'],['year','Year','2027'],['line','Tagline','Rooted in love']],
    draw:function(v,shirt){var p=pal('reunion',shirt),G=p[0],Y=p[1],ty=2550,cx=2250,o='';
      o+=arc(('THE '+v.fam+' FAMILY').toUpperCase(),'archivo',300,1650,2350,G,true,18,'',3.6);
      o+='<path d="M'+(cx-110)+' '+ty+' C'+(cx-120)+' '+(ty-300)+' '+(cx-60)+' '+(ty-560)+' '+(cx-40)+' '+(ty-760)+' L'+(cx+40)+' '+(ty-760)+' C'+(cx+60)+' '+(ty-560)+' '+(cx+120)+' '+(ty-300)+' '+(cx+110)+' '+ty+' Z" fill="'+G+'"/>';
      [[-20,-330,-1060],[20,340,-1080],[0,-40,-1250],[-10,-560,-880],[10,560,-900]].forEach(function(b){o+='<path d="M'+(cx+b[0])+' '+(ty-700)+' Q'+(cx+b[1]*.4)+' '+(ty+b[2]*.85)+' '+(cx+b[1])+' '+(ty+b[2])+'" stroke="'+G+'" stroke-width="58" fill="none" stroke-linecap="round"/>'});
      [[-420,-260,-60],[420,260,60],[-220,-150,-20],[220,150,20]].forEach(function(r){o+='<path d="M'+(cx+r[2]*.3)+' '+(ty-40)+' C'+(cx+r[1]*.5)+' '+(ty-20)+' '+(cx+r[1])+' '+(ty+10)+' '+(cx+r[0])+' '+(ty+40)+'" stroke="'+G+'" stroke-width="44" fill="none" stroke-linecap="round"/>'});
      [[-560,-980,230],[-330,-1160,260],[-40,-1330,290],[300,-1180,270],[560,-1000,240],[-700,-760,180],[700,-780,190],[-170,-1050,210],[150,-1000,200],[-450,-1300,170],[430,-1340,170],[0,-1560,170]].forEach(function(c){o+='<circle cx="'+(cx+c[0])+'" cy="'+(ty+c[1])+'" r="'+c[2]+'" fill="'+G+'"/>'});
      [[-330,-1170,1.6],[300,-1190,1.5],[-40,-1360,1.7],[-560,-990,1.3],[560,-1010,1.3],[0,-1570,1.1],[-170,-1040,1],[150,-990,1]].forEach(function(h){o+='<path transform="translate('+(cx+h[0])+' '+(ty+h[1])+') scale('+h[2]+')" d="M0 30 C-60 -20 -40 -70 0 -40 C40 -70 60 -20 0 30 Z" fill="'+Y+'"/>'});
      o+='<rect x="'+(cx-900)+'" y="'+(ty+70)+'" width="1800" height="26" rx="13" fill="'+G+'"/>';
      o+=T('REUNION','anton',1050,cx,ty+1180,G,'letter-spacing="30"');
      o+='<rect x="'+(cx-1450)+'" y="'+(ty+1420)+'" width="800" height="30" fill="'+Y+'"/><rect x="'+(cx+650)+'" y="'+(ty+1420)+'" width="800" height="30" fill="'+Y+'"/>';
      o+=T(v.year,'archivo',300,cx,ty+1540,Y,'letter-spacing="40"');
      o+=T(v.line,'script',fitSize(v.line,'script',440,3800).toFixed(0),cx,ty+2020,G);
      return o}},
  memorial:{label:'In loving memory',fields:[['name','Name','Mary Ann Williams'],['dates','Dates','March 3, 1952 \u2014 November 28, 2026'],['line','Closing line','Forever in our hearts']],
    draw:function(v,shirt){var ink=pal('memorial',shirt)[0],cx=2250,cy=2700,o='';
      o+=T('In Loving Memory','script',600,cx,1100,ink);
      for(var i=0;i<19;i++){var a=(-90+(i-9)*9.5)*Math.PI/180,r1=820,r2=i%2===0?1550:1300;
        o+='<line x1="'+(cx+r1*Math.cos(a)).toFixed(0)+'" y1="'+(cy+r1*Math.sin(a)).toFixed(0)+'" x2="'+(cx+r2*Math.cos(a)).toFixed(0)+'" y2="'+(cy+r2*Math.sin(a)).toFixed(0)+'" stroke="'+ink+'" stroke-width="'+(i%2===0?38:22)+'" stroke-linecap="round"/>'}
      o+='<path d="M'+(cx-700)+' '+cy+' A700 700 0 0 1 '+(cx+700)+' '+cy+' Z" fill="'+ink+'"/>';
      o+='<path transform="translate('+cx+' '+(cy-330)+') scale(2.2)" fill="'+shirt+'" d="M-120 40 C-60 10 -10 0 30 -20 C60 -35 90 -40 110 -30 C95 -25 85 -15 80 0 C120 -60 150 -110 140 -150 C100 -110 60 -80 20 -60 C40 -100 40 -140 20 -170 C0 -120 -10 -80 -20 -45 C-60 -20 -100 10 -120 40 Z"/>';
      o+='<rect x="'+(cx-1500)+'" y="'+(cy+40)+'" width="3000" height="34" rx="17" fill="'+ink+'"/>';
      var w=v.name.toUpperCase().split(/\s+/).filter(Boolean),mid=Math.ceil(w.length/2),l1=w.slice(0,mid).join(' '),l2=w.slice(mid).join(' ');
      o+=T(l1,'anton',fitSize(l1,'anton',640,3900).toFixed(0),cx,cy+820,ink,'letter-spacing="20"');
      if(l2)o+=T(l2,'anton',fitSize(l2,'anton',640,3900).toFixed(0),cx,cy+1500,ink,'letter-spacing="20"');
      var y=cy+(l2?1880:1220);
      o+=T(v.dates.toUpperCase(),'fira',fitSize(v.dates.toUpperCase(),'fira',150,3900).toFixed(0),cx,y,ink,'letter-spacing="14"');
      o+=T(v.line,'script',fitSize(v.line,'script',440,3900).toFixed(0),cx,y+540,ink);return o}},
  team:{label:'Team',fields:[['team','Team name','Wildcats'],['year','Year','2027'],['num','Number','27'],['player','Name on back','Smith']],
    draw:function(v,shirt,uid,side){var p=pal('team',shirt),cx=2250,o='';
      var st='stroke="'+p[1]+'" stroke-width="70" stroke-linejoin="round" paint-order="stroke"';
      if(side==='back'){var pn=v.player.toUpperCase();
        o+=arc(pn,'archivo',fitSize(pn,'archivo',460,3600)<460?fitSize(pn,'archivo',460,3600):460,3600,4400,p[0],true,20,st,1.2);
        o+=T(v.num.slice(0,3),'anton',2600,cx,3900,p[0],'stroke="'+p[1]+'" stroke-width="100" stroke-linejoin="round" paint-order="stroke"');return o}
      var tn=v.team.toUpperCase();
      o+=arc(tn,'archivo',600,3200,4600,p[0],true,20,st,1.25);
      o+=T('EST. '+v.year,'fira',170,cx,2000,p[0],'letter-spacing="40"');
      o+=T(v.num.slice(0,3),'anton',2100,cx,3900,p[0],'stroke="'+p[1]+'" stroke-width="90" stroke-linejoin="round" paint-order="stroke"');return o}},
  logo:{label:'Your logo',logo:true,draw:function(v){if(!v.src)return '<rect x="900" y="900" width="2700" height="2700" fill="none" stroke="#888" stroke-width="30" stroke-dasharray="90 70"/>'+T('Your logo here','fira',260,2250,2330,'#888');
      return '<image href="'+esc(v.src)+'" x="150" y="300" width="4200" height="4200" preserveAspectRatio="xMidYMid meet"/>'}},
  coll:{label:'Collection tee',hidden:true,draw:function(v,shirt){var t=teeById(v.id);return t?t.draw(shirt):''}},
  none:{label:'Blank',draw:function(){return ''}}
};

function $(id){return document.getElementById(id)}
function r1(n){return Math.round(n*10)/10}
function r2(n){return Math.round(n*100)/100}
/* print placements: max print box in inches; the 4500x5400 artboard (5:6) is fit inside it */
var PLACE={'full-front':{label:'Full front',side:'front',maxW:12,maxH:16},'center-chest':{label:'Center chest',side:'front',maxW:10,maxH:10},
  'left-chest':{label:'Left chest',side:'front',maxW:4,maxH:4},back:{label:'Back',side:'back',maxW:12,maxH:16}};
var PORDER=['full-front','center-chest','left-chest','back'];
function boardIn(p){var P=PLACE[p],w=Math.min(P.maxW,P.maxH*5/6);return {w:w,h:w*6/5}}
/* where the artboard sits on the preview shirt (10 shirt units = 1 inch) */
function placeRect(p,g){var b=boardIn(p),w=b.w*10,h=b.h*10,cx=p==='left-chest'?186:150,
  y={'full-front':68,'center-chest':72,'left-chest':76,back:g==='hoodie'?100:54}[p];return {x:cx-w/2,y:y,w:w,h:h}}
function defaults(d){var v={};(DESIGNS[d].fields||[]).forEach(function(f){v[f[0]]=f[2]});return v}
function sideDefault(d,side,p){return {d:d,v:defaults(d),p:p||(side==='back'?'back':'full-front'),s:d==='logo'?.7:1,x:0,y:0}}
function freshState(){var z={};SIZES.forEach(function(k){z[k]=0});return {g:'tee',color:'#ffffff',front:sideDefault('cause','front'),back:sideDefault('none','back'),sizes:z}}
var state=freshState(),ui={side:'front',step:1};
var INKS=[['Ink black','#1b1510'],['White','#ffffff'],['Bone','#ece3cf'],['Red','#b3241b'],['Bright red','#d7263d'],['Green','#0a6a3b'],['Gold','#f2b51d'],['Ochre','#cc8a2e'],['Clay','#8e3b22'],['Indigo','#1e2a55'],['Maroon','#6d1f2e']];
function rl(h){var a=[1,3,5].map(function(i){var c=parseInt(h.substr(i,2),16)/255;return c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}
function contrast(a,b){var x=rl(a),y=rl(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
function inkName(h){return (INKS.filter(function(x){return x[1]===h})[0]||['Custom'])[0]}

var live=$('dLive');
function say(m){live.textContent=live.textContent===m?m+'\u00A0':m}

/* measure artwork bounds (in the 4500x5400 artboard) so moves stay inside the print area */
var meas=document.createElementNS(NS,'svg');meas.setAttribute('viewBox','0 0 4500 5400');meas.setAttribute('aria-hidden','true');
meas.style.cssText='position:absolute;left:-9999px;top:0;width:45px;height:54px;visibility:hidden;pointer-events:none';document.body.appendChild(meas);
var bbC={},bbN=0;
function bbox(m){if(!m)return null;var k=m.length>4000?m.length+'|'+m.slice(0,300)+m.slice(-300):m;if(k in bbC)return bbC[k];
  if(++bbN>300){bbC={};bbN=0}meas.innerHTML='<g>'+m+'</g>';var b=null;
  try{var r=meas.firstChild.getBBox();if(r.width>0&&r.height>0)b={x:r.x,y:r.y,w:r.width,h:r.height}}catch(e){}
  meas.innerHTML='';return bbC[k]=b}
function artOf(side){var s=state[side];return DESIGNS[s.d].draw(s.v,state.color,'u'+(uidN++),side)}
function clampPos(s,art){var b=bbox(art);if(!b){s.x=0;s.y=0;return}
  var cx=b.x+b.w/2,cy=b.y+b.h/2,hw=s.s*b.w/2,hh=s.s*b.h/2,lx=hw-cx,hx=4500-cx-hw,ly=hh-cy,hy=5400-cy-hh;
  s.x=lx>hx?(lx+hx)/2:Math.min(hx,Math.max(lx,s.x));s.y=ly>hy?(ly+hy)/2:Math.min(hy,Math.max(ly,s.y))}
/* scale about the artwork's own center, then offset */
function tfOf(s,art){var b=bbox(art);if(!b)return '';var cx=b.x+b.w/2,cy=b.y+b.h/2;
  return 'translate('+r1(cx+s.x-s.s*cx)+' '+r1(cy+s.y-s.s*cy)+') scale('+r2(s.s)+')'}
function dims(side){var s=state[side],b=bbox(artOf(side)),B=boardIn(s.p);
  return b?{w:b.w/4500*B.w*s.s,h:b.h/5400*B.h*s.s,b:b,B:B}:{w:0,h:0,b:null,B:B}}
function designName(s){return s.d==='coll'?(teeById(s.v.id)||{name:'Collection tee'}).name:DESIGNS[s.d].label}

/* ----- preview ----- */
var panes={front:$('dshirtF'),back:$('dshirtB')};
function drawSide(side){var el=panes[side],s=state[side],art=artOf(side);clampPos(s,art);
  var tf=tfOf(s,art),key=state.g+'|'+side+'|'+s.p,svg=el.firstElementChild;
  if(svg&&svg.getAttribute('data-k')===key){
    svg.querySelectorAll('.sc').forEach(function(n){n.setAttribute('fill',state.color)});
    svg.querySelectorAll('.scs').forEach(function(n){n.setAttribute('stroke',state.color)});
    svg.querySelectorAll('.ln').forEach(function(n){n.setAttribute('stroke',lineCol(state.color))});
    svg.querySelector('.pa').setAttribute('stroke',guideCol(state.color));
    var g=svg.querySelector('g.art');g.innerHTML=art;if(tf)g.setAttribute('transform',tf);else g.removeAttribute('transform');
  }else el.innerHTML=shirtSVG(state.color,side,art,{g:state.g,rect:placeRect(s.p,state.g),tf:tf,ui:true,key:key});
  el.classList.toggle('canDrag',side===ui.side&&s.d!=='none');
  el.setAttribute('aria-label',(side==='front'?'Front':'Back')+' of a '+cname(state.color).toLowerCase()+' '+GARB[state.g].label.toLowerCase()+': '+
    (s.d==='none'?'blank':designName(s)+', '+PLACE[s.p].label.toLowerCase()+', '+Math.round(s.s*100)+'% size'))}
function draw(){drawSide('front');drawSide('back');
  ['front','back'].forEach(function(sd){var p=panes[sd].parentNode,on=sd===ui.side;p.classList.toggle('on',on);p.querySelector('.ptag').setAttribute('aria-pressed',on)});
  document.querySelectorAll('#sideSeg button').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.side===ui.side)});
  $('colName').textContent=cname(state.color);
  $('dHint').textContent=state[ui.side].d==='none'?'This side is blank':'Drag the design to move it';
  posInfo();checksUI()}
var fgT;
function flashGuide(){var el=panes[ui.side];el.classList.add('guide');clearTimeout(fgT);fgT=setTimeout(function(){el.classList.remove('guide')},1200)}

/* ----- undo / redo ----- */
function clone(o){if(o===null||typeof o!=='object')return o;var r=Array.isArray(o)?[]:{};for(var k in o)r[k]=clone(o[k]);return r}
function snap(){return clone({g:state.g,color:state.color,front:state.front,back:state.back,sizes:state.sizes})}
function skey(s){return JSON.stringify(s,function(k,v){return k==='src'?(v?v.length+v.slice(-60):''):v})}
var hist=[],hi=-1,pend=null;
function histUI(){$('dUndo').disabled=hi<=0&&!pend;$('dRedo').disabled=hi>=hist.length-1}
function commit(){clearTimeout(pend);pend=null;var s=snap();if(hi>=0&&skey(hist[hi])===skey(s)){histUI();return}
  hist=hist.slice(0,hi+1);hist.push(s);if(hist.length>60)hist.shift();hi=hist.length-1;histUI();updateSend();autosave()}
function commitSoon(){clearTimeout(pend);pend=setTimeout(commit,600);histUI()}
function relinkTeam(st){if(st.front.d==='team'&&st.back.d==='team')st.back.v=st.front.v}
function restore(s){var c=clone(s);state.g=c.g;state.color=c.color;state.front=c.front;state.back=c.back;state.sizes=c.sizes;relinkTeam(state);refreshAll()}
function undo(){if(pend)commit();if(hi>0){hi--;restore(hist[hi]);histUI();say('Undone')}else say('Nothing to undo')}
function redo(){if(pend)commit();if(hi<hist.length-1){hi++;restore(hist[hi]);histUI();say('Redone')}else say('Nothing to redo')}
$('dUndo').onclick=undo;$('dRedo').onclick=redo;
$('dReset').onclick=function(){var z=state.sizes;state=freshState();state.sizes=z;ui.side='front';commit();refreshAll();say('Design reset. Tap Undo to bring it back.')};
$('designer').addEventListener('keydown',function(e){if(!(e.ctrlKey||e.metaKey)||e.altKey)return;var t=e.target;
  if(t.matches&&t.matches('input[type=text],input[type=number],input[type=date],textarea'))return;var k=e.key.toLowerCase();
  if(k==='z'){e.preventDefault();e.shiftKey?redo():undo()}else if(k==='y'){e.preventDefault();redo()}});

/* ----- step 1: shirt ----- */
function buildGarments(){var el=$('gtiles');el.innerHTML='';Object.keys(GARB).forEach(function(k){var b=document.createElement('button');b.type='button';b.className='tile';
  b.setAttribute('aria-pressed',state.g===k);b.innerHTML='<span aria-hidden="true">'+shirtSVG(state.color,'front','',{g:k})+'</span>'+esc(GARB[k].label);
  b.onclick=function(){if(state.g===k)return;state.g=k;commit();buildGarments();draw();say(GARB[k].label+' selected')};el.appendChild(b)})}
function fixInk(){['front','back'].forEach(function(sd){var v=state[sd].v;if(v.ink&&v.ink!=='auto'&&contrast(v.ink,state.color)<1.8){v.ink='auto';say('Ink set to auto so your words stay readable')}})}
function buildSwatches(){var el=$('sws');el.innerHTML='';COLORS.forEach(function(c){var b=document.createElement('button');b.type='button';b.className='sw';b.style.background=c[1];b.title=c[0];b.setAttribute('aria-label',c[0]);b.setAttribute('aria-pressed',c[1]===state.color);
  b.onclick=function(){if(state.color===c[1])return;state.color=c[1];fixInk();commit();buildSwatches();buildGarments();buildTiles();buildCollTiles();buildFields();draw();say('Shirt color: '+c[0])};el.appendChild(b)})}

/* ----- step 2: design ----- */
var tiles=$('tiles'),fieldsEl=$('fields');
function setDesign(d,v,label){var side=ui.side,keep=state[side],other=state[side==='front'?'back':'front'];
  var nv=sideDefault(d,side,keep.p);if(v)nv.v=v;if(d==='team'&&other.d==='team')nv.v=other.v;state[side]=nv;
  if(d==='team'&&side==='front'&&state.back.d==='none')state.back=Object.assign(sideDefault('team','back'),{v:state.front.v});
  commit();buildTiles();buildCollTiles();buildFields();buildPlace();draw();say((label||DESIGNS[d].label)+' on the '+side)}
function buildTiles(){tiles.innerHTML='';$('dHead').textContent='Pick a design for the '+ui.side;
  $('sideNote').innerHTML=ui.side==='front'?'Want something on the back too? Tap <b>Back</b> on the preview.':'You\'re designing the back. Tap <b>Front</b> on the preview to go back to the front.';
  Object.keys(DESIGNS).forEach(function(d){if(DESIGNS[d].hidden)return;var b=document.createElement('button');b.type='button';b.className='tile';b.setAttribute('aria-pressed',state[ui.side].d===d);
    var art=DESIGNS[d].draw(defaults(d),state.color,'t'+(uidN++),ui.side);
    b.innerHTML='<svg viewBox="0 0 4500 5400" style="background:'+state.color+';border-radius:3px" aria-hidden="true">'+art+'</svg>'+esc(DESIGNS[d].label);
    b.onclick=function(){if(state[ui.side].d===d){say(DESIGNS[d].label+' is already on the '+ui.side);return}setDesign(d)};tiles.appendChild(b)})}
function buildCollTiles(){var el=$('ctiles');el.innerHTML='';var s=state[ui.side];
  COLL.forEach(function(t){var b=document.createElement('button');b.type='button';b.className='tile';b.setAttribute('aria-pressed',s.d==='coll'&&s.v.id===t.id);
    b.innerHTML='<span aria-hidden="true">'+shirtSVG(state.color,'front',t.draw(state.color),{g:state.g})+'</span>'+esc(t.name);
    b.onclick=function(){setDesign('coll',{id:t.id},t.name)};el.appendChild(b)})}

/* ----- step 3: make it yours ----- */
function teamSkip(side,k){return (side==='front'&&k==='player')||(side==='back'&&(k==='team'||k==='year'))}
function buildFields(){var side=ui.side,c=state[side],D=DESIGNS[c.d];fieldsEl.innerHTML='';
  $('fHead').textContent='Make it yours: '+side;
  if(c.d==='none'){fieldsEl.innerHTML='<p class="note">The '+side+' is blank.</p>';var gb=document.createElement('button');gb.type='button';gb.className='btn line';gb.textContent='Pick a design for the '+side;gb.onclick=function(){goStep(2,true)};fieldsEl.appendChild(gb);return}
  if(c.d==='coll')fieldsEl.innerHTML='<p class="note">This is <b>'+esc(designName(c))+'</b> from the collection. Change the shirt, color, size and placement, or pick <b>Your words</b> in step 2 to write your own.</p>';
  (D.fields||[]).forEach(function(f,n){if(c.d==='team'&&teamSkip(side,f[0]))return;
    var l=document.createElement('label'),i=document.createElement('input'),ct=document.createElement('span');l.textContent=f[1];i.type='text';i.maxLength=40;i.value=c.v[f[0]]||'';i.id='fld-'+f[0];
    ct.className='count';ct.setAttribute('aria-hidden','true');var cnt=function(){ct.textContent=i.value.length+'/40'};cnt();
    i.oninput=function(){c.v[f[0]]=i.value;cnt();draw();commitSoon()};i.onchange=commit;l.appendChild(i);l.appendChild(ct);fieldsEl.appendChild(l)});
  if(D.ink){var g=document.createElement('div');var cur=c.v.ink||'auto';
    g.innerHTML='<span class="lab" id="inkLab">Ink color: <span class="colname">'+(cur==='auto'?'Auto (best contrast)':esc(inkName(cur)))+'</span></span>';
    var row=document.createElement('div');row.className='inkrow';row.setAttribute('role','group');row.setAttribute('aria-labelledby','inkLab');
    var a=document.createElement('button');a.type='button';a.className='chip';a.textContent='Auto';a.setAttribute('aria-pressed',cur==='auto');a.setAttribute('aria-label','Auto ink color, best contrast');
    a.onclick=function(){c.v.ink='auto';commit();buildFields();draw();say('Ink color: auto')};row.appendChild(a);
    INKS.filter(function(x){return contrast(x[1],state.color)>=2.2}).forEach(function(x){var b=document.createElement('button');b.type='button';b.className='sw';b.style.background=x[1];b.title=x[0];
      b.setAttribute('aria-label',x[0]+' ink');b.setAttribute('aria-pressed',cur===x[1]);b.onclick=function(){c.v.ink=x[1];commit();buildFields();draw();say('Ink color: '+x[0])};row.appendChild(b)});
    g.appendChild(row);fieldsEl.appendChild(g)}
  if(D.style){var g2=document.createElement('div');g2.innerHTML='<span class="lab" id="stLab">Letter style</span>';
    var seg=document.createElement('div');seg.className='seg';seg.setAttribute('role','group');seg.setAttribute('aria-labelledby','stLab');
    [['block','Bold'],['anton','Tall'],['classic','Classic'],['script','Script']].forEach(function(s){var b=document.createElement('button');b.type='button';b.textContent=s[1];b.setAttribute('aria-pressed',(c.v.style||'block')===s[0]);
      b.onclick=function(){c.v.style=s[0];commit();buildFields();draw();say('Letter style: '+s[1])};seg.appendChild(b)});g2.appendChild(seg);fieldsEl.appendChild(g2)}
  if(D.logo){var lab=document.createElement('label');lab.className='drop';lab.innerHTML='<span>'+(c.v.src?'Change your logo':'Tap to add your logo')+'</span><span class="note">PNG or JPG. It stays on your phone and isn\'t in the design link, so send the file separately in your text.</span>';
    var inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.onchange=function(){var f=inp.files[0];if(!f)return;var r=new FileReader();r.onload=function(){c.v.src=r.result;commit();buildFields();draw();say('Logo added')};r.readAsDataURL(f)};lab.appendChild(inp);fieldsEl.appendChild(lab)}
  buildPlace()}
function buildPlace(){var el=$('placeChips'),s=state[ui.side],blank=s.d==='none';el.innerHTML='';
  PORDER.forEach(function(p){var b=document.createElement('button');b.type='button';b.className='chip';b.textContent=PLACE[p].label;b.setAttribute('aria-pressed',s.p===p);b.disabled=blank;b.onclick=function(){place(p)};el.appendChild(b)});
  $('dScale').disabled=blank;$('dScale').value=Math.round(s.s*100);document.querySelectorAll('.pad button').forEach(function(b){b.disabled=blank});posInfo()}
function posInfo(){var s=state[ui.side],o=$('scaleOut'),pi=$('printInfo'),rg=$('dScale');if(s.d==='none'){o.textContent='';pi.textContent='';return}
  var d=dims(ui.side),t=r1(d.w)+' \u00D7 '+r1(d.h)+' in';o.textContent=Math.round(s.s*100)+'%';rg.value=Math.round(s.s*100);
  rg.setAttribute('aria-valuetext',Math.round(s.s*100)+'%, prints about '+t);pi.textContent=PLACE[s.p].label+': prints about '+t+'. Drag it on the shirt or use the arrows.'}
function place(p){var from=ui.side,to=PLACE[p].side;if(state[from].d==='none'){say('Pick a design first');return}
  var mv=state[from];mv.p=p;mv.s=mv.d==='logo'?.7:1;mv.x=0;mv.y=0;
  if(to!==from){var other=state[to];other.p=from==='back'?'back':'full-front';other.x=0;other.y=0;state[to]=mv;state[from]=other;ui.side=to}
  commit();buildTiles();buildCollTiles();buildFields();draw();flashGuide();say('Moved to '+(p==='back'?'the back':PLACE[p].label.toLowerCase()))}
$('dScale').addEventListener('input',function(){var s=state[ui.side];if(s.d==='none')return;s.s=+this.value/100;draw();flashGuide();commitSoon()});
$('dScale').addEventListener('change',function(){commit();say('Size '+this.value+'%')});
document.querySelectorAll('.pad button').forEach(function(b){b.onclick=function(){var s=state[ui.side];if(s.d==='none')return;var n=b.dataset.nudge,art=artOf(ui.side),ox=s.x,oy=s.y;
  if(n==='center'){s.x=0;s.y=0}else{var a=n.split(',');s.x+=150*a[0];s.y+=150*a[1]}clampPos(s,art);draw();flashGuide();commitSoon();
  say(n==='center'?'Back to the starting spot':(Math.abs(s.x-ox)<1&&Math.abs(s.y-oy)<1)?'That\'s the edge of the print area':b.getAttribute('aria-label').replace('Move','Moved'))}});

/* drag the artwork (mouse, pen and touch) */
var drag=null;
['front','back'].forEach(function(side){var el=panes[side],pane=el.parentNode;
  pane.addEventListener('click',function(){if(ui.side!==side)setSide(side)});
  el.addEventListener('pointerdown',function(e){if(ui.side!==side||!e.target.classList||!e.target.classList.contains('hit'))return;
    var s=state[side],svg=el.firstElementChild,m=svg.getScreenCTM();if(!m)return;e.preventDefault();
    drag={id:e.pointerId,side:side,x0:e.clientX,y0:e.clientY,sx:s.x,sy:s.y,f:4500/placeRect(s.p,state.g).w/m.a,art:artOf(side),moved:false};
    try{el.setPointerCapture(e.pointerId)}catch(_){}el.classList.add('dragging')});
  el.addEventListener('pointermove',function(e){if(!drag||e.pointerId!==drag.id)return;var s=state[side];
    s.x=drag.sx+(e.clientX-drag.x0)*drag.f;s.y=drag.sy+(e.clientY-drag.y0)*drag.f;clampPos(s,drag.art);
    el.querySelector('g.art').setAttribute('transform',tfOf(s,drag.art));drag.moved=true});
  var end=function(e){if(!drag||e.pointerId!==drag.id)return;el.classList.remove('dragging');var m=drag.moved;drag=null;if(m){draw();commit();say('Moved. '+$('printInfo').textContent.split('.')[0])}};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)});
function setSide(side){if(ui.side===side)return;ui.side=side;buildTiles();buildCollTiles();buildFields();draw();say('Now editing the '+side)}
document.querySelectorAll('#sideSeg button,.ptag').forEach(function(b){b.addEventListener('click',function(e){e.stopPropagation();setSide(b.dataset.side)})});

/* ----- step 4: sizes ----- */
function total(){return SIZES.reduce(function(a,k){return a+(state.sizes[k]||0)},0)}
function sizeText(){return SIZES.filter(function(k){return state.sizes[k]>0}).map(function(k){return state.sizes[k]+' '+k}).join(', ')}
function buildSizes(){var el=$('sizeGrid');
  if(!el.firstChild)SIZES.forEach(function(k){var d=document.createElement('div');d.className='sz';
    d.innerHTML='<span class="szl" id="szl-'+k+'">'+k+'</span><button type="button" class="tbtn" aria-label="One less '+k+'">\u2212</button><input type="number" inputmode="numeric" min="0" max="999" step="1" aria-label="How many size '+k+'" data-size="'+k+'"><button type="button" class="tbtn" aria-label="One more '+k+'">+</button>';
    var bs=d.querySelectorAll('button'),inp=d.querySelector('input');
    var set=function(n,talk){state.sizes[k]=Math.max(0,Math.min(999,Math.round(n)||0));sizesUI();commitSoon();if(talk)say(state.sizes[k]+' '+k+'. Total '+total())};
    bs[0].onclick=function(){set(state.sizes[k]-1,1)};bs[1].onclick=function(){set(state.sizes[k]+1,1)};
    inp.oninput=function(){set(inp.value===''?0:+inp.value)};inp.onchange=function(){inp.value=state.sizes[k];commit()};el.appendChild(d)});
  sizesUI()}
function sizesUI(){SIZES.forEach(function(k){var inp=document.querySelector('#sizeGrid input[data-size="'+k+'"]');if(!inp)return;
    if(document.activeElement!==inp)inp.value=state.sizes[k];inp.parentNode.classList.toggle('has',state.sizes[k]>0);inp.previousElementSibling.disabled=!state.sizes[k]});
  var n=total();$('sizeTotal').textContent=n+' shirt'+(n===1?'':'s')+' total';
  $('groupHint').textContent=n>=12?'That\'s a group order. '+nm()+' will confirm your total by text.':n>0?'We\'ll confirm your total by text.':'Tap + under each size you need.'}
$('dNeed').addEventListener('change',function(){updateSend();autosave()});

/* ----- step 5: share link, text, print files ----- */
var VKEYS=/^(l[123]|group|event|date|fam|year|line|name|dates|team|num|player|style|ink|id)$/;
function sideEnc(s){var v={};for(var k in s.v)if(k!=='src'&&VKEYS.test(k))v[k]=s.v[k];return {d:s.d,v:v,p:s.p,s:r2(s.s),x:Math.round(s.x),y:Math.round(s.y)}}
function b64u(str){return btoa(unescape(encodeURIComponent(str))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function encState(){var o={v:1,g:state.g,c:state.color.slice(1),f:sideEnc(state.front),b:sideEnc(state.back),z:SIZES.map(function(k){return state.sizes[k]||0})};
  if($('dNeed').value)o.n=$('dNeed').value;return b64u(JSON.stringify(o))}
function decState(code){try{var o=JSON.parse(decodeURIComponent(escape(atob(code.replace(/-/g,'+').replace(/_/g,'/')))));if(!o||o.v!==1)return null;
  var st=freshState();if(GARB[o.g])st.g=o.g;if(/^[0-9a-f]{6}$/i.test(o.c||''))st.color='#'+o.c.toLowerCase();
  var side=function(x,sd){if(!x||!DESIGNS[x.d])return sideDefault('none',sd);var r=sideDefault(x.d,sd),v=x.v||{};
    Object.keys(v).forEach(function(k){if(VKEYS.test(k)&&typeof v[k]==='string')r.v[k]=v[k].slice(0,40)});
    if(r.v.ink&&r.v.ink!=='auto'&&!/^#[0-9a-f]{6}$/i.test(r.v.ink))r.v.ink='auto';if(r.v.style&&!FONTS[r.v.style])r.v.style='block';
    if(x.d==='coll'&&!teeById(r.v.id))return sideDefault('none',sd);
    if(PLACE[x.p]&&PLACE[x.p].side===sd)r.p=x.p;var n=function(a,lo,hi,dflt){a=+a;return isFinite(a)?Math.min(hi,Math.max(lo,a)):dflt};
    r.s=n(x.s,.3,1,r.s);r.x=n(x.x,-5400,5400,0);r.y=n(x.y,-5400,5400,0);return r};
  st.front=side(o.f,'front');st.back=side(o.b,'back');relinkTeam(st);
  if(Array.isArray(o.z))SIZES.forEach(function(k,i){var a=Math.round(+o.z[i]);st.sizes[k]=isFinite(a)?Math.max(0,Math.min(999,a)):0});
  return {state:st,need:/^\d{4}-\d{2}-\d{2}$/.test(o.n||'')?o.n:''}}catch(e){return null}}
function linkBase(){var u=new URL(location.href);u.hash='';u.searchParams.delete('edit');return u.toString()}
function designLink(){return linkBase()+'#d='+encState()}
function hasLogo(){return state.front.d==='logo'||state.back.d==='logo'}
function summary(){var part=function(side){var s=state[side],nmS=side==='front'?'Front':'Back';if(s.d==='none')return nmS+': blank';var D=DESIGNS[s.d];
    var vals=(D.fields||[]).filter(function(f){return !(s.d==='team'&&teamSkip(side,f[0]))&&s.v[f[0]]}).map(function(f){return f[1].replace(' (optional)','')+' "'+s.v[f[0]]+'"'});
    if(D.ink&&s.v.ink&&s.v.ink!=='auto')vals.push('ink '+inkName(s.v.ink).toLowerCase());
    return nmS+': '+designName(s)+', '+PLACE[s.p].label.toLowerCase()+', '+Math.round(s.s*100)+'% size'+(vals.length?' ('+vals.join(', ')+')':'')+(s.d==='logo'?' (logo: I\'ll send the file separately)':'')};
  return 'Shirt: '+GARB[state.g].label+', '+cname(state.color)+'\n'+part('front')+'\n'+part('back')}
function smsBody(link){var n=total();return 'Hi '+nm()+'! I made a shirt design on your website.\n'+summary()+'\nSizes: '+(sizeText()||'not set yet')+(n?' ('+n+' total)':'')+
  '\nNeed by: '+($('dNeed').value||'not set')+(hasLogo()?'\nLogo: I\'ll send the file separately.':'')+'\nDesign link: '+link}
function updateSend(){var link=designLink();$('dLink').value=link;$('sendDesign').href=sms(smsBody(link));
  var rows=summary().split('\n').map(function(l){var i=l.indexOf(': ');return [l.slice(0,i),l.slice(i+2)]});
  var n=total();rows.push(['Sizes',n?sizeText()+' ('+n+' total)':'Not set yet']);if($('dNeed').value)rows.push(['Need by',$('dNeed').value]);
  $('dSum').innerHTML=rows.map(function(r){return '<dt>'+esc(r[0])+'</dt><dd>'+esc(r[1])+'</dd>'}).join('')}
$('sendDesign').addEventListener('click',function(){if(pend)commit();this.href=sms(smsBody(designLink()))});
var cpT;
$('dCopy').addEventListener('click',function(){if(pend)commit();var link=designLink(),b=this,inp=$('dLink');inp.value=link;
  try{history.replaceState(null,'',link)}catch(e){}
  var ok=function(){b.textContent='Copied \u2713';b.classList.add('ok');say('Design link copied');clearTimeout(cpT);cpT=setTimeout(function(){b.textContent='Copy design link';b.classList.remove('ok')},2000)};
  var fall=function(){inp.focus();inp.select();var done=false;try{done=document.execCommand('copy')}catch(e){}if(done)ok();else say('Select the link and copy it')};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(link).then(ok,fall);else fall()});
$('toForm').addEventListener('click',function(){if(pend)commit();
  var pf={desc:summary()+(hasLogo()?'\nI\'ll send my logo file separately.':'')+'\nDesign link: '+designLink(),sizes:sizeText(),date:$('dNeed').value,
    for:total()>=12||state.front.d==='cause'?(state.front.d==='cause'?'Fundraiser':'Group or event order'):'Personal order'};
  try{sessionStorage.setItem('inform-prefill',JSON.stringify(pf))}catch(e){}});

/* print files for Inform's printer (module loads on demand) */
var GFONTS=['Anton','Archivo Black','Fira Sans','Great Vibes','Big Shoulders Display'];
function sideOrder(side){var s=state[side];if(s.d==='none')return null;var art=artOf(side);clampPos(s,art);var tf=tfOf(s,art),d=dims(side),b=d.b;
  return {placement:s.p,design:designName(s),
    artSvg:'<g transform="'+(tf||'scale(1)')+'">'+art+'</g>',
    printWidthIn:r2(d.B.w),printHeightIn:r2(d.B.h),contentWidthIn:r2(d.w),contentHeightIn:r2(d.h),
    artboard:{widthPx:4500,heightPx:5400,widthIn:r2(d.B.w),heightIn:r2(d.B.h)},
    scale:r2(s.s),offset:{x:Math.round(s.x),y:Math.round(s.y)},
    contentBox:b?{x:Math.round(b.x+b.w/2+s.x-s.s*b.w/2),y:Math.round(b.y+b.h/2+s.y-s.s*b.h/2),w:Math.round(b.w*s.s),h:Math.round(b.h*s.s)}:null,
    logo:s.d==='logo'?(s.v.src?'included':'send separately'):null,
    mockupSvg:shirtSVG(state.color,side,art,{g:state.g,rect:placeRect(s.p,state.g),tf:tf})}}
function getOrder(){if(pend)commit();var v=function(id){var e=$(id);return e?e.value.trim():''},sz={};SIZES.forEach(function(k){sz[k]=state.sizes[k]||0});
  var sides={front:sideOrder('front'),back:sideOrder('back')},all=(sides.front?sides.front.artSvg:'')+(sides.back?sides.back.artSvg:''),fonts=[],other=[],m,re=/font-family="'([^']+)'/g;
  while((m=re.exec(all))){var f=m[1];if(GFONTS.indexOf(f)>-1){if(fonts.indexOf(f)<0)fonts.push(f)}else if(other.indexOf(f)<0)other.push(f)}
  return {brand:nm(),customer:{name:v('oName'),phone:v('oPhone'),notes:v('oDesc')},
    shirt:{style:GARB[state.g].label,styleId:state.g,colorName:cname(state.color),colorHex:state.color},
    sizes:sz,total:total(),needBy:v('dNeed')||v('oDate'),sides:sides,fonts:fonts,otherFonts:other,designLink:designLink()}}
window.InformDesigner={getOrder:getOrder,getLink:designLink};
var printJs=null;
function loadPrint(){if(window.InformPrint)return Promise.resolve();if(printJs)return printJs;
  printJs=new Promise(function(res,rej){var s=document.createElement('script');s.src='/assets/inform/print-export.js';s.async=true;
    var t=setTimeout(function(){rej(new Error('timeout'))},15000);s.onload=function(){clearTimeout(t);res()};s.onerror=function(){clearTimeout(t);rej(new Error('load'))};document.head.appendChild(s)});
  printJs.catch(function(){printJs=null});return printJs}
$('dPrint').addEventListener('click',function(){var b=this,msg=$('dPrintMsg');if(state.front.d==='none'&&state.back.d==='none'){msg.textContent='Add a design first (step 2).';return}
  b.disabled=true;msg.textContent='Getting your print files ready\u2026';
  loadPrint().then(function(){if(!window.InformPrint||typeof window.InformPrint.exportPackage!=='function')throw new Error('missing');return window.InformPrint.exportPackage(getOrder())})
    .then(function(){msg.textContent='Done. Check your downloads for the print files.'},function(){msg.textContent='Print files can\'t be made on this device right now. Send the design to us and '+nm()+' will prepare them for the printer.'})
    .then(function(){b.disabled=false})});

/* ----- print checks with one-tap fixes ----- */
function checks(side){var s=state[side];if(s.d==='none'||(s.d==='logo'&&!s.v.src))return [];var art=artOf(side),d=dims(side),out=[],ipu=d.B.w/4500*s.s,m,
  sizes=[],strokes=[],re1=/font-size="([\d.]+)"/g,re2=/stroke-width="([\d.]+)"/g,nm_=side==='front'?'Front':'Back';
  while((m=re1.exec(art)))sizes.push(+m[1]);while((m=re2.exec(art)))strokes.push(+m[1]);
  var minPt=sizes.length?Math.min.apply(null,sizes)*ipu*72:99,minPx=strokes.length?Math.min.apply(null,strokes)*ipu*300:99;
  var grow=function(){var need=Math.max(sizes.length?7/(Math.min.apply(null,sizes)*d.B.w/4500*72):0,strokes.length?5/(Math.min.apply(null,strokes)*d.B.w/4500*300):0);return need};
  if(s.d==='logo'){minPt=99;minPx=99}
  if(minPt<7||minPx<5){var need=grow(),fix;
    if(need<=1)fix=['Make it bigger',function(){s.s=Math.min(1,Math.ceil(need*100)/100+.02)}];
    else{var p=s.p==='left-chest'?'center-chest':'full-front';fix=['Move to '+PLACE[p].label.toLowerCase(),function(){s.p=p;s.s=1;s.x=0;s.y=0}]}
    out.push({msg:nm_+': '+(minPt<7?'some words are too small to print clearly ('+r1(minPt)+' pt; 7 pt is the least)':'some lines are too thin to print clearly'),fix:fix})}
  var b=d.b;if(b&&s.p!=='left-chest'){var cx=b.x+b.w/2+s.x-s.s*b.w/2,cy=b.y+b.h/2+s.y-s.s*b.h/2,mg=.25/(d.B.w/4500);
    if(cx<mg||cy<mg||cx+b.w*s.s>4500-mg||cy+b.h*s.s>5400-mg)out.push({msg:nm_+': the design is very close to the edge of the print area',fix:['Pull it in from the edge',function(){s.s=Math.max(.3,Math.min(s.s,Math.floor((4500-2*mg)/b.w*100)/100,Math.floor((5400-2*mg)/b.h*100)/100));var hx=s.s*b.w/2,hy=s.s*b.h/2,cx0=b.x+b.w/2,cy0=b.y+b.h/2;s.x=Math.min(4500-mg-hx-cx0,Math.max(mg+hx-cx0,s.x));s.y=Math.min(5400-mg-hy-cy0,Math.max(mg+hy-cy0,s.y))}]})}
  if(s.v.ink&&s.v.ink!=='auto'&&contrast(s.v.ink,state.color)<3)out.push({msg:nm_+': '+inkName(s.v.ink).toLowerCase()+' ink is hard to read on '+cname(state.color).toLowerCase(),fix:['Use best contrast',function(){s.v.ink='auto'}]});
  return out}
function checksUI(){var list=checks('front').concat(checks('back'));['checks3','checks5'].forEach(function(id){var el=$(id);el.innerHTML='';
  if(!list.length){if(id==='checks5'&&(state.front.d!=='none'||state.back.d!=='none'))el.innerHTML='<p class="chk okc"><span>Print check: looks good.</span></p>';return}
  list.forEach(function(c){var p=document.createElement('p');p.className='chk';p.innerHTML='<span>'+esc(c.msg)+'</span>';var b=document.createElement('button');b.type='button';b.className='chip';b.textContent=c.fix[0];
    b.onclick=function(){c.fix[1]();commit();buildFields();draw();say('Fixed: '+c.fix[0].toLowerCase())};p.appendChild(b);el.appendChild(p)})})}

/* ----- auto-save on this device ----- */
var SAVEK='inform-design-v1';
function autosave(){try{localStorage.setItem(SAVEK,encState())}catch(e){}}

/* ----- tabs (were steps): 1 Shirt, 2 Design, 3 Words, 4 Place, 5 Sizes, 6 Send ----- */
var STEPN=['Shirt','Design','Words','Place','Sizes','Send'],NSTEP=6;
var tabs=[].slice.call(document.querySelectorAll('#steps [role=tab]'));
function goStep(n,focus,fromTab){ui.step=n;document.querySelectorAll('.dstep').forEach(function(s){s.hidden=+s.dataset.step!==n});
  tabs.forEach(function(b,i){var on=i+1===n;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});
  if(pend)commit();if(n===6)updateSend();if(n===5)sizesUI();
  if(fromTab){tabs[n-1].focus();say(STEPN[n-1]+', '+n+' of '+NSTEP)}
  else if(focus){var h=document.querySelector('.dstep[data-step="'+n+'"] h3');var sc=edScroller(),nav=$('steps');
    var r=nav.getBoundingClientRect(),off=(isSheet()?$('dprev').getBoundingClientRect().bottom:12);
    if(r.top<off||r.top>innerHeight*.6){if(sc===window)scrollTo({top:r.top+scrollY-off-8,behavior:reduce?'auto':'smooth'});else sc.scrollTop+=r.top-off-8}
    h.focus({preventScroll:true});say(STEPN[n-1]+', '+n+' of '+NSTEP)}}
tabs.forEach(function(b,i){b.onclick=function(){goStep(i+1,false,true)};
  b.addEventListener('keydown',function(e){var k=e.key,n=null;if(k==='ArrowRight')n=(i+1)%NSTEP;else if(k==='ArrowLeft')n=(i+NSTEP-1)%NSTEP;else if(k==='Home')n=0;else if(k==='End')n=NSTEP-1;
    if(n!==null){e.preventDefault();goStep(n+1,false,true)}})});
document.querySelectorAll('[data-go]').forEach(function(b){b.onclick=function(){goStep(+b.dataset.go,true)}});

/* ----- the grid of design thumbnails, and opening / closing the enlarged editor ----- */
var grid=$('dPick'),editor=$('dEditor'),pickView=$('dPickView'),lastTile=null,inerted=[];
var PICKS=[['cause','#e8b51c'],['words','#1d1d1f'],['reunion','#ece3cf'],['memorial','#ffffff'],['team','#b3241b'],['logo','#ffffff']];
function isSheet(){return matchMedia('(max-width:900px)').matches}
function edScroller(){return editor.classList.contains('sheet')?editor:window}
function buildPick(){grid.innerHTML='';
  var add=function(key,label,color,art,sub){var b=document.createElement('button');b.type='button';b.className='ptile';b.dataset.pick=key;
    b.innerHTML='<span class="pimg" aria-hidden="true">'+shirtSVG(color,'front',art)+'</span><span class="pname">'+esc(label)+'</span>'+(sub?'<span class="psub">'+esc(sub)+'</span>':'');
    b.setAttribute('aria-label',label+(sub?', '+sub:'')+'. Open in the editor');b.onclick=function(){pick(key,color,b)};grid.appendChild(b)};
  PICKS.forEach(function(p){add(p[0],DESIGNS[p[0]].label,p[1],DESIGNS[p[0]].draw(defaults(p[0]),p[1],'p'+(uidN++),'front'),'Layout')});
  COLL.forEach(function(t){add('coll:'+t.id,t.name,t.colors[0],t.draw(t.colors[0]),'Collection tee')})}
function pick(key,color,tile){lastTile=key;var z=state.sizes,need=$('dNeed').value;state=freshState();state.sizes=z;state.color=color;ui.side='front';
  if(key.indexOf('coll:')===0){var id=key.slice(5);state.front=sideDefault('coll','front');state.front.v={id:id}}
  else{state.front=sideDefault(key,'front');if(key==='team')state.back=Object.assign(sideDefault('team','back'),{v:state.front.v})}
  $('dLoaded').hidden=true;$('dSaved').hidden=true;commit();refreshAll();openEditor(key.indexOf('coll:')===0?1:3)}
function edTitle(){var s=state.front.d!=='none'?state.front:state.back;$('dEdName').textContent=s.d==='none'?'Blank shirt':designName(s)}
function setInert(on){inerted.forEach(function(e){e.inert=false;e.removeAttribute('aria-hidden')});inerted=[];if(!on)return;
  for(var n=editor;n&&n!==document.body;n=n.parentNode){[].forEach.call(n.parentNode.children,function(s){if(s!==n&&!s.inert&&s.tagName!=='SCRIPT'&&s.id!=='editPanel'){s.inert=true;inerted.push(s)}})}}
function layoutMode(){var sheet=isSheet()&&!editor.hidden;editor.classList.toggle('sheet',sheet);
  if(sheet){editor.setAttribute('role','dialog');editor.setAttribute('aria-modal','true')}else{editor.setAttribute('role','region');editor.removeAttribute('aria-modal')}
  document.documentElement.classList.toggle('sheet-open',sheet);setInert(sheet)}
function openEditor(n){pickView.hidden=true;editor.hidden=false;edTitle();layoutMode();goStep(n||1,false);
  if(!isSheet())$('designer').scrollIntoView({behavior:'auto'});else editor.scrollTop=0;
  $('dBack').focus({preventScroll:true});say('Editor open: '+$('dEdName').textContent+'. '+STEPN[(n||1)-1]+' tab.')}
function closeEditor(){if(editor.hidden)return;if(pend)commit();editor.hidden=true;pickView.hidden=false;layoutMode();var has=state.front.d!=='none'||state.back.d!=='none';$('dResume').hidden=!has;if(has)$('dResumeName').textContent=designName(state.front.d!=='none'?state.front:state.back);$('dSaved').hidden=true;
  var t=lastTile&&grid.querySelector('[data-pick="'+lastTile+'"]');if(!isSheet())$('designer').scrollIntoView({behavior:'auto'});(t||$('dResumeBtn')).focus({preventScroll:false});say('Back to designs')}
$('dBack').onclick=closeEditor;
$('dResumeBtn').onclick=function(){lastTile=null;openEditor(3)};
document.addEventListener('keydown',function(e){if(e.key!=='Escape'||editor.hidden||e.defaultPrevented)return;
  if(document.querySelector('dialog[open]'))return;var t=e.target;if(t&&t.closest&&t.closest('#editPanel'))return;e.preventDefault();closeEditor()});
var mqS=matchMedia('(max-width:900px)'),onMq=function(){if(!editor.hidden)layoutMode()};mqS.addEventListener?mqS.addEventListener('change',onMq):mqS.addListener(onMq);

function refreshAll(){buildGarments();buildSwatches();buildTiles();buildCollTiles();buildFields();buildSizes();draw();updateSend();if(!editor.hidden)edTitle()}
function loadFromHash(){var h=location.hash;if(h.indexOf('#d=')!==0)return false;var r=decState(h.slice(3));if(!r)return false;
  state=r.state;ui.side='front';$('dNeed').value=r.need;$('dLoaded').hidden=false;$('dSaved').hidden=true;return true}
function loadSaved(){try{var c=localStorage.getItem(SAVEK);var r=c&&decState(c);if(!r)return false;if(r.state.front.d==='none'&&r.state.back.d==='none')return false;
  state=r.state;$('dNeed').value=r.need;$('dSaved').hidden=false;return true}catch(e){return false}}
function initDesigner(){buildPick();var fromLink=loadFromHash(),saved=!fromLink&&loadSaved();hist=[snap()];hi=0;refreshAll();histUI();
  $('dResume').hidden=!saved;if(saved)$('dResumeName').textContent=designName(state.front.d!=='none'?state.front:state.back);
  if(fromLink)openEditor(6);else goStep(1,false);document.documentElement.classList.remove('d-link')}
window.addEventListener('hashchange',function(){if(loadFromHash()){commit();refreshAll();openEditor(6)}});


/* ---------- start ---------- */
initDesigner();
I.onCfg.push(function(){if(typeof sizesUI==='function')sizesUI();updateSend()});
I.fontsDone.then(function(){bbC={};draw();buildTiles();buildCollTiles();buildGarments();buildPick()}).catch(function(){});
})();
