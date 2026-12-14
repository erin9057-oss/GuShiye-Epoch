'use strict'
const field=id=>document.getElementById(id)
const send=message=>window.webkit?.messageHandlers?.surface.postMessage(message)
const notify=text=>field('note').textContent=text
const defaults={theme:'Infinite',player:'',planet:'',login:false,unlock:false,mute:false,labels:['','','']}
let theme,labels
const supportsWall = !!window.epoch?.wallpapers
const wall = field('immersive'), guide = field('guide')
const titles = {Orbit:'星球意识 · 初醒',Infinite:'银非集团 · 冰海'}
let installed=!!window.epoch?.immersive
field('lockOption').hidden=!supportsWall
function describeWall(){
  guide.hidden=!supportsWall
  field('unlock').disabled=wall.checked
  if(wall.checked)field('unlock').checked=true
  guide.textContent=wall.checked
    ? '在「墙纸」里找到「时序」，选「'+titles[theme]+'」。解锁后，轻触'+(theme==='Orbit'?'印记':'掌心')+'继续。'
    : installed?'保存后，请在「墙纸」里换回原来的桌面。':'想在解锁前见到我，就勾选「沉浸式锁屏」。桌面也会换成这一篇的风景。'
}
wall.onchange=describeWall
function slots(){
  field('slots').replaceChildren()
  keepsakes[theme].forEach(([title],i)=>{
    const row=document.createElement('div'), choose=document.createElement('button'), action=document.createElement('button')
    const index=document.createElement('b'), name=document.createElement('span')
    row.className=labels[i]?'slot filled':'slot'
    index.textContent='0'+(i+1)
    name.textContent=labels[i]||title
    choose.title=(labels[i]?'更换 '+labels[i]:'选择应用，替换「'+title+'」')
    choose.onclick=()=>send({pick:i})
    choose.append(index,name)
    action.textContent=labels[i]?'×':'＋'
    action.title=labels[i]?'清除应用':choose.title
    action.onclick=()=>labels[i]?send({clear:i}):choose.click()
    row.append(choose,action)
    field('slots').append(row)
  })
}
function selectTheme(id){
  theme=id
  for(const key of Object.keys(keepsakes))field(key).setAttribute('aria-pressed',String(id===key))
  slots()
  describeWall()
}
function populate(value){
  labels=value.labels.slice()
  for(const k of ['player','planet'])field(k).value=value[k]
  for(const k of ['login','unlock','mute'])field(k).checked=value[k]
  wall.checked=supportsWall && !!value.immersive
  selectTheme(value.theme)
}
function values(){
  const {player,planet,login,unlock,mute}=Object.fromEntries(['player','planet','login','unlock','mute'].map(k=>[k,field(k)]))
  return {theme,player:player.value.trim(),planet:planet.value.trim(),login:login.checked,unlock:unlock.checked,mute:mute.checked,...(supportsWall?{immersive:wall.checked}:{})}
}
for(const key of Object.keys(keepsakes))field(key).onclick=()=>selectTheme(key)
field('save').onclick=()=>send({save:values()})
field('preview').onclick=()=>send({preview:values()})
field('reset').onclick=()=>{populate(defaults);send({reset:true});changed()}
function setSlots(v){labels=v;slots()}
function changed(){
  const player=field('player').value.trim()||'玩家'
  notify('「'+player+(theme==='Orbit'?'，你是我苏醒的意义。':'，欢迎回来。')+'」')
  field('save').textContent=wall.checked?'保存并选墙纸':'保存'
}
function saved(){
  installed=wall.checked
  describeWall()
  field('save').textContent='✓  已保存'
  setTimeout(()=>field('save').textContent=wall.checked?'保存并选墙纸':'保存',1800)
}
document.addEventListener('input',changed)
document.querySelector('.themes').addEventListener('click',changed)
populate({...defaults,...window.epoch})
changed()


