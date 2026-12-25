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
