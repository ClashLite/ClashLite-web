// Draw once at each size. The ridgelines stay fixed when the window is resized.
function panorama() {
  const canvas = document.querySelector('#sky')
  const home = !!document.querySelector('.hero')
  const w = canvas.clientWidth, h = canvas.clientHeight
  const scale = Math.min(devicePixelRatio, 2)
  canvas.width = w * scale
  canvas.height = h * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  let seed = 397
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  const colors = ['#081534',home?'#102d65':'#123675',home?'#1a509b':'#2362b2','#7cbff1','#ffdbbc','#3966a2','#07162e','#070e1d']
  colors.forEach((color,i) => sky.addColorStop([0,.22,.39,.53,.59,.63,.81,1][i],color))
  ctx.fillStyle = sky
  ctx.fillRect(0,0,w,h)
  for(let i=0;i<w*.45;i++) {
    const x=random()*w, y=random()*h*.49
    ctx.fillStyle = 'rgba(255,255,255,'+random()*(.83-y/h)+')'
    ctx.beginPath()
    ctx.arc(x,y,random()**5*1.1+.32,0,7)
    ctx.fill()
  }
  // Crescent and a fine wake of light across the sky.
  ctx.save()
  if (home) ctx.translate(w<1000 ? w*.84 : w*.365,h*.14)
  else ctx.translate(w*.81,h*(w<650 ? .14 : .23))
  ctx.rotate(-.55)
  ctx.fillStyle='#fff9e8'
  ctx.shadowColor='#f9faff'
  ctx.shadowBlur=18
  ctx.beginPath()
  const r = w<650 ? 11 : 19
  ctx.arc(0,0,r,.96,5.32)
  ctx.arc(r*1.15,0,r,4.10,2.18,true)
  ctx.fill()
  ctx.restore()
  for (const [x,y] of home ? [[.02,.158],[.44,.115],[.935,.38]] : [[.17,.29],[.72,.105],[.9,.36]]) {
    const g=ctx.createLinearGradient(x*w,y*h,x*w+104,y*h-45)
    g.addColorStop(0,'#e2f7ffbb')
    g.addColorStop(1,'#d5efff00')
    ctx.strokeStyle=g
    ctx.beginPath()
    ctx.moveTo(x*w,y*h)
    ctx.lineTo(x*w+104,y*h-45)
    ctx.stroke()
  }
  function ridge(x,y,X,Y,rough) {
    if(X-x<2) return ctx.lineTo(X,Y)
    const mid=(x+X)/2, level=(y+Y)/2+(random()-.5)*rough
    ridge(x,y,mid,level,rough*.57)
    ridge(mid,level,X,Y,rough*.57)
  }
  const horizon=Math.round(h*.6*scale)/scale
  const layers=[
    ['#6997c7',[.51,.45,.53,.49,.56,.52,.54,.47,.51,.43,.51]],
    ['#366aa4',[.48,.51,.48,.55,.54,.57,.56,.53,.49,.52,.46]],
    ['#19457e',[.46,.49,.55,.56,.58,.59,.56,.56,.54,.47,.42]],
    ['#102c57',[.47,.55,.56,.59,.595,.60,.59,.57,.55,.53,.48]],
    ['#091c3d',[.53,.57,.585,.599,.60,.60,.60,.595,.58,.56,.53]]
  ]
  for(const [color,points] of layers) {
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.moveTo(0,horizon)
    ctx.lineTo(0,points[0]*h)
    for(let i=0;i<10;i++) ridge(w*i/10,points[i]*h,w*(i+1)/10,points[i+1]*h,w*.054)
    ctx.lineTo(w,horizon)
    ctx.fill()
  }
  for(let i=0;i<240;i++) {
    const d=(i+1)/240
    const shift=(random()-.5)*d*30
    ctx.globalAlpha=(.84+.16*Math.max(0,1-i/6))*(1-d)
    ctx.drawImage(canvas,0,(horizon-Math.max(1,d*h*.19))*scale,canvas.width,scale,shift,horizon+i*h/1200,w,h/1200+1)
  }
  ctx.globalAlpha=1
}
panorama()
let frame
window.addEventListener('resize',()=>{
  cancelAnimationFrame(frame)
  frame=requestAnimationFrame(panorama)
})
