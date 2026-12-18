const icons = ['M3 10 12 3l9 7v11h-6v-8H9v8H3Z','M2 8q10-9 20 0M5 12q7-6 14 0M9 16q3-3 6 0M12 20h.1',
  'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
  'M4 21V6h15m-4-4 4 4-4 4M4 20l6-6h9m-4-4 4 4-4 4']
icons.splice(2,0,'M3 6h7l2 2h9v12H3ZM3 6V4h7l2 2')
icons.push('M5 3h14v18H5ZM9 8h6M9 12h6M9 16h4','M2 12h5l3-9 4 18 3-9h5','M10 2h4l1 3 3 1 3-1 2 4-3 2v2l3 2-2 4-3-1-3 1-1 3h-4l-1-3-3-1-3 1-2-4 3-2v-2L1 9l2-4 3 1 3-1ZM12 8a4 4 0 1 0 .01 0')
tabs.forEach((button,i) => {
  button.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>')
  button.onclick = () => { page = i; query=''; render() }
})
function toggle(id,label,value) {
  return `<div class="tile"><div>${label}<small>${running && value ? t('已开启','On') : t('已关闭','Off')}</small></div>
    <button id="${id}" role="switch" aria-label="${label}" aria-checked="${value && running}" ${running?'':'disabled'}></button></div>`
}
function render() {
  clearInterval(refreshTimer)
  if (page===3 && running && !paused) refreshTimer=setInterval(()=>{tick++;updateRows()},2000)
  const focused = $('#screen').contains(document.activeElement) ? document.activeElement.id : null
  const nodes = locations()
  tabs.forEach((tab,i) => tab.setAttribute('aria-pressed',page === i))
  const title = `<div class="line">${tabs[page].textContent}<span class="state" style="color:${running?'':'#ff9898'}">${running?t('运行中','Running'):t('已停止','Stopped')}</span></div>`
  let content
  if (page===0) {
    content = `<div class="tile"><div><small>${t('代理服务','Proxy service')}</small>
      <strong>${running?[t('规则模式','Rule mode'),t('全局模式','Global mode'),t('直连模式','Direct mode')][mode]:t('未启动','Offline')}</strong>
      <small>${profiles[profile]} · ${nodes[selected]}</small></div><img src="assets/horizon.svg" alt="">
      <button id="power" class="${running?'stop':''}">${running?t('停止','Stop'):t('启动','Start')}</button></div>
      <div class="pair">${toggle('proxy',t('系统代理','System proxy'),proxy)}${toggle('tun',t('TUN 模式','TUN mode'),tun)}</div>
      <div class="chart"><span>↓ ${running?'8.42 MiB/s':'0 B/s'}</span><strong>↑ ${running?'342 KiB/s':'0 B/s'}</strong>
      <svg viewBox="0 0 650 90" preserveAspectRatio="none"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#528cff" stop-opacity=".45"/><stop offset="1" stop-color="#528cff" stop-opacity="0"/></linearGradient></defs>
      <path d="M0 20H650M0 50H650M0 80H650" stroke="#ffffff12"/>
      ${running?'<path d="M0 68 36 46 62 58 96 38 125 44 146 12 172 33 198 26 225 65 246 60 260 73 294 29 322 47 359 23 380 43 416 50 438 34 481 58 516 14 542 44 567 35 594 49 625 24 650 29V96H0" fill="url(#fade)" stroke="#70a6ff" stroke-width="2"/><path d="M0 80 62 69 108 77 164 58 181 72 268 80 340 68 390 78 467 63 502 78 557 74 600 59 650 75" stroke="#59daca" fill="none" stroke-width="2"/>':''}</svg></div>`
  } else {
    content = panels[page](nodes)
  }
  $('#screen').innerHTML = title + content
  if(page===0 || page===7) {
    if(page===0) $('#power').onclick = () => { running=!running; render() }
    $('#proxy').onclick = () => { proxy=!proxy; render() }
    $('#tun').onclick = () => { tun=!tun; render() }
  }
  if ($('#find')) $('#find').value=query
  updateRows()
  if (focused) document.getElementById(focused)?.focus({preventScroll:true})
}

// Everything below is local to this preview. No browser proxy settings are read or written.
let measured=false
let refreshTimer
let mode=0, profile=0, filter=0, query='', round=0, paused=false, tick=0
const profiles=['Daily.yaml','Studio.yaml']
const hosts=['github.com','google.com','apple.com','microsoft.com','youtube.com','telegram.org','x.com','openai.com']
const apps=['git.exe','chrome.exe','Safari','msedge.exe','YouTube','Telegram.exe','X','ChatGPT.exe']
const base=['PROXY','PROXY','DIRECT','DIRECT','PROXY','','','']
const overrides=[new Map(),new Map()]
const logs=['Concord · 127.0.0.1:7890','Daily.yaml · Rule','System proxy · ON']
const badge = i => `<img class="mark" alt="" src="assets/marks/${hosts[i].split('.')[0]}.svg">`
const action=(id,label,extra='')=>`<button class="mini" data-action="${id}" ${extra}>${label}</button>`
const target=i=>{
  const value=overrides[profile].get(i)
  return typeof value==='number'?locations()[value]:value || base[i]
}
const choose=(items,current,id)=>`<select id="${id}" aria-label="${items[current]}">${items.map((v,i)=>`<option ${current===i?'selected':''}>${v}</option>`).join('')}</select>`
function search(placeholder) {
  return `<input type="search" id="find" aria-label="${placeholder}" placeholder="${placeholder}">`
}
function rules(){
  const filters = [t('全部','All'),t('订阅已有','Profile'),t('未设置','Unset'),t('自定义','Custom')]
  return `<div class="sheet"><div class="tools"><b>${t('应用与网站分流','App and site routing')}</b>
    ${action('add','＋','aria-label="Add / 添加分流"')}<small>${profiles[profile]} · ${t('自定义','Custom')} ${overrides[profile].size} / ${t('订阅','Profile')} 5</small></div>
    <div class="tools">${search(t('搜索进程、规则或输入网站域名','Search apps or domains'))}
    ${choose(filters,filter,'filter')}${action('refresh',t('刷新','Refresh'))}</div>
    <div id="results"></div></div>`
}
function entries(nodes) {
  const rows=hosts.map((host,i)=>{
    const custom=overrides[profile].has(i)
    if (page===4 && ![true,!!base[i],!target(i),custom][filter]) return ''
    const out=target(i)
    const label=base[i]?'DOMAIN-SUFFIX,'+host: 'PROCESS-NAME,'+apps[i]
    if (![host,apps[i],out,label,'192.0.2.'+(i+1)].join(' ').toLowerCase().includes(query.toLowerCase())) return ''
    if(page===3) {
      const route=mode===2 || (!mode && out==='DIRECT')?'DIRECT':(out && out!=='PROXY' && !mode ? out : 'PROXY → '+nodes[selected])
      return `<div class="traffic"><span>${apps[i]}</span><span>${badge(i)}${host}:443</span><span>${route}</span><span>${[128,557,38,84,750,15,32,115][i]+tick*(i%3)} KiB</span></div>`
    }
    return `<div class="rule"><em>${out?'✓':''}</em>${badge(i)}<span>${i+1}　${label}${out?','+out:''}</span>
      ${custom?action('remove-'+i,t('恢复','Reset')):''}${action('edit-'+i,custom?t('编辑','Edit'):base[i]?t('指定目标','Route to'):t('应用分流','Route app'))}</div>`
  }).join('')
  return rows || `<small class="empty">${t('没有匹配项','No matches')}</small>`
}
function edit(i) {
  const dlg=document.createElement('dialog')
  dlg.className='editor'
  const dest=['PROXY','DIRECT',...locations()]
  dlg.innerHTML=`<form method="dialog"><b>${t('分流设置','Routing')}</b>
    ${choose(hosts,i,'host')}${choose(dest,Math.max(0,dest.indexOf(target(i))),'dest')}
    <small>${t('只更改本页演示数据。','Only affects this preview.')}</small>
    <div class="tools"><button value="cancel">${t('取消','Cancel')}</button><button class="mini" value="ok">${t('保存分流','Save')}</button></div></form>`
  document.body.append(dlg)
  dlg.onchange=e=>{if(e.target.id==='host') $('#dest').selectedIndex=Math.max(0,dest.indexOf(target(e.target.selectedIndex)))}
  dlg.onclick=e=>{if(e.target===dlg) dlg.close()}
  dlg.onclose=()=>{
    if(dlg.returnValue==='ok'){
      overrides[profile].set($('#host').selectedIndex,$('#dest').selectedIndex>=2 ? $('#dest').selectedIndex-2 : $('#dest').value)
      filter=0
      query=''
      render()
    }
    dlg.remove()
  }
  dlg.showModal()
}
const locations=()=>[t('香港','Hong Kong'),t('东京','Tokyo'),t('新加坡','Singapore'),t('洛杉矶','Los Angeles')]
const latency=i=>[32,56,116,329][i]+round%7
const panels=[
  null,
  nodes=>`<div class="tools">${[t('规则','Rule'),t('全局','Global'),t('直连','Direct')].map((m,i)=>action('mode-'+i,m,'aria-pressed="'+(i===mode)+'"')).join('')}
    ${action('delay',t('测试延迟','Test latency'),running?'':'disabled')}</div>
    <div class="sheet"><div class="tools"><b>PROXY</b><small>Selector · ${nodes[selected]}</small></div>
    <div class="grid">${nodes.map((name,i)=>`<button class="node" data-action="node-${i}" aria-pressed="${selected===i}" ${running?'':'disabled'}>
    <b>${name} · 0${i+1}</b><small>${['VLESS','Trojan','Hysteria2','VMess'][i]} · UDP</small><em>${running?latency(i)+' ms':'—'}</em></button>`).join('')}</div></div>`,
  ()=>`<div class="tools"><b>${t('我的订阅','Profiles')}</b><small>2</small></div>`+profiles.map((name,i)=>`<div class="tile"><div><b>${name}</b>
    <small>${i?t('本地文件','Local file'):t('远程订阅 · 每 60 分钟更新','Remote · Every 60 min')}</small></div>${action('profile-'+i,i===profile?t('使用中','Active'):t('切换','Use'),i===profile?'disabled':'')}</div>`).join(''),
  ()=>`<div class="tools"><b>${t('活动连接','Active')} ${running?hosts.length:0}</b>${search(t('搜索进程、域名或 IP','Search host, IP, app'))}
    ${action('pause',paused?t('继续刷新','Resume'):t('暂停刷新','Pause'))}</div>
    <div class="sheet"><div class="traffic">${t('<span>进程</span><span>目标主机</span><span>链路</span><span>下载量</span>','<span>Process</span><span>Host</span><span>Route</span><span>Download</span>')}</div>
    <div id="results"></div></div>`,
  rules,
  ()=>`<div class="tools"><b>${t('运行日志','Logs')}</b>${action('clear',t('清空','Clear'))}</div><div class="sheet">${logs.map(line=>`<div class="rule"><em>INFO</em> ${line}</div>`).join('')||t('暂无日志','No logs')}</div>`,
  nodes=>`<div class="sheet speed-test"><div class="tools"><b>${t('下载测速','Download test')}</b>
    ${action('measure',t('只测速','Test'),running?'':'disabled')}
    ${action('fast',t('测速并选最快','Select fastest'),running?'':'disabled')}</div>
    ${measured?nodes.map((node,i)=>`<div class="sample">${node}${i===selected?' ✓':''}<span>${[12.8,8.9,5.6,3.1][i]} MiB/s</span></div>`).join('') : `<small>${t('演示数据，不产生下载流量。','Simulated results. No files are downloaded.')}</small>`}</div>
    <div class="tools"><b>${t('网站连通性','Connectivity')}</b>${action('delay',t('全部测试','Test all'),running?'':'disabled')}</div>
    <div class="grid">${[2,3,1,0,4,6].map(i=>`<div class="node">${badge(i)} ${hosts[i]}<small>${running&&round?'HTTP 200 · '+latency(i%4)+' ms':t('未测试','Not tested')}</small></div>`).join('')}</div>`,
  ()=>`<div class="tools"><b>${t('系统设置','System')}</b></div>${toggle('proxy',t('系统代理','System proxy'),proxy)}${toggle('tun',t('TUN 模式','TUN mode'),tun)}
    <div class="sheet"><b>${t('本地代理','Local proxy')}</b><div class="row">${t('端口设置','Port')}<span>7890</span></div><div class="row">${t('内核','Core')}<span>Concord</span></div></div>`
]
function updateRows(){
  if($('#results')) $('#results').innerHTML=page===3 && !running ? t('暂无活动连接','No active connections') : entries(locations())
}
$('#screen').oninput=e=>{
  if(e.target.id==='find') query=e.target.value
  if(e.target.id==='filter') filter=e.target.selectedIndex
  updateRows()
}
$('#screen').onclick=e=>{
  const button=e.target.closest('[data-action]')
  if(!button) return
  const [name,index]=button.dataset.action.split('-')
  const i=Number(index)
  if(name==='edit') return edit(i)
  if(name==='add') return edit(0)
  if(name==='remove') overrides[profile].delete(i)
  if(name==='mode') mode=i
  if(name==='profile') profile=i
  if(name==='node') selected=i
  if(name==='measure'||name==='fast') measured=true
  if(name==='fast') selected=0
  if(name==='delay') round++
  if(name==='refresh'){query='';filter=0}
  if(name==='pause') paused=!paused
  if(name==='clear') logs.length=0
  render()
}
render()

for (const button of document.querySelectorAll('[data-tab]')) {
  button.onclick=()=>{
    const tab=tabs[Number(button.dataset.tab)]
    tab.click()
    $('#screen').scrollTop=0
    tab.focus({preventScroll:true})
    $('.window').scrollIntoView({block:'start'})
  }
}
