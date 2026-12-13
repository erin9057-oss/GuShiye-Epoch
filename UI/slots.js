// Each empty position is a keepsake, never a disabled link.
const keepsakes = {
  Infinite: [['日明松雪','逆流的时间'], ['快雪时晴','山顶的日出'], ['此情久长','一盏早茶']],
  Orbit: [['宇宙印记'], ['星命同调'], ['星际归航']]
}
function renderSlots(nav, orbit) {
  const marks = [
    'M3 3H25M3 25H25M6 3C6 13 22 15 22 25M22 3C22 13 6 15 6 25M10 8H18M10 21H18',
    'M1 21H27M3 25H25M5 21a9 9 0 0 1 18 0M14 2V8M3 8L7 12M25 8L21 12',
    'M3 12H21Q21 23 12 23Q3 23 3 12ZM21 13H25Q28 19 20 19M2 25H23M8 9Q5 6 9 3M15 9Q12 6 16 3'
  ]
  keepsakes[orbit?'Orbit':'Infinite'].forEach(([label,detail],i)=>{
    const app = window.epoch?.labels?.[i]
    const el = document.createElement(app?'button':orbit?'i':'div')
    if (app) {
      el.dataset[orbit?'port':'route']=String(i)
      el.title='打开 '+app
    } else el.className='keepsake'
    if (orbit) el.textContent=app||label
    else {
      const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
      const path=document.createElementNS(icon.namespaceURI,'path')
      path.setAttribute('d',app?'M5 23L23 5M9 5H23V19':marks[i])
      icon.setAttribute('viewBox','0 0 28 28')
      icon.append(path)
      const title=document.createElement('b'), note=document.createElement('span')
      title.textContent=app||label
      note.textContent=app?'打开应用':detail
      el.append(icon,title,note)
    }
    nav.append(el)
  })
}

