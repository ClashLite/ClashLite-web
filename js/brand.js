(() => {
  const { icon, copy, notify, save } = hub
  const base = 'assets/brand/'
  const logos = [
    {name:['晴空蓝','Sky blue'], svg:'assets/icon.svg', png:base+'logo.png', key:'blue', label:['应用图标','App icon']},
    {name:['珊瑚橙','Coral'], svg:base+'coral.svg', png:base+'coral.png', key:'coral', label:['备选配色','Alternate icon']}
  ]
  const characters = [
    ['hello.png','招手','Hello'],['flight.png','纸飞机','Flight'],['laptop.png','工作','Work'],
    ['inspect.png','检查','Inspect'],['sleep.png','小憩','Nap'],['success.png','完成','Success'],
    ['cat-blue.svg','蓝围巾','Blue scarf'],['cat-coral.svg','橙围巾','Coral scarf']
  ]
  const series = [
    {key:'day',name:['初晴','Daybreak'],banner:'day'},
    {key:'night',name:['星夜','Starry night'],banner:'night'},
    {key:'sunset',name:['暮色','Dusk'],banner:'coral'}
  ]
  const poster = base+'release-0.6.3.png'
  const sizes = [
    [1983,793,'原图','Original'],[2560,1440,'桌面 2K','2K desktop'],[3840,2160,'桌面 4K','4K desktop'],
    [3360,1440,'宽屏 21:9','Ultrawide'],[1440,3200,'手机','Phone']
  ]
  const gallery = $('#asset-view')
  const body = $('#asset-body')
  const kit = $('#get-kit')
  let kind = 'wallpaper'

  const download = (src,label,name) =>
    `<a class="hub-button" download="${name}" href="${src}">${icon('download')}${label}</a>`
  function card(key,art,src,title,caption) {
    return `<button type="button" class="asset-card hub-panel" data-asset="${key}" aria-haspopup="dialog">
      <span class="asset-art ${art}"><img src="${src}" alt="" decoding="async"></span>
      <span class="asset-caption"><span><strong>${title}</strong><small>${caption}</small></span>
        <span class="icon-action">${icon('download')}</span></span>
    </button>`
  }
  function artFile(item,type) {
    return base+(type === 'wallpaper' ? 'lake-'+item.key : 'org-'+item.banner)+'.png'
  }
  function renderScenery() {
    const wallpaper = kind === 'wallpaper'
    const list = $('#scenery')
    list.dataset.kind = kind
    document.querySelectorAll('[data-kind]').forEach(button => {
      button.setAttribute('aria-pressed',button.dataset.kind === kind)
    })
    list.innerHTML = series.map(item => {
      const thumb = wallpaper && item.key !== 'sunset' ? 'assets/lake-'+item.key+'.webp' : artFile(item,kind)
      return card(item.key,'',thumb,t(...item.name),
        wallpaper ? t('桌面 · 宽屏 · 手机','Desktop · Ultrawide · Phone') : 'GitHub · 1704 × 502')
    }).join('')
  }
  function render() {
    $('#identity').innerHTML = logos.map(logo => card(logo.key,'logo-art sky-'+logo.key,logo.svg,
      t(...logo.name),t(...logo.label)+' · SVG / PNG')).join('')+
      card('cats','cat-art sky-cat',base+'hello.png',t('角色插画','Illustrations'),
        t('6 个动作 · 2 款矢量图','6 poses · 2 vectors'))
    $('#swatches').innerHTML = ['#32BDFF','#1689FA','#1953E5','#FF7089','#FF823D'].map(hex =>
      `<button type="button" data-hex="${hex}" aria-label="${t('复制','Copy')} ${hex}" title="${t('复制色值','Copy color')}">
        <i style="--color:${hex}"></i>${hex}</button>`).join('')
    renderScenery()
  }

  function openView(title,markup) {
    $('#asset-title').textContent = title
    body.innerHTML = markup
    $('.asset-message').textContent = ''
    gallery.showModal()
    gallery.scrollTop = 0
  }
  function openIdentity(key) {
    const logo = logos.find(l => l.key === key)
    if (logo) {
      const file = 'Clash-Lite-'+key
      openView(t(...logo.name),`<div class="asset-stage is-logo"><img src="${logo.svg}" alt=""></div>
        <div class="hub-actions">${download(logo.svg,'SVG',file+'.svg')}
        ${download(logo.png,'PNG · 512 × 512',file+'.png')}</div>`)
    } else {
      openView(t('角色插画','Illustrations'),`<div class="asset-poses">
        ${characters.map(([file,zh,english]) => `<a href="${base+file}" download="Clash-Lite-${file}">
          <img src="${base+file}" width="512" height="512" alt="">${t(zh,english)}${icon('download')}</a>`).join('')}
        </div><p>${t('六张透明 PNG，另附蓝色和橙色围巾猫的 SVG 矢量图。','Six transparent PNGs plus blue and coral scarf cats in SVG format.')}</p>`)
    }
  }
  // Anchor landscape crops to the cat on the right. A phone needs extra
  // sky above the scene so the mountains, plane and cat stay together.
  function draw(canvas,img,w,h,scene) {
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    const scale = Math.max(w/img.naturalWidth,h/img.naturalHeight)
    if (w >= h) {
      const width = img.naturalWidth*scale, height = img.naturalHeight*scale
      ctx.drawImage(img,w-width,(h-height)/2,width,height)
      return
    }
    const width = w*2.22, height = width*img.naturalHeight/img.naturalWidth
    const top = h-height
    const colors = {
      day:['#aadaff','#78beff'],night:['#00071e','#00113b'],sunset:['#ffdfc5','#f79c9f']
    }[scene]
    const sky = ctx.createLinearGradient(0,0,0,top+height*.1)
    sky.addColorStop(0,colors[0])
    sky.addColorStop(1,colors[1])
    ctx.fillStyle = sky
    ctx.fillRect(0,0,w,h)
    if (scene === 'night') {
      // Normalized positions keep the preview and exported star field in sync.
      for (let i=1; i<=84; i++) {
        ctx.beginPath()
        ctx.fillStyle = 'rgba(196,220,255,'+(.16+i%5*.1)+')'
        ctx.arc((i*.754877666%1)*w,(i*.569840296%1)*top,(1+i%3)*w/2000,0,Math.PI*2)
        ctx.fill()
      }
    }
    ctx.drawImage(img,w-width,top,width,height)
    const blend = ctx.createLinearGradient(0,top,0,top+height*.125)
    blend.addColorStop(0,colors[1])
    blend.addColorStop(1,colors[1]+'00')
    ctx.fillStyle = blend
    ctx.fillRect(0,top-1,w,height*.13)
  }
  function openExport({title,src,formats,filename,scene}) {
    openView(title,`<div class="asset-stage"><canvas></canvas></div>
      <div class="formats" role="group" aria-label="${t('选择尺寸','Choose size')}">
      ${formats.map(([w,h,zh,eng],i) =>
        `<button type="button" data-size="${i}" aria-pressed="${!i}">${t(zh,eng)}<small>${w} × ${h}</small></button>`).join('')}
      </div><p>${scene ? t('原图为 1983 × 793。其他尺寸在浏览器中放大并适配构图，手机版会向上延展天空。',
        'The original is 1983 × 793. Other sizes are upscaled and fitted in your browser. Phone wallpapers extend the sky.')
        : t('桌面版 v0.6.3 的发布海报，可导出为社交平台分享图。','Desktop v0.6.3 release poster with social sharing sizes.')}</p>
      <div class="hub-actions"><button class="hub-button primary" id="export-png" disabled>${icon('download')}
        <span>${t('载入中…','Loading…')}</span></button></div>`)
    const preview = body.querySelector('canvas'), button = $('#export-png')
    const img = new Image()
    let selected = 0, ready = false
    function display(i) {
      selected = i
      if (!body.contains(button)) return
      body.querySelectorAll('[data-size]').forEach((b,index) => b.setAttribute('aria-pressed',index === i))
      if (!ready) return
      const [w,h] = formats[i]
      const scale = Math.min(1,1440/w,1080/h)
      draw(preview,img,Math.round(w*scale),Math.round(h*scale),scene)
      button.querySelector('span').textContent = t('下载 PNG','Download PNG')
      button.disabled = false
    }
    body.querySelector('.formats').onclick = e => {
      const option = e.target.closest('[data-size]')
      if (option && !button.hasAttribute('aria-busy')) display(+option.dataset.size)
    }
    img.onload = () => { ready = true; display(selected) }
    img.onerror = () => {
      if (body.contains(button)) $('.asset-message').textContent = t('无法载入原图，请稍后重试。','Unable to load the original. Please try again.')
      button.hidden = true
    }
    img.src = src
    button.onclick = async () => {
      const [w,h] = formats[selected]
      const name = 'Clash-Lite-'+filename+'-'+w+'x'+h+'.png'
      if (selected === 0) {
        const link = document.createElement('a')
        link.href = src
        link.download = name
        link.click()
        return
      }
      const label = button.querySelector('span')
      button.setAttribute('aria-busy','true')
      button.disabled = true
      label.textContent = t('正在导出…','Exporting…')
      try {
        const output = document.createElement('canvas')
        draw(output,img,w,h,scene)
        const blob = await new Promise(resolve => output.toBlob(resolve,'image/png'))
        output.width = output.height = 0
        save(blob,name)
      } catch {
        if (body.contains(button)) $('.asset-message').textContent = t('导出失败，请尝试较小尺寸。','Export failed. Try a smaller size.')
      } finally {
        button.removeAttribute('aria-busy')
        display(selected)
      }
    }
  }
  function openLandscape(key) {
    const item = series.find(s => s.key === key)
    const src = artFile(item,kind)
    const title = t(...item.name)
    if (kind === 'banner') {
      openView(title+' · '+t('横幅','Banner'),`<div class="asset-stage"><img src="${src}" alt=""></div>
        <div class="hub-actions">${download(src,'PNG · 1704 × 502','Clash-Lite-'+key+'-banner.png')}</div>`)
    } else {
      openExport({title:title+' · '+t('壁纸','Wallpaper'),src,formats:sizes,filename:key,scene:key})
    }
  }
  document.querySelectorAll('[data-kind]').forEach(button => {
    button.onclick = () => { kind = button.dataset.kind; renderScenery() }
  })
  $('#identity').onclick = e => {
    const card = e.target.closest('[data-asset]')
    if (card) openIdentity(card.dataset.asset)
  }
  $('#scenery').onclick = e => {
    const card = e.target.closest('[data-asset]')
    if (card) openLandscape(card.dataset.asset)
  }
  $('#open-poster').onclick = () => openExport({
    title:t('发布海报','Release poster'),src:poster,filename:'release-0.6.3',
    formats:[[2400,1260,'原图','Original'],[1200,630,'社交分享','Social card'],[1280,640,'GitHub','GitHub']]
  })
  $('#swatches').onclick = e => {
    const button = e.target.closest('[data-hex]')
    if (button) copy(button.dataset.hex)
  }
  $('#dismiss').onclick = () => gallery.close()
  gallery.addEventListener('close',() => body.replaceChildren())
  gallery.addEventListener('click',e => {
    const box = gallery.getBoundingClientRect()
    if (e.target === gallery && (e.clientX < box.left || e.clientX > box.right ||
        e.clientY < box.top || e.clientY > box.bottom)) gallery.close()
  })

  const files = [
    ...logos.flatMap(({key,svg,png}) => [['icons/'+key+'.svg',svg],['icons/'+key+'.png',png]]),
    ...characters.map(([file]) => ['characters/'+file,base+file]),
    ...series.flatMap(item => ['wallpaper','banner'].map(type => [type+'/'+item.key+'.png',artFile(item,type)])),
    ['poster/release-0.6.3.png',poster],['NOTICE','NOTICE'],['LICENSE','LICENSE']
  ]
  kit.onclick = async () => {
    const label = kit.querySelector('span')
    let count = 0
    kit.disabled = true
    kit.setAttribute('aria-busy','true')
    label.textContent = t('正在打包…','Packing…')
    try {
      const {makeKit} = await import('./kit.js')
      const blob = await makeKit(files,() => {
        label.textContent = t('正在打包','Packing')+' '+(++count)+' / '+files.length
      })
      save(blob,'Clash-Lite-brand.zip')
    } catch {
      notify(t('资源包下载失败，请稍后重试或单独下载。','Could not prepare the kit. Retry or download assets individually.'))
    } finally {
      kit.disabled = false
      kit.removeAttribute('aria-busy')
      label.textContent = t('打包下载','Download kit')
    }
  }
  onLang.push(render)
  render()
})()
