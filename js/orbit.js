(()=>{
 const diagram=$('.diagram'), wires=$('.wires')
 const origins=[...diagram.querySelectorAll('button')],targets=[...diagram.querySelectorAll('.targets div')]
 const narrow=matchMedia('(max-width:730px)')
 let pinned=-1
 function mark(id){
  origins.forEach((b,i)=>{
   b.setAttribute('aria-pressed',pinned===i)
   for(const el of [b,targets[i],wires.children[i]]){
    el.classList.toggle('dim',id>=0&&i!==id)
    el.classList.toggle('active',id===i)
   }
  })
 }
 function paths(){
  const edge=narrow.matches?279:189
  wires.innerHTML=origins.map((b,i)=>{
   const color=['var(--wire-a)','var(--wire-b)','var(--wire-c)'][i]
   for(const el of [b,targets[i]])el.style.setProperty('--tint',color)
   const y=50+i*100
   const d=`M${edge} ${y} C${edge+160} ${y} 352 150 500 150 S${840-edge} ${y} ${1000-edge} ${y}`
   return `<g fill="none" stroke="${color}" color="${color}" stroke-linecap="round"><path d="${d}" stroke-opacity=".58" stroke-width="1.6"/><path d="${d}" class="spark" stroke-width="3.5" pathLength="100" style="animation-delay:-${i*1.3+.8}s"/><circle cx="${edge}" cy="${y}" r="4" fill="${color}"/><circle cx="${1000-edge}" cy="${y}" r="4" fill="${color}"/></g>`
  }).join('')
  mark(pinned)
 }
 paths()
 narrow.addEventListener('change',paths)
 new IntersectionObserver(([entry])=>{
  diagram.classList.toggle('in-view',entry.isIntersecting)
 }).observe(diagram)
 origins.forEach((b,i)=>{
  b.onpointerenter=e=>{if(e.pointerType!=='touch')mark(i)}
  b.onpointerleave=()=>mark(pinned)
  b.onclick=()=>{pinned=pinned===i?-1:i;mark(pinned)}
 })
 const range=$('#split')
 range.oninput=()=>$('.compare').style.setProperty('--split',range.value+'%')
 document.querySelectorAll('[data-split]').forEach(b=>b.onclick=()=>{range.value=b.dataset.split;range.oninput()})
 function screenshots(){
  for(const style of ['dark','light'])showPreview($(style==='dark'?'.night img':'.day img'),`home-${en?'en':'zh'}-${style}.webp`)
 }
 onLang.push(screenshots)
 screenshots()
 function draw(canvas,kind){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const scale=Math.min(window.devicePixelRatio||1,2)
  const g=canvas.getContext('2d',{alpha:false})
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
  g.scale(canvas.width/w,canvas.height/h)
  let z=112
  const rand=()=> (z=z*16807%2147483647)/2147483647
  const day=kind==='day',trail=kind==='trail'
  const bg=g.createLinearGradient(0,0,0,h)
  const sunny = trail && document.documentElement.dataset.theme === 'light'
  const palette = sunny ? ['#edf7ff','#c0e2ff','#f6fbff']
    : trail ? ['#08172f','#163965','#08172f']
    : day ? ['#79bcff','#ffebc5','#599bdd'] : ['#091638','#3374b8','#0a1733']
  palette.forEach((v,i)=>bg.addColorStop(i===1?.65:i/2,v))
  g.fillStyle=bg;g.fillRect(0,0,w,h)
  if(!day&&!sunny)for(let i=0;i<w*.3;i++){
   g.fillStyle='rgba(210,235,255,'+rand()*.75+')';g.fillRect(rand()*w,rand()*h*.63,1.4,1.4)
  }
  if(!trail){
   g.save();g.translate(w*(day?.09:.91),h*.22)
   const r=w*.021
   g.shadowBlur=32;g.shadowColor='#fff3bf';g.fillStyle='#fff9df';g.beginPath()
   if(day)g.arc(0,0,r,0,7)
   else {g.rotate(-.55);g.arc(0,0,r,.96,5.32);g.arc(r*1.15,0,r,4.10,2.18,true)}
   g.fill();g.restore()
  }
  function ridge(a,b,x,y,r){
   if(x-a<2)return g.lineTo(x,y)
   let mid=(a+x)/2,t=(b+y)/2+(rand()-.5)*r
   ridge(a,b,mid,t,r*.61);ridge(mid,t,x,y,r*.61)
  }
  const shades=sunny?['#b6dafa','#9acffa','#7fbaf1','#73aaeb','#5596d7']:trail?['#204879','#173760','#102748','#0b1c35','#070e1d']:day?['#96bde1','#779ed1','#527fb7','#416394','#234979']:['#285187','#193f73','#133161','#0c254e','#071938']
  shades.forEach((v,i)=>{
   g.beginPath();g.moveTo(0,h);let last=(trail?55+i*18:h*(.39+i*.082));g.lineTo(0,last)
   for(let j=1;j<=14;j++){
    let y=h*(.53+.063*i-.26*Math.pow(Math.abs(j/7-1),3)+rand()*.1)
    if(!trail)y+=h*.12
    ridge(w*(j-1)/14,last,w*j/14,y,h*.2);last=y
   }
   g.lineTo(w,h);g.fillStyle=v;g.fill()
  })
  if(trail){
   const x=w/2-$('.trail').clientWidth/3,y=101
   g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+130,y-85,w/2-130,y+52,w/2,y);g.bezierCurveTo(w/2+135,y-55,w-x-145,y+72,w-x,y);g.strokeStyle=sunny?'#266bc0':'#99cbff';g.setLineDash([4,6]);g.lineWidth=1.5;g.stroke()
  }
 }
 // Only the affected canvas needs a new bitmap when its CSS dimensions change.
 for(const kind of ['trail','night','day']){
  const canvas=$('.'+kind+' canvas')
  new ResizeObserver(()=>draw(canvas,kind)).observe(canvas)
 }
 document.addEventListener('themechange',()=>draw($('.trail canvas'),'trail'))
 const anchor=$('.proof a'),mem=$('#memory')
 function measurementLabel(){
  anchor.setAttribute('aria-expanded',!mem.hidden)
  anchor.textContent=mem.hidden?t('查看实测详情 ↓','See measurements ↓'):t('收起实测详情 ↑','Hide measurements ↑')
 }
 onLang.push(measurementLabel)
 measurementLabel()
 anchor.onclick=e=>{
  e.preventDefault()
  mem.hidden=!mem.hidden
  measurementLabel()
 }
 window.addEventListener('hashchange',()=>{
  if(mem.hidden&&['#memory','#windows-memory','#memory-title'].includes(location.hash)){
   mem.hidden=false
   measurementLabel()
   document.querySelector(location.hash).scrollIntoView()
  }
 })
 for(const [id,path] of [['stars','stars/ClashLite/Clash-Lite'],['downloads','downloads/ClashLite/Clash-Lite/total']]){
  fetch('https://img.shields.io/github/'+path+'.json').then(r=>r.json()).then(d=>{
   if(/^[0-9.,]+[km]?$/i.test(d.value))$('#'+id).textContent=d.value
  }).catch(()=>{})
 }
})()
