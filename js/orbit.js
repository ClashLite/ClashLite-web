(()=>{
 const diagram=$('.diagram'), wires=$('.wires')
 const origins=[...diagram.querySelectorAll('button')],targets=[...diagram.querySelectorAll('.targets div')]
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
  const edge=innerWidth<=730?279:189
  wires.innerHTML=origins.map((b,i)=>{
   const color=['#7eb4ff','#66ceff','#58dfbd'][i]
   for(const el of [b,targets[i]])el.style.setProperty('--tint',color)
   const y=50+i*100
   const d=`M${edge} ${y} C${edge+160} ${y} 352 150 500 150 S${840-edge} ${y} ${1000-edge} ${y}`
   return `<g fill="none" stroke="${color}" color="${color}" stroke-linecap="round"><path d="${d}" stroke-opacity=".58" stroke-width="1.6"/><path d="${d}" class="spark" stroke-width="3.5" pathLength="100" style="animation-delay:-${i*1.3+.8}s"/><circle cx="${edge}" cy="${y}" r="4" fill="${color}"/><circle cx="${1000-edge}" cy="${y}" r="4" fill="${color}"/></g>`
  }).join('')
  mark(pinned)
 }
 origins.forEach((b,i)=>{
  b.onpointerenter=e=>{if(e.pointerType!=='touch')mark(i)}
  b.onpointerleave=()=>mark(pinned)
  b.onclick=()=>{pinned=pinned===i?-1:i;mark(pinned)}
 })
 const range=$('#split')
 range.oninput=()=>$('.compare').style.setProperty('--split',range.value+'%')
 document.querySelectorAll('[data-split]').forEach(b=>b.onclick=()=>{range.value=b.dataset.split;range.oninput()})
 function screenshots(){
  for(const style of ['dark','light'])$(style==='dark'?'.night img':'.day img').src=`assets/home-${en?'en':'zh'}-${style}.webp`
 }
 onLang.push(screenshots)
 screenshots()
 function draw(canvas,kind){
  const w=canvas.clientWidth,h=canvas.clientHeight,g=canvas.getContext('2d')
  canvas.width=w*2;canvas.height=h*2;g.scale(2,2)
  let z=112
  const rand=()=> (z=z*16807%2147483647)/2147483647
  const day=kind==='day',trail=kind==='trail'
  const bg=g.createLinearGradient(0,0,0,h)
  const palette=trail?['#070e1d','#163965','#070e1d']:day?['#79bcff','#ffebc5','#599bdd']:['#091638','#3374b8','#0a1733']
  palette.forEach((v,i)=>bg.addColorStop(i===1?.65:i/2,v))
  g.fillStyle=bg;g.fillRect(0,0,w,h)
  if(!day)for(let i=0;i<w*.3;i++){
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
  const shades=trail?['#204879','#173760','#102748','#0b1c35','#070e1d']:day?['#96bde1','#779ed1','#527fb7','#416394','#234979']:['#285187','#193f73','#133161','#0c254e','#071938']
  shades.forEach((v,i)=>{
   g.beginPath();g.moveTo(0,h);let last=(trail?55+i*18:h*(.39+i*.082));g.lineTo(0,last)
   for(let j=1;j<=14;j++){
    let y=h*(.53+.063*i-.26*Math.pow(Math.abs(j/7-1),3)+rand()*.1)
    if(!trail)y+=h*.12
    ridge(w*(j-1)/14,last,w*j/14,y,h*.2);last=y
   }
   g.lineTo(w,h);g.fillStyle=v;g.fill()
  })
  if(trail&&w>730){
   let x=$('.trail i').getBoundingClientRect().left+26-canvas.getBoundingClientRect().left,y=101
   g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+130,y-85,w/2-130,y+52,w/2,y);g.bezierCurveTo(w/2+135,y-55,w-x-145,y+72,w-x,y);g.strokeStyle='#99cbff';g.setLineDash([4,6]);g.lineWidth=1.5;g.stroke()
  }
 }
 function paint(){
  paths()
  for(const kind of ['trail','night','day'])draw($('.'+kind+' canvas'),kind)
 }
 paint()
 new ResizeObserver(paint).observe($('.chapters'))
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
