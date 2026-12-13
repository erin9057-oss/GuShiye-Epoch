const introDuration=9000;
let holdAt,readingStart,reverseStart;
function holdLabel(paused){
 $('hold').innerHTML=paused?'<span>▷</span> 播放':'<span>Ⅱ</span> 暂停';
 $('hold').setAttribute('aria-label',paused?'继续播放':'暂停翻页')
}
function beginReading(){
 readingStart=performance.now();holdAt=0;
 holdLabel(false);
 $('roll').style.setProperty('--rows',apps.length);
 openingTimer=setTimeout(rewind,introDuration)
}
function toggleHold(){
 if(!body.classList.contains('boot'))return;
 if(!holdAt){
  clearTimeout(openingTimer);holdAt=performance.now()
 }else{
  readingStart+=performance.now()-holdAt;holdAt=0;
  openingTimer=setTimeout(rewind,Math.max(0,introDuration-(performance.now()-readingStart)))
 }
 body.classList.toggle('held',!!holdAt);holdLabel(!!holdAt)
 if(cfg.nativeMusic)send(holdAt?'holdMusic':'resumeMusic')
 if(!cfg.nativeMusic || bells.currentTime>0){
  if(holdAt)bells.pause();else bells.play().catch(()=>{})
 }
}
function rewind(){
 if(!body.classList.contains('boot')||closed)return;
 if(reduced){wait();return}
 reverseStart=performance.now();
 if($('approach').currentTime>.01)$('approach').currentTime=0;
 $('year').textContent='10';
 scene('rewind');
 openingTimer=setTimeout(()=>{if(body.className==='rewind'&&!closed)film(0,'play')},4000)
}
function chronograph(now){
 if(body.className==='rewind'){
  flowSand(now-reverseStart);
  const p=Math.min(1,Math.max(0,(now-reverseStart-320)/2240))
  const y=String(Math.round(10*(1-p*p*(3-2*p)))).padStart(2,'0')
  if($('year').textContent!==y)$('year').textContent=y
 }else if(body.className==='join'){
  const v=$('promise');if(v.duration)$('trace').style.setProperty('--spoken',100*v.currentTime/v.duration+'%')
 }
}
document.getElementById('hours').innerHTML=Array.from({length:12},(_,i)=>'<g transform="rotate('+i*30+')"><path d="M0 -180v22" stroke-width="1.7"/><text y="-124" text-anchor="middle" stroke="none" fill="currentColor" font-family="Didot,serif" font-size="14">'+(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i])+'</text></g>').join('')
/* A tap leaves a small impact at the pointer, then the selected view opens there. */
function anchor(e){
 const box=e?.target?.closest?.('button')?.getBoundingClientRect();
 return [e?.clientX|| (box?box.left+box.width/2:innerWidth*.5),e?.clientY||(box?box.top+box.height/2:innerHeight*.5)]
}
function touchLight(e){
 if(reduced||closed)return;
 const [x,y]=anchor(e), burst=document.createElement('div');
 burst.className='impact';burst.style.cssText='left:'+x+'px;top:'+y+'px';
 burst.innerHTML='<svg viewBox="-60 -60 120 120"><g stroke="currentColor" fill="none"><circle r="42" stroke-width=".7"/><circle r="50" stroke-dasharray="1 5.283"/><path d="M-57 0H-38M38 0H57M0 -57V-38M0 38V57"/></g><use href="#star" x="-14" y="-14" width="28" height="28"/></svg>';
 document.body.append(burst)
 for(let i=0;i<14;i++){
  const point=document.createElement('i');burst.append(point);
  const t=i*2.4,r=(i%3+1.85)*23
  point.animate([{opacity:0},{opacity:1,offset:.18},{transform:'translate('+Math.cos(t)*r+'px,'+Math.sin(t)*r+'px) rotate(70deg)',opacity:0}],{duration:530+(i%4)*80,easing:'ease-out',fill:'both'})
 }
 burst.addEventListener('animationend',()=>burst.remove(),{once:true})
}
document.addEventListener('pointerdown',e=>{
 if(e.button===0&&(e.target.closest('button')||['wait','brief'].includes(document.body.className)))touchLight(e)
})
let passage;
function through(e,src,apply){
 if(reduced){apply();return}
 const [x,y]=anchor(e),distance=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))
 const lens=document.createElement('div')
 lens.className='passage'
 const inside=document.createElement('div')
 inside.style.backgroundImage='url("'+src+'")';inside.style.transformOrigin=x+'px '+y+'px';
 lens.append(inside);document.body.append(lens)
 const radius=r=>'circle('+r+'px at '+x+'px '+y+'px)'
 const wipe=lens.animate([{clipPath:radius(0)},{clipPath:radius(52),offset:.28},{clipPath:radius(distance+4)}],{duration:625,easing:'cubic-bezier(.62,0,.27,1)',fill:'forwards'})
 inside.animate([{transform:'scale(1.85)',filter:'brightness(1.22)'},{filter:'brightness(1.65)',offset:.5},{transform:'scale(1)',filter:'brightness(1)'}],{duration:1020,easing:'cubic-bezier(.22,.6,.23,1)',fill:'forwards'})
 passage=()=>{wipe.onfinish=null;wipe.cancel();lens.remove();passage=null}
 wipe.onfinish=()=>{
  if(closed){passage();return}
  passage=null
  apply()
  const dissolve=lens.animate([{opacity:1},{opacity:0}],{duration:470,fill:'forwards'})
  dissolve.onfinish=()=>lens.remove()
 }
}
const dust=document.getElementById('sand').getContext('2d')
dust.scale(2,2)
function flowSand(ms){
 dust.clearRect(0,0,160,200)
 dust.globalCompositeOperation='lighter'
 for(const dir of [-1,1]){
  dust.fillStyle=dir===1?'#f7ce89':'#a2e7ff'
  for(let i=0;i<104;i++){
   const p=((.00068*ms+i*.618)%1)*2-1;
   const x=80+Math.sin(i*238.671)*Math.pow(Math.abs(p),.88)*44;
   const y=100+dir*82*p;
   dust.globalAlpha=.48+.47*Math.abs(Math.cos(i+ms/370))
   dust.beginPath();dust.arc(x,y,i%6===0?1.4:.77,0,Math.PI*2);dust.fill()
  }
 }
}
function setSide(peak){
 body.dataset.side=peak?'peak':'door'
 $('vista').src=peak?'sun.jpg':'door.jpg'
 $('turnMountain').querySelector('b').textContent=peak?'回到门廊':'走近'
 $('place').textContent='快雪时晴　／　'+(peak?'山顶':'木屋')
 $('line').textContent=peak?'我来见你。':'我想见你。'
}
function changeSide(replying=false){
 const forward=body.dataset.side!=='peak'
 if(reduced){setSide(forward);return}
 const veil=$('panorama')
 const previous=$('vista')
 body.dataset.crossing='true'
 veil.style.backgroundImage='url("'+(forward?'sun.jpg':'door.jpg')+'")'
 const focus=forward?'63% 46%':'69% 39%'
 const drift=previous.animate([{transform:'scale(1)'},{transform:'scale(1.07)',offset:.32},{transform:forward?'scale(1.68)':'scale(1.16)',filter:'brightness(1.63)'}],{duration:580,easing:'ease-in',fill:'forwards'})
 previous.style.transformOrigin=focus
 veil.style.transformOrigin=focus
 const travel=veil.animate([
  {opacity:0,transform:forward?'scale(1.36)':'scale(2.6)',filter:'brightness(1.76)'},
  {opacity:1,transform:forward?'scale(1.28)':'scale(2.05)',filter:'brightness(1.55)',offset:.16},
  {opacity:1,transform:'scale(1)',filter:'brightness(1)',offset:.73},
  {opacity:0,transform:'scale(1)',filter:'brightness(1)'}
 ],{delay:362,duration:1100,fill:'both',easing:'linear'})
 setTimeout(()=>{if(!closed){drift.cancel();previous.style.transformOrigin='';setSide(forward)}},627)
 travel.onfinish=()=>{travel.cancel();veil.style.backgroundImage='';delete body.dataset.crossing}
}
function scatterGlass(){
 const x=$('ripple').style.left,y=$('ripple').style.top
 for(let i=0;i<18;i++){
  let shard=document.createElement('i');
  shard.className='shard';shard.style.left=x;shard.style.top=y;document.body.append(shard)
  const angle=2.4*i,r=innerHeight*(.1+i%6*.048)
  const dx=Math.cos(angle)*r,dy=Math.sin(angle)*r
  const k=shard.animate([{opacity:.85,transform:'scale(.2)'},{opacity:.45,transform:'translate('+dx+'px,'+dy+'px) rotate('+i*50+'deg)',offset:.54},{opacity:0,transform:'translate('+dx*1.2+'px,'+(dy+90)+'px) rotate('+i*70+'deg) scale(.4)'}],{duration:850+i%5*115,easing:'cubic-bezier(.15,.55,.4,1)'})
  k.onfinish=()=>shard.remove()
 }
}
/* The snowman's photograph falls free when the frozen surface gives way. */
function snowPrint(e){
 const [x,y]=anchor(e), w=innerWidth,h=innerHeight
 const ice=document.createElement('div')
 ice.id='ice';ice.setAttribute('aria-hidden','true')
 const print=new Image();print.src='snowman.jpg'
 ice.append(print)
 const perimeter=[[0,0],[.19,0],[.52,0],[.74,0],[1,0],[1,.32],[1,.68],[1,1],[.77,1],[.48,1],[.25,1],[0,1],[0,.63],[0,.26]]
 const points=perimeter.map(([a,b])=>[a*w,b*h])
 const pieces=points.map(([a,b],i)=>{
  const [c,d]=points[(i+1)%points.length]
  const u=x*.46+a*.54+Math.sin(i*38)*Math.min(18,Math.abs(a-x)*.16)
  const v=y*.46+b*.54+Math.cos(i*21)*Math.min(18,Math.abs(b-y)*.16)
  return {a,b,c,d,u,v}
 })
 ice.insertAdjacentHTML('beforeend','<svg viewBox="0 0 '+w+' '+h+'"><defs><pattern id="frozen" patternUnits="userSpaceOnUse" width="'+w+'" height="'+h+'"><image href="snowman.jpg" width="'+w+'" height="'+h+'" preserveAspectRatio="xMidYMid slice"/></pattern></defs>'+
  pieces.map(({a,b,c,d,u,v},i)=>{
   const side=pieces[(i+1)%pieces.length]
   return '<polygon points="'+[x,y,u,v,a,b,c,d,side.u,side.v].join(' ')+'" fill="url(#frozen)"/>'
  }).join('')+'</svg>')
 $('art').after(ice)
 for(const [i,part] of [...ice.querySelectorAll('polygon')].entries()){
  const {a,b,c,d}=pieces[i],dx=((a+c)/2-x)*.43,dy=((b+d)/2-y)*.32
  const turn=Math.sin(i*12.9)*46
  const movement=part.animate([
   {opacity:1,transform:'translate(0,0)'},
   {opacity:1,transform:'translate('+dx*.045+'px,'+dy*.045+'px)',offset:.3},
   {opacity:0,transform:'translate('+dx+'px,'+(dy+h*.72)+'px) rotate('+turn+'deg)'}],
   {delay:65+i%5*38,duration:950,easing:'cubic-bezier(.57,.01,.72,.4)',fill:'forwards'})
  movement.onfinish=()=>part.remove()
 }
 print.animate([
  {transform:'translate(-50%,-52%) scale(1.43) rotate(3deg)'},
  {transform:'translate(-50%,-48%) rotate(-4deg)',offset:.38},
  {transform:'translate(-49%,-43%) rotate(-6deg)',offset:.76},
  {transform:'translate(-45%,130%) rotate(9deg)'}],
  {duration:3740,easing:'linear',fill:'forwards'})
}
