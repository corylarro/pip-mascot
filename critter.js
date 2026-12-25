/*! critter.js · Critterkit mascot runtime
 * Usage:
 *   <script src="https://www.critterkit.com/critter.js"></script>
 *   <critter-mascot autopilot greet></critter-mascot>                 (drawn mascot)
 *   <critter-mascot mascot="YOUR_ID" autopilot greet></critter-mascot> (painted mascot made at critterkit.com/paint)
 * The old <pip-mascot> tag and pip-mascot.js still work.
 * Methods: setState(s), react(s, ms), say(text), point(element, text), tour(steps), home(), watch(input)
 */
(function(){
"use strict";
var origin=(document.currentScript&&document.currentScript.src)?new URL(document.currentScript.src).origin:'https://www.critterkit.com';
var engine=(function PipEngine(){
"use strict";
const RM=(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)?0.3:1;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pick=a=>a[Math.floor(Math.random()*a.length)];

function hexToHsl(hex){let r=parseInt(hex.slice(1,3),16)/255,g=parseInt(hex.slice(3,5),16)/255,b=parseInt(hex.slice(5,7),16)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0,s=0,l=(mx+mn)/2;
  if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}
  return [h,s*100,l*100]}
function hsl(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));
  return '#'+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')}
function palette(hex){let [h,s,l]=hexToHsl(hex);l=clamp(l,46,86);s=clamp(s,22,95);
  return {base:hsl(h,s,l),light:hsl(h,s*.85,Math.min(l+15,95)),shade:hsl(h,Math.min(s+6,100),l-15),deep:hsl(h,Math.min(s+8,100),l-24),
    outline:hsl(h,clamp(s*.55,22,48),15),back:hsl(h,s,l-8)}}

const OPT={shape:['bean','round','tall','cube','pear','custom'],topper:['none','sprout','antenna','cat','bunny','horns','tuft'],
  eyes:['round','tall','small','dot','anime','cyclops'],pattern:['none','belly','spots','stripes'],accessory:['none','glasses','bowtie','crown','headphones'],
  style:['3d','plush','glossy','flat','soft','bold'],hands:['mitten','nub','none'],feet:['feet','none']};
const DEFAULT={name:'Pip',shape:'bean',color:'#FFC23D',accent:'#6BCB77',eyeColor:'#5A3A1E',topper:'sprout',eyes:'round',pattern:'none',accessory:'none',style:'glossy',hands:'mitten',feet:'feet',tooth:false,hat:'',item:'',body:null,greeting:"Hi, I'm Pip!"};
const HEX=/^#[0-9a-f]{6}$/i;
const TAGS=new Set(['g','path','circle','ellipse','rect','line','polyline','polygon']);
const ATTRS=new Set(['d','cx','cy','r','rx','ry','x','y','width','height','x1','y1','x2','y2','points','fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','opacity','fill-opacity','stroke-opacity','transform']);
const COLOR=/^(#[0-9a-f]{3}|#[0-9a-f]{6}|none|outline|body|accent|shade|light|white|black)$/i;
const PATHD=/^[MmLlHhVvCcSsQqTtAaZz\d\s.,eE+-]+$/,NUM=/^[-+\d.,\s]+$/,TRF=/^\s*((translate|rotate|scale)\(\s*[-+\d.,\s]+\)\s*)+$/;
function cleanSvg(str){
  if(typeof str!=='string'||!str.trim()||str.length>16000||typeof DOMParser==='undefined')return '';
  str=str.replace(/<\/?svg[^>]*>/gi,'');
  const doc=new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+str+'</svg>','image/svg+xml');
  if(doc.getElementsByTagName('parsererror').length)return '';
  let n=0;
  const walk=el=>Array.from(el.children).map(c=>{const tag=c.tagName.toLowerCase();if(!TAGS.has(tag)||++n>70)return '';let a='';
    for(const at of Array.from(c.attributes)){const k=at.name.toLowerCase(),v=at.value.trim();if(!ATTRS.has(k))continue;let ok;
      if(k==='d')ok=PATHD.test(v)&&v.length<4000;else if(k==='fill'||k==='stroke')ok=COLOR.test(v);else if(k==='transform')ok=TRF.test(v);
      else if(k==='stroke-linecap'||k==='stroke-linejoin')ok=/^(round|butt|square|miter|bevel)$/.test(v);else ok=NUM.test(v)&&v.length<600;
      if(ok)a+=' '+k+'="'+v+'"'}
    return '<'+tag+a+'>'+(tag==='g'?walk(c):'')+'</'+tag+'>'}).join('');
  return walk(doc.documentElement)}
function sanitize(c){c=c||{};const d=DEFAULT,o={};
  for(const k in OPT)o[k]=OPT[k].includes(c[k])?c[k]:d[k];
  o.color=HEX.test(c.color)?c.color:d.color;o.accent=HEX.test(c.accent)?c.accent:d.accent;o.eyeColor=HEX.test(c.eyeColor)?c.eyeColor:d.eyeColor;
  o.name=String(typeof c.name==='string'&&c.name.trim()?c.name.trim():d.name).slice(0,16);
  o.greeting=String(typeof c.greeting==='string'&&c.greeting.trim()?c.greeting.trim():`Hi, I'm ${o.name}!`).slice(0,90);
  o.tooth=!!c.tooth;o.hat=cleanSvg(c.hat);o.item=cleanSvg(c.item);o.body=cleanBody(c.body);
  if(o.shape==='custom'&&!o.body)o.shape='bean';return o}
const num=(v,a,b,d)=>{v=Number(v);return isFinite(v)?clamp(v,a,b):d};
function cleanBody(b){if(!b||typeof b!=='object'||typeof b.d!=='string')return null;const d=b.d.trim();
  if(!PATHD.test(d)||d.length>6000||!/^[Mm]/.test(d))return null;
  return {d,eyeY:num(b.eyeY,60,170,120),spacing:num(b.spacing,0,40,24),eyeSize:num(b.eyeSize,.6,1.4,1),mouthY:num(b.mouthY,90,195,155),
    back:cleanSvg(b.back),marks:cleanSvg(b.marks),
    parts:Array.isArray(b.parts)?b.parts.slice(0,10).map(p=>p&&typeof p==='object'?{svg:cleanSvg(p.svg),pivot:[num(p.pivot&&p.pivot[0],0,240,120),num(p.pivot&&p.pivot[1],-20,240,120)],
      motion:MOTIONS.includes(p.motion)?p.motion:'sway'}:null).filter(p=>p&&p.svg):[]}}
const MOTIONS=['flap','wag','sway','twitch','bob','none'];
let MS=null;const bboxCache={};
function measure(d){if(bboxCache[d])return bboxCache[d];try{if(!MS){MS=document.createElementNS('http://www.w3.org/2000/svg','svg');
  MS.setAttribute('style','position:absolute;left:-9999px;top:-9999px;width:1px;height:1px;visibility:hidden');MS.innerHTML='<path/>';document.documentElement.appendChild(MS)}
  const p=MS.firstChild;p.setAttribute('d',d);const b=p.getBBox();if(!b.width||!b.height)return null;return bboxCache[d]={x:b.x,y:b.y,width:b.width,height:b.height}}catch(e){return null}}
function customGeom(b){const bb=measure(b.d);if(!bb)return null;const shift=206-(bb.y+bb.height),top=bb.y+shift,sideL=bb.x,sideR=bb.x+bb.width;
  const eyeY=clamp(b.eyeY+shift,top+22,170),mouthY=clamp(b.mouthY+shift,eyeY+16,194);
  return {d:b.d,shift,top,eyeY,dx:clamp(b.spacing,8,Math.max(10,(sideR-sideL)/2-16)),mouthY,sideL,sideR,handY:clamp(eyeY+46,eyeY+28,188),ex:clamp(bb.width*.24,18,44)}}

const SHAPES={
  bean:{d:'M120 58 C172 58 202 100 202 146 C202 186 166 206 120 206 C74 206 38 186 38 146 C38 100 68 58 120 58 Z',top:58,eyeY:124,dx:25,mouthY:158,sideL:42,sideR:198,handY:170,ex:34},
  round:{d:'M120 66 C160 66 190 98 190 137 C190 177 160 206 120 206 C80 206 50 177 50 137 C50 98 80 66 120 66 Z',top:66,eyeY:128,dx:24,mouthY:160,sideL:52,sideR:188,handY:168,ex:30},
  tall:{d:'M64 104 C64 66 88 44 120 44 C152 44 176 66 176 104 L176 176 C176 198 154 206 120 206 C86 206 64 198 64 176 Z',top:44,eyeY:102,dx:23,mouthY:136,sideL:64,sideR:176,handY:166,ex:28},
  cube:{d:'M80 66 L160 66 C182 66 196 80 196 102 L196 176 C196 196 184 206 162 206 L78 206 C56 206 44 196 44 176 L44 102 C44 80 58 66 80 66 Z',top:66,eyeY:122,dx:28,mouthY:156,sideL:44,sideR:196,handY:170,ex:42},
  pear:{d:'M120 64 C152 64 166 90 170 116 C175 146 204 162 200 188 C197 204 162 208 120 208 C78 208 43 204 40 188 C36 162 65 146 70 116 C74 90 88 64 120 64 Z',top:64,eyeY:110,dx:21,mouthY:142,sideL:44,sideR:196,handY:180,ex:24}
};
const EYES={round:{rx:16,ry:19,ir:10.5,adj:0},tall:{rx:12.5,ry:21,ir:9,adj:-3},small:{rx:9.5,ry:11,ir:7,adj:1},cyclops:{rx:24,ry:26,ir:14,adj:0},
  dot:{rx:7.5,ry:9.5,ir:0,adj:4,dark:true},anime:{rx:15,ry:22,ir:12.5,adj:-1,sparkle:true}};
const heartD=(cx,cy,r)=>`M${cx} ${cy+r*.95} C${cx-r*1.5} ${cy+r*.05} ${cx-r*1.15} ${cy-r*1.2} ${cx} ${cy-r*.42} C${cx+r*1.15} ${cy-r*1.2} ${cx+r*1.5} ${cy+r*.05} ${cx} ${cy+r*.95} Z`;

function render(cfg,uid){
  const P=palette(cfg.color),E0=EYES[cfg.eyes],acc=cfg.accent,ol=P.outline,u=uid;
  const G=(cfg.shape==='custom'&&cfg.body&&customGeom(cfg.body))||SHAPES[cfg.shape==='custom'?'bean':cfg.shape],t=G.top,sh=G.shift||0;
  const es=cfg.shape==='custom'&&cfg.body?cfg.body.eyeSize:1,E={...E0,rx:E0.rx*es,ry:E0.ry*es,ir:E0.ir*es};
  const eyes=cfg.eyes==='cyclops'?[{cx:120,cy:G.eyeY+2,rx:E.rx,ry:E.ry,ir:E.ir}]:[-1,1].map(s=>({cx:120+s*(G.dx+E.adj*es),cy:G.eyeY,rx:E.rx,ry:E.ry,ir:E.ir}));
  const ST={glossy:{fill:`url(#${u}grad)`,w:4.5,inner:.35,hl:true,oc:ol},flat:{fill:P.base,w:5,inner:0,hl:false,oc:ol},
    soft:{fill:`url(#${u}grad)`,w:3,inner:.22,hl:true,oc:P.deep},
    '3d':{fill:P.base,w:2.2,inner:0,hl:false,oc:P.deep,fx:`url(#${u}lit)`},plush:{fill:P.base,w:0,inner:0,hl:false,oc:P.shade,fx:`url(#${u}fur)`},bold:{fill:P.base,w:7,inner:.5,hl:true,oc:ol}}[cfg.style]||{fill:`url(#${u}grad)`,w:4.5,inner:.35,hl:true,oc:ol};
  const hw=Math.max(3,ST.w*.85);const ih=hexToHsl(cfg.eyeColor),irisL=hsl(ih[0],Math.min(ih[1]+10,90),Math.min(ih[2]+24,70)),irisD=hsl(ih[0],ih[1],Math.max(ih[2]-10,6));
  let top='';const parts=[];
  if(cfg.topper==='sprout')top=`<path d="M120 ${t+6} C119 ${t-6} 121 ${t-14} 124 ${t-22}" stroke="${ol}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M123 ${t-20} C130 ${t-33} 147 ${t-35} 154 ${t-28} C147 ${t-17} 132 ${t-13} 123 ${t-20} Z" fill="${acc}" stroke="${ol}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M121 ${t-12} C114 ${t-20} 102 ${t-20} 98 ${t-15} C103 ${t-7} 114 ${t-6} 121 ${t-12} Z" fill="${acc}" stroke="${ol}" stroke-width="3.5" stroke-linejoin="round"/>`;
  if(cfg.topper==='antenna')top=`<path d="M120 ${t+8} C118 ${t-4} 124 ${t-14} 121 ${t-24}" stroke="${ol}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="121" cy="${t-31}" r="8.5" fill="${acc}" stroke="${ol}" stroke-width="3.5"/><circle cx="118" cy="${t-34}" r="2.6" fill="#fff"/>`;
  if(cfg.topper==='cat')top=[-1,1].map(s=>{const x=120+s*G.ex;return `<path d="M${x-s*18} ${t+28} L${x-s*6} ${t-20} L${x+s*22} ${t+12} Z" fill="${P.base}" stroke="${ol}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M${x-s*9} ${t+19} L${x-s*5} ${t-6} L${x+s*11} ${t+12} Z" fill="#FF9EB1"/>`}).join('');
  if(cfg.topper==='bunny')top=[-1,1].map(s=>{const x=120+s*(G.ex-10);return `<g transform="rotate(${s*12} ${x} ${t+10})">
    <ellipse cx="${x}" cy="${t-24}" rx="12" ry="32" fill="${P.base}" stroke="${ol}" stroke-width="4"/><ellipse cx="${x}" cy="${t-20}" rx="5.5" ry="22" fill="#FF9EB1"/></g>`}).join('');
  if(cfg.topper==='horns')top=[-1,1].map(s=>{const x=120+s*G.ex;return `<path d="M${x-s*8} ${t+16} C${x-s*16} ${t-4} ${x-s*8} ${t-22} ${x-s*14} ${t-34} C${x+s*6} ${t-22} ${x+s*12} ${t-4} ${x+s*12} ${t+12} Z" fill="${acc}" stroke="${ol}" stroke-width="3.5" stroke-linejoin="round"/>`}).join('');
  if(cfg.topper==='sprout'||cfg.topper==='antenna'){parts.push({svg:top,pivot:[120,t+8],motion:'bob',shift:0});top=''}
  if(cfg.topper==='cat'||cfg.topper==='bunny'){top='';
    [-1,1].forEach(s2=>{if(cfg.topper==='cat'){const x=120+s2*G.ex;parts.push({motion:'twitch',pivot:[x,t+16],svg:`<path d="M${x-s2*18} ${t+28} L${x-s2*6} ${t-20} L${x+s2*22} ${t+12} Z" fill="${P.base}" stroke="${ol}" stroke-width="4" stroke-linejoin="round"/><path d="M${x-s2*9} ${t+19} L${x-s2*5} ${t-6} L${x+s2*11} ${t+12} Z" fill="#FF9EB1"/>`})}
      else{const x=120+s2*(G.ex-10);parts.push({motion:'twitch',pivot:[x,t+12],svg:`<g transform="rotate(${s2*12} ${x} ${t+10})"><ellipse cx="${x}" cy="${t-24}" rx="12" ry="32" fill="${P.base}" stroke="${ol}" stroke-width="4"/><ellipse cx="${x}" cy="${t-20}" rx="5.5" ry="22" fill="#FF9EB1"/></g>`})}})}
  if(cfg.topper==='tuft')top=`<path d="M104 ${t+10} C96 ${t-8} 108 ${t-22} 116 ${t-30} C116 ${t-18} 124 ${t-14} 128 ${t-26} C136 ${t-16} 142 ${t-4} 136 ${t+10} Z" fill="${P.shade}" stroke="${ol}" stroke-width="3.5" stroke-linejoin="round"/>`;
  let pat='';
  if(cfg.pattern==='belly'){const by=(G.mouthY+206)/2+8;pat=`<ellipse cx="120" cy="${by}" rx="${(G.sideR-G.sideL)*.32}" ry="${206-by+4}" fill="${P.light}"/>`}
  if(cfg.pattern==='spots')pat=[[G.sideL+20,G.eyeY-14,11],[G.sideR-16,G.handY+6,13],[150,t+20,7],[G.sideL+14,G.handY+14,8],[G.sideR-10,G.eyeY+6,6],[96,200,7]]
    .map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${P.shade}" opacity=".75"/>`).join('');
  if(cfg.pattern==='stripes')pat=[-1,1].map(s=>[0,1,2].map(i=>{const x=s<0?G.sideL-6:G.sideR+6,y=G.eyeY+6+i*20;
    return `<path d="M${x} ${y} L${x-s*(26-i*3)} ${y+5} L${x} ${y+11} Z" fill="${P.deep}" opacity=".75"/>`}).join('')).join('')
    +`<path d="M106 ${t+4} L114 ${t+18} L120 ${t+4} L126 ${t+18} L134 ${t+4}" stroke="${P.deep}" stroke-width="5" fill="none" opacity=".6" stroke-linejoin="round"/>`;
  const eyeMk=eyes.map((e,i)=>{const H=2*e.ry+8;return `<g id="${u}eye${i}">
    <clipPath id="${u}ec${i}"><ellipse cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}"/></clipPath>
    <ellipse cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}" fill="${E.dark?'#16121E':'#fff'}"/>
    <g clip-path="url(#${u}ec${i})">
      <g id="${u}pup${i}">${E.dark?`<circle cx="${e.cx+e.rx*.32}" cy="${e.cy-e.ry*.38}" r="${Math.max(2,e.rx*.36)}" fill="#fff"/>`:
        `<circle cx="${e.cx}" cy="${e.cy+1}" r="${e.ir}" fill="url(#${u}iris)"/><circle cx="${e.cx}" cy="${e.cy+1}" r="${e.ir*.94}" fill="none" stroke="${irisD}" stroke-width="${Math.max(1,e.ir*.13)}" opacity=".8"/><circle cx="${e.cx}" cy="${e.cy+1}" r="${e.ir*.52}" fill="#16121E"/>
        <circle cx="${e.cx+e.ir*.38}" cy="${e.cy-e.ir*.38}" r="${Math.max(2.2,e.ir*.3)}" fill="#fff"/><circle cx="${e.cx-e.ir*.35}" cy="${e.cy+e.ir*.42}" r="${Math.max(1.2,e.ir*.13)}" fill="#fff" opacity=".85"/>
        ${E.sparkle?`<ellipse cx="${e.cx}" cy="${e.cy+e.ir*.75}" rx="${e.ir*.7}" ry="${e.ir*.28}" fill="#fff" opacity=".35"/><circle cx="${e.cx-e.ir*.45}" cy="${e.cy-e.ir*.55}" r="${e.ir*.16}" fill="#fff"/>`:''}`}</g>
      <g id="${u}lidT${i}"><rect x="${e.cx-e.rx-3}" y="${e.cy-e.ry-2-H}" width="${2*e.rx+6}" height="${H}" fill="${P.base}"/>
        <rect x="${e.cx-e.rx-3}" y="${e.cy-e.ry-2}" width="${2*e.rx+6}" height="${Math.max(5,e.ry*.45)}" fill="url(#${u}lidsh)"/>
        <path d="M${e.cx-e.rx-3} ${e.cy-e.ry-2} L${e.cx+e.rx+3} ${e.cy-e.ry-2}" stroke="${ol}" stroke-width="3.5"/></g>
      <g id="${u}lidB${i}"><rect x="${e.cx-e.rx-3}" y="${e.cy+e.ry+2}" width="${2*e.rx+6}" height="${H}" fill="${P.base}"/>
        <path d="M${e.cx-e.rx-3} ${e.cy+e.ry+2} L${e.cx+e.rx+3} ${e.cy+e.ry+2}" stroke="${ol}" stroke-width="3"/></g>
    </g>
    ${E.dark?'':`<ellipse cx="${e.cx-e.rx*.2}" cy="${e.cy-e.ry*.42}" rx="${e.rx*.62}" ry="${e.ry*.3}" fill="#fff" opacity=".22"/><ellipse cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}" fill="none" stroke="${ol}" stroke-width="${cfg.style==='3d'||cfg.style==='plush'?2.6:3.5}"/>`}</g>
    <path id="${u}hap${i}" d="M${e.cx-e.rx+1} ${e.cy+4} Q${e.cx} ${e.cy-e.ry} ${e.cx+e.rx-1} ${e.cy+4}" stroke="${ol}" stroke-width="5" fill="none" stroke-linecap="round" opacity="0"/>
    <path id="${u}heart${i}" d="${heartD(e.cx,e.cy,Math.max(e.rx,e.ry)*.72)}" fill="#FF4D6D" stroke="${ol}" stroke-width="3" stroke-linejoin="round" opacity="0"/>`}).join('');
  const brows=eyes.map((e,i)=>`<path id="${u}brow${i}" stroke="${ol}" stroke-width="${eyes.length===1?5.5:5}" fill="none" stroke-linecap="round"/>`).join('');
  const cheeks=(eyes.length===2?eyes.map((e,i)=>[e.cx+(i?1:-1)*(e.rx-2),e.cy+e.ry+9]):[[80,G.eyeY+30],[160,G.eyeY+30]])
    .map(([x,y])=>`<ellipse class="cheek" cx="${x}" cy="${y}" rx="13" ry="8" fill="url(#${u}cheek)" opacity=".5"/>`).join('');
  let glasses='',front='',behind='';
  if(cfg.accessory==='glasses'){const r=eyes.map(e=>Math.max(e.rx,e.ry)+5);
    glasses=eyes.map((e,i)=>`<circle cx="${e.cx}" cy="${e.cy}" r="${r[i]}" fill="#fff" fill-opacity=".14" stroke="${ol}" stroke-width="3.5"/>`).join('')+
    (eyes.length===2?`<path d="M${eyes[0].cx+r[0]} ${G.eyeY-3} Q120 ${G.eyeY-9} ${eyes[1].cx-r[1]} ${G.eyeY-3}" stroke="${ol}" stroke-width="3.5" fill="none"/>`:
      `<path d="M${120+r[0]*.7} ${eyes[0].cy+r[0]*.7} Q150 ${G.mouthY+10} 146 ${G.mouthY+30}" stroke="${ol}" stroke-width="2" fill="none"/>`)}
  if(cfg.accessory==='bowtie'){const y=G.mouthY+30;front=`<path d="M120 ${y} L100 ${y-11} L100 ${y+11} Z M120 ${y} L140 ${y-11} L140 ${y+11} Z" fill="${acc}" stroke="${ol}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="120" cy="${y}" r="5.5" fill="${acc}" stroke="${ol}" stroke-width="3.5"/>`}
  if(cfg.accessory==='crown'){const y=t+6;front=`<path d="M98 ${y+6} L94 ${y-18} L108 ${y-6} L120 ${y-24} L132 ${y-6} L146 ${y-18} L142 ${y+6} Z" fill="#FFD34D" stroke="${ol}" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="120" cy="${y-4}" r="3.6" fill="#FF4D6D"/><circle cx="105" cy="${y}" r="2.6" fill="#4DA3FF"/><circle cx="135" cy="${y}" r="2.6" fill="#4DA3FF"/>`}
  if(cfg.accessory==='headphones'){const L=G.sideL+2,R=G.sideR-2,y=G.eyeY+2;
    behind=`<path d="M${L} ${y} C${L} ${t-30} ${R} ${t-30} ${R} ${y}" stroke="${ol}" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M${L} ${y} C${L} ${t-30} ${R} ${t-30} ${R} ${y}" stroke="${acc}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    front=[L,R].map(x=>`<rect x="${x-11}" y="${y-18}" width="22" height="36" rx="10" fill="${acc}" stroke="${ol}" stroke-width="3.5"/><rect x="${x-5}" y="${y-11}" width="10" height="22" rx="5" fill="${ol}" opacity=".25"/>`).join('')}
  if(cfg.shape==='custom'&&cfg.body&&cfg.body.parts)cfg.body.parts.forEach(p=>parts.push({svg:p.svg,pivot:[p.pivot[0],p.pivot[1]+sh],motion:p.motion,shift:sh,ai:true}));
  const pol=cfg.style==='plush'?P.deep:ol;
  const paint=sv=>sv.replace(/(fill|stroke)="(outline|body|accent|shade|light)"/g,(m,k,tk)=>k+'="'+({outline:ol,body:P.base,accent:acc,shade:P.shade,light:P.light}[tk])+'"');
  const paintB=sv=>sv.replace(/(fill|stroke)="(outline|body|accent|shade|light)"/g,(m,k,tk)=>k+'="'+({outline:pol,body:P.back,accent:acc,shade:P.shade,light:P.light}[tk])+'"');
  const partMk=parts.map((p,i)=>`<g id="${u}part${i}"><g transform="translate(0 ${p.ai?sh:0})">${p.ai?paintB(p.svg):p.svg}</g></g>`).join('');
  const hat=cfg.hat?`<g id="${u}hat" transform="translate(${120-45} ${t+14-66*.9}) scale(.9)">${paint(cfg.hat)}</g>`:'';
  const item=cfg.item?`<g transform="rotate(-20) translate(-12 -40) scale(.9)">${paint(cfg.item)}</g>`:'';
  const markup=`<defs>
    <radialGradient id="${u}grad" cx=".36" cy=".26" r=".9"><stop offset="0" stop-color="${P.light}"/><stop offset=".55" stop-color="${P.base}"/><stop offset="1" stop-color="${P.shade}"/></radialGradient>
    <radialGradient id="${u}iris" cx=".5" cy=".38" r=".62"><stop offset="0" stop-color="${irisL}"/><stop offset=".72" stop-color="${cfg.eyeColor}"/><stop offset="1" stop-color="${irisD}"/></radialGradient>
    <radialGradient id="${u}cheek"><stop offset="0" stop-color="#FF7F95" stop-opacity=".95"/><stop offset="1" stop-color="#FF7F95" stop-opacity="0"/></radialGradient>
    <filter id="${u}lit" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="11" result="h"/>
      <feDiffuseLighting in="h" surfaceScale="4.5" diffuseConstant="1.08" lighting-color="#ffffff" result="d"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting>
      <feComposite in="d" in2="SourceAlpha" operator="in" result="di"/>
      <feBlend in="SourceGraphic" in2="di" mode="multiply" result="sh"/>
      <feSpecularLighting in="h" surfaceScale="4.5" specularConstant=".8" specularExponent="22" lighting-color="#ffffff" result="sp"><fePointLight x="70" y="30" z="160"/></feSpecularLighting>
      <feComposite in="sp" in2="SourceAlpha" operator="in" result="spi"/>
      <feComposite in="sh" in2="spi" operator="arithmetic" k1="0" k2="1" k3=".7" k4="0"/></filter>
    <filter id="${u}fur" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="4" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="fz"/>
      <feGaussianBlur in="SourceAlpha" stdDeviation="12" result="h"/>
      <feDiffuseLighting in="h" surfaceScale="4" diffuseConstant="1.12" lighting-color="#ffffff" result="d"><feDistantLight azimuth="235" elevation="55"/></feDiffuseLighting>
      <feComposite in="d" in2="fz" operator="in" result="di"/>
      <feBlend in="fz" in2="di" mode="multiply" result="sh"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .07 0" result="spk"/>
      <feComposite in="spk" in2="fz" operator="in" result="spki"/>
      <feMerge><feMergeNode in="sh"/><feMergeNode in="spki"/></feMerge></filter>
    <linearGradient id="${u}lidsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A1A30" stop-opacity=".35"/><stop offset="1" stop-color="#2A1A30" stop-opacity="0"/></linearGradient>
    <filter id="${u}blur" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="3.2"/></filter>
    <clipPath id="${u}bclip"><path d="${G.d}" transform="translate(0 ${sh})"/></clipPath><clipPath id="${u}mclip"><path id="${u}mclipPath"/></clipPath></defs>
  <g id="${u}shadow"><ellipse cx="120" cy="213" rx="70" ry="9" fill="rgba(25,25,60,.22)" filter="url(#${u}blur)"/><ellipse cx="120" cy="209" rx="44" ry="4" fill="rgba(25,25,60,.18)"/></g>
  <g id="${u}zzz" font-family="Fredoka, ui-rounded, sans-serif" font-weight="600" fill="${ol}"><text>z</text><text>z</text><text>z</text></g>
  <text id="${u}q" x="${G.sideR-4}" y="${t+4}" font-family="Fredoka, ui-rounded, sans-serif" font-size="34" font-weight="700" fill="${ol}" opacity="0">?</text>
  <g id="${u}dots" fill="${ol}"><circle cx="168" cy="${t-18}" r="5"/><circle cx="184" cy="${t-18}" r="5"/><circle cx="200" cy="${t-18}" r="5"/></g>
  <g id="${u}body"><g${ST.fx?` filter="${ST.fx}"`:''}>
    <g id="${u}topper">${top}</g>${behind}
    ${cfg.body&&cfg.shape==='custom'&&cfg.body.back?`<g transform="translate(0 ${sh})">${paintB(cfg.body.back)}</g>`:''}${partMk}
    ${cfg.feet==='none'?'':`<ellipse cx="94" cy="205" rx="17" ry="8" fill="${P.shade}" stroke="${ST.oc}" stroke-width="${hw}"/>
    <ellipse cx="146" cy="205" rx="17" ry="8" fill="${P.shade}" stroke="${ST.oc}" stroke-width="${hw}"/>`}
    <path d="${G.d}" fill="${ST.fill}" transform="translate(0 ${sh})"/>
    <g clip-path="url(#${u}bclip)">${pat}${cfg.body&&cfg.shape==='custom'&&cfg.body.marks?`<g transform="translate(0 ${sh})">${paint(cfg.body.marks)}</g>`:''}${ST.inner?`<path d="${G.d}" fill="none" stroke="${P.deep}" stroke-opacity="${ST.inner}" stroke-width="16" transform="translate(-5 ${sh-7})"/>`:''}${ST.hl?`<path d="${G.d}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="7" transform="translate(4 ${sh+5})"/>`:''}</g></g>
    ${ST.w?`<path d="${G.d}" fill="none" stroke="${ST.oc}" stroke-width="${ST.w}" stroke-linejoin="round" transform="translate(0 ${sh})"/>`:''}
    ${ST.hl?`<ellipse cx="${120-G.ex-4}" cy="${t+26}" rx="15" ry="7" fill="#fff" opacity=".55" transform="rotate(-28 ${120-G.ex-4} ${t+26})"/><circle cx="${120-G.ex+14}" cy="${t+16}" r="3" fill="#fff" opacity=".6"/>`:''}
    ${hat}
    <g id="${u}face">
      ${cheeks}${eyeMk}${brows}${glasses}
      <path id="${u}mouth" fill="#5B2236"/>
      <g clip-path="url(#${u}mclip)"><ellipse id="${u}tongue" cx="120" cy="${G.mouthY+16}" rx="12" ry="8" fill="#FF7A93"/>${cfg.tooth?`<rect id="${u}tooth" x="114" y="0" width="12" height="9" rx="2" fill="#fff"/>`:''}</g>
      <path id="${u}mouthLine" fill="none" stroke="${ol}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
      <path id="${u}sweat" d="M0 -13 C0 -13 -8 -1 -8 4 C-8 9 -4 12 0 12 C4 12 8 9 8 4 C8 -1 0 -13 0 -13 Z" fill="#8FD3FF" stroke="${ol}" stroke-width="2.5" opacity="0"/>
    </g>${front}
  </g>
  ${[0,1].map(i=>{const nb=cfg.hands==='nub',hide=cfg.hands==='none';return `<g id="${u}hand${i}">${i?item:''}${hide?'':`<g${ST.fx?` filter="${ST.fx}"`:''}><ellipse rx="${nb?10:16}" ry="${nb?9:14}" fill="${P.base}" stroke="${ST.oc}" stroke-width="${hw}"/>${ST.hl?`<ellipse cx="${nb?-2.5:-4}" cy="${nb?-2.5:-4}" rx="${nb?3:5}" ry="${nb?2:3}" fill="#fff" opacity=".45"/>`:''}</g>`}</g>`}).join('')}
  <g id="${u}fx"></g>`;
  return {markup,geom:{...G,eyes,parts:parts.map(p=>({pivot:p.pivot,motion:p.motion}))}};
}

class Spring{constructor(x,k=170,d=20){this.x=x;this.v=0;this.t=x;this.k=k;this.d=d}
  step(dt){for(;dt>1e-6;){const h=Math.min(dt,1/120);dt-=h;const a=this.k*(this.t-this.x)-this.d*this.v;this.v+=a*h;this.x+=this.v*h}return this.x}}
const ENERGY={idle:1,thinking:.6,success:1.7,error:.45,talking:1.1,sleeping:.15,wave:1.4,love:1.3,surprised:1.2,confused:.7,giggle:1.6,dance:2,sad:.4,peek:1};
const DROOP={error:.8,sleeping:1,confused:.3,sad:.9};
const BASE={open:.98,squint:0,happy:0,love:0,pupil:1,browTilt:0,browY:0,skew:0,curve:.55,mouthOpen:0,mouthW:1,blush:.5,sweat:0,tilt:0,droop:0,dots:0,zzz:0,q:0};
const STATES={
  idle:{hands:'rest'},
  thinking:{curve:.05,mouthW:.55,browY:-4,tilt:-4,dots:1,look:[.55,-.85],hands:'chin'},
  success:{happy:1,curve:1,mouthOpen:.7,blush:1,browY:-5,hands:'up'},
  error:{browTilt:14,browY:2,curve:-.75,mouthOpen:.14,mouthW:.8,squint:.2,sweat:1,blush:.15,hands:'cheeks'},
  talking:{curve:.6,blush:.65,browY:-2,hands:'talk'},
  sleeping:{open:.04,curve:.15,mouthOpen:.2,mouthW:.45,blush:.65,tilt:5,droop:1,zzz:1,look:[-.1,.4],hands:'sleep'},
  wave:{curve:.85,mouthOpen:.3,blush:.75,browY:-4,hands:'wave'},
  love:{love:1,curve:.95,mouthOpen:.25,blush:1,browY:-4,tilt:-3,hands:'hug'},
  surprised:{open:1.3,pupil:.62,browY:-9,curve:0,mouthW:.32,mouthOpen:.95,blush:.3,hands:'cheeks'},
  confused:{skew:1,curve:-.12,mouthW:.6,tilt:8,q:1,look:[-.4,-.5],hands:'chin'},
  giggle:{happy:1,curve:1,mouthOpen:.45,blush:1,hands:'cheeks'},
  dance:{happy:1,curve:1,mouthOpen:.55,blush:1,browY:-5,hands:'up'},
  sad:{browTilt:12,browY:1,curve:-.55,mouthW:.7,open:.86,blush:.2,droop:.9,look:[0,.25],hands:'rest'},
  peek:{curve:.4,browY:-4,look:[0,-.75],hands:'rest'}
};
function handTargets(mode,g,cover,peek,t,pd){
  const e=g.eyes,L=[g.sideL-2,g.handY],R=[g.sideR+2,g.handY];
  if(cover){let c=e.length===2?[[e[0].cx,e[0].cy],[e[1].cx,e[1].cy]]:[[e[0].cx-13,e[0].cy],[e[0].cx+13,e[0].cy]];
    if(peek)c[0]=[c[0][0]-14,c[0][1]+32];return c}
  if(pd){const side=pd[0]<0?0:1,reach=(side?g.sideR-120:120-g.sideL)+24,res=[L,R];
    res[side]=[120+pd[0]*reach+Math.sin(t*8)*2*RM,g.handY-26+pd[1]*reach*.8];return res}
  switch(mode){
    case 'up':return [[g.sideL-12,g.top+46],[g.sideR+12,g.top+46]];
    case 'cheeks':return [[74,g.mouthY-6],[166,g.mouthY-6]];
    case 'chin':return [L,[140,g.mouthY+20]];
    case 'talk':return [L,[g.sideR+10,g.handY-32+Math.sin(t*6)*7*RM]];
    case 'wave':return [L,[g.sideR+14+Math.sin(t*14)*9*RM,g.top+44+Math.cos(t*14)*3*RM]];
    case 'hug':return [[106,g.mouthY+28],[134,g.mouthY+28]];
    case 'sleep':return [[L[0],L[1]+5],[R[0],R[1]+5]];
    default:return [L,R]}}
let UID=0;
const meas=typeof document!=='undefined'?document.createElement('canvas').getContext('2d'):null;
const POKES=['Boop!','Hee hee, that tickles!','Hey there!','Again? Okay!','You found my button.'];

class Mascot{
  constructor(svg,cfg,opts={}){
    this.svg=svg;this.bubble=opts.bubble||null;this.onState=opts.onState||(()=>{});this.uid='pm'+(++UID)+'_';
    this.sleepAfter=opts.sleepAfter===0?0:(opts.sleepAfter||15000);
    this.s={};for(const k in BASE)this.s[k]=new Spring(BASE[k]);
    this.s.lookX=new Spring(0,140,18);this.s.lookY=new Spring(0,140,18);
    this.hands=[0,1].map(()=>[new Spring(0,220,18),new Spring(0,220,18)]);
    this.squash=new Spring(1,320,13);this.talk=new Spring(0,700,32);this.sink=new Spring(0,150,17);this.slump=new Spring(0,120,14);this.groove=new Spring(0,90,12);
    this.lean=0;this.leanS=new Spring(0,90,12);this.pointDir=null;
    this.look=[0,0];this.state='idle';this.coverOn=false;this.peekOn=false;this.timer=null;this.focusEl=null;
    this.jumpY=0;this.jumpV=0;this.shake=0;this.parts=[];this.t=0;this.nextBlink=1.5;this.blinkStart=-1;this.sayToken=0;
    this.lastAct=performance.now();this.lastPointer=0;this.nextGlance=0;this.pokes=[];
    this.build(cfg,true);
    const on=(el,ev,fn,o)=>{el.addEventListener(ev,fn,o);(this._ls=this._ls||[]).push([el,ev,fn,o])};
    const act=()=>{this.lastAct=performance.now();if(this.state==='sleeping')this._enter('idle','wake')};
    ['pointerdown','keydown','focusin'].forEach(ev=>on(window,ev,act,{passive:true}));
    if(opts.follow!==false)on(window,'pointermove',e=>{act();this.lastPointer=performance.now();if(!this.focusEl&&!(this.focusLook>performance.now()))this.lookAt(e.clientX,e.clientY)},{passive:true});
    if(opts.poke!==false)on(svg,'pointerdown',e=>this.poke(e));
    this._iv=setInterval(()=>this._idleTick(),250);
    this._last=performance.now();this._raf=requestAnimationFrame(this._frame.bind(this));
  }
  destroy(){clearTimeout(this._hopT);cancelAnimationFrame(this._raf);clearInterval(this._iv);clearTimeout(this.timer);(this._ls||[]).forEach(([el,ev,fn,o])=>el.removeEventListener(ev,fn,o))}
  build(cfg,first){
    this.cfg=sanitize(cfg);const u=this.uid,{markup,geom}=render(this.cfg,u);this.svg.innerHTML=markup;this.g=geom;
    const q=id=>this.svg.querySelector('#'+u+id);
    this.E={body:q('body'),face:q('face'),mouth:q('mouth'),mclip:q('mclipPath'),mline:q('mouthLine'),tongue:q('tongue'),tooth:q('tooth'),
      sweat:q('sweat'),topper:q('topper'),shadow:q('shadow'),dots:q('dots'),zzz:q('zzz'),q:q('q'),fx:q('fx'),
      cheeks:[...this.svg.querySelectorAll('.cheek')],hands:[q('hand0'),q('hand1')],
      eyes:geom.eyes.map((e,i)=>({...e,g:q('eye'+i),pup:q('pup'+i),lidT:q('lidT'+i),lidB:q('lidB'+i),hap:q('hap'+i),heart:q('heart'+i),brow:q('brow'+i)}))};
    this.limbs=(geom.parts||[]).map((p,i)=>({el:q('part'+i),pivot:p.pivot,motion:p.motion,side:Math.abs(p.pivot[0]-120)<10?1:Math.sign(p.pivot[0]-120),
      sp:new Spring(0,120,9),phase:i*1.37,next:1+Math.random()*3}));
    this.svg.setAttribute('aria-label',`${this.cfg.name}, an animated mascot`);
    if(first){const h=handTargets('rest',geom,false,false,0);this.hands.forEach((p,i)=>{p[0].x=p[0].t=h[i][0];p[1].x=p[1].t=h[i][1]})}
    else{this.squash.v-=3.5;this.hop(220)}
  }
  setState(n){clearTimeout(this.timer);this._enter(n)}
  react(n,ms=2300){this.lastAct=performance.now();this._enter(n);clearTimeout(this.timer);this.timer=setTimeout(()=>this._enter('idle'),ms)}
  _enter(n,why){if(!STATES[n])return;const prev=this.state;this.state=n;this.onState(n,why);
    if(n==='success'){this.hop(360);setTimeout(()=>this.hop(250),560);this.burst('confetti')}
    if(n==='error'){this.shake=9;this.squash.v-=3.2}
    if(n==='surprised'){this.hop(200);this.squash.v+=2}
    if(n==='love')this.burst('hearts');
    if(n==='wave')this.hop(120);
    if(n==='dance')this.hop(220);
    if(prev==='sleeping'&&n!=='sleeping')this.hop(170)}
  lookAt(x,y){const r=this.svg.getBoundingClientRect();if(!r.width)return;const cx=r.left+r.width/2,cy=r.top+r.height*.52;
    this.look=[clamp((x-cx)/(r.width*.85),-1,1),clamp((y-cy)/(r.height*.85),-1,1)]}
  cover(on,peek=false){this.coverOn=on;this.peekOn=peek}
  point(x,y){const r=this.svg.getBoundingClientRect();if(!r.width)return;const dx=x-(r.left+r.width/2),dy=y-(r.top+r.height*.62),L=Math.hypot(dx,dy)||1;
    this.pointDir=[dx/L,dy/L];this.lookAt(x,y);this.focusLook=performance.now()+2500}
  unpoint(){this.pointDir=null}
  lookAtCaret(inp){const r=inp.getBoundingClientRect(),cs=getComputedStyle(inp);if(meas)meas.font=cs.font;
    const txt=inp.type==='password'?'•'.repeat(inp.value.length):inp.value,w=meas?meas.measureText(txt).width:txt.length*8;
    this.lookAt(r.left+parseFloat(cs.paddingLeft||0)+Math.min(w,r.width-24),r.top+r.height/2)}
  bump(){const t=performance.now(),gap=t-(this._bk||0);this._bk=t;if(t-(this._bb||0)<380)return;this._bb=t;this.squash.v-=gap>700?1.2:.55}
  hop(v){if(this.jumpY>-1&&this.jumpV>=0&&!this._hopT){if(RM<1){this.jumpV=-v*Math.sqrt(RM);return}
    this.squash.v-=v*.0075;this._hopT=setTimeout(()=>{this._hopT=null;this.jumpV=-v},75)}}
  poke(){const now=performance.now();this.pokes=this.pokes.filter(p=>now-p<4000);this.pokes.push(now);this.squash.v-=4;
    if(this.state==='sleeping')return;
    if(this.pokes.length>=5){this.pokes=[];this.react('confused',2400);this.say("Okay, okay! I'm awake!",{hold:1600});return}
    const n=this.pokes.length;if(n===3){this.react('love',1800);this.say('Aww, thanks!',{hold:1200});return}
    this.react(n===1?'surprised':'giggle',n===1?900:1400);this.say(n===1?'Boop!':POKES[1+Math.floor(Math.random()*(POKES.length-1))],{hold:1200})}
  watch(inp){
    const caret=()=>this.lookAtCaret(inp);
    const secret=inp.type==='password';
    inp.addEventListener('focus',()=>{this.focusEl=inp;if(secret)this.cover(true,inp.type==='text');caret()});
    inp.addEventListener('input',()=>{caret();this.bump()});
    inp.addEventListener('blur',()=>{this.focusEl=null;if(secret)setTimeout(()=>{if(document.activeElement!==inp&&!(document.activeElement&&document.activeElement.dataset&&'pipKeep' in document.activeElement.dataset))this.cover(false)},0)});
    return this}
  say(text,{speed=40,hold=2600}={}){this.lastAct=performance.now();if(!this.bubble)return;
    const tok=++this.sayToken,b=this.bubble;b.textContent='';const shown=document.createElement('span'),rest=document.createElement('span');rest.style.visibility='hidden';rest.textContent=text;b.append(shown,rest);b.classList.add('show');let i=0;
    const tick=()=>{if(tok!==this.sayToken)return;
      if(i>=text.length){this.talk.t=0;setTimeout(()=>{if(tok===this.sayToken)b.classList.remove('show')},hold);return}
      const ch=text[i++];shown.textContent=text.slice(0,i);rest.textContent=text.slice(i);
      this.talk.t=/[aeiouy]/i.test(ch)?.95:/\s/.test(ch)?.05:/[.,!?]/.test(ch)?0:.4;
      setTimeout(tick,/[.,!?]/.test(ch)?speed*4:speed)};tick()}
  burst(kind){if(RM<1)return;const NS='http://www.w3.org/2000/svg';
    if(kind==='hearts'){for(let i=0;i<6;i++){const p=document.createElementNS(NS,'path');p.setAttribute('d',heartD(0,0,6));p.setAttribute('fill','#FF4D6D');
      this.E.fx.appendChild(p);this.parts.push({r:p,x:90+Math.random()*60,y:this.g.top+10,vx:(Math.random()-.5)*40,vy:-60-Math.random()*50,a:0,va:0,life:1.6+i*.1,g:-20})}return}
    const cols=['#FF6B7A','#6E9BFF','#7DDC8A','#FFC23D','#B58CFF',this.cfg.color];
    for(let i=0;i<30;i++){const r=document.createElementNS(NS,'rect');
      r.setAttribute('width',7);r.setAttribute('height',4+Math.random()*5);r.setAttribute('rx',1.5);r.setAttribute('fill',cols[i%cols.length]);
      this.E.fx.appendChild(r);
      this.parts.push({r,x:120,y:this.g.eyeY,vx:(Math.random()-.5)*440,vy:-260-Math.random()*320,a:Math.random()*360,va:(Math.random()-.5)*900,life:1.7,g:900})}}
  _idleTick(){const now=performance.now();
    if(!this._sacT||now>this._sacT){this.sacc=[(Math.random()-.5)*.14,(Math.random()-.5)*.1];this._sacT=now+600+Math.random()*900}
    if(this.state==='idle'&&!this.focusEl&&!this.coverOn&&now-this.lastPointer>3500&&now>this.nextGlance){
      this.look=[(Math.random()-.5)*1.6,(Math.random()-.5)];this.nextGlance=now+1800+Math.random()*2500;
      if(Math.random()<.12)this.hop(110)}
    if(this.sleepAfter&&this.state==='idle'&&!this.focusEl&&!this.coverOn&&!(this.bubble&&this.bubble.classList.contains('show'))&&now-this.lastAct>this.sleepAfter)this._enter('sleeping','auto')}
  _frame(now){
    // Battery: when nothing is happening (idle or asleep, no particles, not hopping or walking) draw every third frame (~20fps), and skip drawing while scrolled out of view
    if(this(this.paused&&!(this._snapUntil>performance.now()))||((this._fi=((this._fi||0)+1)%3)!==0&&(this.state==='idle'||this.state==='sleeping')&&!this.parts.length&&!this.jumpY&&now-(this.lastAct||0)>1200&&now-(this._movingAt||0)>600)){this._raf=requestAnimationFrame(this._frame.bind(this));return}
    const dt=Math.min((now-this._last)/1000,.05);this._last=now;this.t+=dt;const t=this.t,g=this.g,E=this.E;
    const S=STATES[this.state],tg=Object.assign({},BASE,S),sleeping=this.state==='sleeping',cover=this.coverOn&&!sleeping;
    if(cover)Object.assign(tg,{curve:this.peekOn?.75:.35,blush:.95,browY:-3});
    const lk=S.look||this.look,sc=this.sacc&&!sleeping?this.sacc:[0,0];this.s.lookX.t=clamp(lk[0]+sc[0],-1,1);this.s.lookY.t=clamp(lk[1]+sc[1],-1,1);
    for(const k in BASE)this.s[k].t=tg[k];
    const v={};for(const k in this.s)v[k]=this.s[k].step(dt);
    const sq=this.squash.step(dt),talk=clamp(this.talk.step(dt),0,1);this.leanS.t=this.lean;const lean=this.leanS.step(dt);
    const ht=handTargets(S.hands,g,cover,this.peekOn,t,this.pointDir);
    const hp=this.hands.map((p,i)=>{p[0].t=ht[i][0];p[1].t=ht[i][1];return [p[0].step(dt),p[1].step(dt)]});
    if(t>this.nextBlink){this.blinkStart=t;this.nextBlink=t+2+Math.random()*3.5+(Math.random()<.2?-1.7:0)}
    let blink=0;if(this.blinkStart>=0){const p=(t-this.blinkStart)/.15;blink=p<1?(p<.5?p*2:(1-p)*2):0}
    if(this.jumpY<0||this.jumpV<0){this.jumpV+=1500*dt;this.jumpY+=this.jumpV*dt;
      if(this.jumpY>=0){this.jumpY=0;if(this.jumpV>120)this.squash.v-=this.jumpV*.011;this.jumpV=0}}
    this.shake*=Math.pow(.02,dt);const sx0=this.shake*Math.sin(t*55)*RM;
    const giggle=this.state==='giggle'?Math.sin(t*22)*3*RM:0;
    const breathe=(sleeping?Math.sin(t*1.2)*.035:Math.sin(t*2.3)*.017)*RM;
    const air=this.jumpY<0?Math.min(Math.abs(this.jumpV)/2600,.12):0;
    const sy=sq+breathe+air,sxs=1+(1-sy)*.9,fl=this.cfg.feet==='none'?Math.sin(t*2.1)*5*RM-6:0,jy=this.jumpY+fl;
    this.sink.t=this.state==='peek'?1:0;this.slump.t=this.state==='sad'?1:0;this.groove.t=this.state==='dance'?1:0;
    const sink=this.sink.step(dt),slump=this.slump.step(dt),grv=this.groove.step(dt),beat=t*8.4,dbx=Math.sin(t*4.2)*9*grv*RM,drot=Math.sin(beat)*7*grv*RM,dby=-Math.abs(Math.sin(beat))*9*grv*RM,sinkY=sink*(206-g.top)*.62+slump*3;
    E.body.setAttribute('transform',`translate(${120+sx0+dbx} ${206+jy+dby+sinkY}) rotate(${v.tilt+giggle+lean+drot}) scale(${sxs*(1+.035*slump)} ${sy*(1-.06*slump)}) translate(-120 -206)`);
    const lift=Math.min(Math.max(-jy,0)/260,1);
    E.shadow.setAttribute('transform',`translate(120 214) scale(${(1-lift*.45)*sxs} 1) translate(-120 -214)`);E.shadow.setAttribute('opacity',(1-lift*.6)*(1-clamp(sink,0,1)*.9));
    E.face.setAttribute('transform',`translate(${v.lookX*6} ${v.lookY*4+clamp(this.jumpV*.006,-4,4)})`);
    const en=ENERGY[this.state]||1,dr=DROOP[this.state]||0,perk=this.state==='surprised'?1:0;
    for(const p of this.limbs||[]){if(!p.el)continue;let a=0;
      if(p.motion==='wag')a=Math.sin(t*(3+5*en)+p.phase)*(4+9*en);
      else if(p.motion==='flap')a=p.side*Math.sin(t*(2+7*en)+p.phase)*(4+12*en);
      else if(p.motion==='sway')a=Math.sin(t*(1.2+.8*en)+p.phase)*(3+4*en);
      else if(p.motion==='twitch'&&t>p.next){p.sp.v+=-p.side*(60+40*en);p.next=t+1.5+Math.random()*4/en}
      if(p.motion!=='none'){a=a*RM+p.side*dr*16-p.side*perk*8;p.sp.t=a;p.sp.v+=clamp(this.jumpV*.05,-40,40)*(p.motion==='bob'||p.motion==='sway'?1:.5)}
      else p.sp.t=0;
      p.el.setAttribute('transform',`rotate(${p.sp.step(dt)} ${p.pivot[0]} ${p.pivot[1]})`)}
    const close=clamp(1-v.open*(1-blink),0,1),lo=clamp(v.love,0,1),eo=clamp(Math.min(1-v.happy,1-lo),0,1),pulse=1+Math.sin(t*9)*.09*lo;
    for(const e of E.eyes){
      e.lidT.setAttribute('transform',`translate(0 ${close*(2*e.ry+5)})`);
      e.lidB.setAttribute('transform',`translate(0 ${-clamp(v.squint,0,1)*e.ry*.9})`);
      e.pup.setAttribute('transform',`translate(${v.lookX*e.rx*.42} ${v.lookY*e.ry*.36}) translate(${e.cx} ${e.cy}) scale(${v.pupil}) translate(${-e.cx} ${-e.cy})`);
      e.g.setAttribute('opacity',eo);e.hap.setAttribute('opacity',clamp(v.happy,0,1)*(1-lo));
      e.heart.setAttribute('opacity',lo);e.heart.setAttribute('transform',`translate(${e.cx} ${e.cy}) scale(${pulse}) translate(${-e.cx} ${-e.cy})`)}
    const by=v.browY+(1-Math.min(v.open,1))*3,one=E.eyes.length===1;
    E.eyes.forEach((e,i)=>{const s=i?1:-1,y=e.cy-e.ry-10+by+(one?0:s*v.skew*5)-(one?v.skew*4:0),w=e.rx+5;
      if(one){e.brow.setAttribute('d',`M${e.cx-w} ${y+v.browTilt*.3+v.skew*6} Q${e.cx} ${y-5-v.browTilt} ${e.cx+w} ${y+v.browTilt*.3-v.skew*4}`);return}
      const inner=e.cx-s*w*.85,outer=e.cx+s*w;
      e.brow.setAttribute('d',`M${outer} ${y+v.browTilt*.25} Q${e.cx} ${y-7-v.browTilt*.2} ${inner} ${y-v.browTilt*.7}`)});
    const mo=Math.max(v.mouthOpen,talk*.75),cx=120,cy=g.mouthY,w=17*v.mouthW+6,c=v.curve*12,o=mo*22,sk=v.skew*4;
    const md=`M${cx-w} ${cy-c*.3+sk} Q${cx} ${cy+c} ${cx+w} ${cy-c*.3-sk} Q${cx} ${cy+c+o+2} ${cx-w} ${cy-c*.3+sk} Z`;
    E.mouth.setAttribute('d',md);E.mclip.setAttribute('d',md);E.mline.setAttribute('d',md);
    if(E.tongue)E.tongue.setAttribute('cy',cy+c*.6+o*.75);
    if(E.tooth){E.tooth.setAttribute('y',cy+c*.35-1);E.tooth.setAttribute('opacity',clamp(o/4,0,1))}
    const bl=clamp(v.blush,0,1)*.75;E.cheeks.forEach(k=>k.setAttribute('opacity',bl));
    const sw=clamp(v.sweat,0,1);E.sweat.setAttribute('opacity',sw);
    E.sweat.setAttribute('transform',`translate(${g.sideR-20} ${g.eyeY-30+(1-sw)*-8+((t*8)%6)*sw})`);
    E.topper.setAttribute('transform',`rotate(${Math.sin(t*1.7)*3.5*RM+v.tilt*.6+v.droop*(this.cfg.topper==='sprout'?30:10)} 120 ${g.top+8})`);
    const qa=clamp(v.q,0,1);E.q.setAttribute('opacity',qa);E.q.setAttribute('transform',`translate(0 ${Math.sin(t*3)*3*RM+jy}) rotate(${12+Math.sin(t*2)*6} ${g.sideR+6} ${g.top-6})`);
    const hb=jy*.92-breathe*60;
    E.hands.forEach((h,i)=>h.setAttribute('transform',`translate(${hp[i][0]+sx0+dbx} ${hp[i][1]+hb+dby+sinkY}) rotate(${i?20:-20})`));
    const d=clamp(v.dots,0,1);E.dots.setAttribute('opacity',d);
    [...E.dots.children].forEach((c2,i)=>c2.setAttribute('transform',`translate(0 ${Math.sin(t*7-i*.9)*4*RM})`));
    const z=clamp(v.zzz,0,1);
    [...E.zzz.children].forEach((tx,i)=>{const p=(t*.45+i/3)%1;tx.setAttribute('x',156+p*34);tx.setAttribute('y',g.top+10-p*46);
      tx.setAttribute('font-size',12+p*12);tx.setAttribute('opacity',z*Math.sin(p*Math.PI))});
    this.parts=this.parts.filter(p=>{p.life-=dt;p.vy+=p.g*dt;p.vx*=Math.pow(.4,dt);p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.va*dt;
      p.r.setAttribute('transform',`translate(${p.x+(p.g<0?Math.sin(t*4+p.life*3)*6:0)} ${p.y}) rotate(${p.a})`);p.r.setAttribute('opacity',clamp(p.life*1.5,0,1));
      if(p.life<=0){p.r.remove();return false}return true});
    this._raf=requestAnimationFrame(this._frame.bind(this));
  }
}
return {Mascot,sanitize,cleanSvg,palette,hsl,hexToHsl,OPT,STATES:Object.keys(STATES).filter(s=>s!=='giggle'),RM};
})();
/*! Pip painted-mascot engine: turns a painted character (or expression sheet) into a living rig. */
function PipPaintedEngine(){
"use strict";
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),pick=a=>a[Math.floor(Math.random()*a.length)];
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches?0.3:1;

/* ---------- image utilities ---------- */
const loadImg=src=>new Promise((res,rej)=>{const i=new Image();if(!/^data:|^blob:/.test(src))i.crossOrigin='anonymous';i.onload=()=>res(i);i.onerror=()=>rej(new Error('Image failed to load'));i.src=src});
function canvasOf(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
// Remove the flat background by flood-filling from the edges, with a soft edge.
function keyOut(img){
  const W=img.naturalWidth||img.width,H=img.naturalHeight||img.height,c=canvasOf(W,H),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);
  const id=x.getImageData(0,0,W,H),d=id.data;
  // some paintings come back already cut out (transparent background). Keying those again reads the invisible
  // leftover pixels as solid colour (the scribbly outline) and eats greens, so use their own transparency instead.
  const cornerA=[[0,0],[W-1,0],[0,H-1],[W-1,H-1]].reduce((s,[cx,cy])=>s+d[(cy*W+cx)*4+3],0)/4,pre=cornerA<16;
  const samp=(sx,sy)=>{let r=0,g=0,b=0,n=0;for(let y=sy;y<sy+10;y++)for(let xx=sx;xx<sx+10;xx++){const i=(y*W+xx)*4;r+=d[i];g+=d[i+1];b+=d[i+2];n++}return [r/n,g/n,b/n]};
  const cs=[samp(2,2),samp(W-12,2),samp(2,H-12),samp(W-12,H-12)];
  const key=[0,1,2].map(k=>cs.map(c=>c[k]).sort((a,b)=>a-b).slice(1,3).reduce((a,b)=>a+b)/2);
  const dist=i=>Math.hypot(d[i]-key[0],d[i+1]-key[1],d[i+2]-key[2]);
  const T1=58,T2=120,bg=new Uint8Array(W*H),q=new Int32Array(W*H);let qh=0,qt=0;
  const keyMag=key[0]>key[1]&&key[2]>key[1];
  // the fill also crosses glow and soft halos tinted with the background colour, so a faint ring around the character goes too
  const tinted=i=>keyMag?Math.min(d[i],d[i+2])-d[i+1]>65:d[i+1]-Math.max(d[i],d[i+2])>65;
  const push=p=>{if(pre)return;if(!bg[p]&&(dist(p*4)<T1||tinted(p*4))){bg[p]=1;q[qt++]=p}};
  for(let i=0;i<W;i++){push(i);push((H-1)*W+i)}for(let j=0;j<H;j++){push(j*W);push(j*W+W-1)}
  while(qh<qt){const p=q[qh++],px=p%W,py=(p/W)|0;if(px>0)push(p-1);if(px<W-1)push(p+1);if(py>0)push(p-W);if(py<H-1)push(p+W)}
  // background showing through gaps the fill can't reach (curly fur, between arms): clearly key-coloured pockets go too
  if(pre)for(let p=0;p<W*H;p++){if(d[p*4+3]<40)bg[p]=1}
  else for(let p=0;p<W*H;p++){if(bg[p])continue;const i=p*4,r=d[i],g=d[i+1],b=d[i+2];
    // also background that's darker because it sits in the character's shadow (same hue, lower brightness)
    if(dist(i)<T1*.9||(keyMag?(Math.min(r,b)-g>90&&Math.abs(r-b)<60):(g-Math.max(r,b)>90&&Math.abs(r-b)<60)))bg[p]=1}
  // drop specks and stray bits that aren't part of a character (every sizeable piece stays, so all twelve poses do)
  {const lab=new Int32Array(W*H),sizes=[0];let n=0,big=0;
    for(let s0=0;s0<W*H;s0++){if(bg[s0]||lab[s0])continue;n++;let h=0,t=0,sz=0;q[t++]=s0;lab[s0]=n;
      while(h<t){const p=q[h++];sz++;const px=p%W;
        if(px>0&&!bg[p-1]&&!lab[p-1]){lab[p-1]=n;q[t++]=p-1}
        if(px<W-1&&!bg[p+1]&&!lab[p+1]){lab[p+1]=n;q[t++]=p+1}
        if(p>=W&&!bg[p-W]&&!lab[p-W]){lab[p-W]=n;q[t++]=p-W}
        if(p+W<W*H&&!bg[p+W]&&!lab[p+W]){lab[p+W]=n;q[t++]=p+W}}
      sizes.push(sz);if(sz>big)big=sz}
    for(let p=0;p<W*H;p++)if(lab[p]&&sizes[lab[p]]<big*.015)bg[p]=1}
  let minX=W,minY=H,maxX=0,maxY=0;
  for(let p=0;p<W*H;p++){const i=p*4;
    if(bg[p]){d[i+3]=0;continue}
    const px=p%W,py=(p/W)|0;
    const nearBg=(px>0&&bg[p-1])||(px<W-1&&bg[p+1])||(py>0&&bg[p-W])||(py<H-1&&bg[p+W]);
    if(pre){d[i+3]=Math.round(255*clamp((d[i+3]-40)/(235-40),0,1))}
    else if(nearBg){const a=clamp((dist(i)-T1)/(T2-T1),0,1);d[i+3]=Math.round(255*Math.max(a,.15));
      // pull the background tint out of the soft edge
      for(let k=0;k<3;k++)d[i+k]=clamp(Math.round((d[i+k]-key[k]*(1-a))/Math.max(a,.35)),0,255)}
    if(px<minX)minX=px;if(px>maxX)maxX=px;if(py<minY)minY=py;if(py>maxY)maxY=py}
  // remove key-colour spill (pink/green fringe) in a band around the edge
  const band=new Uint8Array(W*H);let fr=[];for(let p=0;p<W*H;p++)if(bg[p])fr.push(p);
  for(let layer=1;layer<=6;layer++){const nx=[];for(const p of fr){const px=p%W;for(const q of [px>0?p-1:-1,px<W-1?p+1:-1,p-W,p+W]){if(q<0||q>=W*H||bg[q]||band[q])continue;band[q]=layer;nx.push(q)}}fr=nx}
  const magenta=key[0]>key[1]&&key[2]>key[1];
  if(!pre)for(let p=0;p<W*H;p++){if(!band[p])continue;const i=p*4,r=d[i],g=d[i+1],b=d[i+2],k=1-(band[p]-1)*.13;
    if(magenta){const m=Math.min(r,b);if(m>g){d[i]=r-(m-g)*k;d[i+2]=b-(m-g)*k}}
    else{const m=Math.max(r,b);if(g>m)d[i+1]=g-(g-m)*k}}
  // the painter sometimes tints light areas with the background colour (pinkish white fur): pull that tint out of light, mostly neutral pixels only
  if(!pre)for(let p=0;p<W*H;p++){if(bg[p])continue;const i=p*4,r=d[i],g=d[i+1],b=d[i+2];
    if(magenta){const m=Math.min(r,b),e=m-g;if(m>150&&e>0&&e<75)d[i+1]=g+e*(e<55?1:(75-e)/20)}
    else{const m=Math.max(r,b),e=g-m;if(m>150&&e>0&&e<75)d[i+1]=g-e*(e<55?1:(75-e)/20)}}
  x.putImageData(id,0,0);
  return {canvas:c,bbox:{x:minX,y:minY,w:Math.max(1,maxX-minX),h:Math.max(1,maxY-minY)},key}}
function b64ToDataUrl(b64,mime){return `data:${mime||'image/webp'};base64,${b64}`}
function canvasB64(c,type){return c.toDataURL(type||'image/png').split(',')[1]}

/* Find the small shift that lines a repainted frame up with the original, using the body (not the face). */
function alignFrames(base,frame,face){const S=256,f=S/base.canvas.width,gray=c=>{const t=canvasOf(S,S),x=t.getContext('2d',{willReadFrequently:true});x.fillStyle='#808080';x.fillRect(0,0,S,S);x.drawImage(c,0,0,S,S);
    const d=x.getImageData(0,0,S,S).data,g=new Float32Array(S*S);for(let i=0;i<S*S;i++)g[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;return g};
  const A=gray(base.canvas),B=gray(frame.canvas),bb=base.bbox,ex={x:(face.x-face.w*.4)*f,y:(face.y-face.h*.5)*f,x2:(face.x+face.w*1.4)*f,y2:(face.y+face.h*1.5)*f};
  const pts=[];for(let y=Math.max(4,bb.y*f);y<Math.min(S-4,(bb.y+bb.h)*f);y+=2)for(let x=Math.max(4,bb.x*f);x<Math.min(S-4,(bb.x+bb.w)*f);x+=2){if(x>ex.x&&x<ex.x2&&y>ex.y&&y<ex.y2)continue;pts.push(y*S+x)}
  // coarse-to-fine: sparse points on a 3px grid of offsets, then every point around the best one
  const P=Int32Array.from(pts),N=S*S,sparse=P.filter((_,i)=>i%5===0);
  const err=(set,dx,dy,cap)=>{let e=0;const o=dy*S+dx;for(let i=0;i<set.length;i++){const p=set[i],q=p+o;e+=Math.abs(A[p]-(q>=0&&q<N?B[q]:128));if(e>cap)return e}return e};
  let best={e:1e18,dx:0,dy:0};const R=12;
  for(let dy=-R;dy<=R;dy+=3)for(let dx=-R;dx<=R;dx+=3){const e=err(sparse,dx,dy,best.e);if(e<best.e)best={e,dx,dy}}
  const c0=best;best={e:1e18,dx:0,dy:0};
  for(let dy=c0.dy-2;dy<=c0.dy+2;dy++)for(let dx=c0.dx-2;dx<=c0.dx+2;dx++){const e=err(P,dx,dy,best.e);if(e<best.e)best={e,dx,dy}}
  return {dx:best.dx/f,dy:best.dy/f}}

/* ---------- live-drawn face for "simple face" mode ---------- */
const mix=(a,b,k)=>a.map((x,i)=>Math.round(x+(b[i]-x)*k)),rgb=a=>`rgb(${a[0]},${a[1]},${a[2]})`,rgba=(a,o)=>`rgba(${a[0]},${a[1]},${a[2]},${o})`;
function hexRgb(h){h=(h||'#4a2e1c').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return isNaN(n)?[74,46,28]:[n>>16&255,n>>8&255,n&255]}
function sampleSkin(canvas,box){const x=canvas.getContext('2d',{willReadFrequently:true});const cx=box.x+box.w/2,cy=box.y+box.h*.45,r=Math.max(4,box.w*.08);
  const d=x.getImageData(Math.round(cx-r),Math.round(cy-r),Math.round(2*r),Math.round(2*r)).data;let s=[0,0,0],n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>200){s[0]+=d[i];s[1]+=d[i+1];s[2]+=d[i+2];n++}
  return n?s.map(v=>Math.round(v/n)):[230,190,160]}
function drawSimpleFace(ctx,F,v,blink,t){
  const k=n=>v['f_'+n],skin=F.skin,dark=mix(skin,[30,18,22],.62),lash=mix(skin,[20,12,16],.82),brow=F.brow||mix(skin,[40,24,18],.72),iris=hexRgb(F.eyeColor);
  const open=clamp(k('open')*(1-blink)*(1-.5*k('squint')),0,1.3),happy=clamp(k('happy'),0,1),love=clamp(k('love'),0,1);
  const lx=clamp(v.lookX,-1,1),ly=clamp(v.lookY,-1,1);
  // cheeks
  const bl=clamp(k('blush'),0,1)*.55;
  F.eyes.forEach((e,i)=>{const cx=e.x+e.w/2+(i?1:-1)*e.w*.25,cy=e.y+e.h*1.25,r=e.w*.55;const g=ctx.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,`rgba(255,110,130,${bl})`);g.addColorStop(1,'rgba(255,110,130,0)');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(cx,cy,r,r*.62,0,0,Math.PI*2);ctx.fill()});
  F.eyes.forEach((e,i)=>{const cx=e.x+e.w/2,cy=e.y+e.h/2,rx=e.w/2*.92,ry=e.h/2*.95,s=i?1:-1,lw=Math.max(1.5,rx*.13);
    // brows
    const by=cy-ry*1.42+k('browY')*ry,bt=k('browTilt'),bw=rx*1.05;ctx.strokeStyle=rgb(brow);ctx.lineCap='round';ctx.lineWidth=Math.max(2,rx*.26);
    ctx.beginPath();ctx.moveTo(cx-s*bw,by+bt*ry*.012);ctx.quadraticCurveTo(cx,by-ry*.32-bt*ry*.006,cx+s*bw*.85,by-bt*ry*.03);ctx.stroke();
    if(happy>.5||open<.08){ctx.strokeStyle=rgb(lash);ctx.lineWidth=lw*1.5;ctx.beginPath();
      if(happy>.5)ctx.ellipse(cx,cy+ry*.35,rx*.85,ry*.6,0,Math.PI*1.12,Math.PI*1.88);else ctx.ellipse(cx,cy,rx*.9,ry*.35,0,Math.PI*.12,Math.PI*.88);ctx.stroke();return}
    ctx.save();ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.clip();
    const sg=ctx.createRadialGradient(cx-rx*.2,cy-ry*.3,rx*.1,cx,cy,rx*1.1);sg.addColorStop(0,'#ffffff');sg.addColorStop(.75,'#f3eef3');sg.addColorStop(1,'#cfc4d0');ctx.fillStyle=sg;ctx.fillRect(cx-rx,cy-ry,2*rx,2*ry);
    const ix=cx+lx*rx*.32,iy=cy+ly*ry*.26,ir=Math.min(rx,ry)*.66;
    if(love>.5){ctx.fillStyle='#ff4d6d';const hr=ir*.95;ctx.beginPath();ctx.moveTo(ix,iy+hr*.9);ctx.bezierCurveTo(ix-hr*1.5,iy,ix-hr*1.1,iy-hr*1.15,ix,iy-hr*.4);ctx.bezierCurveTo(ix+hr*1.1,iy-hr*1.15,ix+hr*1.5,iy,ix,iy+hr*.9);ctx.fill()}
    else{const ig=ctx.createRadialGradient(ix,iy-ir*.2,ir*.1,ix,iy,ir);ig.addColorStop(0,rgb(mix(iris,[255,255,255],.35)));ig.addColorStop(.7,rgb(iris));ig.addColorStop(1,rgb(mix(iris,[0,0,0],.5)));
      ctx.fillStyle=ig;ctx.beginPath();ctx.arc(ix,iy,ir,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#120c10';ctx.beginPath();ctx.arc(ix,iy,ir*.52*k('pupil'),0,Math.PI*2);ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.95)';ctx.beginPath();ctx.arc(ix+ir*.35,iy-ir*.38,ir*.26,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.7)';ctx.beginPath();ctx.arc(ix-ir*.32,iy+ir*.36,ir*.12,0,Math.PI*2);ctx.fill()}
    // eyelids in the character's own skin colour, with a soft shadow
    const top=cy-ry+2*ry*clamp(1-open,0,1)*.98;ctx.fillStyle=rgb(skin);ctx.fillRect(cx-rx-2,cy-ry-2,2*rx+4,top-(cy-ry)+2);
    const sh=ctx.createLinearGradient(0,top,0,top+ry*.4);sh.addColorStop(0,'rgba(40,20,30,.32)');sh.addColorStop(1,'rgba(40,20,30,0)');ctx.fillStyle=sh;ctx.fillRect(cx-rx,top,2*rx,ry*.4);
    const bot=cy+ry-2*ry*clamp(k('squint'),0,1)*.45;ctx.fillStyle=rgb(skin);ctx.fillRect(cx-rx-2,bot,2*rx+4,ry*2);
    ctx.restore();
    ctx.strokeStyle=rgb(lash);ctx.lineWidth=lw;ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.stroke();
    if(open>.08){ctx.lineWidth=lw*1.6;ctx.beginPath();ctx.moveTo(cx-rx*.98,top+ (top>cy-ry+1?0:ry*.15));ctx.quadraticCurveTo(cx,top-ry*.08,cx+rx*.98,top+(top>cy-ry+1?0:ry*.15));if(top>cy-ry+1)ctx.stroke();
      ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,Math.PI*1.08,Math.PI*1.92);ctx.stroke()}});
  // mouth
  const m=F.mouth,mx=m.x+m.w/2,my=m.y+m.h/2,mo=Math.max(k('mouthOpen'),v.talk*.8),w=m.w/2*(.55+.45*k('mouthW')),c=k('curve')*m.h*.55,o=mo*m.h*1.25;
  const path=()=>{ctx.beginPath();ctx.moveTo(mx-w,my-c*.3);ctx.quadraticCurveTo(mx,my+c,mx+w,my-c*.3);ctx.quadraticCurveTo(mx,my+c+o+1,mx-w,my-c*.3);ctx.closePath()};
  path();ctx.fillStyle='#4a1622';ctx.fill();
  if(o>2){ctx.save();path();ctx.clip();ctx.fillStyle='#ff7a93';ctx.beginPath();ctx.ellipse(mx,my+c*.55+o*.8,w*.55,o*.45,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.92)';ctx.fillRect(mx-w*.5,my+c*.3-1,w,Math.min(o*.22,m.h*.18));ctx.restore()}
  ctx.strokeStyle=rgb(dark);ctx.lineWidth=Math.max(2,m.w*.045);ctx.lineJoin='round';ctx.lineCap='round';path();ctx.stroke()}

/* ---------- the painted rig ---------- */
class Spring{constructor(x,k=170,d=20){this.x=x;this.v=0;this.t=x;this.k=k;this.d=d}step(dt){for(;dt>1e-6;){const h=Math.min(dt,1/120);dt-=h;const a=this.k*(this.t-this.x)-this.d*this.v;this.v+=a*h;this.x+=this.v*h}return this.x}}
const EXPRS=['happy','worried','surprised','talk','blink'];
// parameters for the live-drawn ("simple") face
const FBASE={open:.98,squint:0,happy:0,love:0,pupil:1,browTilt:0,browY:0,curve:.5,mouthOpen:0,mouthW:1,blush:.45};
const FSTATES={idle:{},thinking:{curve:.08,mouthW:.6,browY:-.25},success:{happy:1,curve:1,mouthOpen:.7,blush:1,browY:-.2},
  error:{browTilt:14,curve:-.75,mouthOpen:.15,mouthW:.8,squint:.2,blush:.1,browY:.1},surprised:{open:1.25,pupil:.62,browY:-.45,curve:0,mouthW:.35,mouthOpen:.95},
  sleeping:{open:.03,curve:.2,mouthOpen:.15,mouthW:.5},love:{love:1,curve:.95,mouthOpen:.25,blush:1},wave:{curve:.85,mouthOpen:.35,blush:.7},
  confused:{browTilt:-8,curve:-.15,mouthW:.6},giggle:{happy:1,curve:1,mouthOpen:.45,blush:1}};
const STATES={idle:{},thinking:{look:[.5,-.85],tilt:-3},success:{happy:1},error:{worried:1},surprised:{surprised:1},talking:{},
  sleeping:{blink:1,tilt:4,zzz:1},love:{happy:1},wave:{happy:.7},confused:{confused:1,tilt:7,q:1},giggle:{happy:1},
  dance:{happy:1},sad:{worried:1,tilt:-2,look:[0,.75]},peek:{look:[0,-.7]},ok:{happy:.6}};
class PaintRig{
  constructor(canvas,{bubble,onState,fit,sleepAfter,pad,padTop}={}){
    this.fit=fit||0;this.pad=pad||0;this.padTop=padTop||0;this.sleepAfter=sleepAfter===undefined?20000:sleepAfter;this.cfg={name:'',greeting:'Hi there!'};this._ls=[];this.focusLook=0;
    this.cv=canvas;this.ctx=canvas.getContext('2d');this.bubble=bubble;this.onState=onState||(()=>{});
    this.base=null;this.patches={};this.face=null;
    this.s={happy:new Spring(0,520,44),worried:new Spring(0,520,44),surprised:new Spring(0,560,46),confused:new Spring(0,520,44),talk:new Spring(0,700,32),blinkHold:new Spring(0,200,22),
      lookX:new Spring(0,120,16),lookY:new Spring(0,120,16),tilt:new Spring(0,90,12),lean:new Spring(0,90,12),zzz:new Spring(0),q:new Spring(0)};
    for(const [k,v0] of Object.entries(FBASE))this.s['f_'+k]=new Spring(v0,170,20);
    this.squash=new Spring(1,320,13);this.sink=new Spring(0,150,17);this.slump=new Spring(0,120,14);this.groove=new Spring(0,90,12);this.state='idle';this.look=[0,0];this.timer=null;this.cover=false;
    this.bendX=new Spring(0,70,6.5);this.sideT=new Spring(0,90,11);this.sill=0;this.jig=new Spring(0,210,9);this.stretch=new Spring(0,38,7.5);this.grow=new Spring(1,46,7);this.fx=[];this.fadeV=1;this.props=[];this.sway=new Spring(0,60,8);this.walkDir=0;this.walkT=0;this.nextIdle=performance.now()+7000;this.yawnUntil=0;this.yawned=false;this.idleLook=0;this.idleTilt=0;
    this.jumpY=0;this.jumpV=0;this.shake=0;this.t=0;this.nextBlink=1.2;this.blinkStart=-1;this.parts=[];this.pokes=[];this.lastAct=performance.now();this.lastPointer=0;this.nextGlance=0;
    const on=(t,ev,fn,o)=>{t.addEventListener(ev,fn,o);this._ls.push([t,ev,fn,o])};
    this._resize();on(window,'resize',()=>this._resize());
    if(typeof ResizeObserver!=='undefined'){this._ro=new ResizeObserver(()=>this._resize());this._ro.observe(canvas)}
    on(window,'pointermove',e=>{this._act();this.lastPointer=performance.now();if(!this.focusEl&&!(this.focusLook>performance.now()))this.lookAt(e.clientX,e.clientY)},{passive:true});
    ['pointerdown','keydown'].forEach(ev=>on(window,ev,()=>this._act(),{passive:true}));
    on(arguments[1]&&arguments[1].hit||canvas,'pointerdown',()=>this.poke());
    this._iv=setInterval(()=>this._tick(),250);
    this._last=performance.now();this._raf=requestAnimationFrame(this._frame.bind(this));
  }
  _resize(){const r=this.cv.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2.5);this.cv.width=Math.round(r.width*dpr);this.cv.height=Math.round(r.height*dpr);this.dpr=dpr;
    // view: draw as if on a bigger virtual canvas (W css px wide) shifted by ox,oy, so a close-up stays sharp without a huge canvas
    const V=this.view;if(V){this.W=V.W;this.H=V.W*1.624/1.8}else{this.W=r.width;this.H=r.height}}
  destroy(){this._dead=true;cancelAnimationFrame(this._raf);clearInterval(this._iv);clearTimeout(this.timer);clearTimeout(this._hopT);if(this._ro)this._ro.disconnect();this._ls.forEach(([t,ev,fn,o])=>t.removeEventListener(ev,fn,o))}
  get lean(){return this.s.lean.t}set lean(v){this.s.lean.t=v}
  /* Typing: a small hop at most ~2.5 times a second, softer while typing fast, so quick typing doesn't look jittery */
  bump(){const t=performance.now(),gap=t-(this._bk||0);this._bk=t;if(t-(this._bb||0)<380)return;this._bb=t;this.squash.v-=gap>700?1.2:.55}
  // walking with weight: a little crouch to start, a bobbing, rocking gait, and a wobble when it stops
  walkStart(dir){this.walkDir=dir||1e-4;this.walkT=0;this.step=null;this.squash.v-=1.4*RM;this._act()}
  walkStop(){if(!this.walkDir)return;this.walkDir=0;this.step=null;this.squash.v-=1.5*RM;this.emote('dust',5)}
  // hop-walk: the page moves the mascot in little hops and tells us where we are in each one
  stepPhase(i,p){if(this.step&&i!==this.step.i){this.squash.v-=.6*RM;this.jig.v+=1.2*RM;if(i%2===0)this.emote('dust',2)}this.step={i,p}}
  // small things it does on its own when nobody's interacting, so it never looks like a loop
  _idleAction(now){const a=pick(['look','look','stretch','bounce','sway']);
    if(a==='look'){const s=Math.random()<.5?-1:1;this.look=[.95*s,.05];this.idleTilt=5*s;this.idleLook=now+2600;setTimeout(()=>{if(this.state==='idle'){this.look=[-.95*s,.05];this.idleTilt=-5*s}},900);setTimeout(()=>{this.idleTilt=0;if(this.state==='idle')this.look=[0,0]},1900)}
    if(a==='stretch'){this.stretch.t=1;setTimeout(()=>{this.stretch.t=0;this.squash.v-=.8},850)}
    if(a==='bounce'){this.hop(120);setTimeout(()=>this.hop(150),330)}
    if(a==='sway'){const s=Math.random()<.5?-1:1;this.sway.t=.05*s;setTimeout(()=>{this.sway.t=-.05*s},420);setTimeout(()=>{this.sway.t=0},840)}}
  _yawn(){this.yawned=true;this.yawnUntil=performance.now()+1700;this.stretch.t=1;setTimeout(()=>{this.stretch.t=0},1100)}
  point(x,y){const r=this.cv.getBoundingClientRect(),side=x<r.left+r.width/2?'L':'R';this.lookAt(x,y);this.focusLook=performance.now()+2600;
    const PRp=this.poseRoles&&this.poseRoles.point&&this.poses&&this.poses[this.poseRoles.point];   // a custom pose picked to stand in for pointing
    // a target well below the mascot gets the point-down pose, if it has one
    const dyP=y-(r.top+r.height*.55),dxP=x-(r.left+r.width/2),PRd=this.poseRoles&&this.poseRoles.pointdown&&this.poses&&this.poses[this.poseRoles.pointdown];this.pointDown=!!PRd&&dyP>Math.abs(dxP)*1.1&&dyP>40;
    if(this.pointDown||PRp||(this.full&&this.full['point'+side])){this.pointSide=side;this.pointUntil=performance.now()+3400;this.squash.v-=1.6;this.s.lean.t=0}
    else{this.s.lean.t=(side==='L'?-1:1)*6;clearTimeout(this._pt);this._pt=setTimeout(()=>{this.s.lean.t=0},1400)}}
  unpoint(){this.s.lean.t=0;this.pointSide=null}
  lookAtCaret(inp){const r=inp.getBoundingClientRect(),cs=getComputedStyle(inp);const m=PaintRig._m||(PaintRig._m=document.createElement('canvas').getContext('2d'));m.font=cs.font;
    const txt=inp.type==='password'?'•'.repeat(inp.value.length):inp.value;this.lookAt(r.left+parseFloat(cs.paddingLeft||0)+Math.min(m.measureText(txt).width,r.width-24),r.top+r.height/2)}
  _act(){this.lastAct=performance.now();this.yawned=false;if(this.state==='sleeping')this.setState('idle'),this.hop(160)}
  setBase(k){this.base=k;this.patches={};this.full={};this.hop(220)}
  addFull(name,k){if(!this.base)return;const off=this.face?alignFrames(this.base,k,this.face.box):{dx:0,dy:0};this.full[name]={canvas:k.canvas,off}}
  // face: {box, eyes:[box], mouth:box} in 1024px image coordinates
  setFace(f){this.face=f.box?f:{box:f};const F=this.face,B=F.box;
    if(F.eyes&&F.eyes.length){const xs=F.eyes.map(e=>e.x),ys=F.eyes.map(e=>e.y),x2=F.eyes.map(e=>e.x+e.w),y2=F.eyes.map(e=>e.y+e.h);
      const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...x2)-x,h=Math.max(...y2)-y,eh=Math.max(h,B.h*.12);
      F.eyeR={x:x-Math.max(w*.18,eh*.6),y:y-eh*1.05,w:w+2*Math.max(w*.18,eh*.6),h:eh*2.3}}
    if(F.mouth&&F.mouth.w>0){const m=F.mouth;F.mouthR={x:m.x-m.w*.45,y:m.y-m.h*.55,w:m.w*1.9,h:m.h*2.1}}
    if(!F.eyeR||!F.mouthR){F.eyeR=null;F.mouthR=null}
    this.pos={};if(this.base){this.patches.neutral=this._patches(this.base.canvas,'neutral',{dx:0,dy:0})}}
  setSimple(info){this.simple=info;this.face=null;this.patches={}}
  regionsFor(name){const F=this.face;if(!F.eyeR)return [F.box];if(name==='blink')return [F.eyeR];if(name==='talk'||name==='talkE')return [F.mouthR];if(name==='neutral')return [F.eyeR,F.mouthR];return [F.eyeR,F.mouthR]}
  addExpr(name,k){if(!this.base||!this.face)return;const off=alignFrames(this.base,k,this.face.box);this.patches[name]=this._patches(k.canvas,name,off);
    if(name==='surprised'&&this.face.mouthR)this.patches.oMouth=this._patches(k.canvas,'talk',off);
    if(name==='happy'&&this.state==='idle')this.react('success',1400)}
  _patches(src,name,off){return this.regionsFor(name).map(R=>this._patch(src,R,off,name!=='neutral'))}
  // Cut a feathered patch, shifted into register with the base, colour-matched to it.
  _patch(src,R,off,match){const pad=.18,px=R.x-R.w*pad,py=R.y-R.h*pad,pw=Math.ceil(R.w*(1+2*pad)),ph=Math.ceil(R.h*(1+2*pad));
    const c=canvasOf(pw,ph),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(src,-(px+off.dx),-(py+off.dy));
    if(match){const bc=canvasOf(pw,ph),bx=bc.getContext('2d',{willReadFrequently:true});bx.drawImage(this.base.canvas,-px,-py);
      const a=x.getImageData(0,0,pw,ph),bb=bx.getImageData(0,0,pw,ph);const sa=[0,0,0],sb=[0,0,0];let n=0;
      for(let yy=0;yy<ph;yy+=2)for(let xx=0;xx<pw;xx+=2){const nx=(xx/pw-.5)*2,ny=(yy/ph-.5)*2,r=nx*nx+ny*ny;if(r<.6||r>1)continue;const i=(yy*pw+xx)*4;
        if(a.data[i+3]<200||bb.data[i+3]<200)continue;for(let k=0;k<3;k++){sa[k]+=a.data[i+k];sb[k]+=bb.data[i+k]}n++}
      if(n>20){const g=[0,1,2].map(k=>clamp(sb[k]/Math.max(1,sa[k]),.82,1.2));for(let i=0;i<a.data.length;i+=4)for(let k=0;k<3;k++)a.data[i+k]=clamp(a.data[i+k]*g[k],0,255);x.putImageData(a,0,0)}}
    x.globalCompositeOperation='destination-in';x.save();x.translate(pw/2,ph/2);x.scale(1,ph/pw);
    const gr=x.createRadialGradient(0,0,0,0,0,pw/2);gr.addColorStop(0,'#000');gr.addColorStop(.62,'#000');gr.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=gr;x.fillRect(-pw/2,-pw/2,pw,pw);x.restore();return {c,x:px,y:py}}
  setState(n){clearTimeout(this.timer);this._enter(n)}
  react(n,ms=2300){this.lastAct=performance.now();this._enter(n);clearTimeout(this.timer);this.timer=setTimeout(()=>this._enter('idle'),ms)}
  _enter(n){if(!STATES[n])return;if(n!==this.state){this.squash.v-=1.8;this.jig.v+=1.6*RM}this.state=n;this.onState(n);
    if(n==='success'){this.hop(360);setTimeout(()=>this.hop(250),560);this.burst('confetti');this.emote('spark')}
    if(n==='error'){this.shake=10;this.squash.v-=3;this.emote('sweat')}
    if(n==='surprised'){this.hop(220);this.squash.v+=2;this.emote('bang')}
    if(n==='love')this.burst('hearts');if(n==='wave')this.hop(140);if(n==='dance')this.hop(220);if(n==='sad')this.squash.v+=1.5}
  // Lean out of the window (framed headers with the peer attribute): ducks below the edge, pops back up as the painted
  // lean-out pose with its hands on the edge, looks down at the page for a moment, then goes back to normal
  peer(ms=2600){if(!this.leanImg||!this.sill||RM<1||this._peer)return;this._peer={t0:performance.now(),ms};this._act&&this._act()}
  _softBlit(M,L,B,dt,t,v){const ctx=this.ctx,now=performance.now(),P=this._peer;let sinkE=0,popE=0;
    if(P){const e=now-P.t0,D=P.ms+620,o=x=>x<=0?0:x>=1?1:1-Math.pow(1-x,3),spr=x=>x<=0?0:1-Math.exp(-5.5*x)*Math.cos(8.5*x);
      sinkE=e<240?o(e/240):e<D+240?1:1-o((e-D-240)/380);popE=e<240?0:e<D?spr((e-240)/520):1-o((e-D)/240);
      if(e>D+640)this._peer=null}
    if(sinkE>0)M=M.translate(0,B.h*.95*sinkE);
    const sill=this.sill?this.sill*this.dpr:0;
    if(sill){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();ctx.rect(0,0,this.cv.width,sill);ctx.clip()}
    if(sinkE<.999)this._blitStrips(M,L,B,dt,t,v,1e9);else{this.bendX.step(dt);this.jig.step(dt)}
    if(sill)ctx.restore();
    if(popE>.001&&this.leanImg){const f=this.faceRect(),V=this.view||{ox:0,oy:0},I=this.leanImg;if(!f)return;
      let w=Math.min(Math.max(f.w*1.6,f.body.w*1.5),this.leanMaxW||1e9),h=w*I.height/I.width;const room=(this.sill+w*.05)-8;if(this.view&&h>room){w*=room/h;h=room}const cx=this.leanX!=null?this.leanX:V.ox+f.x+f.w/2,lip=w*.05,bot=this.sill+lip,y=bot-h+(1-Math.min(popE,1))*h*1.05,_lb=(this.leanBox={w,h,top:bot-h}),
        sq=1+(popE-1)*.35,sway=0;
      ctx.save();ctx.setTransform(this.dpr,0,0,this.dpr,0,0);ctx.beginPath();ctx.rect(0,0,this.cv.width,bot);ctx.clip();
      ctx.translate(cx,bot);ctx.rotate(sway*Math.PI/180);ctx.scale(1/Math.max(.85,sq),Math.max(.85,sq));ctx.globalAlpha=this.fadeV;ctx.imageSmoothingQuality='high';
      ctx.drawImage(I,-w/2,y-bot,w,h);ctx.restore()}}
  _blitStrips(M,L,B,dt,t,v,maxY){const ctx=this.ctx,oc=this._oc;ctx.setTransform(M);ctx.globalAlpha=this.fadeV;
    const walking=!!this.walkDir,idle=this.state==='idle'&&!walking;
    // the top trails behind a walk, follows the eyes a little, and drifts when idle
    this.bendX.t=(walking?-Math.sign(this.walkDir)*.075:0)+v.lookX*.035+(idle?Math.sin(t*.63)*.012:0)-(this.lean||0)*.002;
    const bend=(dt?this.bendX.step(dt):this.bendX.x)*RM,jig=(dt?this.jig.step(dt):this.jig.x)*RM,breathe=Math.sin(t*2.2)*.006*RM;
    const foot=B.y+B.h,top=Math.max(-L,foot-B.h*1.75),bot=Math.min(L,foot+L*.02),N=Math.max(18,Math.min(40,Math.round((bot-top)/6))),hh=(bot-top)/N,cx=B.x+B.w/2;
    if(RM<1){ctx.drawImage(oc,-L/2,-L);return}
    for(let i=0;i<N;i++){const y0=top+i*hh;if(y0>maxY)break;const ym=y0+hh/2,h=clamp((foot-ym)/B.h,0,1.75),hc=Math.min(h,1);
      const off=bend*B.w*Math.pow(h,1.8),bulge=jig*.018*Math.sin(Math.PI*hc)+breathe*Math.sin(Math.PI*hc*.85),dy=-jig*.012*B.h*hc*(1-hc)*4,sc=1+bulge;
      ctx.drawImage(oc,0,y0+L,L*2,hh+.75,cx+(-L/2-cx)*sc+off,y0+dy,L*2*sc,hh+.75)}}
  lookAt(x,y){const r=this.cv.getBoundingClientRect();if(!r.width)return;
    // Framed close-ups (framing="face" / "head") look from the face, not the middle of a big canvas
    const f=this.lookFromFace&&this.faceRect();if(f){const V=this.view||{ox:0,oy:0},cx=r.left+V.ox+f.x+f.w/2,cy=r.top+V.oy+f.y+f.h/2,R=Math.max(f.w,60)*2.2;this.look=[clamp((x-cx)/R,-1,1),clamp((y-cy)/R,-1,1)];return}
    this.look=[clamp((x-(r.left+r.width/2))/(r.width*.7),-1,1),clamp((y-(r.top+r.height*.45))/(r.height*.8),-1,1)]}
  // Where the face and the whole body sit on the canvas right now, in CSS pixels (resting pose, no hops or sways)
  faceRect(){if(!this.base||!this.face||!this.W)return null;const W=this.W,H=this.H,B=this.base.bbox,F=this.face.box;
    const ground=this.fit?H*.97:H*.9,scale=this.fit?Math.min(W/(1+2*this.pad)*this.fit/B.w,H/(1+this.padTop)*this.fit/B.h):Math.min(W*.66/B.w,H*.68/B.h);
    const X=v=>W/2+(v-(B.x+B.w/2))*scale,Y=v=>ground+(v-(B.y+B.h))*scale;
    return {x:X(F.x),y:Y(F.y),w:F.w*scale,h:F.h*scale,body:{x:X(B.x),y:Y(B.y),w:B.w*scale,h:B.h*scale}}}
  hop(v){if(this.jumpY>-1&&this.jumpV>=0&&!this._hopT){if(RM<1){this.jumpV=-v*Math.sqrt(RM);return}this.squash.v-=v*.0075;this._hopT=setTimeout(()=>{this._hopT=null;this.jumpV=-v},75)}}
  poke(){if(!this.base)return;const now=performance.now();this.pokes=this.pokes.filter(p=>now-p<4000);this.pokes.push(now);this.squash.v-=5.5*RM;this.sway.v+=(this.pokes.length%2?1:-1)*1.6*RM;this.bendX.v+=(this.pokes.length%2?1:-1)*1.8*RM;this.jig.v+=3*RM;
    if(this.pokes.length>=5){this.pokes=[];this.react('confused',2400);this.say("Okay, okay! I'm awake!");return}
    const n=this.pokes.length;if(n===3){this.react('love',1800);this.say('Aww, thanks!');return}
    this.react(n===1?'surprised':'giggle',n===1?900:1400);this.say(n===1?'Boop!':pick(['Hee hee, that tickles!','Hey there!','Again? Okay!']))}
  say(text,{speed=40,hold=2400}={}){this.lastAct=performance.now();const tok=this.sayTok=(this.sayTok||0)+1,b=this.bubble;b.textContent='';const shown=document.createElement('span'),rest=document.createElement('span');rest.style.visibility='hidden';rest.textContent=text;b.append(shown,rest);b.classList.add('show');let i=0;
    const tick=()=>{if(tok!==this.sayTok)return;if(i>=text.length){this.s.talk.t=0;this.mouth=null;setTimeout(()=>{if(tok===this.sayTok)b.classList.remove('show')},hold);return}
      const ch=text[i++];shown.textContent=text.slice(0,i);rest.textContent=text.slice(i);this.s.talk.t=/[aeiouy]/i.test(ch)?1:/\s/.test(ch)?0:/[.,!?]/.test(ch)?0:.45;
      this.mouth=/[ouw]/i.test(ch)?'o':/[eiy]/i.test(ch)?'e':/[a]/i.test(ch)?'a':/[bmp]/i.test(ch)?null:(/[a-z]/i.test(ch)&&this.mouth?this.mouth:null);setTimeout(tick,/[.,!?]/.test(ch)?speed*4:speed)};tick()}
  // cartoon shorthand: dust puffs, a sweat drop, an "!", music notes, sparkles
  emote(kind,n){if(RM<1)return;const D=this._dims||{bw:120,bh:150},R=Math.random;
    if(kind==='dust'){const k=n||6;for(let i=0;i<k;i++){const s=i%2?1:-1;this.parts.push({k:'dust',x:s*D.bw*(.15+R()*.2),y:-3,vx:s*(50+R()*90),vy:-8-R()*22,g:30,life:.55+R()*.2,l0:.7,r:3+R()*4,a:0,va:0})}}
    if(kind==='smoke'){for(let i=0;i<(n||14);i++){const an=R()*Math.PI*2,sp=40+R()*90;this.parts.push({k:'dust',x:Math.cos(an)*D.bw*.2,y:-D.bh*.45+Math.sin(an)*D.bh*.25,vx:Math.cos(an)*sp,vy:Math.sin(an)*sp-20,g:-10,life:.6+R()*.35,l0:.9,r:7+R()*8,a:0,va:0})}}
    if(kind==='drops'){for(let i=0;i<(n||8);i++){const s=i%2?1:-1;this.parts.push({k:'sweat',x:s*D.bw*.3,y:-D.bh*(.4+R()*.4),vx:s*(80+R()*120),vy:-60-R()*80,g:260,life:.7+R()*.3,a:s*.6,va:0})}}
    if(kind==='sweat')this.parts.push({k:'sweat',x:D.bw*.34,y:-D.bh*.86,vx:6,vy:10,g:110,life:1.2,a:0,va:0});
    if(kind==='bang')this.parts.push({k:'bang',x:-D.bw*.38,y:-D.bh*1.02,vx:0,vy:0,g:0,life:1,l0:1,a:.18,va:0});
    if(kind==='note'){const s=R()<.5?-1:1;this.parts.push({k:'note',x:s*D.bw*(.35+R()*.15),y:-D.bh*(.55+R()*.3),vx:s*14,vy:-55-R()*25,g:-8,life:1.4,l0:1.4,a:(R()-.5)*.5,va:(R()-.5)*.8,ch:R()<.5?'\u266A':'\u266B'})}
    if(kind==='spark'){for(let i=0;i<(n||7);i++){const an=R()*Math.PI*2,rr=.45+R()*.25;this.parts.push({k:'spark',x:Math.cos(an)*D.bw*rr,y:-D.bh*.5+Math.sin(an)*D.bh*rr*.7,vx:0,vy:-12,g:0,life:.5+R()*.5,l0:1,a:R()*3,va:2+R()*3,s:.6+R()*.7})}}}
  // show-off moves: each one is timed so a sequence can wait for it to finish
  _fxRun(kind,ms,o){this.fx=this.fx.filter(f=>f.kind!==kind);this.fx.push({kind,t0:performance.now(),ms:ms/(RM<1?2:1),...o});this.lastAct=performance.now();return ms}
  // lift=false when the page lifts the whole mascot (so big moves aren't cut off by the canvas)
  flip(dir=-1,lift=true){if(lift){this.hop(RM<1?200:430);setTimeout(()=>this._fxRun('flip',600,{dir}),75)}else{this.squash.v-=2*RM;setTimeout(()=>this._fxRun('flip',640,{dir}),90)}return 900}
  spin(){return this._fxRun('spin',760)}
  bigJump(lift=true){if(lift){this.hop(RM<1?260:470);setTimeout(()=>this.emote('dust',8),850);return 1100}this.squash.v-=3*RM;this.stretch.t=1;setTimeout(()=>{this.stretch.t=0},500);return 1100}
  landed(){this.squash.v-=3.4*RM;this.emote('dust',8)}
  shake(){this.emote('drops',10);return this._fxRun('shake',950)}
  growPop(k=1.38,ms=900){this.grow.t=RM<1?1.1:k;setTimeout(()=>{this.grow.t=1},ms);return ms+300}
  fade(on){this.fadeV=on?1:0}
  // Custom poses: extra full-body paintings shown in place of the body for a moment (made on the mascot's page).
  addPose(name,canvas,canvas2,opt){(this.poses||(this.poses={}))[name]=canvas;(this.poses2||(this.poses2={}))[name]=canvas2||null;
    // a short move: 3-4 frames in order, played once (holding the last) or looped; air marks frames where it's off the ground
    const more=(opt&&opt.more||[]).filter(Boolean);(this.poseTrick||(this.poseTrick={}))[name]=opt&&opt.trick&&opt.prop?{trick:opt.trick,prop:opt.prop,cx:opt.cx||.5,foot:opt.foot||.98,bw:opt.bw||.8,pace:Math.max(.5,Math.min(2.5,Number(opt.pace)||1))}:null;
    (this.poseSeq||(this.poseSeq={}))[name]=canvas2&&(more.length||opt&&(opt.once||(opt.air||[]).some(Boolean)))?{frames:[canvas,canvas2,...more],once:!!opt.once,air:(opt.air||[]).map(Boolean),pace:Math.max(.5,Math.min(2.5,Number(opt.pace)||1))}:null}
  // Where a pose sits on the canvas (resting, in CSS pixels from the canvas's top-left): used to put hands or a seat on a page edge
  poseRect(name){const P=this.poses&&this.poses[name];if(!P||!this.base||!this.W)return null;
    if(!P._ab){const S=96,c=canvasOf(S,S),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(P,0,0,S,S);const d=x.getImageData(0,0,S,S).data;let x0=S,y0=S,x1=-1,y1=-1;
      for(let i=0;i<S*S;i++)if(d[i*4+3]>60){const px=i%S,py=(i/S)|0;if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py}P._ab=x1<0?[0,0,1,1]:[x0/S,y0/S,(x1-x0+1)/S,(y1-y0+1)/S]}
    const L=this.base.canvas.width,R=P.width/L,ox=-(R-1)/2*L,oy=-(R-1)*L,W=this.W,H=this.H,B=this.base.bbox;
    const ground=this.fit?H*.97:H*.9,scale=this.fit?Math.min(W/(1+2*this.pad)*this.fit/B.w,H/(1+this.padTop)*this.fit/B.h):Math.min(W*.66/B.w,H*.68/B.h);
    const X=v=>W/2+(v-(B.x+B.w/2))*scale,Y=v=>ground+(v-(B.y+B.h))*scale,a=P._ab;
    return {x:X(ox+a[0]*P.width),y:Y(oy+a[1]*P.height),w:a[2]*P.width*scale,h:a[3]*P.height*scale}}
  pose(name,ms=2600){if((!this.poses||!this.poses[name])&&this._posePending&&this._posePending[name]){this._posePending[name].then(()=>this.pose(name,ms));return ms}   // still downloading: play it when it arrives
    if(!this.poses||!this.poses[name])return 0;this._pnName=null;this.poseNow={name,until:performance.now()+ms};this.squash.v-=2.2*RM;this.lastAct=performance.now();this.emote('spark',4);
    clearTimeout(this._poseT);this._poseT=setTimeout(()=>{this.squash.v-=1.6*RM},ms);return ms}
  prop(ch,ms=2600){this.props=[{ch:String(ch||'').slice(0,4),t0:performance.now(),ms}];return ms}
  _fxNow(now){let rot=0,turn=1,dx=0;this.fx=this.fx.filter(f=>{const p=clamp((now-f.t0)/f.ms,0,1),e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
      if(f.kind==='flip')rot+=f.dir*360*e;
      if(f.kind==='spin')turn*=Math.cos(e*Math.PI*2);
      if(f.kind==='shake')dx+=Math.sin(p*Math.PI*22)*9*(1-p);
      return p<1});if(Math.abs(turn)<.06)turn=turn<0?-.06:.06;return {rot,turn,dx}}
  // a big landing (used by the drop-in entrance)
  land(){this.squash.v-=4.2*RM;this.emote('dust',10);this.lastAct=performance.now()}
  burst(kind){if(RM<1)return;const cols=['#FF6B7A','#6E9BFF','#7DDC8A','#FFC23D','#B58CFF'];
    for(let i=0;i<(kind==='hearts'?7:34);i++)this.parts.push(kind==='hearts'?{h:1,x:(Math.random()-.5)*80,y:-150,vx:(Math.random()-.5)*30,vy:-50-Math.random()*50,life:1.8,g:-15,c:'#FF4D6D',a:0,va:0}:
      {x:0,y:-120,vx:(Math.random()-.5)*480,vy:-260-Math.random()*320,life:1.7,g:900,c:cols[i%5],a:Math.random()*6,va:(Math.random()-.5)*14})}
  _tick(){const now=performance.now();if(this.state==='dance'&&Math.random()<.6)this.emote('note');
    const calm=this.base&&this.state==='idle'&&!this.cover&&!this.focusEl&&!this.walkDir&&!(this.bubble&&this.bubble.classList.contains('show'));
    if(calm&&RM===1&&now-this.lastAct>4000&&now>this.nextIdle&&!(this.sleepAfter&&now-this.lastAct>this.sleepAfter-3500)){this._idleAction(now);this.nextIdle=now+5500+Math.random()*6500}
    if(calm&&this.sleepAfter&&!this.yawned&&now-this.lastAct>this.sleepAfter-1900)this._yawn();
    if(this.state==='idle'&&!this.focusEl&&now>this.idleLook&&now-this.lastPointer>3500&&now>this.nextGlance){this.look=[(Math.random()-.5)*1.4,(Math.random()-.5)*.8];this.nextGlance=now+1800+Math.random()*2500}
    if(this.base&&this.sleepAfter&&this.state==='idle'&&!this.cover&&!this.focusEl&&!(this.bubble&&this.bubble.classList.contains('show'))&&now-this.lastAct>this.sleepAfter)this._enter('sleeping')}
  _frame(now){
    // Battery: skip drawing while scrolled out of view, and never draw faster than about 60fps (120Hz screens draw every other frame).
    // Idle stays at full smoothness: dropping to 20fps when settling read as stutter.
    if((this.paused&&!(this._snapUntil>now))||(this._lastDraw&&now-this._lastDraw<14.5)){this._raf=requestAnimationFrame(this._frame.bind(this));return}
    this._lastDraw=now;
    const dt=Math.min((now-this._last)/1000,.05);this._last=now;this.t+=dt;const t=this.t,S=STATES[this.state]||{};
    const P0=this.patches||{};for(const k of ['happy','worried','surprised','confused'])this.s[k].t=S[k]||0;
    if(this.state==='confused'&&!P0.confused)this.s.worried.t=.5;
    this.s.blinkHold.t=(S.blink||(this.cover?1:0));this.s.tilt.t=(S.tilt||0)+(this.state==='idle'?this.idleTilt||0:0);this.s.zzz.t=S.zzz||0;this.s.q.t=S.q||0;
    const lk=S.look||this.look;this.s.lookX.t=lk[0];this.s.lookY.t=lk[1];
    const FS=FSTATES[this.state]||FSTATES[{sad:'error',dance:'success',peek:'idle'}[this.state]]||{};for(const k in FBASE)this.s['f_'+k].t=(FS[k]!==undefined?FS[k]:FBASE[k]);
    if(this.cover&&this.state!=='sleeping'){this.s.f_open.t=.03;this.s.f_curve.t=.6}
    const yawning=performance.now()<this.yawnUntil;if(yawning){this.s.blinkHold.t=.75;this.s.f_open.t=.25;this.s.f_mouthOpen.t=1;this.s.f_mouthW.t=.7}
    const v={};for(const k in this.s)v[k]=this.s[k].step(dt);const sq=this.squash.step(dt);
    this.sink.t=this.state==='peek'?1:0;this.slump.t=this.state==='sad'?1:0;this.groove.t=this.state==='dance'?1:0;
    const sink=this.sink.step(dt),slump=this.slump.step(dt),grv=this.groove.step(dt),beat=t*8.4,dbx=Math.sin(t*4.2)*9*grv*RM,drot=Math.sin(beat)*7*grv*RM,dby=-Math.abs(Math.sin(beat))*9*grv*RM;
    if(t>this.nextBlink){this.blinkStart=t;this.nextBlink=t+(!this._dbl&&Math.random()<.2?(this._dbl=1,.32):(this._dbl=0,2.2+Math.random()*3.5))}
    let blink=0;if(this.blinkStart>=0){const p=(t-this.blinkStart)/.16;blink=p<1?(p<.5?p*2:(1-p)*2):0}
    if(this.jumpY<0||this.jumpV<0){this.jumpV+=1500*dt;this.jumpY+=this.jumpV*dt;if(this.jumpY>=0){this.jumpY=0;if(this.jumpV>120){this.squash.v-=this.jumpV*.011;this.jig.v+=Math.min(this.jumpV*.006,7)*RM;this.bendX.v+=(Math.random()-.5)*Math.min(this.jumpV*.0012,1.1)*RM}this.jumpV=0}}
    this.shake*=Math.pow(.02,dt);const shx=this.shake*Math.sin(t*55)*RM;
    const st=this.stretch.step(dt);this.sway.t=this.walkDir?-Math.sign(this.walkDir)*.08*RM:(Math.abs(this.sway.t)<.06?this.sway.t:0);const sw=this.sway.step(dt);
    let gb=0,gr=0,gq=0;if(this.walkDir&&this.step){const a=Math.sin(this.step.p*Math.PI);gr=(this.step.i%2?1:-1)*a*3*RM;gq=-a*.045*RM}else if(this.walkDir){this.walkT+=dt;const ph=this.walkT*7.6,s1=Math.abs(Math.sin(ph));gb=-s1*9*RM;gr=Math.sin(ph)*4.5*RM;gq=Math.pow(1-s1,6)*.08*RM}
    const sleeping=this.state==='sleeping',breathe=(sleeping?Math.sin(t*1.2)*.03:Math.sin(t*2.3)*.015)*RM,air=this.jumpY<0?Math.min(Math.abs(this.jumpV)/2600,.1):0;
    const sy=sq+breathe+air+st*.09-gq,sx=1+(sq+breathe+air-gq-1)*-.9-st*.05;const giggle=this.state==='giggle'?Math.sin(t*22)*2.5*RM:0;
    // Wave: hold one painted waving frame and rock gently side to side (swapping two paintings looked jumpy)
    const WAVE_HZ=1.3,wp=(t*WAVE_HZ)%1,wvK=this._waveK||0,
      wr=Math.sin(wp*Math.PI*2)*2.6*RM*wvK,wb=-Math.sin(Math.PI*((t*WAVE_HZ*2)%1))*1.6*RM*wvK;
    let ctx=this.ctx;const W=this.W,H=this.H;const V=this.view;if(V){ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,this.cv.width,this.cv.height);ctx.setTransform(this.dpr,0,0,this.dpr,this.dpr*V.ox,this.dpr*V.oy);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'}else{ctx.setTransform(this.dpr,0,0,this.dpr,0,0);ctx.clearRect(0,0,W,H)}
    if(this._dead)return;
    if(!this.base){this._raf=requestAnimationFrame(this._frame.bind(this));return}
    const B=this.base.bbox,ground=this.fit?H*.97:H*.9,scale=this.fit?Math.min(W/(1+2*this.pad)*this.fit/B.w,H/(1+this.padTop)*this.fit/B.h):Math.min(W*.66/B.w,H*.68/B.h),footX=B.x+B.w/2,footY=B.y+B.h;
    // shadow
    this._dims={bw:B.w*scale,bh:B.h*scale};const lift=Math.min(-this.jumpY/260,1);const sg=ctx.createRadialGradient(W/2,ground,0,W/2,ground,B.w*scale*.5);sg.addColorStop(0,'rgba(25,25,60,.28)');sg.addColorStop(1,'rgba(25,25,60,0)');
    if(!this.sill){ctx.save();ctx.globalAlpha=(1-clamp(sink,0,1)*.9)*this.fadeV;ctx.translate(W/2,ground);ctx.scale(1-lift*.4,.16);ctx.translate(-W/2,-ground);ctx.fillStyle=sg;ctx.beginPath();ctx.arc(W/2,ground,B.w*scale*.5,0,Math.PI*2);ctx.fill();ctx.restore()}
    // body
    const sinkPx=sink*B.h*scale*.5;ctx.save();if(sink>.01){ctx.beginPath();ctx.rect(0,0,W,ground+1);ctx.clip()}
    const FX=this._fxNow(performance.now()),gw=this.grow.step(dt);ctx.globalAlpha=this.fadeV;ctx.translate(W/2+shx+dbx+FX.dx,ground+this.jumpY+wb+dby+sinkPx+slump*3+gb);const follow=(this.state==='idle'||this.state==='talking')&&!this.walkDir&&!this.pointSide?v.lookX*4*RM:0;ctx.rotate((v.tilt+giggle+v.lean+wr+drot+gr+follow+this.sideT.step(dt))*Math.PI/180);if(Math.abs(sw)>.001)ctx.transform(1,0,sw,1,0,0);if(FX.rot){const mid=B.h*scale*.5;ctx.translate(0,-mid);ctx.rotate(FX.rot*Math.PI/180);ctx.translate(0,mid)}ctx.scale(sx*(1+.035*slump)*scale*FX.turn*gw,sy*(1-.06*slump)*scale*gw);ctx.translate(-footX,-footY);
    // Soft body: the character is drawn into its own layer first, then laid down in thin horizontal slices so the top can lag, bend and jiggle while the feet stay planted
    const MC=this.ctx,M0=MC.getTransform(),L0=this.base.canvas.width;if(!this._oc||this._oc.width!==L0*2){this._oc=canvasOf(L0*2,L0*2);this._ox=this._oc.getContext('2d')}
    ctx=this._ox;ctx.globalAlpha=1;ctx.imageSmoothingQuality='high';
    // a pose plays when asked for, or stands in for a built-in reaction it was picked for (pointing, thinking, napping…)
    const pnow=performance.now(),PR=this.poseRoles||{};let pn=this.poseNow&&pnow<this.poseNow.until?this.poseNow.name:null;
    if(!pn&&this.poses){const pt=this.pointSide&&pnow<this.pointUntil;if(this.cover&&PR.cover&&this.poses[PR.cover])pn=PR.cover;else if(pt&&this.pointDown&&PR.pointdown&&this.poses[PR.pointdown])pn=PR.pointdown;else if(pt&&PR.point)pn=PR.point;else if(PR[this.state])pn=PR[this.state]}
    const posed=pn&&this.poses&&this.poses[pn];
    const FF=this.full||{},pointing=!posed&&this.pointSide&&performance.now()<this.pointUntil&&FF['point'+this.pointSide];
    const wantWave=!posed&&!pointing&&this.state==='wave'&&!!FF.waveA;
    this._waveK=!FF.waveA||posed||pointing?0:wvK+((wantWave?1:0)-wvK)*Math.min(1,dt*11);   // ease in and out of the wave
    const wk=this._waveK,waving=wk>.03;
    if(pn!==this._pnName){this._pnName=pn;this._pnT0=pnow}
    // Switching paintings (a pose, pointing, waving, back to standing) cross-fades instead of cutting: last frame's layer is kept and fades out over the new one
    {const lk=pn||(pointing?'pt'+this.pointSide:waving?'wave':'base');
      if(this._lk!==undefined&&lk!==this._lk&&this._ocL===this._oc){if(!this._fc||this._fc.width!==L0*2){this._fc=canvasOf(L0*2,L0*2);this._fx2=this._fc.getContext('2d')}
        this._fx2.setTransform(1,0,0,1,0,0);this._fx2.clearRect(0,0,L0*2,L0*2);this._fx2.drawImage(this._oc,0,0);this._xf0=pnow}
      this._lk=lk;this._ocL=this._oc}
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,L0*2,L0*2);ctx.setTransform(1,0,0,1,L0/2,L0);
    const SQ=posed&&this.poseSeq&&this.poseSeq[pn];
    const TR=posed&&this.poseTrick&&this.poseTrick[pn];
    if(posed){const L=this.base.canvas.width,R=posed.width/L,P2=this.poses2&&this.poses2[pn],ox=-(R-1)/2*L,oy=-(R-1)*L;
      if(TR){// a board trick, all in code: crouch, pop, the board does its thing in the air, catch, land, then ride
        const k=TR.pace,e=(pnow-this._pnT0)/k,cr=230,air=560,ld=240,a0=cr,a1=cr+air,B=TR.prop;
        let hop=0,sq=1,flip=0,tilt=0,gap=0;
        if(e<a0)sq=1-.09*Math.sin(Math.PI*e/a0)*RM;
        else if(e<a1){const u=(e-a0)/air,v=clamp((u-.12)/.62,0,1),ev=v*v*(3-2*v);hop=Math.sin(Math.PI*u)*L*.42*RM;gap=Math.sin(Math.PI*v)*L*.06;
          if(TR.trick==='kickflip'||TR.trick==='shuvit')flip=ev*Math.PI*2;else if(TR.trick==='ollie')tilt=-Math.sin(Math.PI*Math.min(1,u*1.6))*16;}
        else if(e<a1+ld)sq=1-.11*Math.sin(Math.PI*(e-a1)/ld)*RM;
        const bw=L*TR.bw*1.2,bh=bw*B.height/B.width,cx=L*TR.cx,foot=L*TR.foot,lift=bh*.72;
        ctx.save();ctx.translate(cx,foot-bh/2-hop+gap);ctx.rotate(tilt*Math.PI/180);
        if(TR.trick==='kickflip')ctx.scale(1,Math.cos(flip)||.001);else if(TR.trick==='shuvit')ctx.scale(Math.cos(flip)||.001,1);
        ctx.drawImage(B,-bw/2,-bh/2,bw,bh);ctx.restore();
        ctx.save();ctx.translate(cx,foot-lift-hop);ctx.scale(1+(1-sq)*.6,sq);ctx.translate(-cx,-foot);ctx.drawImage(posed,ox,oy);ctx.restore()}
      else if(SQ){const n=SQ.frames.length,k=SQ.pace||1,D=SQ.once?[520*k,...Array(n-2).fill(340*k),1e9]:Array(n).fill(380*k),cyc=D.reduce((a,b)=>a+b,0);
        let e=pnow-this._pnT0;if(!SQ.once)e%=cyc;let i=0,t0=0;while(i<n-1&&e>=t0+D[i]){t0+=D[i];i++}
        // one smooth arc across the run of airborne frames
        let hop=0,a0=-1,a1=-1,acc=0;for(let j=0;j<n;j++){if(SQ.air[j]){if(a0<0)a0=acc;a1=acc+Math.min(D[j],600*k)}acc+=D[j]}
        if(a0>=0&&e>=a0&&e<=a1)hop=Math.sin(Math.PI*(e-a0)/(a1-a0))*L*.32*RM;
        ctx.drawImage(SQ.frames[i],ox,oy-hop)}
      else if(!P2){ctx.drawImage(posed,ox,oy);const SB=this.signText&&this.poseBoxes&&this.poseBoxes[pn];if(SB)drawSign(ctx,this.signText,ox+SB[0]*posed.width,oy+SB[1]*posed.height,SB[2]*posed.width,SB[3]*posed.height)}
      else{const p=(t*1.25)%1,e=x=>x*x*(3-2*x),bw=p<.42?0:p<.5?e((p-.42)/.08):p<.92?1:1-e((p-.92)/.08),a0=ctx.globalAlpha;
        if(bw<1){ctx.globalAlpha=a0*(1-bw*bw*bw);ctx.drawImage(posed,ox,oy)}if(bw>0){ctx.globalAlpha=a0*bw;ctx.drawImage(P2,ox,oy)}ctx.globalAlpha=a0}}
    else if(pointing){const fr=FF['point'+this.pointSide];ctx.drawImage(fr.canvas,-fr.off.dx,-fr.off.dy)}
    else if(waving){const A=FF.waveA,Bf=FF.waveB,ease=x=>x*x*(3-2*x);
      // hold A, blend to B, hold B, blend back: blends take a tenth of the cycle each
      const bw=0;   // waveB is no longer swapped in
      if(wk<.97)ctx.drawImage(this.base.canvas,0,0);
      const a0=ctx.globalAlpha;
      if(bw<1){ctx.globalAlpha=a0*wk*(1-bw*bw*bw);ctx.drawImage(A.canvas,-A.off.dx,-A.off.dy)}
      if(bw>0){ctx.globalAlpha=a0*wk*bw;ctx.drawImage(Bf.canvas,-Bf.off.dx,-Bf.off.dy)}
      ctx.globalAlpha=a0}
    else ctx.drawImage(this.base.canvas,0,0);
    if(this.simple&&!posed)drawSimpleFace(ctx,this.simple,v,blink,t);
    if(this.face&&!waving&&!pointing&&!posed){const P=this.patches,FB=this.face.box,ox=v.lookX*FB.w*.035,oy=v.lookY*FB.h*.03;
      const draw=(ps,a)=>{if(ps&&a>.01){ctx.globalAlpha=Math.min(1,a);for(const p of ps)ctx.drawImage(p.c,p.x+ox,p.y+oy)}};
      draw(P.neutral,1);draw(P.happy,v.happy);draw(P.worried,v.worried);draw(P.surprised,v.surprised);draw(P.confused,v.confused);
      // lip-sync: snap between closed, "ah" and "oh" mouths (fall back to a fade if a shape is missing)
      const ym=yawning?(P.oMouth?'o':'a'):this.mouth;
      if(ym==='o'&&P.oMouth)draw(P.oMouth,1);else if(ym==='e'&&P.talkE)draw(P.talkE,1);else if(ym&&P.talk)draw(P.talk,1);else if(!P.talk)draw(P.talk,v.talk);
      draw(P.blink,Math.max(blink,v.blinkHold));ctx.globalAlpha=1}
    if(this._xf0){const q=(pnow-this._xf0)/190;if(q>=1)this._xf0=0;else{const a=1-q*q*(3-2*q);ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=a;ctx.drawImage(this._fc,0,0);ctx.restore()}}
    ctx=MC;this._softBlit(M0,L0,B,dt,t,v);
    ctx.restore();ctx.globalAlpha=1;
    // a prop held up beside the mascot (any emoji), popping in and out
    for(const pr of this.props){const a=(performance.now()-pr.t0)/pr.ms;if(a>=1)continue;const pop=a<.12?a/.12:a>.88?(1-a)/.12:1,sz=Math.max(26,B.w*scale*.3);ctx.save();ctx.globalAlpha=this.fadeV;ctx.translate(W/2+Math.min(B.w*scale*.56,W/2-sz*.62),ground+this.jumpY-B.h*scale*.42+Math.sin(t*3)*3);ctx.rotate(Math.sin(t*2.4)*.12);ctx.scale(pop,pop);ctx.font=sz+'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(pr.ch,0,0);ctx.restore()}
    this.props=this.props.filter(pr=>performance.now()-pr.t0<pr.ms);
    // extras
    const headY=ground-B.h*scale;
    if(v.zzz>.05){ctx.fillStyle='rgba(60,50,90,.75)';for(let i=0;i<3;i++){const p=(t*.45+i/3)%1;ctx.globalAlpha=v.zzz*Math.sin(p*Math.PI);ctx.font=`600 ${12+p*12}px Fredoka, sans-serif`;ctx.fillText('z',W/2+B.w*scale*.3+p*30,headY+20-p*40)}ctx.globalAlpha=1}
    if(v.q>.05){ctx.globalAlpha=v.q;ctx.fillStyle='rgba(40,30,60,.85)';ctx.font='700 30px Fredoka, sans-serif';ctx.fillText('?',W/2+B.w*scale*.36,headY+24+Math.sin(t*3)*3);ctx.globalAlpha=1}
    if(grv>.05){ctx.fillStyle='rgba(40,30,60,.8)';for(let i=0;i<2;i++){const p=(t*.5+i/2)%1;ctx.globalAlpha=grv*Math.sin(p*Math.PI);ctx.font=`700 ${16+p*8}px Fredoka, sans-serif`;ctx.fillText(i?'\u266B':'\u266A',W/2+(i?1:-1)*B.w*scale*.42+Math.sin(t*3+i)*6,headY+10-p*44)}ctx.globalAlpha=1}
    if(slump>.05){const cx=W/2,cy=headY-14+Math.sin(t*1.6)*2;ctx.globalAlpha=slump*.85;ctx.fillStyle='#9AA3B5';ctx.beginPath();ctx.arc(cx-12,cy,10,0,Math.PI*2);ctx.arc(cx+2,cy-6,13,0,Math.PI*2);ctx.arc(cx+16,cy,10,0,Math.PI*2);ctx.rect(cx-12,cy,28,10);ctx.fill();
      ctx.fillStyle='#6E9BFF';for(let i=0;i<3;i++){const p=(t*1.4+i/3)%1;ctx.globalAlpha=slump*(1-p);ctx.beginPath();ctx.ellipse(cx-8+i*10,cy+14+p*22,1.8,3.2,0,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}
    if(this.state==='thinking'){ctx.fillStyle='rgba(40,30,60,.8)';for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(W/2+B.w*scale*.3+i*14,headY+8+Math.sin(t*7-i*.9)*4,4.5,0,Math.PI*2);ctx.fill()}}
    this.parts=this.parts.filter(p=>{p.life-=dt;p.vy+=p.g*dt;p.vx*=Math.pow(.4,dt);p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.va*dt;
      ctx.save();ctx.globalAlpha=clamp(p.life*1.5,0,1);ctx.translate(W/2+p.x+(p.h?Math.sin(t*4+p.life*3)*6:0),ground+p.y);ctx.rotate(p.a);ctx.fillStyle=p.c;
      if(p.k){const age=1-p.life/(p.l0||1);
        if(p.k==='dust'){ctx.globalAlpha=clamp(p.life*1.3,0,.55);ctx.fillStyle='#D9D1C7';ctx.beginPath();ctx.arc(0,0,p.r*(1+age*1.6),0,Math.PI*2);ctx.fill()}
        else if(p.k==='sweat'){ctx.fillStyle='#6FB7FF';ctx.beginPath();ctx.moveTo(0,-9);ctx.bezierCurveTo(6,-1,6,6,0,6);ctx.bezierCurveTo(-6,6,-6,-1,0,-9);ctx.fill();ctx.fillStyle='rgba(255,255,255,.7)';ctx.beginPath();ctx.arc(-1.8,1.5,1.6,0,Math.PI*2);ctx.fill()}
        else if(p.k==='bang'){const pop=age<.15?age/.15*1.25:1.25-Math.min((age-.15)*2,.25);ctx.scale(pop,pop);ctx.font='800 26px Fredoka, system-ui, sans-serif';ctx.textAlign='center';ctx.lineWidth=5;ctx.strokeStyle='#fff';ctx.strokeText('!',0,0);ctx.fillStyle='#FF5A4E';ctx.fillText('!',0,0)}
        else if(p.k==='note'){ctx.font='700 20px system-ui, sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='rgba(255,255,255,.9)';ctx.strokeText(p.ch,0,0);ctx.fillStyle='#6E5BFF';ctx.fillText(p.ch,0,0)}
        else if(p.k==='spark'){const sc=p.s*Math.sin(Math.min(age,1)*Math.PI)*9;ctx.fillStyle='#FFC23D';ctx.beginPath();for(let j=0;j<8;j++){const rr=j%2?sc*.38:sc,an=j*Math.PI/4;ctx.lineTo(Math.cos(an)*rr,Math.sin(an)*rr)}ctx.fill()}
        ctx.restore();return p.life>0}
      if(p.h){ctx.beginPath();ctx.moveTo(0,5);ctx.bezierCurveTo(-9,-1,-6,-8,0,-3);ctx.bezierCurveTo(6,-8,9,-1,0,5);ctx.fill()}else ctx.fillRect(-3.5,-2.5,7,5);ctx.restore();return p.life>0});
    this._raf=requestAnimationFrame(this._frame.bind(this));
  }
}

// Split a keyed sheet into separate, equally-sized frames, each standing on the same spot.
function splitSheet(k,cols=3,rows=2){const N=cols*rows,W=k.canvas.width,H=k.canvas.height,D=4,w=Math.ceil(W/D),h=Math.ceil(H/D);
  const a=k.canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data,m=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((y*D)*W+x*D)*4+3;m[y*w+x]=a[i]>60?1:0}
  const lab=new Int32Array(w*h),comps=[];let id=0;const q=new Int32Array(w*h);
  for(let p=0;p<w*h;p++){if(!m[p]||lab[p])continue;id++;let qh=0,qt=0;q[qt++]=p;lab[p]=id;let x0=w,y0=h,x1=0,y1=0,n=0;
    while(qh<qt){const c=q[qh++],cx=c%w,cy=(c/w)|0;n++;if(cx<x0)x0=cx;if(cx>x1)x1=cx;if(cy<y0)y0=cy;if(cy>y1)y1=cy;
      for(const nb of [cx>0?c-1:-1,cx<w-1?c+1:-1,cy>0?c-w:-1,cy<h-1?c+w:-1])if(nb>=0&&m[nb]&&!lab[nb]){lab[nb]=id;q[qt++]=nb}}
    comps.push({id,n,x:x0*D,y:y0*D,w:(x1-x0+1)*D,h:(y1-y0+1)*D})}
  comps.sort((a,b)=>b.n-a.n);let big=comps.filter(c=>c.n>comps[0].n*.25);
  // where the feet are: the average x of the bottom third of each big piece (arms don't move this)
  for(const c of big){const x0=c.x/D,y0=c.y/D,ww=c.w/D,hh=c.h/D,yy0=Math.floor(y0+hh*.66);let sx=0,n=0;
    for(let y=yy0;y<y0+hh;y++)for(let x=x0;x<x0+ww;x++)if(lab[y*w+x]===c.id){sx+=x;n++}c.foot=n?(sx/n)*D+D/2:c.x+c.w/2}
  // merge small detached bits (a hat tip, a held item) into the nearest big piece
  if(big.length>N)big=big.slice(0,N);
  let boxes;
  if(big.length===N){boxes=big.map(c=>({x:c.x,y:c.y,w:c.w,h:c.h,foot:c.foot}));
    for(const c of comps){if(big.includes(c)||c.n<comps[0].n*.004)continue;const cx=c.x+c.w/2,cy=c.y+c.h/2;
      const t=boxes.find(b=>cx>b.x-b.w*.15&&cx<b.x+b.w*1.15&&cy>b.y-b.h*.25&&cy<b.y+b.h*1.1);if(t){const x2=Math.max(t.x+t.w,c.x+c.w),y2=Math.max(t.y+t.h,c.y+c.h);t.x=Math.min(t.x,c.x);t.y=Math.min(t.y,c.y);t.w=x2-t.x;t.h=y2-t.y}}
    boxes.sort((a,b)=>(a.y+a.h/2)-(b.y+b.h/2));let out=[];for(let r=0;r<rows;r++)out=out.concat(boxes.slice(r*cols,(r+1)*cols).sort((a,b)=>a.x-b.x));boxes=out}
  else{boxes=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const cx0=c*W/cols,cy0=r*H/rows;boxes.push(tightBox(a,W,cx0,cy0,W/cols,H/rows))}}
  boxes.forEach(b=>{if(b.foot===undefined)b.foot=b.x+b.w/2});
  const mg=10,L=Math.ceil(Math.max(...boxes.map(b=>Math.max(2*Math.max(b.foot-b.x,b.x+b.w-b.foot),b.h)))+2*mg);
  return boxes.map(b=>{const c=canvasOf(L,L),x=c.getContext('2d');const dx=L/2-b.foot,dy=L-mg-(b.y+b.h);
    x.save();x.beginPath();x.rect(b.x+dx-2,L-mg-b.h-2,b.w+4,b.h+4);x.clip();x.drawImage(k.canvas,dx,dy);x.restore();
    return {canvas:c,bbox:{x:b.x+dx,y:L-mg-b.h,w:b.w,h:b.h}}})}
function tightBox(a,W,x0,y0,cw,ch){let minX=1e9,minY=1e9,maxX=0,maxY=0;for(let y=Math.floor(y0);y<y0+ch;y+=2)for(let x=Math.floor(x0);x<x0+cw;x+=2){if(a[(y*W+x)*4+3]>60){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}}
  return minX>maxX?{x:x0,y:y0,w:cw,h:ch}:{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1}}

const px1=(b,L)=>b&&b.w>0?{x:b.x*L,y:b.y*L,w:b.w*L,h:b.h*L}:null;
function reachSide(base,full){const S=200,f=S/base.canvas.width,alpha=(c,dx,dy)=>{const t=canvasOf(S,S),x=t.getContext('2d',{willReadFrequently:true});x.drawImage(c,-dx*f,-dy*f,S,S);return x.getImageData(0,0,S,S).data};
  const A=alpha(base.canvas,0,0),B=alpha(full.canvas,0,0),bb=base.bbox,xl=(bb.x+bb.w*.15)*f,xr=(bb.x+bb.w*.85)*f,y0=(bb.y+bb.h*.15)*f,y1=(bb.y+bb.h*.85)*f;
  let L=0,R=0;for(let y=Math.floor(y0);y<y1;y++)for(let x=0;x<S;x++){const i=(y*S+x)*4+3;if(B[i]>128&&A[i]<60){if(x<xl)L++;else if(x>xr)R++}}
  if(L+R<12)return null;return L>R*1.5?'L':R>L*1.5?'R':null}
// The image model sometimes paints a pose a little bigger or smaller than the standing pose.
// Find the size that best matches the standing silhouette (scaling about the feet) and resize to it.
function matchScale(base,fr){const L=base.canvas.width,S=128,k=S/L,bb=base.bbox,ax=(bb.x+bb.w/2)*k,ay=(bb.y+bb.h)*k;
  const mask=(c,sc)=>{const t=canvasOf(S,S),x=t.getContext('2d',{willReadFrequently:true});x.translate(ax,ay);x.scale(sc,sc);x.translate(-ax,-ay);x.drawImage(c,0,0,S,S);
    const d=x.getImageData(0,0,S,S).data,m=new Uint8Array(S*S);for(let i=0;i<S*S;i++)m[i]=d[i*4+3]>128?1:0;return m};
  const A=mask(base.canvas,1);let best={e:1e9,s:1};
  for(let sc=.8;sc<=1.201;sc+=.02){const B=mask(fr.canvas,sc);let e=0;for(let i=0;i<S*S;i++)e+=A[i]^B[i];if(e<best.e)best={e,s:sc}}
  if(Math.abs(best.s-1)<.03)return fr;
  const c=canvasOf(L,L),x=c.getContext('2d'),AX=ax/k,AY=ay/k;x.translate(AX,AY);x.scale(best.s,best.s);x.translate(-AX,-AY);x.drawImage(fr.canvas,0,0);
  const b=fr.bbox;return {canvas:c,bbox:{x:AX+(b.x-AX)*best.s,y:AY+(b.y-AY)*best.s,w:b.w*best.s,h:b.h*best.s},scaled:best.s}}
function mirrorFrame(fr){const c=canvasOf(fr.canvas.width,fr.canvas.height),x=c.getContext('2d');x.translate(c.width,0);x.scale(-1,1);x.drawImage(fr.canvas,0,0);
  return {canvas:c,bbox:{x:c.width-fr.bbox.x-fr.bbox.w,y:fr.bbox.y,w:fr.bbox.w,h:fr.bbox.h}}}
function faceFrom(face,L,bb){let box=face&&face.face&&face.face.w>0?px1(face.face,L):{x:bb.x+bb.w*.2,y:bb.y+bb.h*.14,w:bb.w*.6,h:bb.h*.38};
  box.w=Math.max(box.w,bb.w*.18);box.h=Math.max(box.h,bb.h*.12);
  return {box,eyes:face&&Array.isArray(face.eyes)?face.eyes.map(e=>px1(e,L)).filter(Boolean):[],mouth:face?px1(face.mouth,L):null,eyeColor:face&&face.eyeColor}}
function simpleInfo(f,canvas){const F={...f};
  if(!F.eyes||F.eyes.length<2){const b=F.box;F.eyes=[{x:b.x+b.w*.14,y:b.y+b.h*.2,w:b.w*.26,h:b.w*.28},{x:b.x+b.w*.6,y:b.y+b.h*.2,w:b.w*.26,h:b.w*.28}]}
  if(F.eyes.length>2)F.eyes=F.eyes.slice(0,2);
  if(!F.mouth){const b=F.box;F.mouth={x:b.x+b.w*.36,y:b.y+b.h*.68,w:b.w*.28,h:b.h*.14}}
  // keep eyes a sensible size and round-ish
  const ew=(F.eyes[0].w+F.eyes[1].w)/2;F.eyes=F.eyes.map(e=>{const cx=e.x+e.w/2,cy=e.y+e.h/2,w=Math.max(ew,F.box.w*.16),h=Math.max(e.h,w*1.05);return {x:cx-w/2,y:cy-h/2,w,h}});
  F.mouth={...F.mouth,w:Math.max(F.mouth.w,ew*1.1),h:Math.max(F.mouth.h,ew*.42)};
  const between={x:Math.min(F.eyes[0].x,F.eyes[1].x),y:F.eyes[0].y+F.eyes[0].h*.9,w:Math.abs(F.eyes[1].x-F.eyes[0].x)+F.eyes[1].w,h:Math.max(4,F.mouth.y-(F.eyes[0].y+F.eyes[0].h))};
  F.skin=sampleSkin(canvas,{x:between.x,y:F.eyes[0].y+F.eyes[0].h*1.15,w:between.w,h:F.eyes[0].h*.6});
  return F}

// Which side gained new opaque pixels (a raised arm) next to the head, compared with the neutral frame?
function raisedSide(base,full,face){const S=200,f=S/base.canvas.width,alpha=(c,dx,dy)=>{const t=canvasOf(S,S),x=t.getContext('2d',{willReadFrequently:true});x.drawImage(c,-dx*f,-dy*f,S,S);return x.getImageData(0,0,S,S).data};
  const A=alpha(base.canvas,0,0),B=alpha(full.canvas,0,0),y0=Math.max(0,(base.bbox.y-base.bbox.h*.2)*f),y1=(face.y+face.h*1.3)*f,xl=face.x*f,xr=(face.x+face.w)*f;
  let L=0,R=0;for(let y=Math.floor(y0);y<Math.min(S,y1);y++)for(let x=0;x<S;x++){const i=(y*S+x)*4+3;if(B[i]>128&&A[i]<60){if(x<xl)L++;else if(x>xr)R++}}
  if(L+R<12)return null;return L>R*1.6?'L':R>L*1.6?'R':null}
// Measure where the eyes and mouth really are by comparing frames: neutral vs blink finds the eyes,
// neutral vs talking/surprised finds the mouth. Falls back to the rough face if the measurement looks wrong.
function refineFace(frames,face,names){
  try{const base=frames[0],L=base.canvas.width,S=256,f=S/L,BB=base.bbox,idx=n=>names.indexOf(n);
    const grab=(fr,off)=>{const t=canvasOf(S,S),x=t.getContext('2d',{willReadFrequently:true});x.fillStyle='#808080';x.fillRect(0,0,S,S);
      x.drawImage(fr.canvas,-(off?off.dx:0)*f,-(off?off.dy:0)*f,S,S);const d=x.getImageData(0,0,S,S).data,g=new Float32Array(S*S);
      for(let i=0;i<S*S;i++)g[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;
      const b=new Float32Array(S*S);for(let y=1;y<S-1;y++)for(let xx=1;xx<S-1;xx++){let a=0;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)a+=g[(y+j)*S+xx+k];b[y*S+xx]=a/9}return b};
    const G0=grab(base),x0=BB.x*f,y0=BB.y*f,x1=(BB.x+BB.w)*f,y1=(BB.y+BB.h)*f;
    const diff=name=>{const i=idx(name);if(i<1||!frames[i])return null;const off=alignFrames(base,frames[i],face.box),G=grab(frames[i],off),D=new Float32Array(S*S);
      for(let y=Math.floor(y0);y<y1;y++)for(let x=Math.floor(x0);x<x1;x++){const p=y*S+x;D[p]=Math.abs(G0[p]-G[p])}return D};
    const blobs=(D,yMin,yMax)=>{let sum=0,sq=0,n=0;for(let y=Math.floor(y0);y<y1;y++)for(let x=Math.floor(x0);x<x1;x++){const v=D[y*S+x];sum+=v;sq+=v*v;n++}
      const mean=sum/n,sd=Math.sqrt(Math.max(0,sq/n-mean*mean)),thr=Math.max(20,mean+2.6*sd);
      const lab=new Int32Array(S*S),out=[];let id=0;const q=[];
      for(let y=Math.max(0,Math.floor(yMin));y<Math.min(S,yMax);y++)for(let x=Math.floor(x0);x<x1;x++){const p=y*S+x;if(D[p]<thr||lab[p])continue;
        id++;lab[p]=id;q.length=0;q.push(p);let a=0,bx0=S,by0=S,bx1=0,by1=0;
        while(q.length){const c=q.pop(),cx=c%S,cy=(c/S)|0;a++;if(cx<bx0)bx0=cx;if(cx>bx1)bx1=cx;if(cy<by0)by0=cy;if(cy>by1)by1=cy;
          for(const nb of [c-1,c+1,c-S,c+S]){const nx=nb%S,ny=(nb/S)|0;if(nb<0||nb>=S*S||lab[nb]||D[nb]<thr||ny<yMin||ny>=yMax||nx<x0||nx>=x1)continue;lab[nb]=id;q.push(nb)}}
        out.push({a,x:bx0,y:by0,w:bx1-bx0+1,h:by1-by0+1})}
      out.sort((a,b)=>b.a-a.a);return out.filter(o=>o.a>=Math.max(6,out.length?out[0].a*.18:0))};
    const union=bs=>bs.length?bs.reduce((u,b)=>{const X=Math.min(u.x,b.x),Y=Math.min(u.y,b.y);return {x:X,y:Y,w:Math.max(u.x+u.w,b.x+b.w)-X,h:Math.max(u.y+u.h,b.y+b.h)-Y}}):null;
    const Db=diff('blink');if(!Db)return face;
    const eb=blobs(Db,y0,y0+(y1-y0)*.75).slice(0,2);const eyes=union(eb);if(!eyes)return face;
    const Dm=[diff('talk'),diff('surprised')].filter(Boolean);if(!Dm.length)return face;
    const mb=[];Dm.forEach(D=>mb.push(...blobs(D,eyes.y+eyes.h*.9,y1).slice(0,1)));let mouth=union(mb);
    const bw=(x1-x0);
    if(!mouth||eyes.w<bw*.06||eyes.w>bw*.85||mouth.w<bw*.03||mouth.w>bw*.7||mouth.y<eyes.y+eyes.h*.5)return face;
    const px=b=>({x:b.x/f,y:b.y/f,w:b.w/f,h:b.h/f});const E=px(eyes),M=px(mouth);
    const bx=Math.min(E.x,M.x),by=Math.min(E.y,M.y),bx2=Math.max(E.x+E.w,M.x+M.w),by2=Math.max(E.y+E.h,M.y+M.h);
    return {box:{x:bx-(bx2-bx)*.12,y:by-(by2-by)*.15,w:(bx2-bx)*1.24,h:(by2-by)*1.3},eyes:[E],mouth:M,refined:true,eyeColor:face.eyeColor}}
  catch(e){return face}}

// Load a saved mascot ({mode, image, face, grid, name, greeting}) into a rig.
// Some environments (like the iOS simulator) can't decode WebP; the mobile core sets PIP_IMAGE_FORMAT='png' there
function blankFrame(fr){const b=fr.bbox,c=fr.canvas.getContext('2d',{willReadFrequently:true}),y=Math.round(b.y+b.h*.5),d=c.getImageData(Math.round(b.x),y,Math.max(1,Math.round(b.w)),1).data;for(let i=3;i<d.length;i+=4)if(d[i]>10)return false;return true}
function imgURL(u){const f=typeof window!=='undefined'&&window.PIP_IMAGE_FORMAT;return f&&/\/api\/mascot\?/.test(u)?u+'&fmt='+f:u}
// where the mascot stands in its frame, as fractions, so a board can go under its feet
function trickBox(data){const m=data&&data.atlasMeta,b=m&&m.boxes&&m.boxes[0];return b?{cx:(b.x+b.w/2)/m.size,foot:(b.y+b.h)/m.size,bw:b.w/m.size}:{}}
// the board picture, cut down to just the board
function propCanvas(img){const k=keyOut(img),b=k.bbox,c=canvasOf(Math.max(1,Math.round(b.w)),Math.max(1,Math.round(b.h)));c.getContext('2d').drawImage(k.canvas,b.x,b.y,b.w,b.h,0,0,c.width,c.height);return c}
// Text on the sign pose: fits the words to the sign, a friendly hand-lettered look in the mascot's own ink
function drawSign(ctx,text,x,y,w,h){const pad=Math.min(w,h)*.12,W=w-pad*2,H=h-pad*2;if(W<8||H<8)return;ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#2A2140';
  const words=String(text).split(/\s+/).slice(0,12);let size=H,lines=[words.join(' ')];
  for(;size>6;size*=.92){ctx.font=`800 ${size}px ui-rounded,"SF Pro Rounded","Nunito","Arial Rounded MT Bold",system-ui,sans-serif`;lines=[];let cur='';
    for(const wd of words){const t=cur?cur+' '+wd:wd;if(ctx.measureText(t).width>W&&cur){lines.push(cur);cur=wd}else cur=t}if(cur)lines.push(cur);
    if(lines.length*size*1.08<=H&&lines.every(l=>ctx.measureText(l).width<=W))break}
  const lh=size*1.08,y0=y+h/2-(lines.length-1)*lh/2;ctx.translate(x+w/2,0);ctx.rotate(-.02);lines.forEach((l,i)=>ctx.fillText(l,0,y0+i*lh));ctx.restore()}
// Find the blank sign in a sign pose: the largest bright, plain patch. Returns [x,y,w,h] as fractions of the canvas, or null
function findSign(canvas){const S=160,c=canvasOf(S,S),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(canvas,0,0,S,S);const d=x.getImageData(0,0,S,S).data,m=new Uint8Array(S*S);
  for(let i=0;i<S*S;i++){const r=d[i*4],g=d[i*4+1],b=d[i*4+2],a=d[i*4+3];m[i]=a>200&&r>205&&g>205&&b>205&&Math.max(r,g,b)-Math.min(r,g,b)<28?1:0}
  const seen=new Uint8Array(S*S);let best=null;
  for(let i=0;i<S*S;i++){if(!m[i]||seen[i])continue;const st=[i];seen[i]=1;let n=0,x0=S,y0=S,x1=0,y1=0;
    while(st.length){const j=st.pop(),px=j%S,py=(j/S)|0;n++;if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py;
      for(const k of [j-1,j+1,j-S,j+S])if(k>=0&&k<S*S&&!seen[k]&&m[k]&&Math.abs((k%S)-px)<=1){seen[k]=1;st.push(k)}}
    if(!best||n>best.n)best={n,x0,y0,x1,y1}}
  if(!best||best.n<S*S*.02)return null;const fill=best.n/((best.x1-best.x0+1)*(best.y1-best.y0+1));if(fill<.55)return null;
  return [best.x0/S,best.y0/S,(best.x1-best.x0+1)/S,(best.y1-best.y0+1)/S]}
function loadPoses(rig,data){if(!Array.isArray(data.poses)||!rig.base)return;
  if(!data.only)rig.poseRoles=Object.fromEntries(data.poses.filter(p=>p&&p.role&&p.name).map(p=>[p.role,p.name]));
  rig.poseBoxes=Object.assign(rig.poseBoxes||{},Object.fromEntries(data.poses.filter(p=>p&&p.box&&p.name).map(p=>[p.name,p.box])));
  if(!data.poses.length)return;
  // a pose image may be larger than the mascot's frame (POSE_ROOM times, for props); the frame size comes from the atlas
  const fs=data.atlasMeta&&data.atlasMeta.size;
  rig._posePending=rig._posePending||{};
  const toCanvas=img=>{const L=rig.base.canvas.width,iw=img.naturalWidth||img.width,R=fs?Math.max(1,iw/fs):1,c=canvasOf(Math.round(L*R),Math.round(L*R));c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c};
  for(const p of data.poses.slice(0,40))if(p&&p.name&&p.image)rig._posePending[p.name]=Promise.all([loadImg(imgURL(p.image)),p.image2?loadImg(imgURL(p.image2)).catch(()=>null):null,p.prop?loadImg(imgURL(p.prop)).catch(()=>null):null,...(Array.isArray(p.frames)?p.frames.slice(2,4).map(u=>loadImg(imgURL(u)).catch(()=>null)):[])]).then(([img,img2,prop,...more])=>{rig.addPose(p.name,toCanvas(img),img2?toCanvas(img2):null,{more:more.filter(Boolean).map(toCanvas),once:!!p.once,air:p.air||[],pace:p.pace,...(prop&&p.trick?{trick:p.trick,prop:propCanvas(prop),...trickBox(data)}:{})})}).catch(()=>{}).finally(()=>{delete rig._posePending[p.name]})}
async function mountMascot(rig,data){const r=await mountMascot0(rig,data);loadPoses(rig,data);return r}
async function mountMascot0(rig,data){
  if(data.atlas&&data.atlasMeta&&data.atlasFace&&data.mode!=='simple'){
    try{const img=await loadImg(imgURL(data.atlas)),frames=framesFromAtlas(img,data.atlasMeta);
      if(typeof window!=='undefined'&&!window.PIP_IMAGE_FORMAT&&blankFrame(frames[0])){window.PIP_IMAGE_FORMAT='png';return mountMascot0(rig,data)}
      rig.cfg={name:data.name||'',greeting:data.greeting||`Hi${data.name?", I'm "+data.name:''}!`};
      rig.simple=null;rig.setBase(frames[0]);rig.setFace(data.atlasFace);data.face=data.atlasFace;attachFrames(rig,frames,data.atlasFace);return rig}
    catch(e){/* fall back to preparing the original painting */}}
  const k=keyOut(await loadImg(imgURL(data.image)));rig.cfg={name:data.name||'',greeting:data.greeting||`Hi${data.name?", I'm "+data.name:''}!`};
  if(data.mode==='simple'){rig.setBase(k);rig.setSimple(simpleInfo(data.face,k.canvas));return rig}
  const [c,r]=data.grid||[3,2],frames=splitSheet(k,c,r);rig.simple=null;rig.setBase(frames[0]);const face=refineFace(frames,data.face,SHEET_NAMES);rig.setFace(face);data.face=face;
  attachFrames(rig,frames,face);return rig}
// Prepared poses: the cut-out frames packed into one image, so pages skip the cut-out work.
const ATLAS_MAX=640;
function scaleRects(o,k){if(Array.isArray(o))return o.map(v=>scaleRects(v,k));if(o&&typeof o==='object'){const r={};for(const key in o){const v=o[key];r[key]=(typeof v==='number'&&/^(x|y|w|h)$/.test(key))?v*k:scaleRects(v,k)}return r}return o}
function buildAtlas(frames,face,max){const L=frames[0].canvas.width,size=Math.min(L,max||ATLAS_MAX),k=size/L,cols=4,rows=Math.ceil(frames.length/cols);
  const c=canvasOf(size*cols,size*rows),x=c.getContext('2d');x.imageSmoothingQuality='high';
  frames.forEach((fr,i)=>x.drawImage(fr.canvas,(i%cols)*size,Math.floor(i/cols)*size,size,size));
  return {canvas:c,meta:{v:1,size,cols,n:frames.length,boxes:frames.map(f=>scaleRects(f.bbox,k))},face:scaleRects(face,k)}}
function framesFromAtlas(img,meta){const {size,cols,n,boxes}=meta;
  return boxes.slice(0,n).map((bb,i)=>{const c=canvasOf(size,size);c.getContext('2d').drawImage(img,(i%cols)*size,Math.floor(i/cols)*size,size,size,0,0,size,size);return {canvas:c,bbox:bb}})}
// Encode an atlas for upload: WebP keeps transparency small; browsers without WebP encoding get a smaller PNG.
async function encodeAtlas(frames,face){let a=buildAtlas(frames,face);
  const blobOf=(c,t,q)=>new Promise(r=>c.toBlob(r,t,q));let blob=await blobOf(a.canvas,'image/webp',.9);
  if(!blob||blob.type!=='image/webp'){a=buildAtlas(frames,face,400);blob=await blobOf(a.canvas,'image/png')}
  const b64=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(String(fr.result).split(',')[1]);fr.readAsDataURL(blob)});
  return {atlas:b64,atlasMime:blob.type,atlasMeta:a.meta,atlasFace:a.face}}
const SHEET_NAMES=['neutral','blink','happy','talk','worried','surprised','confused','waveA','waveB','pointL','pointR','talkE'];
const FULL_FRAMES=['waveA','waveB','pointL','pointR'];
// Attach every frame of a split sheet to a rig (expressions as face patches, poses as full frames), with sanity checks.
function framesDiffer(a,b){const S=48,ca=canvasOf(S,S),cb=canvasOf(S,S),xa=ca.getContext('2d',{willReadFrequently:true}),xb=cb.getContext('2d',{willReadFrequently:true});
  xa.drawImage(a.canvas,0,0,S,S);xb.drawImage(b.canvas,0,0,S,S);const da=xa.getImageData(0,0,S,S).data,db=xb.getImageData(0,0,S,S).data;let n=0;
  for(let i=3;i<da.length;i+=4)if(Math.abs(da[i]-db[i])>60)n++;return n>6}
function attachFrames(rig,frames,face){
  frames=frames.map((fr,i)=>i&&FULL_FRAMES.includes(SHEET_NAMES[i])?matchScale(frames[0],fr):fr);
  frames.forEach((fr,i)=>{const n=SHEET_NAMES[i];if(!n||n==='neutral')return;if(FULL_FRAMES.includes(n))rig.addFull(n,fr);else rig.addExpr(n,fr)});
  // a wave pose that's just the neutral pose (dropped by the quality check, or never drawn) means: no painted wave
  if(rig.full.waveA&&!framesDiffer(frames[0],rig.full.waveA)){delete rig.full.waveA;delete rig.full.waveB}
  if(rig.full.waveA&&rig.full.waveB){const a=raisedSide(frames[0],rig.full.waveA,face.box),b=raisedSide(frames[0],rig.full.waveB,face.box);if(!a||!b||a!==b)delete rig.full.waveB}
  const pl=frames[9],pr=frames[10];
  if(pl||pr){const sl=rig.full.pointL&&reachSide(frames[0],rig.full.pointL),sr=rig.full.pointR&&reachSide(frames[0],rig.full.pointR);delete rig.full.pointL;delete rig.full.pointR;
    const byside={};if(sl)byside[sl]=pl;if(sr&&!byside[sr])byside[sr]=pr;
    if(byside.L&&!byside.R)byside.R=mirrorFrame(byside.L);if(byside.R&&!byside.L)byside.L=mirrorFrame(byside.R);
    if(byside.L)rig.addFull('pointL',byside.L);if(byside.R)rig.addFull('pointR',byside.R)}}
// Line up a freshly painted pose with the mascot: same frame size, standing on the same spot, about the same height.
// body: the character's own box in the painting (without held or ridden objects), as [x0,y0,x1,y1] fractions, when known.
// With it the character comes out the same size as the original and props add on around it.
// The result is POSE_ROOM times the frame, with the frame bottom-centre inside it, so props can stick out above and to the sides.
const POSE_ROOM=1.6;
function poseFrame(k,size,box0,scale=1,body=null){const b=k.bbox,S=Math.round(size*POSE_ROOM),ox=(S-size)/2,oy=S-size,c=canvasOf(S,S),x=c.getContext('2d');x.imageSmoothingQuality='high';
  const IW=k.canvas.width,IH=k.canvas.height,bb=body&&{x:body[0]*IW,y:body[1]*IH,w:(body[2]-body[0])*IW,h:(body[3]-body[1])*IH};
  let s=(bb?box0.h/bb.h:Math.min(box0.h/b.h,(box0.w*1.9)/b.w))*scale;s=Math.min(s,S*.98/b.h,S*.98/b.w);
  const w=b.w*s,h=b.h*s,cx=box0.x+box0.w/2+ox,foot=box0.y+box0.h+oy;let dx=bb?cx-(bb.x+bb.w/2-b.x)*s:cx-w/2;dx=Math.max(1,Math.min(S-w-1,dx));const dy=Math.max(1,foot-h);
  x.drawImage(k.canvas,b.x,b.y,b.w,b.h,dx,dy,w,h);c.geo={s,ox:dx-b.x*s,oy:dy-b.y*s,S};return c}
// Second frame of an animated pose: line painting B up with painting A (tiny shifts and size changes between paintings
// make it flicker), then place it exactly where frame A went.
function alignTo(kA,kB){const N=128,W=kA.canvas.width,H=kA.canvas.height,k=N/Math.max(W,H),bb=kA.bbox,ax=(bb.x+bb.w/2)*k,ay=(bb.y+bb.h)*k;
  const mask=(c,dx,dy,sc)=>{const t=canvasOf(N,N),x=t.getContext('2d',{willReadFrequently:true});x.translate(ax+dx,ay+dy);x.scale(sc,sc);x.translate(-ax,-ay);x.drawImage(c,0,0,W*k,H*k);
    const d=x.getImageData(0,0,N,N).data,m=new Uint8Array(N*N);for(let i=0;i<N*N;i++)m[i]=d[i*4+3]>128?1:0;return m};
  const A=mask(kA.canvas,0,0,1);let best={e:1e9,dx:0,dy:0,sc:1};
  for(const sc of [.94,.97,1,1.03,1.06])for(let dy=-6;dy<=6;dy+=2)for(let dx=-6;dx<=6;dx+=2){const B=mask(kB.canvas,dx,dy,sc);let e=0;for(let i=0;i<A.length;i++)e+=A[i]^B[i];if(e<best.e)best={e,dx,dy,sc}}
  // refine by single pixels around the best
  for(let dy=best.dy-1;dy<=best.dy+1;dy++)for(let dx=best.dx-1;dx<=best.dx+1;dx++){const B=mask(kB.canvas,dx,dy,best.sc);let e=0;for(let i=0;i<A.length;i++)e+=A[i]^B[i];if(e<best.e)best={e,dx,dy,sc:best.sc}}
  const out=canvasOf(W,H),x=out.getContext('2d');x.imageSmoothingQuality='high';x.translate(ax/k+best.dx/k,ay/k+best.dy/k);x.scale(best.sc,best.sc);x.translate(-ax/k,-ay/k);x.drawImage(kB.canvas,0,0);
  let n=0;for(const v of A)n+=v;return {canvas:out,overlap:n?1-best.e/(2*n):0}}
function poseFrame2(kA,kB,frameA){const g=frameA.geo,al=alignTo(kA,kB),c=canvasOf(g.S,g.S),x=c.getContext('2d');x.imageSmoothingQuality='high';
  x.drawImage(al.canvas,g.ox,g.oy,al.canvas.width*g.s,al.canvas.height*g.s);c.overlap=al.overlap;return c}
// Frames 3-4 (and 2) of a short move: the pose changes a lot, so line them up by the bottom centre at frame A's scale instead.
function poseFrameSeq(kA,kB,frameA){const g=frameA.geo,a=kA.bbox,b=kB.bbox,c=canvasOf(g.S,g.S),x=c.getContext('2d');x.imageSmoothingQuality='high';
  const dx=g.ox+((a.x+a.w/2)-(b.x+b.w/2))*g.s,dy=g.oy+((a.y+a.h)-(b.y+b.h))*g.s;x.drawImage(kB.canvas,dx,dy,kB.canvas.width*g.s,kB.canvas.height*g.s);return c}
// The free pose pack: painted one by one after a mascot is saved (or later from its page), each kept as a pose with a built-in role
const PACK=[{n:'cheer',role:'success',label:'Cheer'},{n:'cover',role:'cover',label:'Cover eyes'},{n:'ok',role:'ok',label:'Thumbs up'},{n:'shrug',role:'confused',label:'Shrug'},{n:'pointdown',role:'pointdown',label:'Point down'},
  {n:'sign',role:'sign',label:'Hold a sign'},{n:'sit',role:'sit',label:'Sit on things'},{n:'hang',role:'hang',label:'Hang from edges'},{n:'lean',label:'Lean out the window'}];
async function paintPack({id,pass,data,onStep,base=''}){
  const H={'Content-Type':'application/json',...(pass?{'x-pip-pass':pass}:{})},m=data&&data.atlasMeta;if(!m)throw new Error('Save this mascot again on the paint page first, so its poses are prepared.');
  const call=async(url,opt)=>{const r=await fetch(base+url,opt),j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error||r.statusText);e.status=r.status;throw e}return j};
  const enc=async cv=>{let bl=await new Promise(r=>cv.toBlob(r,'image/webp',.9));if(!bl||bl.type!=='image/webp')bl=await new Promise(r=>cv.toBlob(r,'image/png'));
    return {b64:await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(String(fr.result).split(',')[1]);fr.readAsDataURL(bl)}),mime:bl.type}};
  const have=new Set((data.poses||[]).map(p=>p.name)),todo=PACK.filter(p=>p.n==='lean'?!data.lean:!have.has('ck-'+p.n));let done=PACK.length-todo.length,failed=[];onStep&&onStep(done,PACK.length,null);
  for(const p of todo){let ok=false;onStep&&onStep(done,PACK.length,p);
    for(let t=0;t<2&&!ok;t++){try{
      if(p.n==='lean'){const r=await call('/api/paint',{method:'POST',headers:H,body:JSON.stringify({step:'lean',id,pack:'lean'})});
        const k=keyOut(await loadImg(b64ToDataUrl(r.image,r.mime))),b=k.bbox,c=canvasOf(Math.round(b.w),Math.round(b.h));c.getContext('2d').drawImage(k.canvas,b.x,b.y,b.w,b.h,0,0,c.width,c.height);
        const e=await enc(c);await call('/api/mascot?lean=1&id='+encodeURIComponent(id),{method:'PUT',headers:H,body:JSON.stringify({image:e.b64,mime:e.mime})})}
      else{const r=await call('/api/paint',{method:'POST',headers:H,body:JSON.stringify({step:'pose',id,pack:p.n})});
        const k=keyOut(await loadImg(b64ToDataUrl(r.image,r.mime))),fr=poseFrame(k,m.size,m.boxes[0],1,Array.isArray(r.body)?r.body:null),box=p.n==='sign'?findSign(fr):null;
        if(p.n==='sign'&&!box)throw new Error('The sign came out with something on it');
        const e=await enc(fr),name='ck-'+p.n;
        await call(`/api/mascot?id=${encodeURIComponent(id)}&pose=1`,{method:'PUT',headers:H,body:JSON.stringify({name,image:e.b64,mime:e.mime,desc:'Pose pack: '+p.label,...(box?{box}:{})})});
        await call(`/api/mascot?id=${encodeURIComponent(id)}&pose=1`,{method:'PUT',headers:H,body:JSON.stringify({name,role:p.role})})}
      ok=true}catch(e){if([401,402,403,429].includes(e.status))throw e}}
    if(!ok)failed.push(p.label);done++;onStep&&onStep(done,PACK.length,null)}
  return {failed}}
return {PACK,paintPack,findSign,drawSign,poseFrame,poseFrame2,poseFrameSeq,propCanvas,trickBox,loadPoses,reachSide,matchScale,encodeAtlas,buildAtlas,framesFromAtlas,attachFrames,refineFace,mountMascot,PaintRig,keyOut,splitSheet,alignFrames,raisedSide,faceFrom,simpleInfo,loadImg,canvasOf,b64ToDataUrl,canvasB64,SHEET_NAMES,Spring};
}

var paintedEngine=PipPaintedEngine();
(function definePipElement(engine,defaultConfig,painted,origin){
  if(typeof customElements==='undefined'||customElements.get('critter-mascot'))return;
  origin=origin||'https://www.critterkit.com';
  // Wrap a painted rig so it speaks the same language as the vector mascot.
  const adapt=rig=>({rig,get state(){return rig.state},get cfg(){return rig.cfg},get focusEl(){return rig.focusEl},set focusEl(v){rig.focusEl=v},
    get lean(){return rig.lean},set lean(v){rig.lean=v},setState:s=>rig.setState(s),react:(s,ms)=>rig.react(s,ms),say:(t,o)=>rig.say(t,o),
    cover:on=>{rig.cover=!!on},lookAt:(x,y)=>rig.lookAt(x,y),lookAtCaret:i=>rig.lookAtCaret(i),bump:()=>rig.bump(),hop:v=>rig.hop(v),
    point:(x,y)=>rig.point(x,y),unpoint:()=>rig.unpoint(),destroy:()=>rig.destroy(),land:()=>rig.land(),emote:(k,n)=>rig.emote(k,n),flip:(d,l)=>rig.flip(d,l),spin:()=>rig.spin(),bigJump:l=>rig.bigJump(l),landed:()=>rig.landed(),shake:()=>rig.shake(),growPop:(k,ms)=>rig.growPop(k,ms),fade:on=>rig.fade(on),prop:(c,ms)=>rig.prop(c,ms),burst:k=>rig.burst(k),
    pose:(n,ms)=>rig.pose(n,ms),hasPose:r=>!!(rig.poseRoles&&rig.poseRoles[r]&&rig.poses&&rig.poses[rig.poseRoles[r]]),walkStart:d=>rig.walkStart(d),walkStop:()=>rig.walkStop(),stepPhase:(i,p)=>rig.stepPhase(i,p),
    watch(inp){const secret=inp.type==='password';inp.addEventListener('focus',()=>{rig.focusEl=inp;if(secret)rig.cover=true;rig.lookAtCaret(inp)});
      inp.addEventListener('input',()=>{rig.lookAtCaret(inp);rig.bump()});inp.addEventListener('blur',()=>{rig.focusEl=null;if(secret)rig.cover=false})}});
  const RM=engine.RM,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wait=ms=>new Promise(r=>setTimeout(r,ms)),pick=a=>a[Math.floor(Math.random()*a.length)];
  const RATIO=254/240;
  // Seasonal touches that drift around the mascot without changing how it looks. Off by default; the seasonal attribute picks them by date.
  const SEASONS=['snow','leaves','confetti','hearts','bats'];
  const seasonFor=d=>{const m=d.getMonth()+1,day=d.getDate(),h=d.getHours();
    if(m===10&&day>=24)return 'bats';if(m===11)return 'leaves';if((m===12&&day===31&&h>=18)||(m===1&&day===1))return 'confetti';
    if(m===12)return 'snow';if(m===2&&day>=10&&day<=14)return 'hearts';return null};
  function runSeason(cv,kind,host){const x=cv.getContext('2d');let W=0,H=0,dpr=1,last=performance.now(),raf=0,stop=false;const ps=[];
    const N={snow:16,leaves:9,confetti:14,hearts:7,bats:4}[kind]||10,COL={leaves:['#E8833A','#D9502F','#F2B134','#B5562B'],confetti:['#FF6B7A','#6E9BFF','#7DDC8A','#FFC23D','#B58CFF'],hearts:['#FF6B8A','#FF8FA8','#E84A6F']};
    const size=()=>{const r=cv.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,2);const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);if(w!==cv.width||h!==cv.height){cv.width=w;cv.height=h}W=r.width;H=r.height};
    const spawn=fresh=>{const p={x:Math.random()*W,y:fresh?Math.random()*H:-12,r:Math.random()*6,vr:(Math.random()-.5)*2,ph:Math.random()*6.28,s:.7+Math.random()*.6,c:null,vx:0,vy:0};
      if(kind==='snow'){p.vy=12+Math.random()*14;p.s=1.4+Math.random()*2.2}
      else if(kind==='leaves'){p.vy=16+Math.random()*12;p.c=pick(COL.leaves)}
      else if(kind==='confetti'){p.vy=40+Math.random()*30;p.c=pick(COL.confetti)}
      else if(kind==='hearts'){p.y=fresh?Math.random()*H:H+12;p.vy=-(12+Math.random()*10);p.c=pick(COL.hearts)}
      else{p.y=H*(.08+Math.random()*.5);p.x=fresh?Math.random()*W:-14;p.vx=14+Math.random()*10}
      return p};
    size();for(let i=0;i<N;i++)ps.push(spawn(true));
    const frame=now=>{if(stop)return;if(!cv.isConnected){stop=true;return}const dt=Math.min((now-last)/1000,.05);last=now;
      x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,W,H);
      if(host.hasAttribute('data-hidden')){raf=requestAnimationFrame(frame);return}
      for(let i=0;i<ps.length;i++){const p=ps[i];p.ph+=dt;p.y+=p.vy*dt;p.r+=p.vr*dt;
        if(kind==='bats')p.x+=p.vx*dt;else p.x+=Math.sin(p.ph*1.3)*(kind==='leaves'?18:8)*dt;
        if(kind==='hearts'?p.y<-14:kind==='bats'?p.x>W+14:p.y>H+12){ps[i]=spawn(false);continue}
        const a=clamp(Math.min(p.y+12,H-p.y)/(H*.18),0,1)*.85;if(a<=0)continue;x.globalAlpha=a;x.save();x.translate(p.x,p.y);
        if(kind==='snow'){x.beginPath();x.arc(0,0,p.s,0,6.283);x.fillStyle='#fff';x.fill();x.lineWidth=.8;x.strokeStyle='rgba(110,130,170,.65)';x.stroke()}
        else if(kind==='leaves'){x.rotate(p.r+Math.sin(p.ph*2)*.6);x.scale(p.s,p.s);x.fillStyle=p.c;x.beginPath();x.moveTo(0,-7);x.quadraticCurveTo(6,-2,0,7);x.quadraticCurveTo(-6,-2,0,-7);x.fill();
          x.strokeStyle='rgba(90,40,20,.5)';x.lineWidth=.8;x.beginPath();x.moveTo(0,-6);x.lineTo(0,9);x.stroke()}
        else if(kind==='confetti'){x.rotate(p.r*3);x.fillStyle=p.c;x.fillRect(-3,-2,6,4)}
        else if(kind==='hearts'){x.scale(p.s,p.s);x.fillStyle=p.c;x.beginPath();x.moveTo(0,4);x.bezierCurveTo(-7,-1,-5,-7,0,-3);x.bezierCurveTo(5,-7,7,-1,0,4);x.fill()}
        else{const f=Math.sin(p.ph*14)*.8;x.scale(p.s,p.s);x.fillStyle='#3B2A4D';x.beginPath();x.ellipse(0,0,2.6,3.2,0,0,6.283);x.fill();
          for(const sd of [-1,1]){x.beginPath();x.moveTo(0,-1);x.quadraticCurveTo(sd*6,-6*f-2,sd*11,-2*f);x.quadraticCurveTo(sd*7,1,0,2);x.fill()}}
        x.restore()}
      x.globalAlpha=1;raf=requestAnimationFrame(frame)};
    raf=requestAnimationFrame(frame);const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(size):null;if(ro)ro.observe(cv);
    return ()=>{stop=true;cancelAnimationFrame(raf);if(ro)ro.disconnect();x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cv.width,cv.height)}}
  // Pause all mascot motion on this site (WCAG 2.2.2): CritterMotion.pause() / .play(). Remembered per site.
const ckPaused=()=>{if(window.__ckMotion)return window.__ckMotion==='paused';try{return localStorage.getItem('ck-motion')==='paused'}catch(e){return false}};
if(!window.CritterMotion){window.CritterMotion={get paused(){return ckPaused()},
  pause(){this._set('paused')},play(){this._set('')},toggle(){ckPaused()?this.play():this.pause();return ckPaused()},
  _set(v){window.__ckMotion=v||'playing';try{v?localStorage.setItem('ck-motion',v):localStorage.removeItem('ck-motion')}catch(e){}
    document.querySelectorAll('critter-mascot,pip-mascot').forEach(e=>e._applyMotion&&e._applyMotion());document.dispatchEvent(new CustomEvent('critter:motion',{detail:{paused:ckPaused()}}))}}}
class PipMascot extends HTMLElement{
    static get observedAttributes(){return ['state','position','offset','size','mobile-size','seasonal']}
    connectedCallback(){
      if(this._m)return;const root=this.shadowRoot||this.attachShadow({mode:'open'});
      this._anchor=this.hasAttribute('dock')?(this.getAttribute('dock')?document.querySelector(this.getAttribute('dock')):this.parentElement):null;
      this._framing=/^(face|head)$/.test(this.getAttribute('framing')||'')?this.getAttribute('framing'):null;if(this._framing)this._anchor=null;
      this._float=!this._framing&&(!!this._anchor||this.hasAttribute('float')||this.hasAttribute('autopilot'));
      const mid=this.getAttribute('mascot'),isPainted=!!(mid&&painted);this.toggleAttribute('painted',isPainted);this._ratio=isPainted?1.12:254/240;
      root.innerHTML=`<style>:host{display:inline-block;position:relative;width:var(--pip-size,${this._float?'118px':'180px'});vertical-align:bottom;-webkit-tap-highlight-color:transparent}
        svg{width:100%;height:auto;display:block;overflow:visible;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none}
        .bubble{position:absolute;z-index:3;left:50%;bottom:96%;transform:translate(-50%,8px) scale(.82);transform-origin:50% 100%;max-width:220px;width:max-content;background:var(--pip-bubble-bg,#fff);color:var(--pip-bubble-ink,#1B1A26);
          border:2px solid var(--pip-bubble-line,#2A2140);border-radius:16px;padding:7px 12px 8px;font:500 14px/1.35 system-ui,-apple-system,sans-serif;letter-spacing:-.005em;opacity:0;
          transition:opacity .14s ease-out,transform .38s cubic-bezier(.3,1.6,.55,1);pointer-events:none;box-shadow:0 1px 0 rgba(20,20,50,.04),0 10px 24px -12px rgba(20,20,50,.45)}
        .bubble::after{content:"";position:absolute;left:50%;bottom:-7px;width:11px;height:11px;margin-left:-6px;background:inherit;border:solid var(--pip-bubble-line,#2A2140);border-width:0 2px 2px 0;border-bottom-right-radius:3px;transform:rotate(45deg)}
        .bubble.show{opacity:1;transform:translate(-50%,0) scale(1)}
        .bubble.r{left:auto;right:4px;transform:translate(0,8px) scale(.82);transform-origin:85% 100%}.bubble.l{left:4px;transform:translate(0,8px) scale(.82);transform-origin:15% 100%}.bubble.r.show,.bubble.l.show{transform:none}
        .bubble.r::after{left:auto;right:24px}.bubble.l::after{left:30px}
        .bubble.below{bottom:auto;top:94%;transform-origin:50% 0}.bubble.below::after{bottom:auto;top:-7px;transform:rotate(225deg)}
        .bubble:not(.show){transition:opacity .12s ease-in,transform .16s ease-in}
        @media (prefers-reduced-motion: reduce){.bubble,.bubble:not(.show){transition:opacity .12s}}
        canvas[role=img]{position:relative;width:180%;margin-left:-40%;margin-top:-50.4%;aspect-ratio:1.8/1.624;display:block;pointer-events:none}svg[role=img]{position:relative}
        .season{position:absolute;left:-30%;top:-55%;width:160%;height:155%;pointer-events:none}:host([painted]){cursor:pointer;touch-action:manipulation}
        .hide,.peek{display:none;place-items:center;padding:0;cursor:pointer;border:2px solid #2A2140;background:#fff;color:#2A2140;border-radius:50%;font:inherit}
        .hide{position:absolute;top:0;right:-2px;width:28px;height:28px;z-index:2;opacity:0;transition:opacity .15s}
        .hide svg{width:10px;height:10px;cursor:pointer}.peek svg{width:24px;height:24px;cursor:pointer}
        :host([data-hideable]) .hide{display:grid}
        :host([data-hideable]:hover) .hide,.hide:focus-visible,.hide.on{opacity:1}
        .bubble.show~.hide{opacity:0!important;pointer-events:none}
        :host([data-left]) .hide{right:auto;left:-2px}:host([data-left]) .peek{right:auto;left:4px}
        .peek{position:absolute;right:4px;bottom:4px;width:46px;height:46px;box-shadow:0 3px 0 #2A2140;pointer-events:auto}
        :host([data-hidden]){pointer-events:none}
        :host([data-yield]){opacity:.12!important;pointer-events:none!important;transition:opacity .18s}
        :host([data-hidden]) .peek{display:grid}
        :host([data-hidden]) canvas,:host([data-hidden]) svg[role=img],:host([data-hidden]) .bubble,:host([data-hidden]) .hide{visibility:hidden}
        :host([framing]){display:block;overflow:hidden;width:100%;height:auto;aspect-ratio:1;vertical-align:top;contain:paint}
        :host([framing]) canvas[role=img]{position:absolute;margin:0;inset:0;width:100%;height:100%;aspect-ratio:auto;opacity:0;transition:opacity .25s}
        :host([framing][data-framed]) canvas[role=img]{opacity:1}
        :host([framing]) .season{display:none}
        :host([framing][peer]){overflow:visible;contain:none;z-index:2}
        :host([framing][peer]) canvas[role=img]{height:calc(100% + 220px)}
        :host([framing]) .bubble,:host([framing]) .bubble.below{left:50%;right:auto;top:auto;bottom:10px;transform:translate(-50%,4px);max-width:min(240px,86%)}
        :host([framing]) .bubble.show{transform:translate(-50%,0)}:host([framing]) .bubble::after{display:none}
        </style><canvas class="season" part="season" aria-hidden="true"></canvas><div class="bubble" part="bubble" aria-live="polite"></div>${isPainted?'<canvas role="img" aria-label="Animated mascot"></canvas>':'<svg viewBox="0 -22 240 254" role="img"></svg>'}<button class="hide" part="hide" type="button" aria-label="Hide the mascot" title="Hide"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button><button class="peek" part="peek" type="button" aria-label="Show the mascot" title="Show"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#FFD35A" stroke="#2A2140" stroke-width="2"/><circle cx="9" cy="10.5" r="1.5" fill="#2A2140"/><circle cx="15" cy="10.5" r="1.5" fill="#2A2140"/><path d="M8.3 14.6c1.3 1.7 6.1 1.7 7.4 0" stroke="#2A2140" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg></button>`;
      this._season();
      let cfg=defaultConfig;try{const a=this.getAttribute('config');if(a)cfg=JSON.parse(a)}catch(e){}
      const sa=this.getAttribute('sleep-after');
      const onState=(s,why)=>this.dispatchEvent(new CustomEvent('statechange',{detail:{state:s,reason:why||null}}));
      const sleepAfter=sa===null?20000:Number(sa)*1000;let m;
      if(isPainted){if(this._framing)this.setAttribute('framing',this._framing);const rig=new painted.PaintRig(root.querySelector('canvas[role=img]'),{bubble:root.querySelector('.bubble'),fit:.94,pad:.4,padTop:.45,hit:this,sleepAfter,onState});m=this._m=adapt(rig);
        this._ready=fetch(`${this.getAttribute('api')||origin}/api/mascot?id=${encodeURIComponent(mid)}`).then(r=>{if(!r.ok)throw new Error('Mascot not found');return r.json()})
          .then(d=>{{const cv=root.querySelector('canvas[role=img]');if(cv&&d.name)cv.setAttribute('aria-label',`${d.name}, an animated mascot`)}this._rules=Array.isArray(d.rules)?d.rules:[];this._remoteReacts=Array.isArray(d.reacts)?d.reacts:null;if(d.lean&&(this._float||this.hasAttribute('peer'))){const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{rig.leanImg=im};im.src=d.lean}
          if(this._framing&&d.close&&d.close.atlas){this._close=true;d={...d,...d.close,mode:'sheet',poses:[]}}return painted.mountMascot(rig,d)}).then(()=>{if(this._framing)this._frame();this._applyMotion();this.dispatchEvent(new CustomEvent('ready'));this._seen(mid);this._startRules(mid)}).catch(e=>{console.warn('critter-mascot:',e);this.dispatchEvent(new CustomEvent('error',{detail:String(e)}))})}
      else{m=this._m=new engine.Mascot(root.querySelector('svg'),cfg,{bubble:root.querySelector('.bubble'),sleepAfter,onState});this._ready=Promise.resolve()}this._watchView();this._applyMotion();
      const say=m.say.bind(m);m.say=(t,o)=>{this._placeBubble();return say(t,o)};
      // paused motion still shows a new expression or line: draw for a moment, then hold still
      const snap=()=>{const g=m.rig||m;if(ckPaused())g._snapUntil=performance.now()+700};
      for(const k of ['react','setState','pose']){if(typeof m[k]==='function'){const f=m[k].bind(m);m[k]=(...a)=>{const r=f(...a);snap();return r}}}
      const st=this.getAttribute('state');if(st)m.setState(st);
      // Visitors can hide a floating mascot; the choice is remembered on this site. Opt out with the no-hide attribute.
      if(this._float&&!this._anchor&&!this.hasAttribute('no-hide')){
        this.setAttribute('data-hideable','');const KEY='pip-hidden:'+location.host,hb=root.querySelector('.hide'),pb=root.querySelector('.peek');let xT=0;
        const store=v=>{try{v?localStorage.setItem(KEY,'1'):localStorage.removeItem(KEY)}catch(e){}};
        this.hideMascot=()=>{if(this._hiddenByUser)return;const go=()=>{this._hiddenByUser=true;this.setAttribute('data-hidden','');store(1);
            this.dispatchEvent(new CustomEvent('pip:hide'));try{pb.focus({preventScroll:true})}catch(e){}};
          (this._docked||!this._m?Promise.resolve():this.home()).then(go,go)};
        this.showMascot=()=>{if(!this._hiddenByUser)return;this._hiddenByUser=false;this.removeAttribute('data-hidden');store(0);
          this.dispatchEvent(new CustomEvent('pip:show'));try{m.react('wave',1600);m.say("I'm back!",{hold:1200})}catch(e){}};
        hb.addEventListener('pointerdown',e=>e.stopPropagation());hb.addEventListener('click',e=>{e.stopPropagation();this.hideMascot()});
        pb.addEventListener('pointerdown',e=>e.stopPropagation());pb.addEventListener('click',e=>{e.stopPropagation();this.showMascot()});
        this.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;hb.classList.add('on');clearTimeout(xT);xT=setTimeout(()=>hb.classList.remove('on'),3500)});
        try{if(localStorage.getItem(KEY)==='1'){this._hiddenByUser=true;this.setAttribute('data-hidden','')}}catch(e){}}
      if(this._float&&!this._focusOff){const onF=e=>{const t=e.composedPath?e.composedPath()[0]:e.target;if(!t||!t.getBoundingClientRect||this.contains(t)||(this.shadowRoot&&this.shadowRoot.contains(t))){this.removeAttribute('data-yield');return}
          const a=t.getBoundingClientRect(),b=this.getBoundingClientRect(),over=a.right>b.left+8&&a.left<b.right-8&&a.bottom>b.top+8&&a.top<b.bottom-8;this.toggleAttribute('data-yield',over)};
        const onO=()=>setTimeout(()=>{if(!document.activeElement||document.activeElement===document.body)this.removeAttribute('data-yield')},0);
        document.addEventListener('focusin',onF,true);document.addEventListener('focusout',onO,true);this._focusOff=()=>{document.removeEventListener('focusin',onF,true);document.removeEventListener('focusout',onO,true);this._focusOff=null}}
      const greet=()=>this._ready.then(()=>{if(this.hasAttribute('greet')&&this._m){m.react('wave',2400);m.say(this.getAttribute('greeting')||m.cfg.greeting,{hold:2600})}});
      if(this._float){
        // With a home spot on the page, ride along with the page (absolute) so scrolling never lags; otherwise float over the screen (fixed).
        this._abs=!!this._anchor;
        Object.assign(this.style,{position:this._abs?'absolute':'fixed',left:'0',top:'0',margin:'0',zIndex:'2147483000',visibility:'hidden'});this._pin();
        this._pos=[0,0];this._docked=true;
        if(!this._anchor){this._applySize();this.toggleAttribute('data-left',this._place().h==='left')}
        this._onResize=()=>{if(!this._anchor){this._applySize();this._avoidCheck(true)}if(this._docked&&!this._walking){const d=this._dock();this._setPos(d[0],d[1])}};addEventListener('resize',this._onResize);
        // re-check the corner now and then: chat widgets often load a few seconds late
        if(!this._anchor)this._avT=setInterval(()=>{if(!document.hidden&&!this._hiddenByUser)this._avoidCheck()},2500);
        if(!this._anchor&&this.showPopover)this._mdT=setInterval(()=>this._modalCheck(),400);
        if(this._anchor){if(typeof ResizeObserver!=='undefined'){this._aro=new ResizeObserver(this._onResize);this._aro.observe(this._anchor)}
          requestAnimationFrame(()=>{const d=this._dock();this._setPos(d[0],d[1]);this.style.visibility='';setTimeout(greet,500)})}
        else requestAnimationFrame(()=>{this._avoidCheck(true);const d=this._dock();
          if(this._hiddenByUser){this._setPos(d[0],d[1]);this.style.visibility='';this._docked=true;return}
          this.style.visibility='';this._drop(d[0],d[1]).then(()=>{this._docked=true;setTimeout(greet,350)})});
      }else setTimeout(greet,500);
      if(this.hasAttribute('autopilot'))this._ap=autopilot(this);
    }
    disconnectedCallback(){if(this._focusOff)this._focusOff();if(this._vio){this._vio.disconnect();this._vio=null}clearInterval(this._trkT);if(this._mdT){clearInterval(this._mdT);this._mdT=null}if(this._rulesStop){this._rulesStop();this._rulesStop=null}if(this._seasonStop){this._seasonStop();this._seasonStop=null}if(this._ap){this._ap();this._ap=null}if(this._m){this._m.destroy();this._m=null}
      clearInterval(this._avT);if(this._onResize){removeEventListener('resize',this._onResize);removeEventListener('scroll',this._onResize)}if(this._aro)this._aro.disconnect();clearTimeout(this._homeT);this._walkTok=(this._walkTok||0)+1}
    _season(){if(this._seasonStop){this._seasonStop();this._seasonStop=null}const cv=this.shadowRoot&&this.shadowRoot.querySelector('.season');if(!cv)return;
      // off unless asked for: seasonal (or seasonal="auto") picks by date, seasonal="snow" etc. forces one
      const raw=this.getAttribute('seasonal'),a=(raw===null?'off':raw===''?'auto':raw).trim().toLowerCase();if(['off','false','none','no'].includes(a)||RM<1||ckPaused())return;
      const kind=a==='auto'||a==='on'||a==='true'?seasonFor(new Date()):a;if(SEASONS.includes(kind))this._seasonStop=runSeason(cv,kind,this)}
    attributeChangedCallback(n,o,v){if(n==='seasonal'){if(this._m)this._season();return}if(this._m&&n==='state'&&v)return this._m.setState(v);
      if(!this._m||o===v)return;if(n==='size'||n==='mobile-size')this._applySize();if(n==='position')this.toggleAttribute('data-left',this._place().h==='left');
      if(this._float&&!this._anchor){this._avoidCheck(true);if(this._docked&&!this._walking){if(n==='position'||n==='offset')this.home();else{const d=this._dock();this._setPos(d[0],d[1])}}}}
    // Where a floating mascot lives: position="bottom-right" (default) | bottom-left | top-right | top-left, offset="x y" in px
    _place(){const p=(this.getAttribute('position')||'bottom-right').toLowerCase(),o=(this.getAttribute('offset')||'').trim().split(/[\s,]+/).filter(Boolean).map(Number);
      const ox=Number.isFinite(o[0])?o[0]:10,oy=Number.isFinite(o[1])?o[1]:(Number.isFinite(o[0])?o[0]:6);
      return {v:/top/.test(p)?'top':'bottom',h:/left/.test(p)?'left':'right',ox,oy}}
    // size="small | medium | large" or a number of px; mobile-size applies on screens under 600px wide
    _applySize(){const map={small:92,medium:118,large:150},pick=v=>v==null||v===''?null:(map[v]||(Number.isFinite(+v)?+v:null));
      const px=(innerWidth<600&&pick(this.getAttribute('mobile-size')))||pick(this.getAttribute('size'));
      if(px)this.style.setProperty('--pip-size',px+'px')}
    // Step aside for chat bubbles, cookie banners and other things pinned in the same corner
    // A modal <dialog> sits in the browser's top layer, above any z-index. Join that layer (as a manual popover) while one is open so Pip stays visible over it.
    _modalCheck(){let list;try{list=[...document.querySelectorAll('dialog:modal,[popover]:popover-open')].filter(n=>n!==this&&!this.contains(n));const fs=document.fullscreenElement;if(fs&&fs!==this)list.push(fs);
        // Overlays built from plain elements with a huge z-index can still cover Pip. If something is painted over his middle, treat it like a modal while it stays up.
        if(this._occ&&(!this._occ.isConnected||!this._occ.getClientRects().length))this._occ=null;
        if(!this._occ&&!this.hasAttribute('data-hidden')&&this.style.visibility!=='hidden'){const r=this.getBoundingClientRect();if(r.width&&r.bottom>0&&r.top<innerHeight){
          const hits=document.elementsFromPoint(r.left+r.width/2,r.top+r.height*.55),i=hits.indexOf(this);
          if(i>0){let o=hits[0];while(o.parentElement&&o.parentElement!==document.body&&getComputedStyle(o).position!=='fixed')o=o.parentElement;this._occ=o}}}
        if(this._occ)list.push(this._occ)}catch(e){return}
      if(list.length){if(!this.hasAttribute('popover')){this.setAttribute('popover','manual');Object.assign(this.style,{right:'auto',bottom:'auto',border:'0',padding:'0',background:'transparent',overflow:'visible',maxWidth:'none',maxHeight:'none'});this._pin()}
        const was=this._modalOn||[];   // something new opened on top: step back in front of it
        if(list.length!==was.length||list.some((n,i)=>n!==was[i])){this._modalOn=list;if(list.some(n=>!was.includes(n))||!this.matches(':popover-open'))try{if(this.matches(':popover-open'))this.hidePopover();this.showPopover()}catch(e){}}}
      else if(this._modalOn){this._modalOn=null;try{this.hidePopover()}catch(e){}this.removeAttribute('popover')}}
    _avoidCheck(force){if(!this._float||this._anchor||this.getAttribute('avoid')==='false')return;const p=this._place(),[w,h]=this._size();
      const x0=p.h==='left'?p.ox:innerWidth-w-p.ox,xs=[x0+w*.2,x0+w*.5,x0+w*.8],bottom=p.v==='bottom';
      const ys=bottom?[innerHeight-p.oy-6,innerHeight-p.oy-h*.35,innerHeight-p.oy-h*.7]:[p.oy+6,p.oy+h*.35,p.oy+h*.7];
      const pinned=el=>{for(let e=el,i=0;e&&e!==document.body&&e!==document.documentElement&&i<8;e=e.parentElement,i++){const ps=getComputedStyle(e).position;if(ps==='fixed'||ps==='sticky')return e}return null};
      let lift=0;
      for(const x of xs)for(const y of ys){if(x<0||y<0||x>innerWidth||y>innerHeight)continue;
        for(const el of document.elementsFromPoint(x,y)){if(el===this||this.contains(el))continue;const f=pinned(el);if(!f)continue;const r=f.getBoundingClientRect();
          if(r.height>innerHeight*.6||r.width<8||r.height<8)continue;
          const need=bottom?innerHeight-r.top+8-p.oy:r.bottom+8-p.oy;if(need>lift)lift=need;break}}
      lift=Math.min(Math.max(0,lift),innerHeight*.5);const changed=Math.abs(lift-(this._lift||0))>2;this._lift=lift;
      if(changed&&!force&&this._docked&&!this._walking&&this._m){const d=this._dock();this.walkTo(d[0],d[1],{ms:420}).then(()=>{if(!this._walking)this._docked=true})}}
    _size(){const w=this.getBoundingClientRect().width||118;return [w,w*(this._ratio||RATIO)]}
    _dock(){const [w,h]=this._size();if(this._anchor){const r=this._anchor.getBoundingClientRect();return [r.left+r.width/2-w/2,r.bottom-h]}
      const p=this._place(),L=this._lift||0;return [p.h==='left'?p.ox:innerWidth-w-p.ox,p.v==='top'?p.oy+L:innerHeight-h-p.oy-L]}
    // Positions are given in screen coordinates; when riding along with the page they're stored relative to the positioned parent.
    _origin(){if(!this._abs)return [0,0];const p=this.offsetParent;
      if(!p||(p===document.body&&getComputedStyle(p).position==='static'))return [-scrollX,-scrollY];
      const r=p.getBoundingClientRect();return [r.left+p.clientLeft,r.top+p.clientTop]}
    get _pos(){const o=this._origin(),r=this._rel||[0,0];return [r[0]+o[0],r[1]+o[1]]}
    set _pos(v){const o=this._origin();this._rel=[v[0]-o[0],v[1]-o[1]]}
    // Sites sometimes force styles on every element (*{position:relative!important}). Inline !important beats that, so Pip's placement always holds.
    _pin(){if(!this._float)return;for(const p of ['position','left','top','right','bottom','margin','z-index','inset','border','padding','background','overflow','max-width','max-height']){const v=this.style.getPropertyValue(p);if(v)this.style.setProperty(p,v,'important')}
      this.style.setProperty('transition','none','important');this.style.setProperty('animation','none','important')}
    // The thing it's on moved (an app scrolled under it): move along by the same amount, mid-walk too
    _shift(dx,dy){if(!dx&&!dy)return;const dr=this._drift||(this._drift=[0,0]);dr[0]+=dx;dr[1]+=dy;if(!this._walking){const p=this._pos;this._setPos(p[0]+dx,p[1]+dy)}}
    _setPos(x,y){this._pos=[x,y];if(this._float)this.style.setProperty('transform',`translate(${this._rel[0]}px,${this._rel[1]}px)`,'important');else this.style.transform=`translate(${this._rel[0]}px,${this._rel[1]}px)`;this._placeBubble()}
    // framing="face" or "head": zoom the painted canvas so the face (or the whole head) fills this element, which the page sizes
    _frame(){const g=this._m&&this._m.rig,cv=this.shadowRoot.querySelector('canvas[role=img]');if(!g||!cv)return;g.lookFromFace=true;
      const fit=()=>{const hw=this.clientWidth,hh=this.clientHeight;if(!hw||!hh)return;
        g.view={W:600,ox:0,oy:0};g._resize();const f=g.faceRect();if(!f){g.view=null;g._resize();return}
        const B=f.body,head=this._framing==='head';let bx,by,bw,bh;
        let k,ox,oy;
        if(head){const top=Math.max(B.y,f.y-f.h*1.1),bot=f.y+f.h*1.35,w=Math.min(B.w,Math.max(f.w*1.9,(bot-top)*.9)),bw=w,by=top-(bot-top)*.06,bh=(bot-top)*1.12,bx=f.x+f.w/2-w/2;
          k=Math.min(hw/bw,hh/bh);ox=hw/2-(bx+bw/2)*k;oy=(hh-bh*k)/2-by*k}
        else if(this._close){// close-up sheet: the bust's flat bottom sits on the bottom edge, the head fills the frame with a little air above
          k=Math.min(hh*.92/B.h,hw*.96/B.w);ox=hw/2-(f.x+f.w/2)*k;oy=hh-(B.y+B.h)*k+1}
        else{// face: the character peeks up into the frame. The whole top of the head shows with a little air above it, the face sits big in the middle, and the body runs off the bottom edge
          const top=B.y,chin=f.y+f.h*1.3,hwid=Math.min(B.w,Math.max(f.w*1.7,(chin-top)*.95));
          k=Math.min(hh*.84/(chin-top),hw*.92/hwid);ox=hw/2-(f.x+f.w/2)*k;oy=hh*.08-top*k}
        g.view={W:600*k,ox,oy};g.sill=this.hasAttribute('peer')?hh:0;g._resize();this.setAttribute('data-framed','')};
      fit();if(typeof ResizeObserver!=='undefined'&&!this._fro){this._fro=new ResizeObserver(()=>fit());this._fro.observe(this)}
      // peer: now and then, while nothing else is going on, lean out over the bottom edge and look down at the page
      if(this.hasAttribute('peer')&&!this._peerIv){const next=()=>{this._peerIv=setTimeout(()=>{const busy=g.state!=='idle'||(g.bubble&&g.bubble.classList.contains('show'))||performance.now()-(g.lastPointer||0)<1500||document.hidden;
          if(!busy)g.peer(2400+Math.random()*1200);next()},(this._peered?16000:5000)+Math.random()*9000);this._peered=1};next()}}
    peer(ms){const g=this._m&&this._m.rig;if(g&&g.peer)g.peer(ms)}
    _placeBubble(){const b=this.shadowRoot&&this.shadowRoot.querySelector('.bubble');if(!b||this._framing)return;const r=this.getBoundingClientRect(),c=r.left+r.width/2;
      b.classList.toggle('below',r.top-this._view().t<90);b.classList.toggle('r',c>innerWidth*.6);b.classList.toggle('l',c<innerWidth*.4)}
    // entrance: falls in from above the screen and lands with a squash and a puff of dust
    // Tells the mascot's owner it's live on their site (their "My mascot" page shows "Seen on yoursite.com"). Once a day per browser; sends only the mascot id.
    _seen(mid){try{const h=location.hostname;if(!/^https?:$/.test(location.protocol)||/(^|\.)critterkit\.com$|\.vercel\.app$|^localhost$|^127\./.test(h)||this.hasAttribute('no-ping'))return;
      const k='ck-seen:'+mid,d=new Date().toISOString().slice(0,10);if(localStorage.getItem(k)===d)return;localStorage.setItem(k,d);
      fetch(`${this.getAttribute('api')||origin}/api/seen?id=${encodeURIComponent(mid)}`,{method:'POST',mode:'no-cors',keepalive:true}).catch(()=>{})}catch(e){}}
    // No-code moments set up on the mascot's page: "when someone visits /thank-you, play first-purchase".
    // Triggers: visit (a path, * wildcards), click (button or link text), text (words that appear on the page). Opt out with no-rules.
    _startRules(mid){if(this.hasAttribute('no-rules'))return;const R=()=>this._rules||[];
      const norm=t=>String(t||'').replace(/\s+/g,' ').trim().toLowerCase();
      const KEY=id=>'ck-rule:'+mid+':'+id,done=id=>{try{return localStorage.getItem(KEY(id))==='1'}catch(e){return false}},mark=id=>{try{localStorage.setItem(KEY(id),'1')}catch(e){}};
      const findByText=txt=>{const n=norm(txt);for(const el of document.querySelectorAll('button,a,[role=button],input[type=submit],input[type=button],label,h1,h2,h3')){
        if(el===this||!el.getClientRects().length)continue;const v=norm(el.innerText||el.value||el.getAttribute('aria-label'));if(v&&v.includes(n))return el}return null};
      // In an iOS app the taps and screens come from Swift (Critter.tapped / .critterScreen), with where each .critterTarget is
      const nativeEl=txt=>{const n=norm(txt),T=this._nativeTargets||{};const k=Object.keys(T).find(k=>norm(k)===n)||Object.keys(T).find(k=>n&&(norm(k).includes(n)||n.includes(norm(k))));if(!k)return null;const r=T[k];
        return{scrollIntoView(){},getClientRects(){return[1]},getBoundingClientRect(){return{left:r.x,top:r.y,right:r.x+r.w,bottom:r.y+r.h,width:r.w,height:r.h,x:r.x,y:r.y}}}};
      this._ruleHit=(kind,value,targets)=>{if(targets)this._nativeTargets=targets;const v=norm(value);if(!v)return;
        R().filter(r=>kind==='click'?r.when.type==='click'&&v.includes(norm(r.when.value)):kind==='visit'&&r.when.type==='visit'&&pathOk(r.when.value,value)).forEach(r=>setTimeout(()=>fire(r),kind==='visit'?600:0))};
      const fire=r=>{if(!this._m||this._hiddenByUser)return;if(r.once){if(done(r.id))return;mark(r.id)}const t=r.then||{};
        this.dispatchEvent(new CustomEvent('pip:rule',{detail:{id:r.id,when:r.when,then:t}}));
        const mv=['across','left','right','center'].includes(t.move)?t.move:null;if(mv)setTimeout(()=>this.glide(mv,1500,true),t.type==='moment'?700:150);
        if(t.type==='moment')this.moment(t.name,Object.assign({},t.say?{say:t.say}:{},t.count!=null?{count:t.count}:{}));
        else if(t.type==='say')this._m.say(t.text,{hold:2800});
        else if(t.type==='point'){const el=findByText(t.target)||nativeEl(t.target);if(el)this.point(el,t.text||undefined);else if(t.text)this._m.say(t.text,{hold:2600})}
        else if(t.type==='pose'){this.pose(t.name,mv?4200:3000);if(t.say)this._m.say(t.say,{hold:2600})}
        else if(t.type==='play')this.play(t.steps)};
      const pathOk=(pat,at)=>{const p=((at!=null?'/'+String(at).replace(/^\/+/,''):location.pathname).replace(/\/+$/,'')||'/').toLowerCase();pat=String(pat||'').trim();try{if(/^https?:/i.test(pat))pat=new URL(pat).pathname}catch(e){}
        pat=(pat.split(/[?#]/)[0].replace(/\/+$/,'')||'/').toLowerCase();if(pat[0]!=='/')pat='/'+pat;
        if(pat.includes('*'))return new RegExp('^'+pat.split('*').map(x=>x.replace(/[.+?^${}()|[\]\\]/g,'\\$&')).join('.*')+'$').test(p);return p===pat};
      const seenText=new Set();let lastPath=null,q=0;
      const scan=()=>{q=0;const textRules=R().filter(r=>r.when.type==='text');if(!textRules.length||!document.body)return;const body=norm(document.body.innerText);
        for(const r of textRules)if(!seenText.has(r.id)&&body.includes(norm(r.when.value))){seenText.add(r.id);fire(r)}};
      const visit=()=>{const p=location.pathname;if(p===lastPath)return;lastPath=p;seenText.clear();
        for(const r of R())if(r.when.type==='visit'&&pathOk(r.when.value))setTimeout(()=>fire(r),900);setTimeout(scan,1300)};
      const click=e=>{const el=e.target&&e.target.closest&&e.target.closest('button,a,[role=button],input[type=submit],input[type=button]');if(!el||el===this)return;
        const v=norm(el.innerText||el.value||el.getAttribute('aria-label'));if(!v)return;
        const match=()=>R().filter(r=>r.when.type==='click'&&v.includes(norm(r.when.value)));
        // the tap that brings someone back to the tab also starts a refresh: wait for it so a just-added moment isn't missed.
        // And a tap that matches nothing checks once for new moments (at most every 15s), in case one was just added.
        const go=()=>{const hit=match();if(hit.length)return hit.forEach(fire);if(refresh(15000))pending.then(()=>match().forEach(fire))};
        if(pending)pending.then(go);else go()};
      visit();const iv=setInterval(visit,700);document.addEventListener('click',click,true);
      const mo=typeof MutationObserver!=='undefined'?new MutationObserver(()=>{if(!q&&R().some(r=>r.when.type==='text'))q=setTimeout(scan,600)}):null;
      if(mo&&document.body)mo.observe(document.body,{childList:true,subtree:true,characterData:true});
      // pick up moments (and poses) added on the mascot's page when someone comes back to the tab, at most once every 20s
      let lastFetch=Date.now(),pending=null;const api=this.getAttribute('api')||origin;
      const refresh=(gap=20000)=>{if(typeof gap!=='number')gap=20000;if(document.hidden||pending||Date.now()-lastFetch<gap)return false;lastFetch=Date.now();
        pending=fetch(`${api}/api/mascot?id=${encodeURIComponent(mid)}&r=${Math.floor(Date.now()/15000)}`).then(r=>r.ok?r.json():null).then(d=>{if(!d)return;if(Array.isArray(d.rules))this._rules=d.rules;if('reacts' in d)this._remoteReacts=Array.isArray(d.reacts)?d.reacts:null;
          const rig=this._m&&this._m.rig,have=rig&&rig.poses||{};if(rig&&painted&&painted.loadPoses&&Array.isArray(d.poses))(rig.poseRoles=Object.fromEntries(d.poses.filter(p=>p.role).map(p=>[p.role,p.name])),painted.loadPoses(rig,{only:true,atlasMeta:d.atlasMeta,poses:d.poses.filter(p=>!have[p.name])}))}).catch(()=>{}).finally(()=>{pending=null});return true};
      document.addEventListener('visibilitychange',refresh);addEventListener('focus',refresh);
      this._rulesStop=()=>{clearInterval(iv);clearTimeout(q);document.removeEventListener('click',click,true);mo&&mo.disconnect();document.removeEventListener('visibilitychange',refresh);removeEventListener('focus',refresh)}}
    // Show one of the mascot's custom poses (painted on its page) for ms milliseconds. Returns 0 if it doesn't have that pose.
    pose(name,ms=2600){return this._m&&this._m.pose?this._m.pose(String(name),ms)||0:0}
    _drop(x,y){const m=this._m,y0=-this._size()[1]-30,ms=RM<1?260:560,tok=this._walkTok=(this._walkTok||0)+1;this._setPos(x,y0);
      if(!m||!m.land){return this.walkTo(x,y,{ms:700,hops:false})}
      return new Promise(res=>{const t0=performance.now();const step=now=>{if(tok!==this._walkTok||!this._m)return res();const p=clamp((now-t0)/ms,0,1);
        this._setPos(x,y0+(y-y0)*p*p);if(p<1)requestAnimationFrame(step);else{m.land();res()}};requestAnimationFrame(step)})}
    walkTo(x,y,{ms,hops=true}={}){
      if(!this._float||!this._m||this._hiddenByUser)return Promise.resolve();const m=this._m,[x0,y0]=this._pos,dist=Math.hypot(x-x0,y-y0);
      const tok=this._walkTok=(this._walkTok||0)+1;this._docked=false;const dr=this._drift||(this._drift=[0,0]),d0=[dr[0],dr[1]];
      if(dist<3||ckPaused()){this._setPos(x,y);return Promise.resolve()}
      ms=ms||clamp(dist/.6,380,1500);if(RM<1)ms=Math.min(ms,300);this._walking=true;m.lean=Math.sign(x-x0)*9;const gait=!!m.walkStart&&dist>30,hopper=gait&&!!m.stepPhase&&RM===1;let n=1,hh=0;if(gait){m.walkStart(x-x0||1);hops=false}
      if(hopper){const sz=this._size?this._size()[1]:120;n=Math.max(2,Math.round(dist/Math.max(70,sz*.7)));ms=clamp(n*175,380,1300);hh=clamp(sz*.1,7,17)}
      return new Promise(res=>{const t0=performance.now();let lastHop=-1e9;
        const step=now=>{if(tok!==this._walkTok||!this._m){this._walking=false;if(gait&&m.walkStop)m.walkStop();return res()}
          const p=clamp((now-t0)/ms,0,1);let e,yo=0;{const g=m.rig||m;g._movingAt=now}
          if(hopper){const f=p*n,i=Math.min(Math.floor(f),n-1),q=f-i;e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;e=.35*p+.65*e;yo=-Math.sin(q*Math.PI)*hh*(i===0||i===n-1?.75:1);m.stepPhase(i,q)}
          else e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
          this._setPos(x0+(x-x0)*e+dr[0]-d0[0],y0+(y-y0)*e+yo+dr[1]-d0[1]);
          if(hops&&now-lastHop>300&&p<.85){m.hop(150);lastHop=now}
          if(p<1)requestAnimationFrame(step);else{m.lean=0;if(gait)m.walkStop();this._walking=false;res()}};
        requestAnimationFrame(step)})}
    async goTo(el,{mode='point',text,state,stay}={}){if(this._hiddenByUser)return;
      // A framed close-up stays put: it turns its eyes to the target and talks instead of walking over
      if(this._framing&&el&&this._m){const t=this._visibleTarget(el),r=t.getBoundingClientRect(),g=this._m.rig||this._m;g.lookAt(r.left+r.width/2,r.top+r.height/2);g.focusLook=performance.now()+4000;
        if(state)this._m.setState(state);if(text)this._m.say(text);return}
      if(!this._float||!el||!this._m)return;clearTimeout(this._homeT);this._goAt=Date.now();this._m.unpoint();
      const id=this._goAt;clearInterval(this._trkT);el=this._visibleTarget(el);
      // Let the page finish moving first (keyboard opening, popups resizing, the browser scrolling to the field), then make sure the field is really in view
      await this._settle(el);if(this._goAt!==id)return;
      if(!this._fullyVisible(el)){try{el.scrollIntoView({block:'center',inline:'nearest',behavior:'auto'})}catch(e){el.scrollIntoView()}await this._settle(el);if(this._goAt!==id)return}
      let r=this._box(el);
      const [w,h]=this._size();let x,y,level=true;
      if(mode==='sit'){const v=this._view();x=clamp(r.left+r.width/2-w/2,v.l+4,v.r-w-4);y=clamp(r.top-h*.93+4,v.t+4,v.b-h-4)}
      else{const p=this._bestSpot(el,r,w,h);x=p.x;y=p.y;level=p.level}
      await this.walkTo(x,y);if(!this._m)return;
      if(mode==='point'){const c=this._box(el);if(level||(this._m.hasPose&&this._m.hasPose('point')))this._m.point(c.left+c.width/2,c.top+c.height/2);else this._m.lookAt(c.left+c.width/2,c.top+c.height/2)}
      if(state)this._m.react(state,2600);if(text)this._m.say(text,{hold:2600});
      if(this._goAt===id)this._track(el,mode,id);
      if(!stay)this._homeT=setTimeout(()=>this.home(),Math.max(3400,(text||'').length*45+2600))}
    // The part of the screen people can actually see (visual viewport: excludes the phone keyboard and pinch zoom)
    _view(){const vv=window.visualViewport;return vv?{l:vv.offsetLeft,t:vv.offsetTop,r:vv.offsetLeft+vv.width,b:vv.offsetTop+vv.height}:{l:0,t:0,r:innerWidth,b:innerHeight}}
    // Hidden or zero-size fields (custom checkboxes, inputs styled away): point at their label or the nearest visible box instead
    _visibleTarget(el){const ok=n=>{if(!n||!n.getClientRects||!n.getClientRects().length)return false;if(n.checkVisibility&&!n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}))return false;const r=n.getBoundingClientRect();if(r.width<4||r.height<4)return false;
        const cs=getComputedStyle(n);return cs.visibility!=='hidden'&&cs.opacity!=='0'};
      if(ok(el))return el;
      const det=el.closest&&el.closest('details:not([open])');if(det){const sm=det.querySelector(':scope>summary');if(ok(sm))return sm}
      const lb=(el.labels&&el.labels[0])||(el.id&&document.querySelector('label[for="'+(window.CSS&&CSS.escape?CSS.escape(el.id):el.id)+'"]'));if(ok(lb))return lb;
      let p=el.parentElement;while(p&&p!==document.body){if(ok(p))return p;p=p.parentElement}return el}
    // Where the target really is: for a wide block (a summary row, a label, an error line) use the box around its text, so Pip points at the words, not at empty space
    _box(el){const r=el.getBoundingClientRect();if(/^(INPUT|SELECT|TEXTAREA|BUTTON|IMG|CANVAS|VIDEO)$/.test(el.tagName)||r.width<200)return r;
      try{const g=document.createRange();g.selectNodeContents(el);const q=g.getBoundingClientRect();if(q.width>8&&q.height>4&&q.width<r.width*.7)return q}catch(e){}return r}
    // Visible = inside the visible screen AND not cut off by any scrolling box it sits in (a scrolling popup, a side panel)
    _fullyVisible(el){const r=el.getBoundingClientRect(),v=this._view();let t=Math.max(r.top,v.t+8),b=Math.min(r.bottom,v.b-8),l=Math.max(r.left,v.l),rt=Math.min(r.right,v.r);
      let p=el.parentElement;while(p&&p!==document.body&&p!==document.documentElement){const cs=getComputedStyle(p);
        if(/(auto|scroll|hidden|clip)/.test(cs.overflowY+cs.overflowX)){const c=p.getBoundingClientRect();t=Math.max(t,c.top);b=Math.min(b,c.bottom);l=Math.max(l,c.left);rt=Math.min(rt,c.right)}
        if(cs.position==='fixed')break;p=p.parentElement}
      const need=Math.min(r.height,60)*.9;return b-t>=need&&rt-l>=Math.min(r.width,60)*.5}
    // Wait until the field and the visible screen stop moving (two calm checks in a row). Phones get a short head start for the keyboard to begin opening.
    async _settle(el){const t0=Date.now(),soft=matchMedia('(pointer: coarse)').matches&&/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName||'')?380:0;let last='',calm=0;
      while(Date.now()-t0<1100){await wait(70);const r=el.getBoundingClientRect(),v=this._view(),k=[r.left,r.top,r.width,r.height,v.t,v.b].map(Math.round).join();
        if(k===last){if(++calm>=2&&Date.now()-t0>=soft)return}else{calm=0;last=k}}}
    // While pointing, stay with the field: if it moves (keyboard, popup resize, scrolling) or Pip ends up off the visible screen, re-place and point again
    _track(el,mode,id){clearInterval(this._trkT);let last=this._box(el),moving=false;const t0=Date.now();
      this._trkT=setInterval(async()=>{if(this._goAt!==id||!el.isConnected||this._hiddenByUser||Date.now()-t0>9000||!this._m){clearInterval(this._trkT);return}
        if(moving||this._walking)return;const r=this._box(el),v=this._view(),[w,h]=this._size(),p=this._pos;
        if(r.bottom<v.t||r.top>v.b){clearInterval(this._trkT);return}   // they scrolled it away themselves: let them
        const moved=Math.abs(r.top-last.top)>8||Math.abs(r.left-last.left)>8,off=p[1]<v.t-6||p[1]+h>v.b+6||p[0]<v.l-6||p[0]+w>v.r+6;
        if(!moved&&!off)return;last=r;moving=true;const s=mode==='sit'?{x:clamp(r.left+r.width/2-w/2,v.l+4,v.r-w-4),y:clamp(r.top-h*.93+4,v.t+4,v.b-h-4),level:true}:this._bestSpot(el,r,w,h);
        await this.walkTo(s.x,s.y,{ms:260});moving=false;if(this._goAt!==id||!this._m)return;
        if(mode==='point'){const c=this._box(el);if(s.level||(this._m.hasPose&&this._m.hasPose('point')))this._m.point(c.left+c.width/2,c.top+c.height/2);else this._m.lookAt(c.left+c.width/2,c.top+c.height/2)}},150)}
    // Smart placement: try spots around the target and pick the one that stays on screen and covers the least (buttons, fields, text).
    _bestSpot(el,r,w,h){const vv=window.visualViewport,top=vv?vv.offsetTop:0,bottom=Math.min(vv?vv.offsetTop+vv.height:innerHeight,this._kbTop||Infinity),ly=r.top+r.height/2-h*.6;
      const C=[[r.right+4,ly,0,1],[r.left-w-4,ly,.5,1],[r.right-w*.92,ly,2,1],[r.left-w*.08,ly,2.5,1],[r.right-w-6,r.top-h*.93+4,4,0],[r.right-w-6,r.bottom+2,4.5,0]];
      const isEl=el&&typeof el.contains==='function',canSee=typeof document.elementsFromPoint==='function',skip=n=>n===this||this.contains(n)||n===document.body||n===document.documentElement;
      const BUSY='a,button,input,select,textarea,label,summary,[role=button],[role=link],[contenteditable]';let best=null;
      for(const [cx,cy,base,lv] of C){const x=clamp(cx,(vv?vv.offsetLeft:0)+4,(vv?vv.offsetLeft+vv.width:innerWidth)-w-4),y=clamp(cy,top+4,Math.max(top+4,bottom-h-4));let cost=base+Math.hypot(x-cx,y-cy)/12;
        if(canSee)for(let i=0;i<5;i++)for(let j=0;j<5;j++){const hit=document.elementsFromPoint(x+w*(.2+i*.15),y+h*(.2+j*.15)).find(n=>!skip(n));if(!hit)continue;
          if(isEl&&(hit===el||el.contains(hit)))cost+=.7;else if(hit.closest(BUSY))cost+=.6;else if([...hit.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))cost+=.25}
        if(!best||cost<best.cost)best={x,y,cost,level:!!lv}}
      return best}
    // Phones: hop onto the focused field so the keyboard doesn't hide the mascot
    // Switch between floating over the screen (fixed) and riding along with the page (absolute), keeping the same spot
    // Which kinds of reactions autopilot uses. autopilot (all) | autopilot="minimal" | autopilot="forms typing" (only these) | autopilot="-extras -nudges" (all but these).
    // A plain autopilot attribute follows the switches saved on the My mascot page; a value written in code always wins.
    reacts(k){const v=(this.getAttribute('autopilot')||'').trim().toLowerCase();if(this._reactsKey!==v+'|'+(this._remoteReacts||'')){this._reactsKey=v+'|'+(this._remoteReacts||'');this._reactSet=parseReacts(v,this._remoteReacts)}return this._reactSet.has(k)}
    // Stop drawing while the mascot is scrolled out of view (inline mascots on long pages)
    _watchView(){if(this._vio||typeof IntersectionObserver==='undefined')return;this._vio=new IntersectionObserver(es=>{this._inView=es[es.length-1].isIntersecting;this._applyMotion()});this._vio.observe(this)}
    _applyMotion(){const g=this._m&&(this._m.rig||this._m),p=ckPaused();if(g){g.paused=this._inView===false||p;if(p)g._snapUntil=performance.now()+900}
      if(p){if(this._seasonStop){this._seasonStop();this._seasonStop=null}}else if(!this._seasonStop&&this.shadowRoot)this._season()}
    _setAbs(abs){if(!!this._abs===abs)return;const p=this._pos;this._abs=abs;this.style.setProperty('position',abs?'absolute':'fixed','important');this._setPos(p[0],p[1])}
    _perch(el){if(this._hiddenByUser||!this._float||!this._m||!el||!el.isConnected)return Promise.resolve();
      // While perched, ride along with the page so the keyboard sliding things around can't knock the mascot off the field
      if(!this._anchor)this._setAbs(true);
      const vv=window.visualViewport,r=el.getBoundingClientRect(),[w,h]=this._size(),top=vv?vv.offsetTop:0;
      let x=clamp(r.right-w-6,4,innerWidth-w-4),y=r.top-h*.93+4;
      if(y<top+2)y=r.bottom+2;
      this._perched=el;clearTimeout(this._homeT);
      if(Math.hypot(x-this._pos[0],y-this._pos[1])<3)return Promise.resolve();
      return this.walkTo(x,y,{ms:Math.min(520,Math.max(260,Math.hypot(x-this._pos[0],y-this._pos[1])))})}
    // stop any peek in progress and put everything it changed back
    _endPeek(){if(!this._peekEl)return;cancelAnimationFrame(this._clipRaf);const g=this._m&&this._m.rig,cv=this.shadowRoot.querySelector('canvas[role=img]'),bub=this.shadowRoot.querySelector('.bubble');
      if(cv)cv.style.clipPath='';if(bub)bub.style.marginBottom='';if(g){g.sill=0;g.leanX=null;g.leanMaxW=0;g._peer=null;if(g.sideT)g.sideT.t=0}this._peekEl=null;this.style.opacity='';this.style.transition=''}
    // straight back to the corner with no walk (while faded out), so it can fade back in right away
    _snapHome(){clearTimeout(this._homeT);this._endPeek();clearInterval(this._trkT);this._perched=null;if(!this._float||!this._m)return;this._m.unpoint();
      this._walkTok=(this._walkTok||0)+1;this._walking=false;const k=this._kbSpot&&this._kbSpot();if(this._abs&&!this._anchor)this._setAbs(false);
      const d=k||this._dock();this._setPos(d[0],d[1]);this._docked=!k}
    home(){clearTimeout(this._homeT);this._endPeek();clearInterval(this._trkT);this._perched=null;if(!this._float||!this._m)return Promise.resolve();this._m.unpoint();
      if(!this._anchor&&this._abs){const p=this._pos;if(p[1]>innerHeight||p[1]<-this._size()[1])this._setAbs(false)}
      const k=this._kbSpot&&this._kbSpot();
      if(k){if(this._abs)this._setAbs(false);return this.walkTo(k[0],k[1],{ms:360})}
      const d=this._dock();
      return this.walkTo(d[0],d[1]).then(()=>{if(this._m&&!this._walking){if(!this._anchor)this._setAbs(false);const e=this._dock();this._setPos(e[0],e[1]);this._docked=true}})}
    setState(s){this._m&&this._m.setState(s)} react(s,ms){this._m&&this._m.react(s,ms)} say(t,o){this._m&&this._m.say(t,o)}
    cover(on,peek){this._m&&this._m.cover(on,peek)} lookAt(x,y){this._m&&this._m.lookAt(x,y)} watch(input){this._m&&this._m.watch(input);return this}
    point(el,text){return this.goTo(el,{text})}
    // Pose-pack moments. Each needs its painted pose (every new mascot gets the pack); without it they fall back to something simpler.
    sign(text,ms=3400){const g=this._m&&this._m.rig,PR=g&&g.poseRoles||{};if(!g||!PR.sign||!g.poses||!g.poses[PR.sign]){this.say(text);return 0}
      g.signText=String(text||'').slice(0,60);clearTimeout(this._signT);this._signT=setTimeout(()=>{g.signText=null},ms+300);return g.pose(PR.sign,ms)}
    thumbsUp(text){this.react('ok',2200);if(text)this.say(text)}
    sit(el,{ms=7000,text}={}){return this._onEdge(el,'sit',ms,text)}
    hang(el,{ms=4200,text}={}){return this._onEdge(el,'hang',ms,text)}
    async _onEdge(el,role,ms,text){const g=this._m&&this._m.rig,PR=g&&g.poseRoles||{},name=PR[role];el=typeof el==='string'?document.querySelector(el):el;
      if(!g||!name||!g.poses||!g.poses[name]||!this._float||!el||this._hiddenByUser)return 0;
      const cv=this.shadowRoot.querySelector('canvas[role=img]'),pr=g.poseRect(name);if(!pr||!cv)return 0;
      if(!this._anchor)this._setAbs(true);clearTimeout(this._homeT);
      const hr=this.getBoundingClientRect(),cr=cv.getBoundingClientRect(),offX=cr.left-hr.left,offY=cr.top-hr.top,r=el.getBoundingClientRect();
      // sit: the seat (about two thirds down the pose) on the top edge; hang: the hands (the top of the pose) on the top edge
      const ay=role==='sit'?pr.y+pr.h*.6:pr.y+pr.h*.03,cx=clamp(r.left+r.width*.74,pr.w/2+6,innerWidth-pr.w/2-6);
      const x=cx-(offX+pr.x+pr.w/2),y=r.top-(offY+ay);this._perched=el;
      await this.walkTo(x,y,{ms:520});
      const d=g.pose(name,ms);if(text)this.say(text);this._homeT=setTimeout(()=>{if(this._perched===el)this.home()},ms+200);return d}
    // Stand just above something and point down at it (the point-down pose, if painted)
    async pointDown(el,{text,ms=2600}={}){const g=this._m&&(this._m.rig||this._m);el=typeof el==='string'?document.querySelector(el):el;if(!this._float||!el||!g||this._hiddenByUser)return 0;
      if(!this._anchor)this._setAbs(true);clearTimeout(this._homeT);const [w,h]=this._size(),r=el.getBoundingClientRect();this._perched=el;
      await this.walkTo(clamp(r.left+r.width/2-w/2,4,innerWidth-w-4),r.top-h*1.02,{ms:520});
      const p=()=>{const q=el.getBoundingClientRect();g.point&&g.point(q.left+q.width/2,q.top+q.height*.6)};p();const iv=setInterval(p,400);if(text)this.say(text);
      this._homeT=setTimeout(()=>{clearInterval(iv);if(this._perched===el)this.home()},ms);return ms}
    // Peek out from behind an element: over its top edge, or around its left or right side. The element covers the mascot's hidden part.
    async peekFrom(el,{side='top',text,ms=3400}={}){const RM_OK=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;const g=this._m&&this._m.rig;el=typeof el==='string'?document.querySelector(el):el;
      if(!this._float||!g||!el||this._hiddenByUser||this._peekEl)return 0;const cv=this.shadowRoot.querySelector('canvas[role=img]'),f=g.faceRect&&g.faceRect();if(!f||!cv)return 0;
      if(!this._anchor)this._setAbs(false);clearTimeout(this._homeT);clearInterval(this._trkT);this._perched=null;this._peekEl=el;
      const fade=v=>new Promise(r=>{this.style.transition='opacity .22s ease';this.style.opacity=v;setTimeout(r,230)});
      const hr=this.getBoundingClientRect(),cr=cv.getBoundingClientRect(),oX=cr.left-hr.left,oY=cr.top-hr.top,B=f.body,bx=oX+B.x+B.w/2,r0=el.getBoundingClientRect();
      const R=side==='right',L=side==='left',top=!R&&!L;
      // hidden spot (fully behind) and peeking spot, as the host's top-left in viewport coordinates
      const tx=r=>clamp(r.left+r.width*.72,r.left+B.w*.55,r.right-B.w*.55),pos=r=>top?{hide:[(r.width<B.w*1.3?r.left+r.width/2:tx(r))-bx,r.top-(oY+B.y)+4],show:[(r.width<B.w*1.3?r.left+r.width/2:tx(r))-bx,r.top-(oY+f.y+f.h*.78)]}
        :{hide:[(R?r.right-B.w*.62:r.left+B.w*.62)-bx,Math.min(r.bottom,innerHeight)-(oY+B.y+B.h)-6],show:[(R?r.right-B.w*.18:r.left+B.w*.18)-bx,Math.min(r.bottom,innerHeight)-(oY+B.y+B.h)-6]};
      // the element's real outline (rotation and rounded corners included), as path points relative to the canvas
      const outline=(q,extendDown)=>{const r=el.getBoundingClientRect(),cs=getComputedStyle(el),w=el.offsetWidth||r.width,h=el.offsetHeight||r.height,m=cs.transform&&cs.transform!=='none'?new DOMMatrix(cs.transform):new DOMMatrix();
        const cx=r.left+r.width/2-q.left,cy=r.top+r.height/2-q.top,rr=extendDown?0:Math.min(parseFloat(cs.borderTopLeftRadius)||0,w/2,h/2),pts=[],H=extendDown?h/2+4000:h/2,W=w/2-.5,Hi=H-.5;
        const corner=(ax,ay,a0)=>{const n=rr>1?6:0;for(let i=0;i<=n;i++){const a=a0+i/(n||1)*Math.PI/2;pts.push([ax+Math.cos(a)*rr,ay+Math.sin(a)*rr])}};
        corner(W-rr,-(h/2-.5)+rr,-Math.PI/2);if(extendDown){const T=-(h/2-.5)+rr;pts.push([W+4000,T],[W+4000,Hi],[-W-4000,Hi],[-W-4000,T])}else{corner(W-rr,Hi-rr,0);corner(-W+rr,Hi-rr,Math.PI/2)}corner(-W+rr,-(h/2-.5)+rr,Math.PI);
        return pts.map(([x,y])=>[cx+m.a*x+m.c*y,cy+m.b*x+m.d*y])};
      const clip=()=>{if(!this._peekEl)return;const q=cv.getBoundingClientRect();
        // the element hides the mascot behind it; for a top peek, everything below its top edge stays hidden
        const P=outline(q,top).map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('');cv.style.clipPath=`path(evenodd,"M-4000 -4000H4000V4000H-4000Z ${P}Z")`;this._clipRaf=requestAnimationFrame(clip)};
      if(top&&g.leanImg&&g.peer&&RM_OK()){
        // hands on the edge: stand hidden behind it, then pop up leaning over it (the lean-out pose)
        const edge=()=>{const q=cv.getBoundingClientRect(),r=el.getBoundingClientRect();g.sill=r.top-q.top;g.leanX=clamp(r.left+r.width/2,r.left+40,r.right-40)-q.left;g.leanMaxW=Math.min(r.width*.8,q.width*.94);this._clipRaf=requestAnimationFrame(edge)};
        const lx=clamp(r0.left+r0.width/2,r0.left+40,r0.right-40);await fade(0);this._setPos(lx-(oX+cr.width/2),r0.top+12-(oY+cr.height));edge();g.peer(ms);await new Promise(r=>setTimeout(r,260));this.style.opacity='';const bub=this.shadowRoot.querySelector('.bubble');
        // lift the speech bubble above the leaning head
        if(text)setTimeout(()=>{if(bub&&g.leanBox){const hr2=this.getBoundingClientRect(),leanTop=cv.getBoundingClientRect().top+g.leanBox.top;bub.style.marginBottom=Math.max(0,(hr2.top+hr2.height*.04)-(leanTop-8))+'px'}this.say(text)},520);
        this._homeT=setTimeout(async()=>{await fade(0);this._endPeek();this.style.transition='opacity .22s ease';this.style.opacity='0';this._snapHome();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));this.style.opacity='';setTimeout(()=>{this.style.transition=''},260)},ms+1100);return ms}
      await fade(0);let p=pos(r0);this._setPos(...p.hide);clip();this.style.opacity='';await new Promise(r=>setTimeout(r,60));
      p=pos(el.getBoundingClientRect());await this.walkTo(...p.show,{ms:top?520:640,hops:false});if(g.sideT)g.sideT.t=R?12:L?-12:0;
      g.lookAt&&g.lookAt(top?innerWidth/2:(R?innerWidth:0),top?r0.top+120:r0.top+r0.height/2);if(text)this.say(text);
      this._homeT=setTimeout(async()=>{if(g.sideT)g.sideT.t=0;const p2=pos(el.getBoundingClientRect());await this.walkTo(...p2.hide,{ms:420,hops:false});await fade(0);
        this._endPeek();this.style.transition='opacity .22s ease';this.style.opacity='0';this._snapHome();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));this.style.opacity='';setTimeout(()=>{this.style.transition=''},260)},ms);return ms}
    // Walk people through a screen: [{target:'#plan', text:'Pick a plan'}, …]. Pip points at each, then heads home.
    async tour(steps,{done}={}){const id=this._tour=(this._tour||0)+1;this._touring=true;
      try{for(const s of steps||[]){if(id!==this._tour||!this._m||this._hiddenByUser)return;const el=typeof s.target==='string'?document.querySelector(s.target):s.target;if(!el)continue;
          await this.goTo(el,{mode:s.mode||'point',text:s.text,state:s.state,stay:true});if(id!==this._tour)return;
          await wait(s.ms||Math.max(2400,(s.text||'').length*55+1400))}
        if(id!==this._tour||!this._m)return;if(done){this._m.react('success',1800);this._m.say(done,{hold:1800});await wait(1600)}}
      finally{if(id===this._tour)this._touring=false}
      if(id===this._tour)return this.home()}
    stopTour(){this._tour=(this._tour||0)+1;this._touring=false;return this.home()}
    // Choreography: play a list of steps. Motion steps wait for themselves to finish; react, say, emote and prop
    // start and carry on while the next step runs. Example:
    //   pip.play([{do:'flip'},{do:'say',text:'Level {level}!'}], {level: 5})   // {placeholders} are filled from values
    async play(steps,values){const fill=t=>String(t==null?'':t).replace(/\{(\w+)\}/g,(m,k)=>values&&values[k]!=null?String(values[k]):m);const id=this._play=(this._play||0)+1,m=()=>this._m,W=ms=>wait(Math.max(0,Number(ms)||0));let moved=false;
      for(const st of Array.isArray(steps)?steps.slice(0,24):[]){if(id!==this._play||!m()||this._hiddenByUser)return;const M=m(),d=String(st&&st.do||'').toLowerCase();
        try{
          if(d==='react'||d==='dance'){M.react(d==='dance'?'dance':st.state||'success',clamp(Number(st.ms)||2400,600,8000))}
          else if(d==='say'){const tx=fill(st.text).slice(0,90);M.say(tx,{hold:clamp(Number(st.ms)||tx.length*60+900,900,6000)})}
          else if(d==='emote'){const k=st.kind;if(k==='confetti'||k==='hearts')M.burst&&M.burst(k);else M.emote&&M.emote(k,st.count)}
          else if(d==='prop'){M.prop?M.prop(st.emoji,clamp(Number(st.ms)||2600,800,8000)):0}
          else if(d==='pose'){M.pose?M.pose(String(st.name||''),clamp(Number(st.ms)||2600,600,8000)):0}
          else if(d==='glide'){await this.glide(['across','left','right','center','home'].includes(st.to)?st.to:'across',clamp(Number(st.ms)||1500,500,4000))}
          else if(d==='effect'){this.effect(st.kind,st.target,{from:st.from})}
          else if(d==='float'){if(this._float)await this._levitate(clamp(Number(st.ms)||3600,1400,9000),Number(st.height)||0);else await W(Number(st.ms)||1200)}
          else if(d==='jump'){M.hop&&M.hop(420);await W(650)}
          else if(d==='bigjump'){if(M.bigJump&&this._float){M.bigJump(false);await W(90);await this._arc(820,this._size()[1]*1.25);M.landed&&M.landed();await W(250)}else await W(M.bigJump?M.bigJump():(M.hop(600),1100))}
          else if(d==='flip'||d==='backflip'){if(M.flip&&this._float){M.flip(st.dir==='forward'?1:-1,false);await W(90);await this._arc(700,this._size()[1]*.85);M.landed&&M.landed();await W(200)}else await W(M.flip?M.flip(st.dir==='forward'?1:-1):(M.hop(600),900))}
          else if(d==='spin'){await W(M.spin?M.spin():700)}
          else if(d==='shake'){await W(M.shake?M.shake():900)}
          else if(d==='grow'){await W(M.growPop?M.growPop(1.38,clamp(Number(st.ms)||900,400,3000)):600)}
          else if(d==='poof'){await this._poof(st.to||'random');moved=true}
          else if(d==='goto'){const el=typeof st.target==='string'?document.querySelector(st.target):null;if(el&&this._float){await this.goTo(el,{mode:st.mode||'point',text:st.text,stay:true});moved=true}}
          else if(d==='moment'){this.moment(st.name,{count:fill(st.count)||undefined,say:st.text?fill(st.text):undefined});await W(2400)}
          else if(d==='wait'){await W(clamp(Number(st.ms)||600,0,5000))}
        }catch(e){}
      }
      if(moved&&id===this._play){await wait(1800);if(id===this._play)this.home()}}
    // lift the whole mascot along an arc (for flips and big jumps), so nothing gets cut off
    // Do an effect to an element on the page: 'burn' (to ash and back), 'shine', 'quake', 'freeze'. from: where it starts (an element or selector).
    effect(kind,target,opts={}){const el=typeof target==='string'?document.querySelector(target):target,from=typeof opts.from==='string'?document.querySelector(opts.from):opts.from;return runEffect(String(kind||'').toLowerCase(),el,from||null)}
    // Float: rise gently, hover with a slow bob, then settle back down (for a meditating or magic pose)
    _levitate(ms,height){const p0=this._pos.slice(),t0=performance.now(),h=Math.min(height||this._size()[1]*.45,innerHeight*.3),up=Math.min(1100,ms*.3),down=Math.min(900,ms*.25);
      if(RM<1)return wait(ms);
      this._walking=true;
      return new Promise(res=>{const ease=x=>.5-.5*Math.cos(Math.PI*x);const step=now=>{const t=now-t0;let y;
        if(t<up)y=h*ease(t/up);else if(t<ms-down)y=h+5*Math.sin((t-up)/1600*Math.PI*2);else y=h*(1-ease(clamp((t-(ms-down))/down,0,1)));
        this._setPos(p0[0],p0[1]-y);if(t<ms)requestAnimationFrame(step);else{this._setPos(p0[0],p0[1]);this._walking=false;res()}};requestAnimationFrame(step)})}
    _arc(ms,height){const p0=this._pos.slice(),t0=performance.now();if(RM<1){ms*=.6;height*=.4}
      return new Promise(res=>{const step=now=>{const p=clamp((now-t0)/ms,0,1);this._setPos(p0[0],p0[1]-4*height*p*(1-p));if(p<1)requestAnimationFrame(step);else{this._setPos(p0[0],p0[1]);res()}};requestAnimationFrame(step)})}
    // Glide: a smooth slide with no steps, for poses like a skateboard or scooter. to: across (to the far side and back), left, right, center, home.
    async glide(to='across',ms=1500,back=false){const M=this._m;if(!M||!this._float||this._hiddenByUser)return;
      const [w]=this._size(),d=this._dock(),[x0]=this._pos,L=12,R=innerWidth-w-12,far=x0+w/2>innerWidth/2?L:R;
      const go=(x,t)=>new Promise(res=>{const tok=this._walkTok=(this._walkTok||0)+1,[sx,sy]=this._pos,t0=performance.now();this._docked=false;this._walking=true;M.lean=Math.sign(x-sx)*12;
        const step=now=>{if(tok!==this._walkTok){this._walking=false;M.lean=0;return res()}const p=clamp((now-t0)/t,0,1),e=.5-.5*Math.cos(Math.PI*p);
          this._setPos(sx+(x-sx)*e,sy+(d[1]-sy)*e);if(p<1)requestAnimationFrame(step);else{this._walking=false;M.lean=0;res()}};requestAnimationFrame(step)});
      if(RM<1)ms=Math.min(ms,500);
      if(to==='across'){await go(far,ms);await wait(250);await go(d[0],ms);this._docked=true;return}
      const x=to==='left'?L:to==='right'?R:to==='center'?(innerWidth-w)/2:d[0];await go(x,ms);if(to==='home'){this._docked=true;return}
      if(back){await wait(900);await go(d[0],ms);this._docked=true}}
    async _poof(to){const M=this._m;if(!M||!this._float||!M.fade){return}
      M.emote('smoke');await wait(120);M.fade(false);await wait(260);
      const [w,h]=this._size();let x,y;const d=this._dock();
      if(to==='home'){[x,y]=d}else if(to==='left'){x=12;y=d[1]}else if(to==='right'){x=innerWidth-w-12;y=d[1]}
      else if(to==='center'){x=(innerWidth-w)/2;y=(innerHeight-h)/2}
      else{const el=typeof to==='string'&&to!=='random'?document.querySelector(to):null;
        if(el){const r=el.getBoundingClientRect();x=clamp(r.left+r.width/2-w/2,4,innerWidth-w-4);y=clamp(r.top-h*.93+4,4,innerHeight-h-4)}
        else{x=12+Math.random()*(innerWidth-w-24);y=Math.max(12,innerHeight*.15+Math.random()*(innerHeight*.6-h))}}
      this._docked=to==='home';this._setPos(x,y);M.emote('smoke');await wait(60);M.fade(true);await wait(500)}
    // Ready-made moments for the things that matter in an app. moment('streak',{count:7}), moment('first-purchase'),
    // moment('milestone',{say:'100 notes!'}). Add {at: element or selector} to have it walk over and celebrate there.
    async moment(name,opts={}){const m=this._m;if(!m||this._hiddenByUser)return;const n=Number(opts.count)||0,big=[3,7,10,14,21,30,50,100,180,365,500,1000].includes(n);
      const P={'first-purchase':{s:'dance',ms:3200,t:'Your first order! Thank you!',fx:['spark']},
        purchase:{s:'success',ms:2200,t:'Thank you!',fx:['spark']},
        streak:{s:big?'dance':'success',ms:big?3200:2200,t:n?(big?`${n} days in a row! That's a milestone!`:`${n} days in a row!`):'Streak!',fx:big?['spark']:[]},
        milestone:{s:'dance',ms:3000,t:'Milestone reached!',fx:['spark']},
        'level-up':{s:'success',ms:2200,t:n?`Level ${n}!`:'Level up!',fx:['spark'],hop:true},
        goal:{s:'success',ms:2400,t:'Goal complete!',fx:['spark']},
        welcome:{s:'love',ms:2400,t:'Welcome aboard! Glad you’re here.',fx:[]},
        'welcome-back':{s:'wave',ms:2200,t:'Welcome back!',fx:[]},
        empty:{s:'sad',ms:2600,t:'Nothing here yet. Let’s add something!',fx:[]},
        oops:{s:'error',ms:2400,t:'That didn’t work. Let’s try again.',fx:[]}}[name];
      if(!P){console.warn('[Critterkit] unknown moment: '+name);return}
      const at=typeof opts.at==='string'?document.querySelector(opts.at):opts.at;
      if(at&&this._float){await this.goTo(at,{mode:'celebrate',text:opts.say||P.t,state:P.s,stay:true})}
      else{m.react(P.s,P.ms);m.say(opts.say||P.t,{hold:Math.max(1800,P.ms-400)})}
      if(m.emote)P.fx.forEach(k=>m.emote(k));if(P.hop&&m.hop)m.hop(380);
      this.dispatchEvent(new CustomEvent('critter:moment',{detail:{name,count:n||undefined}}));
      if(at&&this._float){clearTimeout(this._homeT);this._homeT=setTimeout(()=>this.home(),P.ms+600)}}
    get state(){return this._m?this._m.state:null}
  }

  /* Effects the mascot does to your UI: burn (to ash and back), shine, quake, freeze (frost, crack, shatter, thaw).
   They work on the real element with a mask and Web Animations, draw fire/ash/shards on a canvas laid over it,
   and always put the element back exactly as it was. Reduced motion: a soft pulse instead. */
  const FX_T={burn:{burn:2.6,ash:1.7,reform:1.8},freeze:{frost:1.5,hold:.5,crack:.6,gone:.7,thaw:1.3}};
  const FX_DUR={burn:6.1,shine:1.6,quake:1.3,freeze:4.6};
  function fxRnd(i,k){const v=Math.sin(i*12.9898+k*78.233)*43758.5453;return v-Math.floor(v)}
  function fxNoise(){const h=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
    const n=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),a=h(i,j),b=h(i+1,j),c=h(i,j+1),d=h(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
    return (x,y)=>{let s=0,a=.5;for(let o=0;o<5;o++){s+=a*n(x,y);x*=2.03;y*=2.03;a*=.5}return s}}
  function runEffect(kind,el,fromEl){
    if(!el||!el.isConnected||!FX_DUR[kind])return Promise.resolve();
    const dur=FX_DUR[kind]*1000;
    if(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches){
      try{el.animate([{opacity:1},{opacity:.55},{opacity:1}],{duration:600})}catch(e){}return wait(650)}
    const SP=90,cv=document.createElement('canvas'),ctx=cv.getContext('2d'),dpr=Math.min(2,devicePixelRatio||1);
    Object.assign(cv.style,{position:'fixed',left:'0',top:'0',pointerEvents:'none',zIndex:'2147482999'});cv.setAttribute('aria-hidden','true');
    document.body.appendChild(cv);
    const keep={clip:el.style.clipPath,wclip:el.style.webkitClipPath};
    const restore=()=>{el.style.clipPath=keep.clip;el.style.webkitClipPath=keep.wclip;cv.remove()};
    const anims=[];const animate=(k,o)=>{try{const a=el.animate(k,o);anims.push(a);return a}catch(e){return null}};
    let r0=el.getBoundingClientRect();
    const origin=()=>{const r=el.getBoundingClientRect();if(fromEl&&fromEl.isConnected){const f=fromEl.getBoundingClientRect();return [f.left+f.width/2-r.left,f.top+f.height/2-r.top]}return [Math.min(28,r.width/2),r.height/2]};
    // mask grid for burn
    const GW=Math.max(8,Math.min(180,Math.round(r0.width/4))),GH=Math.max(6,Math.min(120,Math.round(r0.height/4))),fbm=fxNoise();
    const noise=new Float32Array(GW*GH);for(let j=0;j<GH;j++)for(let i=0;i<GW;i++)noise[j*GW+i]=fbm(i*r0.width/GW/34,j*r0.height/GH/34);
    const pc=document.createElement('canvas');pc.width=GW;pc.height=GH;const px2=pc.getContext('2d'),pimg=px2.createImageData(GW,GH),P=pimg.data;
    const shards=[];
    // draw the per-cell colors as one small image, scaled up smoothly over the element
    const blit=(x,y,w,h,blur)=>{px2.putImageData(pimg,0,0);ctx.save();ctx.imageSmoothingEnabled=true;if(blur)ctx.filter=`blur(${blur}px)`;ctx.drawImage(pc,x,y,w,h);ctx.restore()};
    if(kind==='shine')animate([{scale:'1'},{scale:'1.045'},{scale:'1'}],{duration:900,easing:'ease-in-out'});
    if(kind==='quake'){const fr=[];for(let i=0;i<=60;i++){const t=i/60*1.2,k=Math.max(0,1-t/1.2),a=9*k*k;fr.push({translate:`${(Math.sin(t*58)*a).toFixed(2)}px ${(Math.cos(t*47)*a*.55).toFixed(2)}px`,rotate:`${(Math.sin(t*39)*1.6*k).toFixed(2)}deg`})}animate(fr,{duration:1200})}
    if(kind==='freeze'){const F=FX_T.freeze,a=F.frost+F.hold+F.crack,b=a+F.gone,T=FX_DUR.freeze;
      animate([{opacity:1,scale:'1',offset:0},{opacity:1,scale:'1',offset:a/T},{opacity:0,scale:'1',offset:(a+.05)/T},{opacity:0,scale:'.92',offset:b/T},{opacity:1,scale:'1',offset:1}],{duration:T*1000})}
    const t0=performance.now();
    return new Promise(res=>{
      const frame=now=>{
        const t=(now-t0)/1000;
        if(t*1000>=dur||!el.isConnected){restore();return res()}
        const r=el.getBoundingClientRect(),[ox,oy]=origin(),W=r.width+SP*2,H=r.height+SP*2;
        if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);cv.style.width=W+'px';cv.style.height=H+'px'}
        cv.style.transform=`translate(${r.left-SP}px,${r.top-SP}px)`;
        ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
        const cx=SP,cy=SP,diag=Math.hypot(r.width,r.height)||1,O=[cx+ox,cy+oy];
        if(kind==='burn'){const B=FX_T.burn;let prog,cool=false;
          if(t<B.burn){const x=t/B.burn;prog=x*x*(3-2*x)}else if(t<B.burn+B.ash)prog=1;else{const x=Math.min(1,(t-B.burn-B.ash)/B.reform);prog=1-x*x*(3-2*x);cool=true}
          // cut burned cells out of the real element (even-odd path of burned runs), and color the edge
          const band=.11,cw=r.width/GW,ch=r.height/GH;let path='';P.fill(0);
          for(let j=0;j<GH;j++){let run=-1;for(let i=0;i<=GW;i++){let burned=false;
            if(i<GW){const px=(i+.5)*cw,py=(j+.5)*ch,d=Math.hypot(px-ox,py-oy)/diag,when=d*.78+noise[j*GW+i]*.42,edge=prog*1.45-when;burned=edge>band;
              const q=(j*GW+i)*4;
              if(edge>0&&edge<=band){const k=edge/band;if(cool){P[q]=217-100*k;P[q+1]=255-55*k;P[q+2]=235-60*k}else{P[q]=255;P[q+1]=209-150*k;P[q+2]=89-76*k}P[q+3]=255*(1-k*k)*.95}
              else if(!cool&&edge>-.07&&edge<=0){P[q]=20;P[q+1]=12;P[q+2]=9;P[q+3]=255*(1+edge/.07)*.75}}
            const keepIt=i<GW&&!burned;if(keepIt&&run<0)run=i;if(!keepIt&&run>=0){path+=`M${(run*cw-.5).toFixed(1)} ${(j*ch-.6).toFixed(1)}H${(i*cw+.5).toFixed(1)}V${((j+1)*ch+.6).toFixed(1)}H${(run*cw-.5).toFixed(1)}Z`;run=-1}}}
          // keep only the unburned cells (overlapping a hair, so there are no seams); nothing left = fully gone
          el.style.clipPath=el.style.webkitClipPath=path?`path(nonzero,'${path}')`:'inset(50%)';
          blit(cx,cy,r.width,r.height,1.5);
          if(!cool)for(let i=0;i<140;i++){const r1=fxRnd(i,1),r2=fxRnd(i,2),r3=fxRnd(i,3),r4=fxRnd(i,4),x0=cx+r2*r.width,y0=cy+r3*r.height,reach=Math.hypot(x0-O[0],y0-O[1])/diag;
            if(i<90){const born=Math.min(B.burn*.95,reach*B.burn*.9+r1*.35),life=.7+r4*.9,age=t-born;if(age<=0||age>=life)continue;const p=age/life,x=x0+Math.sin(age*7+r3*6)*(4+r1*6),y=y0-age*(45+r4*90),rad=(1-p)*(1.4+r2*2.6);
              ctx.fillStyle=`rgba(255,${Math.round(115+115*(1-p))},${Math.round(30+50*(1-p))},${.3*(1-p)})`;ctx.beginPath();ctx.arc(x,y,rad*2,0,7);ctx.fill();ctx.fillStyle=`rgba(255,${Math.round(115+115*(1-p))},${Math.round(30+50*(1-p))},${1-p*p})`;ctx.beginPath();ctx.arc(x,y,rad,0,7);ctx.fill()}
            else{const born=B.burn*.75+reach*.8+r1*.5,life=1.4+r4*.9,age=t-born;if(age<=0||age>=life)continue;const p=age/life,x=x0+Math.sin(age*2.2+r3*6)*16+age*(r2-.5)*30,y=y0-age*(18+r4*30),w=2.2+r2*3.8,g=Math.round(128+76*r1);
              ctx.save();ctx.translate(x,y);ctx.rotate(age*(1.5+r3*3));ctx.fillStyle=`rgba(${g},${g},${g},${(1-p)*.85})`;ctx.beginPath();ctx.moveTo(-w,0);ctx.lineTo(0,-w*.55);ctx.lineTo(w*.9,w*.1);ctx.lineTo(0,w*.6);ctx.closePath();ctx.fill();ctx.restore()}}}
        else if(kind==='shine'){const p=Math.min(1,Math.max(0,(t-.1)/1.2)),cs=getComputedStyle(el),rad=parseFloat(cs.borderTopLeftRadius)||0;
          ctx.save();ctx.beginPath();ctx.roundRect?ctx.roundRect(cx,cy,r.width,r.height,rad):ctx.rect(cx,cy,r.width,r.height);ctx.clip();
          const c=p*1.9-.45,L=r.width*.75+r.height*.45,g=ctx.createLinearGradient(cx,cy,cx+r.width*.75/L*L,cy+r.height*.45/L*L);
          const st=(v,a)=>{v=Math.min(1,Math.max(0,v));g.addColorStop(v,`rgba(255,248,217,${a})`)};st(c-.2,0);st(c-.08,.5);st(c,.75);st(c+.08,.5);st(c+.2,0);
          ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;ctx.fillRect(cx,cy,r.width,r.height);ctx.restore();
          for(let i=0;i<16;i++){const born=.25+fxRnd(i,1)*.9,age=t-born;if(age<=0||age>=.55)continue;const k=Math.sin(age/.55*Math.PI),sz=(5+fxRnd(i,3)*7)*k,x=cx+fxRnd(i,2)*r.width,y=cy+fxRnd(i,3)*r.height;
            ctx.fillStyle=`rgba(255,247,204,${k})`;ctx.beginPath();for(let q=0;q<8;q++){const a=q*Math.PI/4-Math.PI/2,rr=q%2?sz*.28:sz;ctx[q?'lineTo':'moveTo'](x+Math.cos(a)*rr,y+Math.sin(a)*rr)}ctx.closePath();ctx.fill()}}
        else if(kind==='quake'){for(let i=0;i<22;i++){const r1=fxRnd(i,1),r2=fxRnd(i,2),r3=fxRnd(i,3),born=r1*.25,life=.8+r3*.4,age=t-born;if(age<=0||age>=life)continue;const p=age/life,side=r2<.5?-1:1,x=cx+r2*r.width+side*age*(30+r3*40),y=cy+r.height-age*(10+r1*22),rr=(4+r3*8)*(.5+p);
            ctx.fillStyle=`rgba(190,190,190,${.5*(1-p)})`;ctx.beginPath();ctx.arc(x,y,rr,0,7);ctx.fill()}}
        else if(kind==='freeze'){const F=FX_T.freeze,cA=F.frost+F.hold,bA=cA+F.crack,gA=bA+F.gone;let fr;
          if(t<F.frost){const x=t/F.frost;fr=x*x*(3-2*x)}else if(t<gA)fr=1;else fr=1-Math.min(1,(t-gA)/F.thaw);
          if(t<bA||t>=gA){const cs=getComputedStyle(el),rad=parseFloat(cs.borderTopLeftRadius)||0,cw=r.width/GW,ch=r.height/GH,alpha=t>=gA?Math.min(1,(t-gA)/F.thaw*2.2):1;
            P.fill(0);
            for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){const px=(i+.5)*cw,py=(j+.5)*ch,d=Math.hypot(px-ox,py-oy)/diag,n=noise[j*GW+i],when=d*.8+n*.35,f=Math.min(1,Math.max(0,(fr*1.25-when+.05)/.07));
              if(f<=0)continue;const crystal=Math.pow(1-Math.abs(n*2-1),6),rim=Math.max(0,1-Math.abs(fr*1.25-when)/.06)*(fr<.999?1:0),q=(j*GW+i)*4;
              P[q]=215+30*crystal;P[q+1]=238+15*crystal;P[q+2]=255;P[q+3]=255*Math.min(.85,.5*f+.35*crystal*f+.5*rim)*alpha}
            ctx.save();ctx.beginPath();ctx.roundRect?ctx.roundRect(cx,cy,r.width,r.height,rad):ctx.rect(cx,cy,r.width,r.height);ctx.clip();blit(cx,cy,r.width,r.height,1);
            ctx.restore();
            if(t>=cA&&t<bA){const k=(t-cA)/F.crack;ctx.save();ctx.beginPath();ctx.roundRect?ctx.roundRect(cx,cy,r.width,r.height,rad):ctx.rect(cx,cy,r.width,r.height);ctx.clip();ctx.strokeStyle='rgba(255,255,255,.95)';ctx.lineWidth=1.5;ctx.shadowColor='rgba(120,170,220,.9)';ctx.shadowBlur=3;
              for(let c=0;c<7;c++){let x=O[0],y=O[1],a=c/7*Math.PI*2+fxRnd(c,9);ctx.beginPath();ctx.moveTo(x,y);const steps=Math.round(10*k);
                for(let q=0;q<steps;q++){a+=(fxRnd(c*31+q,5)-.5)*.9;const L=diag/9;x+=Math.cos(a)*L;y+=Math.sin(a)*L*.7;ctx.lineTo(x,y)}ctx.stroke()}ctx.shadowBlur=0;ctx.restore()}}
          if(t>=bA){if(!shards.length)for(let i=0;i<60;i++){const x0=cx+fxRnd(i,2)*r.width,y0=cy+fxRnd(i,3)*r.height,dx=x0-(cx+r.width/2),dy=y0-(cy+r.height/2),len=Math.max(1,Math.hypot(dx,dy));shards.push({x0,y0,vx:dx/len*(120+fxRnd(i,4)*160),vy:dy/len*(120+fxRnd(i,4)*160)*.6,w:4+fxRnd(i,1)*9,spin:4+fxRnd(i,2)*6,life:.9+fxRnd(i,4)*.5,d:fxRnd(i,1)*.08})}
            for(const sh of shards){const age=t-bA-sh.d;if(age<=0||age>=sh.life)continue;const p=age/sh.life,x=sh.x0+sh.vx*age,y=sh.y0+sh.vy*age+380*age*age;
              ctx.save();ctx.translate(x,y);ctx.rotate(age*sh.spin);ctx.beginPath();ctx.moveTo(0,-sh.w);ctx.lineTo(sh.w*.6,sh.w*.4);ctx.lineTo(-sh.w*.5,sh.w*.7);ctx.closePath();
              ctx.fillStyle=`rgba(219,242,255,${.9*(1-p)})`;ctx.fill();ctx.strokeStyle=`rgba(255,255,255,${.8*(1-p)})`;ctx.lineWidth=.8;ctx.stroke();ctx.restore()}}}
        requestAnimationFrame(frame)};
      requestAnimationFrame(frame)}).finally(()=>{anims.forEach(a=>{try{a.cancel()}catch(e){}});if(cv.isConnected)restore()})}
/* Autopilot switches */
  const REACTS=['typing','forms','requests','problems','connection','nudges','welcome','extras'],PRESETS={all:REACTS,minimal:['typing','forms','connection'],none:[]};
  function parseReacts(v,remote){const t=String(v||'').split(/[\s,]+/).filter(Boolean);
    if(!t.length)return new Set(Array.isArray(remote)?remote.filter(k=>REACTS.includes(k)):REACTS);
    const adds=t.filter(x=>x[0]!=='-'),set=new Set(adds.length?[]:REACTS);
    for(const x of adds){(PRESETS[x]||(REACTS.includes(x)?[x]:[])).forEach(k=>set.add(k))}
    for(const x of t)if(x[0]==='-')set.delete(x.slice(1));return set}
/* Autopilot: watches the page and reacts with zero setup. */
  function autopilot(host){
    const offs=[],on=(t,ev,fn,o)=>{t.addEventListener(ev,fn,o);offs.push(()=>t.removeEventListener(ev,fn,o))};
    const M=()=>host._m,mine=e=>!!(e.composedPath&&e.composedPath().includes(host));
    const ok=k=>host.reacts(k);   // each kind of reaction can be switched off (autopilot="minimal", autopilot="-extras", or the My mascot page)
    const log=(signal,action)=>host.dispatchEvent(new CustomEvent('pip:autopilot',{detail:{signal,action,time:Date.now()}}));
    const short=u=>{try{return new URL(u,location.href).pathname}catch(e){return String(u).slice(0,40)}};
    const label=el=>{try{return ((el.labels&&el.labels[0]&&el.labels[0].textContent)||el.getAttribute('aria-label')||el.name||el.placeholder||el.type||'field').trim().slice(0,40)}catch(e){return 'field'}};
    let lastAlert=0,lastSubmit=null,lastClick=null;
    const recentTarget=()=>{const n=Date.now();if(lastSubmit&&n-lastSubmit.t<8000)return lastSubmit.btn;if(lastClick&&n-lastClick.t<4000)return lastClick.btn;return null};

    /* network: fetch + XHR */
    let pending=0,batchErr=null,batchWrite=false,thinkT=null,thinking=false,lastReq=null,userAt=0;
    // Only requests someone just caused count (a tap, a submit, Enter). Background traffic (analytics, polling, prefetch) and trackers never make Pip react.
    on(document,'pointerdown',()=>{userAt=Date.now()},true);on(document,'keydown',e=>{if(e.key==='Enter'||e.key===' ')userAt=Date.now()},true);on(document,'submit',()=>{userAt=Date.now()},true);
    const TRACK=/(google-analytics|googletagmanager|doubleclick|googlesyndication|segment\.(io|com)|posthog|mixpanel|amplitude|hotjar|sentry|datadoghq|browser-intake|intercom|facebook\.(com|net)\/tr|connect\.facebook|clarity\.ms|plausible|_vercel\/(insights|speed-insights)|fullstory|logrocket|launchdarkly|statsig|heap(analytics)?\.|rudderstack|cloudflareinsights|bugsnag|newrelic|nr-data|mouseflow|crisp\.chat|tawk|hubspot|hs-analytics|clearbit|optimizely|growthbook|umami|pirsch|fathom|matomo|piwik|tiktok|snapchat|linkedin\.com\/(li|px)|ads-twitter|reddit\.com\/(rp|pixel)|bat\.bing|stripe\.com\/(b|6)|m\.stripe|r\.stripe)/i;
    const counts=url=>ok('requests')&&!TRACK.test(url)&&Date.now()-userAt<2500;
    const begin=(method,url)=>{pending++;lastReq={method,url};
      if(pending===1){clearTimeout(thinkT);thinkT=setTimeout(()=>{const m=M();if(pending>0&&m&&(m.state==='idle'||m.state==='sleeping')){m.setState('thinking');thinking=true;log(`Waiting on ${method} ${short(url)}`,'thinking')}},350)}};
    const end=(method,url,err)=>{pending=Math.max(0,pending-1);if(err==='abort'){}else if(err!=null){if(!batchErr)batchErr={method,url,err}}else if(method!=='GET')batchWrite=true;
      if(pending)return;clearTimeout(thinkT);const e=batchErr,w=batchWrite,wasT=thinking,lr=lastReq;batchErr=null;batchWrite=false;thinking=false;
      setTimeout(()=>{const m=M();if(!m)return;
        if(e){log(`${e.method} ${short(e.url)} failed (${e.err==='network'?'no connection':e.err})`,'error');
          if(Date.now()-lastAlert<1500){if(m.state==='thinking')m.setState('idle');return}
          const msg=e.err==='network'?'I couldn’t reach the server.':`${e.method==='GET'?'That didn’t load':'That didn’t save'} (error ${e.err}).`;
          m.react('error',2600);const tgt=recentTarget();lastSubmit=null;if(tgt)host.goTo(tgt,{text:msg});else m.say(msg,{hold:2400})}
        else if(w){log(`${lr.method} ${short(lr.url)} succeeded`,'success');const wasForm=lastSubmit&&Date.now()-lastSubmit.t<8000,tgt=recentTarget();lastSubmit=null;
          const msg=wasForm?pick(['Done! You’re in.','All set!','Nailed it!']):pick(['Saved!','Got it, saved.','Done!']);
          if(tgt){m.setState('idle');host.goTo(tgt,{mode:'sit',state:'success',text:msg})}else{m.react('success',1800);m.say(msg,{hold:1400})}}
        else if(wasT){log(`${lr.method} ${short(lr.url)} loaded`,'idle');m.setState('idle')}},260)};
    const of=window.fetch;
    if(of&&!of.__pip){const wf=function(input,init){let url='',method='GET';
        try{url=typeof input==='string'?input:(input&&input.url)||String(input);method=String((init&&init.method)||(input&&input.method)||'GET').toUpperCase()}catch(e){}
        if(!counts(url))return of.apply(this,arguments);
        begin(method,url);const sig=(init&&init.signal)||(input&&input.signal);
        return of.apply(this,arguments).then(r=>{end(method,url,r.ok?null:r.status);return r},er=>{end(method,url,(er&&er.name==='AbortError')||(sig&&sig.aborted)?'abort':'network');throw er})};
      wf.__pip=true;window.fetch=wf;offs.push(()=>{if(window.fetch===wf)window.fetch=of})}
    const XP=window.XMLHttpRequest&&XMLHttpRequest.prototype;
    if(XP&&!XP.__pipOpen){const oo=XP.open,os=XP.send;XP.__pipOpen=true;
      XP.open=function(mt,u){this.__pipReq=[String(mt).toUpperCase(),String(u)];return oo.apply(this,arguments)};
      XP.send=function(){const [mt,u]=this.__pipReq||['GET',''];if(!counts(u))return os.apply(this,arguments);begin(mt,u);let ab=false;this.addEventListener('abort',()=>{ab=true},{once:true});
        this.addEventListener('loadend',()=>end(mt,u,ab?'abort':this.status===0?'network':(this.status>=400?this.status:null)),{once:true});return os.apply(this,arguments)};
      offs.push(()=>{XP.open=oo;XP.send=os;delete XP.__pipOpen})}

    /* forms */
    let invalids=[],invT=null,typedAt=0,triedAt=0;const gTried=()=>Math.max(triedAt,lastSubmit?lastSubmit.t:0),
      fixing=()=>typedAt>gTried()&&Date.now()-typedAt<2500;   // typed since the last submit try: they're working on it, so wait
    // Some sites ask the browser to check a field on every keystroke, which fires the same 'invalid' event as a failed submit.
    // Only a real try counts: a submit-style click or Enter just before, and not mid-typing.
    on(document,'invalid',e=>{if(fixing()||!ok('forms'))return;invalids.push(e.target);clearTimeout(invT);invT=setTimeout(()=>{const el=invalids[0];const m=M();if(!el||!m){invalids=[];return}
      const more=new Set(invalids).size-1;invalids=[];
      lastAlert=Date.now();log(`Form check failed: ${label(el)}${more>0?` (+${more} more)`:''}`,'point');m.react('error',2400);host.goTo(el,{text:(el.validationMessage||'This one needs a look.')+(more>0?` (and ${more} more)`:'')})},40)},true);
    on(document,'submit',e=>{const f=e.target;if(Date.now()-triedAt>300){triedAt=Date.now();softAfterTry()}lastSubmit={t:Date.now(),btn:e.submitter||(f.querySelector&&f.querySelector('[type=submit],button:not([type])'))||f}},true);

    /* error messages that appear on screen */
    const seen=new WeakMap();let scanT=null;
    const alerts=()=>Array.from(document.querySelectorAll('[role="alert"],[aria-live="assertive"]')).filter(el=>!host.contains(el));
    alerts().forEach(el=>seen.set(el,(el.textContent||'').trim()));
    // Several errors can show up together (a form with two blank fields). Mark them all, point at the top one, and say how many there are.
    const visible=el=>{const t=(el.textContent||'').trim();return t&&el.getClientRects().length?t:''};
    const showAlerts=list=>{if(!list.length||!M())return;list.sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top);
      const el=list[0],t=visible(el),more=list.length-1;lastAlert=Date.now();
      log(`Error message appeared: “${t.slice(0,60)}”${more?` (+${more} more)`:''}`,'point');M().react('error',2600);
      host.goTo(el,{text:(more?`${t.slice(0,80)} (and ${more} more)`:t.slice(0,110))})};
    // Grace while typing: many sites check a field as you type or when you leave it. Those messages wait until someone actually tries to submit.
    on(document,'input',()=>{typedAt=Date.now()},true);on(document,'focusout',()=>{typedAt=Date.now()},true);on(document,'keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.tagName==='INPUT'){triedAt=Date.now();softAfterTry()}},true);
    const scan=()=>{if(!ok('forms'))return;const fresh=[];for(const el of alerts()){const t=(el.textContent||'').trim();if(seen.get(el)===t)continue;seen.set(el,t);if(visible(el))fresh.push(el)}
      if(fresh.length&&fixing())return;   // typing since the last try: let them finish (a slow server error after a try still shows)
      showAlerts(fresh)};
    // Many sites check forms with their own code: they mark fields (aria-invalid, an "is-invalid"/"error" class) and print plain red text, with no alert role.
    // Right after a real try, look for those and point at the first marked field, saying its message.
    const FIELD='input:not([type=hidden]),select,textarea,[contenteditable=true],[role=textbox],[role=combobox]';
    const shown=el=>{if(!el||host.contains(el)||!el.getClientRects().length)return false;if(el.checkVisibility&&!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;const r=el.getBoundingClientRect();if(r.width<2||r.height<2)return false;const cs=getComputedStyle(el);return cs.visibility!=='hidden'&&cs.opacity!=='0'};
    const BADF=/(^|[\s_-])(is-invalid|invalid|error|has-error|input-error|field-error|danger|is-danger|ng-invalid)([\s_-]|$)/i;
    const userInvalid=el=>{try{return el.matches(':user-invalid')}catch(e){return false}};
    const deepAll=sel=>{const out=[...document.querySelectorAll(sel)];const walk=r=>{for(const n of r.querySelectorAll('*'))if(n.shadowRoot&&n!==host){out.push(...n.shadowRoot.querySelectorAll(sel));walk(n.shadowRoot)}};try{walk(document)}catch(e){}return out};
    const badFields=()=>{const out=[];for(const el of deepAll(FIELD)){if(host.contains(el))continue;
        const cls=typeof el.className==='string'?el.className:'',w=el.closest('.has-error,.is-invalid,.error,[data-invalid=true],[data-error=true]');
        const bad=el.getAttribute('aria-invalid')==='true'||el.getAttribute('data-invalid')==='true'||userInvalid(el)||
          (/ng-invalid/.test(cls)?/ng-touched|ng-dirty/.test(cls):BADF.test(cls))||(w&&w.querySelectorAll(FIELD).length===1);
        if(bad&&shown(host._visibleTarget(el)))out.push(el)}return out};
    // Error text: error-ish class names, or short red text inside a form (custom styling with no class hints)
    const ERRT='[class*=error i],[class*=invalid i],[class*=danger i],[class~=err],[id*=error i],[data-error],.help-block,[class*=destructive]';
    const red=el=>{const m=/rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(el).color);return m&&+m[1]>150&&+m[2]<100&&+m[3]<100};
    const errTexts=()=>{const seenEl=new Set(),out=[];
      const take=el=>{if(seenEl.has(el)||!shown(el)||el.matches(FIELD)||el.querySelector(FIELD)||el.closest('label,button,a,option'))return;const t=(el.innerText||'').trim();if(t.length<2||t.length>160)return;seenEl.add(el);out.push(el)};
      document.querySelectorAll(ERRT).forEach(take);
      document.querySelectorAll('form p,form span,form small,form div,form li,[role=dialog] p,[role=dialog] span,[role=dialog] small,dialog p,dialog span,dialog small').forEach(el=>{if(el.children.length<=1&&red(el))take(el)});
      return out.filter(el=>!out.some(o=>o!==el&&el.contains(o)))};   // innermost only
    const msgFor=(el,texts)=>{const ids=((el.getAttribute('aria-errormessage')||'')+' '+(el.getAttribute('aria-describedby')||'')).split(/\s+/).filter(Boolean);
        for(const id of ids){const d=document.getElementById(id);if(d&&shown(d)){const t=(d.innerText||'').trim();if(t&&t.length<=160&&(texts.includes(d)||id===el.getAttribute('aria-errormessage')||/error|invalid/i.test(id+d.className)))return t}}
        const r=el.getBoundingClientRect();let best=null,bd=1e9;for(const d of texts){const q=d.getBoundingClientRect(),dy=q.top>=r.top-4?q.top-r.bottom:1e9,dx=Math.abs(q.left-r.left);
          const dist=dy>=-r.height&&dy<140?Math.max(dy,0)+dx*.3:1e9;if(dist<bd){bd=dist;best=d}}return best?(best.innerText||'').trim():''};
    const softCheck=()=>{if(!ok('forms')||!M()||fixing()||lastAlert>gTried())return false;const texts=errTexts().filter(el=>preTexts.get(el)!==(el.innerText||'').trim()),fields=badFields().sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top);
      if(!fields.length&&!texts.length)return false;
      if(fields.length){const el=fields[0],t=msgFor(el,texts)||el.validationMessage||'This one needs a look.',more=Math.max(fields.length,texts.length)-1;
        lastAlert=Date.now();log(`Field marked invalid: ${label(el)}${more>0?` (+${more} more)`:''}`,'point');M().react('error',2400);host.goTo(el,{text:t.slice(0,110)+(more>0?` (and ${more} more)`:'')});return true}
      texts.sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top);showAlerts(texts);return true};
    let softT=[],preTexts=new Map();const softAfterTry=()=>{softT.forEach(clearTimeout);preTexts=new Map(errTexts().map(el=>[el,(el.innerText||'').trim()]));softT=[500,1400,3000].map(ms=>setTimeout(()=>{if(alerts().filter(visible).length&&lastAlert>gTried())return;softCheck()},ms))};
    // A submit-looking tap while errors are still on screen: if nothing new appears, point at the ones that are still there
    let againT=null,againAt=0;
    on(document,'click',e=>{const t0=(e.composedPath&&e.composedPath()[0])||e.target,b=t0&&t0.closest&&t0.closest('button,[type=submit],[role=button]');if(!b||host.contains(b))return;
      if(!(b.type==='submit'||b.form||/sign|log ?in|submit|continue|save|create|join|send|next|pay|buy|register/i.test(b.textContent||'')))return;
      triedAt=Date.now();if(!ok('forms'))return;softAfterTry();const before=Date.now();clearTimeout(againT);
      // The browser blocked a submit for a missing field it can't report to us (inside a web component): find it ourselves
      if(b.form&&b.type==='submit'&&!b.form.noValidate)setTimeout(()=>{if(lastAlert>before||!M())return;let inv=[];try{inv=[...b.form.querySelectorAll(':invalid')].filter(n=>n.matches(FIELD))}catch(er){}
        if(!inv.length)return;const el=inv[0],more=inv.length-1;lastAlert=Date.now();log(`Form check failed: ${label(el)}`,'point');M().react('error',2400);host.goTo(el,{text:(el.validationMessage||'This one needs a look.')+(more>0?` (and ${more} more)`:'')})},120);againT=setTimeout(()=>{if(lastAlert>before||Date.now()-againAt<1500||!M())return;
        const still=alerts().filter(visible);if(still.length){againAt=Date.now();showAlerts(still)}},450)},true);
    if(typeof MutationObserver!=='undefined'&&document.body){const mo=new MutationObserver(()=>{clearTimeout(scanT);scanT=setTimeout(scan,60)});
      mo.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class','style']});offs.push(()=>mo.disconnect())}

    /* text fields: eyes follow typing, password = cover eyes */
    const isField=el=>el&&(el.tagName==='INPUT'||el.tagName==='TEXTAREA')&&!/^(checkbox|radio|button|submit|reset|range|color|file|hidden)$/i.test(el.type||'');
    const secret=el=>el&&(el.__pipSecret||(el.type==='password'&&(el.__pipSecret=true)));
    const sync=()=>{const m=M(),a=document.activeElement;if(!m)return;if(ok('typing')&&a&&isField(a)&&secret(a))m.cover(true,a.type!=='password');else m.cover(false)};
    on(document,'focusin',e=>{const el=e.target,m=M();if(!m||mine(e)||!isField(el)||!ok('typing'))return;m.focusEl=el;sync();m.lookAtCaret(el)},true);
    on(document,'input',e=>{const el=e.target,m=M();if(!m||!isField(el)||m.focusEl!==el||!ok('typing'))return;m.lookAtCaret(el);m.bump();sync()},true);
    on(document,'focusout',e=>{const m=M();if(!m||m.focusEl!==e.target)return;m.focusEl=null;setTimeout(sync,0)},true);
    // Phones: when the on-screen keyboard is up, sit on top of it (one steady spot) and watch whichever field is being typed in
    const coarse=matchMedia('(pointer: coarse)').matches,VV=window.visualViewport;let kbT=0,onKb=false;
    if(coarse&&VV&&!host._anchor){
      const kbUp=()=>innerHeight-VV.height>120;
      const spot=()=>{const [w,h]=host._size(),left=host._place().h==='left';return [left?VV.offsetLeft+10:VV.offsetLeft+Math.min(VV.width,innerWidth)-w-10,VV.offsetTop+VV.height-h+6]};
      // Pointing at a problem (a missed field, an error) always wins; the keyboard spot waits until it's done
      const busy=()=>Date.now()-(host._goAt||0)<3800;
      host._kbSpot=()=>onKb&&kbUp()?spot():null;
      const follow=()=>{if(!onKb||host._walking||busy()||host._hiddenByUser)return;const p=spot();host._setPos(p[0],p[1])};
      const sitOnKb=()=>{if(!ok('typing')||!isField(document.activeElement)||!kbUp()||!host._m)return;
        if(onKb)return follow();onKb=true;if(busy())return;clearTimeout(host._homeT);if(host._abs)host._setAbs(false);
        const p=spot();host.walkTo(p[0],p[1],{ms:360}).then(follow)};
      const leave=()=>{if(!onKb)return;onKb=false;if(!busy())host.home()};
      on(document,'focusin',e=>{if(mine(e)||!isField(e.target))return;clearTimeout(kbT);kbT=setTimeout(sitOnKb,350)},true);
      on(document,'focusout',()=>{clearTimeout(kbT);kbT=setTimeout(()=>{if(!isField(document.activeElement))leave()},300)},true);
      const vvChange=()=>{if(onKb){if(!kbUp())leave();else follow()}else if(kbUp()&&isField(document.activeElement))sitOnKb()};
      on(VV,'resize',vvChange);on(VV,'scroll',vvChange)}

    /* clicks: rage-click detection + remember what was pressed */
    let clicks=[];
    on(document,'click',e=>{if(mine(e))return;const n=Date.now(),btn=e.target&&e.target.closest&&e.target.closest('button,[role=button],a,input[type=submit]');
      if(btn)lastClick={t:n,btn};setTimeout(sync,0);
      clicks=clicks.filter(c=>n-c.t<1100&&Math.hypot(c.x-e.clientX,c.y-e.clientY)<70);clicks.push({t:n,x:e.clientX,y:e.clientY});
      if(clicks.length>=4&&M()&&ok('problems')){clicks=[];log('Rage clicks detected','confused');M().react('confused',2800);
        host.goTo(btn||e.target,{text:pick(['Whoa, easy! Is that one stuck?','Something not working? I saw that.','Deep breaths. Want me to report it?'])})}},true);

    /* half-filled forms: a gentle nudge on exit intent (mouse heading for the tab bar) or after a long pause */
    const touched=new Set();let nudgeAt=0,nudgeT=null;
    const formOf=t=>t&&t.closest&&t.closest('form');
    const unfinished=()=>{for(const f of touched){if(!f.isConnected){touched.delete(f);continue}
      const fields=[...f.querySelectorAll('input,select,textarea')].filter(i=>!['hidden','submit','button','checkbox','radio'].includes(i.type)&&!i.disabled&&i.offsetParent!==null);
      const empty=fields.filter(i=>!String(i.value||'').trim()),filled=fields.length-empty.length;if(filled>0&&(empty.length||fields.length))return {f,empty,left:empty.length}}return null};
    const nudge=why=>{const m=M(),u=unfinished();if(!ok('nudges')||!m||!u||host._hiddenByUser||Date.now()-nudgeAt<60000||Date.now()-((lastSubmit&&lastSubmit.t)||0)<5000)return;nudgeAt=Date.now();
      const target=u.empty[0]||u.f.querySelector('[type=submit],button:not([type])')||u.f;log(`Half-filled form (${why})`,'nudge');
      host.goTo(target,{text:u.left===1?'Almost done, just one more!':u.left?`Almost there! ${u.left} more to go.`:'Don’t forget to hit send!'})};
    on(document,'input',e=>{const f=formOf(e.target);if(!f||mine(e))return;touched.add(f);clearTimeout(nudgeT);nudgeT=setTimeout(()=>nudge('paused'),25000)},true);
    on(document,'submit',e=>{touched.delete(e.target);clearTimeout(nudgeT)},true);
    on(document,'mouseout',e=>{if(!e.relatedTarget&&e.clientY<=4)nudge('leaving')});

    /* tab switch, connection, crashes, copy */
    let hiddenAt=0;
    on(document,'visibilitychange',()=>{if(document.hidden){hiddenAt=Date.now();return}const m=M();if(!ok('welcome')){hiddenAt=0;return}
      if(hiddenAt&&m&&Date.now()-hiddenAt>2500){const s=Math.round((Date.now()-hiddenAt)/1000);log(`You came back after ${s}s away`,'wave');
        m.react('wave',2200);m.say(s>60?'There you are! I missed you.':pick(['Welcome back!','Oh hi, you’re back!']),{hold:1800})}hiddenAt=0});
    on(window,'offline',()=>{const m=M();if(!m||!ok('connection'))return;log('Internet connection lost','error');m.react('error',3200);m.say('We’re offline. I’ll wait right here.',{hold:2800})});
    on(window,'online',()=>{const m=M();if(!m||!ok('connection'))return;log('Back online','success');m.react('success',1800);m.say('We’re back online!',{hold:1600})});
    // Only the page's own errors right after someone did something. Extensions, ad scripts, cross-origin "Script error.", ResizeObserver noise and cancelled requests are ignored, and Pip says it at most once a minute.
    let crashAt=0;const NOISE=/^(script error\.?)?$|ResizeObserver|abort|cancel|Load failed|NetworkError|Failed to fetch|chrome-extension|moz-extension|safari-(web-)?extension|Non-Error promise rejection/i;
    const crash=(msg,file)=>{const m=M();if(!m)return;msg=String(msg||'');
      if(NOISE.test(msg)||(file&&(/^(chrome|moz|safari(-web)?)-extension:/.test(file)||(()=>{try{return new URL(file,location.href).origin!==location.origin}catch(e){return false}})())))return;
      if(!ok('problems')||Date.now()-userAt>5000||Date.now()-crashAt<60000)return;crashAt=Date.now();log('Script error: '+String(msg||'').slice(0,60),'error');m.react('error',2400);m.say('Oops, something broke behind the scenes.',{hold:2000})};
    on(window,'error',e=>{if(e&&e.target&&e.target!==window)return;crash(e&&e.message,e&&e.filename)});
    on(window,'unhandledrejection',e=>{const r=e&&e.reason;if(!r||r.name==='AbortError'||!(r instanceof Error))return;crash(r.message)});
    on(document,'copy',e=>{const m=M();if(!m||mine(e)||!ok('extras'))return;log('Text copied','love');m.react('love',1400);m.say('Copied!',{hold:900})});
    on(window,'scroll',()=>{if(!host._docked&&!host._walking&&Date.now()-(host._goAt||0)>1200)host.home()},{passive:true});
    log('Autopilot is on and watching this page','wave');
    return ()=>{offs.forEach(f=>f());clearTimeout(thinkT);clearTimeout(invT);clearTimeout(scanT)};
  }
  customElements.define('critter-mascot',PipMascot);
  // The old name keeps working for anything embedded before the rename
  if(!customElements.get('pip-mascot'))customElements.define('pip-mascot',class extends PipMascot{});
})(engine, {"name":"Pip","shape":"bean","color":"#FFC23D","accent":"#6BCB77","eyeColor":"#5A3A1E","topper":"sprout","eyes":"round","pattern":"none","accessory":"none","tooth":false,"hat":"","item":"","greeting":"Hi, I'm Pip!"}, paintedEngine, origin);
})();
