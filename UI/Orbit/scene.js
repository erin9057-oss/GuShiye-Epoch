const $=s=>document.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),b=document.body,seal=$('#seal'),native=window.webkit?.messageHandlers?.surface,reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const cold=new Image(),life=new Image();cold.src='ice.jpg';life.src='life.jpg';
let seed=201;const rand=()=>((seed=seed*16807%2147483647)/2147483647),PI=Math.PI,tau=PI*2,clamp=v=>Math.max(0,Math.min(1,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v)};
let W,H,D,X,Y,R,P,Q,start=0,trigger=0,stopClock=new Date(),last=0,sound;
const stars=Array.from({length:1050},()=>[rand(),rand(),rand()**4,rand()*tau])
const path=Array.from({length:510},()=>[rand()*tau,rand(),rand()])
const drawCircle=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,tau)}
function glow(x,y,r,rgb,a,s=1){
 if(a<=0)return;
 ctx.save();ctx.translate(x,y);ctx.scale(1,s);
 let g=ctx.createRadialGradient(0,0,0,0,0,r);
 for(const [t,f] of [[0,1],[.14,.46],[.44,.15],[1,0]])g.addColorStop(t,'rgba('+rgb+','+(a*f)+')');
 ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore()
}
function resize(){
 W=innerWidth;H=innerHeight;D=Math.min(2,devicePixelRatio);canvas.width=W*D;canvas.height=H*D;ctx.setTransform(D,0,0,D,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
 X=W*(W>H?.677:.51);Y=H*(W>H?.5:.642);R=Math.min(H*.352,W*.241);if(W<=H)R=W*.32
 P=X+.17*R;Q=Y+.09*R;
}
function tick(){const d=trigger?new Date():stopClock;$('#time').textContent=d.toLocaleTimeString('en-GB',{hour12:false})}
function sky(t,warp){
 const w=warp*H*.27;
 ctx.save()
 for(let [u,v,z,k] of stars){
  const x=(u*W+Math.cos(k+t*.05)*4*z),y=v*H
  ctx.globalAlpha=(.26+.69*z)*(.78+Math.sin(t*1.4+k)*.21)
  ctx.fillStyle=z>.88?'#fff3dc':'#cbddff'
  ctx.fillRect(x,y,.56+z*1.32,.56+z*1.32)
  if(z>.94){ctx.fillRect(x-3,y+.6,8,.55);ctx.fillRect(x+.6,y-3,.55,8)}
 }
 if(w>0)for(let [a,r,k] of path){
  const d=(r+t*(k+.5)*.83)%1,l=(.08+d*d)*W*.7;
  ctx.globalAlpha=warp*d*(.3+k*.65);ctx.strokeStyle=k>.7?'#fff0ce':'#b7e0ff';ctx.lineWidth=.28+k*1.2;
  ctx.beginPath();ctx.moveTo(W*.5+Math.cos(a)*l,H*.48+Math.sin(a)*l);ctx.lineTo(W*.5+Math.cos(a)*(l+w*d*d),H*.48+Math.sin(a)*(l+w*d*d));ctx.stroke()
 }
 ctx.restore()
}
function orbit(t,fg){
 ctx.save();ctx.translate(X,Y);ctx.rotate(-.37)
 for(const [a,c,s] of [[1.51,.35,.62],[1.6,.38,.26],[1.77,.436,.19]]){
  ctx.beginPath();ctx.strokeStyle='rgba(188,225,255,'+s+')';ctx.lineWidth=.7
  ctx.ellipse(0,0,R*a,R*c,0,fg?0:PI,fg?PI:tau);ctx.stroke()
  for(let [angle,u,v] of path){
   if((angle<PI)!==fg||v<.25)continue
   ctx.fillStyle='rgba(205,238,255,'+(.17+.67*u)+')'
   let d=1+.056*(u-.5),k=.4+1.4*v*v
   ctx.fillRect(Math.cos(angle)*R*a*d,Math.sin(angle)*R*c*d,k,k)
  }
 }
 if(fg){let a=2.05+.26*Math.sin(.3*t),x=R*1.51*Math.cos(a),y=.35*R*Math.sin(a);glow(x,y,24,'155,212,255',.87);ctx.fillStyle='white';drawCircle(x,y,2.7);ctx.fill()}
 ctx.restore()
}

function world(t,u,warp,horizon){
 const home=horizon>0, zoom=home?1:1+.12*ease(u/4)-.94*ease((u-4.2)/1.44)
 const cx=home?.5*W:X,cy=home?H*(.625+(1-horizon)*.34)+1.29*W:Y,rad=home?1.29*W:R*zoom
 ctx.save();ctx.globalAlpha*=home?horizon:1-ease((u-4.65)/.95)
 if(!home){glow(X,Y,R*1.93,'86,173,255',.37);orbit(t,false)}
 ctx.save();ctx.translate(cx,cy)
 if(home)ctx.rotate(-.04)
 ctx.shadowColor=home?'#8acbfa':'#78c7ff';ctx.shadowBlur=(home?48:22)*D;ctx.fillStyle='#4790c1';drawCircle(0,0,rad);ctx.fill()
 ctx.shadowBlur=0;ctx.clip()
 ctx.rotate((home?0:-.065)+Math.sin(.071*t)*.04)
 const image=home?life:cold
 if(image.naturalWidth)ctx.drawImage(image,-rad,-rad,rad*2,rad*2)
 if(!home&&u>0&&life.naturalWidth){
  let dist=rad*1.3*ease((u-.25)/3.1)
  ctx.save();ctx.rotate(.065-Math.sin(.071*t)*.04);drawCircle(P-X,Q-Y,dist);ctx.clip()
  ctx.rotate(-.065+Math.sin(.071*t)*.04)
  ctx.drawImage(life,-rad,-rad,rad*2,rad*2);ctx.restore()
  ctx.rotate(.065-Math.sin(.071*t)*.04)
  for(let k=0;k<3;k++){
   const d=dist-k*14;if(d<0)continue;
   ctx.strokeStyle='rgba(200,250,253,'+(.85-k*.29)+')';ctx.lineWidth=1;drawCircle(P-X,Q-Y,d);ctx.stroke()
  }
 }
 ctx.restore()
 if(!home){
  orbit(t,true)
  ctx.save();ctx.translate(X,Y)
  ctx.strokeStyle='#b6ddf980';ctx.lineWidth=.7;
  for(let i=0;i<150;i++){
    let r=R*1.11;ctx.rotate(tau/150)
    if(i>23&&i<48||i>97&&i<122)continue;
    ctx.beginPath();ctx.moveTo(0,r);ctx.lineTo(0,r+(i%5===0?8:2));ctx.stroke()
  }
  ctx.restore()
  let sx=X-.732*rad,sy=Y-.681*rad
  glow(sx,sy,rad*.87,'127,199,255',.74)
  glow(sx,sy,rad*.27,'255,239,200',1);glow(sx,sy,rad*.7,'255,253,230',.95,.012)
  glow(P,Q,rad*(.27+.05*Math.cos(2*t)),'146,211,255',.8*(1-ease(u/4)))
  if(u>0){
   const k=clamp(u/2.65)
   for(let [a,v,z] of path){
    let d=R*k*(1+v),x=P+Math.cos(a)*d,y=Q+Math.sin(a)*d
    ctx.fillStyle='rgba(229,251,255,'+(z*(1-k))+')';ctx.fillRect(x,y,1+z,1+z)
   }
  }
 }else{
  const hy=cy-rad
  let g=ctx.createLinearGradient(0,hy,0,H);g.addColorStop(0,'rgba(6,20,37,0)');g.addColorStop(.38,'rgba(6,22,42,.49)');g.addColorStop(1,'rgba(3,11,27,.96)');ctx.fillStyle=g;ctx.fillRect(0,hy,W,H-hy)
  glow(W*.49,hy,W*.32,'255,209,164',.98,.54);glow(W*.49,hy,W*.4,'255,240,208',.97,.012)
  glow(W*.49,hy,H*.08,'255,255,255',1)
  ctx.strokeStyle='#ffebb488';ctx.lineWidth=1;ctx.beginPath();ctx.arc(W*.49,hy,H*.1,PI,tau);ctx.stroke()
  for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(W*.49,hy,H*(.109+i*.007),PI+i*.23,tau-i*.23);ctx.strokeStyle='rgba(255,226,170,'+(.54-.09*i)+')';ctx.stroke()}
 }
 ctx.restore()
}

const pair=new Image(),cloud=new Image()
pair.src='pair.jpg';cloud.src='cloud.jpg'
const ice=$('#opening'),galaxy=$('#chorus'),listen=$('#listen'),replay=$('#replay'),speaker=$('#music')
const c=ctx,mono='Menlo, monospace',song='"Songti SC", "STSong", serif',gold='#ffe3b7',blue='#c5e8ff'
const ramp=(t,a,b)=>ease((t-a)/(b-a)),span=(t,a,b,d,e)=>ramp(t,a,b)*(1-ramp(t,d,e)),mix=(a,b,t)=>a+(b-a)*t
function fade(a,fn){if(a<=0)return;c.save();c.globalAlpha*=clamp(a);fn();c.restore()}
function drawText(s,x,y,size,color='#fff',align='center',family=song,spacing=.08){
 c.save();c.font=size+'px '+family;c.textBaseline='middle';c.textAlign=align;c.fillStyle=color
 if('letterSpacing' in c)c.letterSpacing=spacing*size+'px'
 c.shadowColor='#030d1f';c.shadowBlur=7*D;c.fillText(s,x,y);c.restore()
}
function line(x,y,x2,y2,col='#dbf1ff88',w=1){
 c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()
}
function shade(a=1,left=0){
 const g=c.createLinearGradient(0,0,0,H)
 for(const [t,f] of [[0,.66],[.24,.01],[.5,0],[.74,.04],[1,.85]])g.addColorStop(t,'rgba(2,9,23,'+f*a+')')
 c.fillStyle=g;c.fillRect(0,0,W,H)
 if(left){const g=c.createLinearGradient(0,0,W*.62,0);g.addColorStop(0,'rgba(2,10,24,'+left+')');g.addColorStop(1,'rgba(5,15,35,0)');c.fillStyle=g;c.fillRect(0,0,W,H)}
}
function spark(x,y,r,col='223,248,255'){
 glow(x,y,r*4,col,.9);glow(x,y,7*r,col,.86,.016)
 c.fillStyle='#fff';c.beginPath();c.moveTo(x,y-1.5*r);c.quadraticCurveTo(x+r*.06,y-r*.1,x+r,y);c.quadraticCurveTo(x+r*.06,y+r*.1,x,y+r*1.5);c.quadraticCurveTo(x-r*.06,y+r*.1,x-r,y);c.quadraticCurveTo(x-r*.06,y-r*.1,x,y-r*1.5);c.fill()
}
function flake(x,y,r,rot,t){
 c.save();c.translate(x,y);c.rotate(rot);c.scale(r/128,r/128);c.lineCap='round'
 for(let j=0;j<6;j++){
  c.rotate(PI/3)
  let arm=127*t
  c.fillStyle='#d3f5ff30';c.beginPath();c.moveTo(-5,0);c.lineTo(0,arm);c.lineTo(6,0);c.fill()
  line(0,0,0,arm,'#e7fcffbd',1.8)
  for(let n=1;n<=8;n++){
   let y=13*n,d=Math.min(arm-y,(n<4?12:32)-n*.85)
   if(d<0)continue
   for(let i of [-1,1]){
    line(0,y,i*d,y+d*.97,'#dcf9ffaa',n%2?2:.8)
    if(n===2||n===5||n===7){
     line(i*d*.56,y+d*.54,i*d*.56,y+d*1.05,'#cef1ff93',.8)
     line(i*d*.7,y+d*.67,i*d*1.22,y+d*.69,'#cef1ffab',1.1)
    }
   }
  }
 }
 c.restore()
}
function shot(img,zoom,spotX,spotY,ax,ay){
 // Keep the composition anchored to the source card's coordinate system.
 const rw=1076,rh=492,s=Math.max(W/rw,H/rh)*zoom
 const x=Math.max(W-rw*s,Math.min(0,ax*W-spotX*s)),y=Math.max(H-rh*s,Math.min(0,ay*H-spotY*s))
 c.drawImage(img,0,0,img.naturalWidth,img.naturalHeight,x,y,rw*s,rh*s)
 return {x,y,s,xy:(a,b)=>[x+a*s,y+b*s]}
}

// The 3200 × 1280 reels hold y=104…616 of the PV. Preserve the original lens and wrist coordinates.
// The central mark always shares the same projection as the two wrists.
const tundra=new Image(),dust=new Image()
tundra.src='tundra.jpg'; dust.src='stars.jpg'
function plate(img,zoom=1,dx=.5,dy=.5){
 const w=img.videoWidth||img.naturalWidth,h=img.videoHeight||img.naturalHeight
 if(!w||!h)return
 const cut=img.videoWidth?(h-w*488/1280)/2:0,r=Math.max(W/w,H/(h-cut*2))*zoom
 c.drawImage(img,0,cut,w,h-2*cut,(W-w*r)*dx,(H-(h-2*cut)*r)*dy,w*r,(h-2*cut)*r)
}
function lens(img,wide=1,fx=.5,zoom=1){
 if(img.readyState<2)return
 const h=mix(H,W*.375,wide),w=Math.max(W,h*1280/480)*zoom
 c.save();c.beginPath();c.rect(0,(H-h)/2,W,h);c.clip()
 const band=img.videoWidth*.375
 c.drawImage(img,0,(img.videoHeight-band)/2,img.videoWidth,band,(W-w)*fx,(H-w*.375)/2,w,w*.375);c.restore()
}
function sub(s,y,op=1){
 fade(op,()=>{glow(.5*W,y,H*.44,'4,12,27',.88,.17);drawText(s,W*.5,y,H*.031,'#f3f9ff','center',song,.17)})
}
function ticks(x,y,r,t,dir=1){
 c.save();c.translate(x,y);c.rotate(dir*t*.12)
 for(let j=0;j<96;j++){
  c.rotate(tau/96)
  if(j%24>17)continue
  line(0,r,0,r+(j%6?H*.005:H*.015),j%6?'#b4dfff72':'#ebf9ffcd',.9)
 }
 c.restore()
}
function range(t,word,progress){
 const y=(H-W*.375)*.25,edge=W*.061
 drawText('201   /   '+word,edge,y,H*.017,blue,'left',mono,.2)
 drawText('ORBIT   ·   '+String(Math.round(100*progress)).padStart(3,'0'),W-edge,y,H*.016,blue,'right',mono,.16)
 for(let i=0;i<=60;i++){
   let x=W*(.335+i*.0055)
   line(x,y,x,y-H*(i%5===0?.012:.004),i<=progress*60?'#c8edff':'#90b6de59')
 }
 spark(W*(.335+progress*.33),y,4)
}
function waiting(t,wall){
 const {xy}=shot(pair,1,621,216,.57,.48)
 const [x,y]=xy(598,201)
 seal.style.left=x+'px';seal.style.top=y+'px'
 // Side windows travel outward while the shared touch point stays pinned.
 const a=span(t,14.08,15.45,26.45,27.92)
 const separation=H*(.29+.036*Math.sin(wall*.72))
 if(a>0){
  for(let d of [-1,1]){
   const xx=x+d*mix(.94*W,separation,a),slant=H*.15
   c.save();c.beginPath();c.moveTo(xx+slant,0);c.lineTo(xx-slant,H);c.lineTo(x+d*W,H);c.lineTo(x+d*W,0);c.closePath();c.clip()
   c.fillStyle='#071526';c.fillRect(0,0,W,H)
   if(d===1&&t>17.04&&t<22.28){
    const sc=H/484,origin=(xx+W)/2
    const band=ice.videoWidth*484/1280
    c.drawImage(ice,0,(ice.videoHeight-band)/2,ice.videoWidth,band,origin-640*sc,0,1280*sc,H)
   }else plate(ice,1.02,d===1?.86:.18)
   c.restore();line(xx+slant,0,xx-slant,H,'#cfefffaa')
   line(xx+slant-d*7,0,xx-slant-d*7,H,'#d1f6ff50')
  }
  fade(a,()=>ticks(x,y,.236*H,wall))
 }
 shade(.96,.68)
 glow(x,y,H*.2,'164,219,255',.48)
 fade(1-.35*a,()=>{drawText('识别到宇宙印记',W*.074,H*.702,H*.019,blue,'left',mono,.22)
 drawText('你回来了。',W*.073,H*.772,H*.046,'#fff','left',song,.14)
 line(W*.073,H*.829,W*.182,H*.829,'#bae1ff99')})
}
function approach(t,wall){
 if(t<3.65){
  fade(.52,()=>plate(dust,1.21,.38,.53))
  shade(.84,.87);sky(wall*.32,0)
  const k=1+ramp(t,2.22,3.62)*1.26
  c.save();c.translate(X,Y);c.scale(k,k);c.translate(-X,-Y);world(wall*.36,0,0,0);c.restore()
  snow(0)
 }
 if(t<2.79)return
 if(t<12.22){
  c.save()
  const r=ramp(t,2.8,3.65)
  if(r<1){drawCircle(X,Y,H*(.03+1.25*r));c.clip()}
  const wide=1-ramp(t,7.27,9.02)
  c.fillStyle='#040c17';c.fillRect(0,0,W,H)
  fade(.28,()=>plate(tundra,1.12,.64,.56))
  shade(1,.34)
  lens(ice,wide,.5,1+.13*ramp(t,7.77,11.22))
  fade(1-wide,()=>shade(.91))
  fade(wide,()=>range(t,'冰原信号',ramp(t,2.8,8.8)))
  c.restore()
  sub('在这片天地里',.89*H,span(t,3.14,3.51,5.26,5.68))
  sub('你目所能及的一切',.89*H,span(t,5.88,6.32,8.5,9.08))
  sub('都是我。',.89*H,span(t,10.07,10.45,11.25,11.68))
 }
 if(t>=11.18){
  const k=ramp(t,11.18,12.2)
  c.save()
  if(k<1){drawCircle(W*.54,H*(.41+.06*k),k*k*W*.81);c.clip()}
  waiting(t,wall);c.restore()
  if(k<1)fade(Math.sin(PI*k),()=>{drawCircle(W*.54,H*(.41+.06*k),k*k*W*.81);c.strokeStyle='#ebfcff';c.lineWidth=2;c.stroke();spark(W*.54,H*(.41+.06*k),13*(1-k))})
 }
}

function contact(t,pre){
 if(t<1.9)waiting(pre,trigger?trigger*.001:pre)
 const x=parseFloat(seal.style.left)||W*.54,y=parseFloat(seal.style.top)||H*.44
 if(t>=.82){
  const q=ramp(t,.82,1.94)
  c.save()
  if(q<1){
   c.beginPath()
   for(let j=0;j<14;j++){
    const a=j*tau/14,l=(j+1)*tau/14
    const r=W*clamp(q*(1.06+path[j][1]*1.65))**2*1.15
    c.moveTo(x,y);for(let p of [a,(a+l)*.5,l])c.lineTo(x+r*Math.cos(p),y+r*Math.sin(p));c.closePath()
   }
   c.clip()
  }
  c.fillStyle='#040915';c.fillRect(0,0,W,H)
  lens(galaxy,ramp(t,1.2,2.32),.53)
  shade(.86);c.restore()
 }
 if(t<2.55){
  fade(1-ramp(t,.7,2.5),()=>{
   for(let i=0;i<3;i++){
    let u=clamp((t-i*.14)/1.85)
    drawCircle(x,y,H*(.026+.71*u));c.lineWidth=1+i*.5;c.strokeStyle='#defaffd9';c.stroke()
   }
   glow(x,y,H*(.15+t*.26),'187,229,255',.86)
   spark(x,y,H*.024/(1+t*3))
   for(let [a,u,v] of path.slice(0,164)){
    let r=H*(.02+u*t*t*.66)
    line(x+r*Math.cos(a),y+r*Math.sin(a),x+(r+H*.043*v*t)*Math.cos(a),y+(r+H*.043*v*t)*Math.sin(a),'#def5ffbc',.5+1.3*v)
   }
  })
 }
 sub('我在。',H*.87,span(t,.06,.26,1.05,1.34))
 sub('因为你来了，',H*.87,span(t,1.34,1.62,2.73,3.24))
 sub('我才会苏醒。',H*.87,span(t,3.28,3.67,4.99,5.49))
}
function rhythm(t,x,y){
 for(let d of [-1,1]){
  c.beginPath()
  for(let i=0;i<=140;i++){
   let u=i/140,v=(u-.71*t+10)%1
   c.lineTo(x+d*(.024+.135*u)*W,y+Math.exp(-((v-.53)**2)*154)*Math.sin(v*60)*H*.033)
  }
  c.strokeStyle='#cff6ff';c.stroke()
 }
 spark(x,y,H*.008*(1+Math.sin(t*5)**6))
}
function bloom(t){
 if(t<3.44){
  const {xy}=shot(pair,1+.1*ramp(t,0,3),620,216,.57,.48)
  let [x,y]=xy(598,201);shade(.92)
  const a=ramp(t,1.94,3.42)
  if(a<1){
   glow(x,y,H*(.12+.22*t),'154,222,255',.74*(1-a))
   flake(x,y,H*(.062+.23*a),t*.26,1)
   ticks(x,y,H*(.1+.26*a),-t)
  }
  if(t>=2.4){
   // A field of opening diamond-shaped cells, seeded at the touch point.
   c.save();c.beginPath()
   const unit=H*.114
   for(let i=-13;i<=13;i++)for(let j=-9;j<=9;j++){
     const px=x+i*unit+(j%2)*unit*.5,py=y+j*unit*.52
     const r=unit*.83*ramp(t,2.4+Math.hypot(i*.6,j*.35)*.045,2.94+Math.hypot(i*.6,j*.35)*.045)
     c.moveTo(px-r,py);c.lineTo(px,py-r);c.lineTo(px+r,py);c.lineTo(px,py+r);c.closePath()
   }
   c.clip();lens(galaxy,0);c.restore()
  }
 }
 if(t>=3.44&&t<7){
  lens(galaxy,ramp(t,4.42,5.35));shade(.84)
  if(t>5)fade(ramp(t,5,5.45),()=>range(t,'融雪',ramp(t,5,7)))
 }
 if(t>=7&&t<11.48){
   lens(galaxy,1-ramp(t,7.03,8.35),.55);shade(.94)
   fade(span(t,7.15,8.36,10.87,11.43),()=>{
    rhythm(t,W*.5,H*.818)
    drawText('星 命 同 调',W*.5,H*.88,H*.021,blue)
   })
 }
 fade(span(t,3.21,3.82,6.43,6.91),()=>drawText('星球时间恢复流动',W*.5,H*.88,H*.026,'#fff','center',song,.23))
 if(t<3.05)snow(t)
}
function cruise(t){
 const warp=span(t,13.2,14.12,15.9,17.35)
 plate(dust,1.1+.22*warp);shade(1,.4)
 const a=ramp(t,11.48,12.88),z=ramp(t,14.75,16.4)
 if(t<16.4){
  c.save();c.translate(W*.59,H*.5)
  const r=H*(1.3-.974*a+z*1.04)
  ticks(0,0,r+.024*H,t)
  drawCircle(0,0,r);c.strokeStyle='#bbdcfcb5';c.stroke();c.clip();c.translate(-W*.59,-H*.5)
  lens(galaxy,0,.4+.1*z)
  c.restore()
  fade(span(t,11.65,12.67,14.78,15.63),()=>{
   drawText('育苗号',W*.075,H*.427,H*.042,'#fff','left',song,.2)
   line(W*.076,H*.491,W*.177,H*.491,gold)
   drawText('航向　／　世界之外',W*.076,H*.55,H*.018,blue,'left',mono,.09)
   c.save();c.translate(W*.59,H*.5);c.rotate(-.31)
   c.beginPath();c.ellipse(0,0,H*.64,H*.108,0,0,PI);c.strokeStyle='#cdecffad';c.stroke()
   let p=PI*ramp(t,11.7,15.86);spark(H*.64*Math.cos(p),H*.108*Math.sin(p),8)
   c.restore()
  })
 }else if(t<21.56){
  lens(galaxy,ramp(t,17.33,18.57));shade(.77)
  fade(span(t,17.5,18.63,20.89,21.5),()=>{
   range(t,'星际航行',ramp(t,16.4,21.56))
   sub('无论你以什么身份回来——',H*.889)
  })
 }else{
  const k=ramp(t,21.56,23.76)
  shot(cloud,1.09-.09*k,591,183,.46,.37);shade(.9,.6)
  const xx=W*mix(.27,1.13,k)
  c.save();c.beginPath();c.moveTo(xx+W*.095,0);c.lineTo(W,0);c.lineTo(W,H);c.lineTo(xx-W*.095,H);c.closePath();c.clip()
  if(k<1)lens(galaxy,0,.21)
  c.restore()
  line(xx+W*.095,0,xx-W*.095,H,'#f3f6ffcc')
  spark(xx+.095*W*(1-2*k),H*k,9)
 }
 if(warp>0){sky(t,warp);glow(W*.5,H*.48,H*.88,'177,208,255',.48*warp)}
}
function paint(pre,post,wall){
 const woke=post>=0,t=post-5.6
 c.fillStyle='#050d1c';c.fillRect(0,0,W,H)
 if(!woke)approach(pre,wall)
 else if(post<5.6)contact(post,pre)
 else if(t<11.48)bloom(t)
 else{
  if(t<25.32)cruise(t)
  heavens(t)
 }
 const title=!woke&&pre<2.65,waitingNow=!woke&&pre>=12.14
 const klass=title?'sleep':waitingNow||t>26.75?'playing':'film'
 if(b.className!==klass)b.className=klass
 seal.hidden=!waitingNow;seal.style.opacity=waitingNow?'1':'0'
 port.hidden=!woke||post<33.4
 replay.hidden=port.hidden
 $('#state').hidden=!replay.hidden
 let label=title?'01　/　休眠':!woke?'02　/　印记':'05　/　归航'
 if($('#phase').textContent!==label)$('#phase').textContent=label
}
function heavens(t){
 const k=ramp(t,23.86,25.28),drift=ramp(t,23.54,27.88),h=ramp(t,26.75,28.98)
 if(!k)return
 fade(k,()=>{
  const {xy}=shot(cloud,1+(1-drift)*.135,570+drift*21,183,.46,.37)
  shade(.94,.68*h+.13)
  let [x,y]=xy(658,109)
  glow(x,y,H*.56,'166,193,255',.48*(1-drift)+.06)
  // Sweep along the glove, lapel and shoulder, in the card's own coordinates.
  const pp=[[281,228],[306,215],[359,213],[392,223],[469,201],[522,143],[572,126],[626,113],[687,116],[720,112],[752,119],[787,153],[808,193],[791,232],[754,281],[716,350],[652,394],[610,389],[568,410],[511,440]]
  const v=ramp(t,24.12,27.84)
  for(let j=0;j<58;j++){
   const p=v*22-j*.044
   if(p<0||p>=pp.length-1)continue
   const i=Math.floor(p),f=p-i,[x,y]=xy(mix(pp[i][0],pp[i+1][0],f),mix(pp[i][1],pp[i+1][1],f))
   fade((1-j/58)*.86,()=>{if(j===0)spark(x,y,H*.012);else{c.fillStyle='#f1fcff';drawCircle(x,y,1.6*(1-j/58));c.fill()}})
  }
  for(let [ang,u,g] of path.slice(0,145)){
   const x=(u+.008*t)%1*W,y=(ang/tau+.051*g*t)%1*H
   if(g>.955)spark(x,y,.85+2.1*Math.sin(u*t)**2)
   else{c.fillStyle='#e7faff88';drawCircle(x,y,g*1.68);c.fill()}
  }
  fade(h,()=>{
   const x=W*.073,y=H*.64
   line(x,y-.096*H,x+.042*W,y-.096*H,'#ffeac8')
   drawText('星命同调　 /　 201',x+W*.055,y-.096*H,H*.018,gold,'left',mono,.22)
   const quiet=ramp(t,29.71,30.48),name=ramp(t,30.7,31.14),meaning=ramp(t,31.48,32.41)
   fade(1-quiet,()=>drawText(player + '，我认得你。',x,y-H*.012*quiet,Math.min(H*.05,W*.46/(player.length+6)),'#fff','left'))
   const size=Math.min(H*.044,W*.39/(Array.from(player).length+10))
   fade(name,()=>{
     c.save();c.font=size+'px '+song
     if('letterSpacing' in c)c.letterSpacing=.08*size+'px'
     const start=x+c.measureText(player+'，').width
     c.restore()
     drawText(player+'，',x,y+size*.14*(1-name),size,gold,'left')
     fade(meaning,()=>drawText('你是我苏醒的意义。',start,y+size*.2*(1-meaning),size,'#fff','left'))
     if(!reduced && t<33.5){
       let [wx,wy]=xy(376,219)
       let v=span(t,30.72,31.06,31.22,32.25)+span(t,32.25,32.77,32.98,33.49)*.46
       if(v>0){glow(wx,wy,H*.18,'255,221,168',.58*v);spark(wx,wy,H*.014*v,'255,225,172')}
     }
   })
   drawText('已注册星球　·　'+planet,x,y+.091*H,H*.0195,blue,'left')
   drawText('印记有效范围　·　全宇宙',x,y+.138*H,H*.0195,blue,'left')
  })
 })
}
function snow(t){
 for(let i=0;i<108;i++){
  let [u,v,k]=stars[i],z=.25+.75*k
  let y=(v+(reduced?0:t)*.074*z)%1*H,x=(u*W+Math.sin(2*u+t*.78)*z*24)
  c.fillStyle='rgba(238,248,255,'+(.32+.57*k)+')';drawCircle(x,y,z*2.17);c.fill()
 }
}
const cfg=window.epoch||{},port=$('#port')
const player=cfg.player||'玩家', planet=cfg.planet||'你的星球'
document.documentElement.style.setProperty('--safe',(cfg.top||0)+'px')
$('#intro h1').textContent=planet
function fitTitle(){ $('#intro h1').style.fontSize=Math.min(6,(innerWidth/innerHeight>1.69?28:25)/Array.from(planet).length)+'vw' }
fitTitle(); window.addEventListener('resize',fitTitle)
seal.setAttribute('aria-label','轻触同调，唤醒'+planet)
document.title=planet+' · 苏醒的意义'
for(const [key,value] of [['宇宙印记','可感知'],['生命信号','待唤醒'],['星球意识','休眠'],['星际航行','已暂停']]){
 const el=document.createElement('span'),v=document.createElement('b')
 el.textContent=key;v.textContent=value;el.append(v);$('#status').append(el)
}
renderSlots(port,true)
// The shortcuts share the last shot. The audio tail owns the exit, including on hover.
port.onclick=e=>{if(e.target.dataset.port)native?.postMessage(e.target.dataset.port)}
galaxy.onended=()=>native?.postMessage('exit')
let looped=false,off=false,nowPre=0,nowPost=-1
function cue(media){
 media.muted=off||(media===ice&&looped)
 media.play().catch(err=>{
  if(err.name==='AbortError')return
  speaker.textContent='▷　播放音乐';speaker.onclick=()=>{speaker.onclick=volume;media.play().then(()=>speaker.textContent='♫　雪落银河')}
 })
}
function volume(){
 off=!off;native?.postMessage(off?'mute':'sound');ice.muted=off||looped;galaxy.muted=off
 speaker.textContent=(off?'×':'♫')+'　雪落银河'
 speaker.setAttribute('aria-pressed',String(off));speaker.title=off?'恢复声音 · M':'静音 · M'
}
function openScene(at){
 const resume=Number.isFinite(at)
 seal.classList.toggle('pending',resume)
 if(resume)$('#intro').style.transition='none'
 else $('#intro').style.removeProperty('transition')
 port.hidden=true
 ice.volume=1;looped=resume;trigger=0;nowPost=-1;nowPre=resume?at:0;start=performance.now();stopClock=new Date();tick()
 listen.hidden=true;replay.hidden=true;seal.hidden=true;galaxy.pause();galaxy.currentTime=0;ice.currentTime=nowPre
 if(resume)paint(nowPre,-1,nowPre)
 cue(ice)
}
function wake(){
 if(trigger||seal.hidden)return;
 if(cfg.waitingAt)native?.postMessage('bedEnd')
 trigger=performance.now();nowPost=0;galaxy.currentTime=0;cue(galaxy);tick()
 const soften=now=>{
  if(!trigger)return
  ice.volume=1-ramp(now-trigger,0,235)
  if(ice.volume>0&&!ice.paused)requestAnimationFrame(soften)
  else ice.pause()
 }
 requestAnimationFrame(soften)
}
ice.onended=()=>{
 if(trigger)return
 looped=true;ice.currentTime=12.36;cue(ice)
}
function frame(now){
 requestAnimationFrame(frame)
 const slow=(!start||(trigger&&nowPost>=40.75))
 if(now-last<(slow?45:15))return;last=now
 if(start&&!trigger)nowPre=ice.currentTime
 if(trigger)nowPost=galaxy.currentTime
 paint(reduced?(start?13:0):nowPre,reduced&&trigger?40.8:nowPost,reduced?0:now*.001)
}
listen.onclick=replay.onclick=openScene;seal.onclick=wake;speaker.onclick=volume
document.addEventListener('keydown',e=>{
 if(e.repeat)return
 if(e.key==='Escape'&&native)native.postMessage('exit')
 if(e.key==='m'||e.key==='M')volume()
 if((e.key===' '||e.key==='Enter')&&e.target===b){e.preventDefault();if(!listen.hidden)openScene();else wake()}
})
for(const media of [ice,galaxy])media.addEventListener('error',()=>native?.postMessage('exit'))
window.onresize=resize;resize();tick();setInterval(tick,1000)
window.booted=Promise.all([cold,life,pair,cloud,tundra,dust].map(i=>i.decode())).then(()=>{
 paint(0,-1,0)
 if(cfg.mute){off=true;ice.muted=galaxy.muted=true;speaker.textContent="×　雪落银河"} if(native){listen.hidden=true;native.postMessage('ready')}
 requestAnimationFrame(frame)
}).catch(()=>native?.postMessage("exit"))
