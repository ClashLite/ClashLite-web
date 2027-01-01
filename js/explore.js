// Shared controls for the three Explore tools. All supplied data stays on this page.
const toolsUI = (() => {
  const strokes = {
    code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
    chat:'M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.8L3 21l1.3-4.7a9 9 0 1 1 16.7-4.8Z',
    close:'M6 6l12 12m0-12L6 18',
    search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0M15.5 15.5 21 21',
    history:'M4 11a8.5 8.5 0 1 1 1.5 6 M4 5v6h6M12 7v6l4 2',
    layers:'M2 7 12 2l10 5-10 5L2 7ZM2 12l10 5 10-5M2 17l10 5 10-5',
    split:'M12 21V11L5 4M4 9V4h5M15 4h5v5M20 4l-5 5',
    shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8.5 11.5l2.5 2.5 5-5',
    nodes:'M8 6h8M8 18h8M6 8v8M18 8v8M8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M20 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    list:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
    down:'m6 9 6 6 6-6',
    chart:'M3 3v17h18 M7 15l4-6 4 3 6-8'
  }
  const icon = key => Object.hasOwn(strokes,key) ? themeIcon(strokes[key]).replace('<svg ','<svg class="line-icon" ') : hub.icon(key)
  document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
  const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'","&#39;")
  function select(id, label, items, selected) {
    return '<span class="picker"><select id="'+id+'" aria-label="'+esc(label)+'">'+items.map(([v,name]) =>
      '<option value="'+esc(v)+'"'+(v===selected?' selected':'')+'>'+esc(name)+'</option>'
    ).join('')+'</select>'+icon('down')+'</span>'
  }
  function dialog(el,titleId,title,body) {
    el.innerHTML = '<div class="dialog-title"><h2 id="'+titleId+'">'+esc(title)+'</h2>'+
      '<button class="icon-action" aria-label="'+t('关闭','Close')+'" autofocus>'+icon('close')+'</button></div>'+
      '<div class="dialog-content">'+body+'</div>'
    el.querySelector('.icon-action').onclick = () => el.close()
    el.onclick = e => {
      if (e.target !== el) return
      const box = el.getBoundingClientRect()
      if (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) el.close()
    }
    el.showModal()
    el.querySelector('.dialog-content').scrollTop = 0
  }
  function load(panel, files, start) {
    const loading = () => {
      panel.innerHTML = '<p class="hub-panel placeholder">'+t('正在读取数据…','Loading data…')+'</p>'
    }
    const failed = () => {
      panel.innerHTML = '<div class="hub-panel placeholder">'+t('数据暂时无法读取。','Data is unavailable.')+
        '<button class="hub-button">'+t('重试','Try again')+'</button></div>'
      panel.querySelector('button').onclick = run
    }
    let state = loading
    onLang.push(()=>state?.())
    async function run() {
      panel.setAttribute('aria-busy','true')
      state = loading
      state()
      const data = await Promise.all(files.map(file => request('data/'+file+'.json')))
      panel.setAttribute('aria-busy','false')
      if (data.some(x=>!x)) {
        state = failed
        state()
        return
      }
      state = null
      start(...data)
    }
    run()
  }
  const download = (value,name,mime) => hub.save(new Blob([value],{type:mime+';charset=utf-8'}),name)
  function packageLabels(available) {
    const systems = {windows:'Windows',macos:'macOS',linux:'Linux',android:'Android'}
    const arches = {x64:'x64',arm64:'ARM64','arm64-v8a':'ARM64','armeabi-v7a':'ARMv7',x86_64:'x86_64'}
    const formats = {'-setup.exe':'EXE','.zip':'ZIP','.dmg':'DMG','.deb':'DEB','.rpm':'RPM',
      '.AppImage':'AppImage','.tar.gz':'TAR.GZ','.apk':'APK'}
    const labels = {}
    for (const target of available) {
      const match = /^(windows|macos|linux|android)-(arm64-v8a|armeabi-v7a|x86_64|arm64|x64)(-setup\.exe|\..+)$/.exec(target)
      if (!match || !formats[match[3]]) continue
      const [,os,arch,ext] = match
      const cpu = os==='macos' ? (arch==='arm64'?'Apple Silicon':'Intel') : arches[arch]
      labels[target] = systems[os]+' · '+cpu+' '+formats[ext]
    }
    return labels
  }
  return {esc,icon,select,dialog,load,download,packageLabels}
})()
