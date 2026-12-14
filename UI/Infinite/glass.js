'use strict';
const $=id=>document.getElementById(id),body=document.body;
const native=window.webkit?.messageHandlers?.surface;
const cfg=window.epoch||{}, reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const movies=['approach','promise','return'].map($), line=new Audio();
const bells=new Audio('opening.m4a'),together=new Audio('together.m4a');
const mountain=new Audio('mountain.m4a'),piano=new Audio('piano.m4a');
const music=[bells,together,mountain,piano];
let bed=null;
function musicFallback(name){
 const clip={opening:bells,mountain,piano}[name];
 if(clip){clip.currentTime=0;clip.play().catch(()=>{})}
}
function soundtrack(next){
 if(cfg.nativeMusic){
  if(next==='play'||next==='wait'||next==='rewind')return;
  if(next==='reply'){send('soft');if(bed)bed.volume=.14;return}
  const track=next==='brief'?(['dawn','snow'].includes(body.dataset.scene)?mountain:piano):null;
  if(track && track===bed)return;
  music.forEach(clip=>clip.pause());bed=track;
  if(track)send(track===mountain?'mountain':'piano');
  else if(next==='boot')send('opening');
  else{
   send('stopMusic');
   if(next==='home'){together.currentTime=0;together.play().catch(()=>{})}
  }
  return
 }
 const dailyTrack=['dawn','snow'].includes(body.dataset.scene)?mountain:piano;
 const track=next==='home'?together:next==='brief'||next==='reply'?dailyTrack:null;
 if(!['play','wait','rewind'].includes(next))bells.pause();
 if(bed!==track){
  if(bed)bed.pause();
  bed=track;
  if(bed){bed.currentTime=0;bed.volume=bed===together?1:.68;bed.play().catch(()=>{})}
 }
 if(next==='reply'&&bed)bed.volume=.14
}
const player=cfg.player||'玩家'
document.querySelectorAll('[data-player]').forEach(el=>{el.textContent=player})
const count=Array.from(player).length
if(count>4){
 document.querySelector('#home h1').style.fontSize=(31/(count+6))+'vw'
 document.querySelector('#accessSeal [data-player]').setAttribute('font-size','15')
}
renderSlots(document.querySelector('#home nav'),false)
const apps=['Finder','Dock','SystemUIServer','ControlCenter','NotificationCenter','WindowManager'];
let muted=!!cfg.mute,closed=false,voice='',active=null;
function send(msg){native?.postMessage(msg)}
function sound(change=false){
 if(change){muted=!muted;send(muted?'mute':'sound')}
 for(const m of [...movies,line,...music])m.muted=muted||m.id==='approach';
 $('sound').classList.toggle('muted',muted);
 $('sound').title=(muted?'开启声音':'静音')+' · M';$('sound').setAttribute('aria-label',$('sound').title)
}
function clock(){
 let d=new Date(),two=n=>String(n).padStart(2,'0');
 document.querySelector('time').textContent=d.getFullYear()+' . '+two(d.getMonth()+1)+' . '+two(d.getDate())+'　'+two(d.getHours())+':'+two(d.getMinutes())
}
function stamp(){
 let paths='',ticks='';
 for(let i=0;i<120;i++){
  let end=i%10===0?225:i%5===0?221:217;
  ticks+='<path d="M0 -212V-'+end+'" transform="rotate('+i*3+')" opacity="'+(i%5?'.56':'1')+'"/>'
 }
 for(let j=0;j<19;j++){
  let s='';
  for(let k=0;k<=720;k++){
   let t=k*Math.PI/360,r=138+29*Math.cos(10*t+j*.163)+6*Math.cos(20*t-j*.14);
   s+=(k?'L':'M')+(Math.cos(t)*r).toFixed(1)+' '+(Math.sin(t)*r).toFixed(1)
  }
  paths+='<path opacity=".75" d="'+s+'Z"/>'
 }
 $('engrave').innerHTML=paths;$('ticks').innerHTML=ticks
}
function statuses(map){
 for(const key of apps){
  const el=$(key);el.textContent=map[key]||'—';el.classList.toggle('live',map[key]==='ONLINE')
 }
 $('source').textContent='macOS   /   系统组件'
}
let openingTimer;
function openLedger(){
 clearTimeout(countdown);countdown=null;
 delete body.dataset.scene;
 for(const el of document.querySelectorAll('#scenes [aria-current]'))el.removeAttribute('aria-current');
 $('ice')?.remove();scene('boot');
 if(!$('engrave').firstChild)stamp();
 bells.currentTime=0;
 $('source').textContent='正在读取进程';
 $('chapter').lastElementChild.textContent=chapter.boot;
 if(!cfg.nativeMusic)bells.play().catch(()=>{});

 $('machine').textContent='INFINITE   /   OS';
 $('roll').innerHTML=apps.map((key,i)=>'<div class="row"><em>0'+(i+1)+'</em>'+key+'<b id="'+key+'">—</b></div>').join('');
 statuses(cfg.components||{});
 beginReading()
}
const chapter={rewind:'日明松雪',boot:'董事长办公室',play:'应许之人',wait:'应许之人',join:'',road:'',home:'银非　·　私人事务',brief:'日常',reply:''};
function scene(next){
 if(closed)return;
 clearTimeout(openingTimer);
 body.classList.remove('held');
 $('brand').disabled=!['brief','home','wait'].includes(next);
 body.className=next;$('chapter').lastElementChild.textContent=chapter[next];
 soundtrack(next);
 voice='';$('voice').textContent='';
 if(active){active.pause();active=null}
 line.pause();
 if(document.activeElement?.offsetParent===null)document.activeElement.blur();
}
function end(dest='exit'){
 if(closed)return;
 closed=true;music.forEach(v=>v.pause());movies.forEach(v=>v.pause());line.pause();
 if(native)send(dest);else location.reload()
}
function film(i,name){
 scene(name);
 const v=movies[i];active=v;
 if(v.ended||v.currentTime>.02)v.currentTime=0;
 function next(){
  if(active!==v||closed)return;
  if(i===0)wait();else if(i===1)film(2,'road');else home()
 }
 v.onended=next;v.onerror=next;
 if(v.error)next();else v.play().catch(next)
}
function captions(){
 if(body.className!=='join')return;
 let t=$('promise').currentTime;
 let text=t<1.3?'':t<2.08?'罢了。':t<3.25?'就这一次。':t<4.12?player+'。':'我来见你。';
 if(voice!==text){$('voice').textContent=text;voice=text}
}
$('promise').ontimeupdate=captions;
function wait(){scene('wait')}
let countdown,deadline,remaining;
function home(){scene('home');remaining=7000;resume()}
function keep(){
 if(body.className!=='home'||!countdown)return;
 clearTimeout(countdown);countdown=null;
 remaining=Math.max(0,deadline-performance.now());
 $('remaining').style.animationPlayState='paused'
}
function resume(){
 if(body.className!=='home')return;
 clearTimeout(countdown);deadline=performance.now()+remaining;
 $('remaining').style.animationPlayState='running';
 countdown=setTimeout(()=>{if(body.className==='home')end()},remaining)
}
document.querySelectorAll('button').forEach(el=>{
 el.onmousemove=keep;el.onmouseleave=()=>{if(!countdown)resume()};
 el.onfocus=()=>{if(el.matches(':focus-visible'))keep()};el.onblur=()=>{if(!countdown)resume()}
});
const scenes={
 dawn:['door.jpg','快雪时晴　／　山顶','日出很好看。','看了。'],
 tea:['tea.png','此情久长　／　早茶','雪会融化。','但是我会在。'],
 snow:['snowman.jpg','快雪时晴　／　度假山庄','这个不会消失。','我这里下雪了，你那边呢？'],
 night:['snowman.jpg','快雪时晴　／　生日电话','时间不早了。','回去好好休息。晚安，'+player+'。']
};
function daily(key){
 $('ice')?.remove();
 const h=new Date().getHours();
 key=key||((h<5||h>=22)?'night':h<11?'dawn':h<17?'tea':'snow');
 delete body.dataset.side;body.dataset.scene=key;const [file,where,quote]=scenes[key];
 $('vista').src=file;$('place').textContent=where;$('line').textContent=quote;
 for(let el of document.querySelectorAll('[data-scene]'))if(el.tagName==='BUTTON')el.setAttribute('aria-current',String(el.dataset.scene===key));
 if(key==='dawn')setSide(false);
 scene('brief')
}
function reply(e){
 const keyName=body.dataset.scene;
 if(!reduced&&keyName==='dawn'&&body.dataset.side!=='peak')changeSide(true);
 if(!reduced&&keyName==='tea')through(e,'tea-wide.png',()=>{$('vista').src='tea-wide.png'});
 if(!reduced&&keyName==='snow')snowPrint(e);
 scene('reply');let key=body.dataset.scene;
 $('voice').textContent=scenes[key][3];
 line.src=key+'.m4a';line.onended=()=>end();line.onerror=()=>end();
 if(!reduced&&key==='dawn')setTimeout(()=>{if(!closed)line.play().catch(()=>end())},720);
 else line.play().catch(()=>end())
}
function advance(e){
 if(closed||passage||body.hasAttribute('data-crossing'))return;
 switch(body.className){

 case 'wait':{
  if(e && !e.target.closest('#hand'))return;
  const r=$('hand').getBoundingClientRect();
  $('ripple').style.left=(e?.clientX||r.left+r.width/2)+'px';
  $('ripple').style.top=(e?.clientY||r.top+r.height/2)+'px';
  film(1,'join');if(!reduced)scatterGlass();break
 }

 case 'brief':reply(e);break;
 case 'home':end();break
 }
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('button');
 if(e.target.closest('.keepsake')||body.hasAttribute('data-crossing')&&btn?.id!=='sound')return;
 if(btn&&e.detail===0)touchLight(e)
 if(passage && btn?.id!=='sound'){
  if(!btn?.hasAttribute('data-replay')&&!btn?.dataset.scene)return;
  passage()
 }
 if(btn?.id==='hold')toggleHold();

 else if(btn?.id==='turnMountain')changeSide();
 else if(btn?.id==='sound')sound(true);

 else if(btn?.hasAttribute('data-replay')){
  clearTimeout(countdown);through(e,'towers.jpg',openLedger)
 }
 else if(btn?.dataset.route)end(btn.dataset.route);
 else if(btn?.dataset.scene){
  clearTimeout(countdown);const target=btn.dataset.scene;
  through(e,scenes[target][0],()=>daily(target))
 }
 else advance(e)
});
document.addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.key==='Escape')end();
 else if(e.code==='Space' && body.classList.contains('boot') && e.target.tagName!=='BUTTON'){e.preventDefault();toggleHold()}
 else if(e.key.toLowerCase()==='m'&&!e.metaKey)sound(true);
 else if((e.key==='Enter'||e.key===' ')&&e.target.tagName!=='BUTTON'){e.preventDefault();advance()}
});
const c=$('weather'),ctx=c.getContext('2d');
let W,H;
function geometry(){
 W=innerWidth;H=innerHeight;
 const dpr=Math.min(1.5,devicePixelRatio);
 c.width=W*dpr;c.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
 const width=Math.max(W,H*2374/1080);
 const palmX=(W*.54+width*.074)+'px';
 $('hand').style.left=palmX;document.documentElement.style.setProperty('--palm',palmX)
}
const drops=Array.from({length:Math.round(innerWidth/9)+45},()=>({x:Math.random(),y:Math.random(),s:Math.random(),p:Math.random()*6.283}));
let last=0;
function weather(now){
 if(closed)return;
 captions();chronograph(now);requestAnimationFrame(weather);
 if(reduced||now-last<(body.className==='wait'||body.className==='brief'?50:32))return;
 last=now;
 const phase=body.classList[0],evening=['brief','reply'].includes(phase),snow=evening&&body.dataset.scene!=='tea';
 const light=phase==='home'||(evening&&!snow);
 ctx.clearRect(0,0,W,H);
 if(phase==='road')return;
 const t=now*.001;
 for(const d of drops){
  const z=d.s, speed=snow?.012:light?.017:phase==='wait'?.026:.11;
  const y=((d.y+t*speed*(.15+z*z))%1)*H;
  const x=(d.x*W+Math.sin(t*.72+d.p)*z*(light||snow?35:1.4)-y*(light||snow?.05:.085)+W)%W;
  ctx.globalAlpha=(.13+.38*z)*(.7+Math.cos(t*1.36+d.p)*.29);
  if(light||snow||z<.24){
   ctx.fillStyle=light?'#ffe2a3':'#edfaff';ctx.beginPath();
   ctx.arc(x,y,(light?2.5:2)*z+.48,0,6.284);ctx.fill()
  }else{
   const l=(phase==='wait'?12:68)*z*z;
   ctx.strokeStyle='#c9ebff';ctx.lineWidth=.45+z*.62;ctx.beginPath();ctx.moveTo(x+l*.085,y-l);ctx.lineTo(x,y);ctx.stroke();
   ctx.fillStyle='#ebfcff';ctx.beginPath();ctx.ellipse(x,y,z*1.35,z*2.2,.1,0,6.284);ctx.fill()
  }
 }
}
window.onresize=geometry;
document.documentElement.style.setProperty('--safe',(cfg.top||0)+'px');
clock();setInterval(clock,10000);sound();geometry();
if(cfg.waitingAt){
 wait();
 body.dataset.resuming="true";
 $('palm').decode().catch(()=>{}).then(()=>send('ready'))
}else{
 send('ready');
 openLedger()
}
requestAnimationFrame(weather)
