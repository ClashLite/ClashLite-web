const names='Tokyo_01 Osaka_02 Hong_Kong_01 Taipei_01 Singapore_01 Seoul_01 Sydney_01 Los_Angeles_01 Seattle_02 Toronto_01 London_01 Frankfurt_01'.split(' ').map(v=>v.replaceAll('_',' '))
const codes='JP JP HK TW SG KR AU US US CA GB DE'.split(' ')
const flag=i=>'<span class="flag">'+String.fromCodePoint(...Array.from(codes[i],c=>c.charCodeAt(0)+127397))+'</span>'
const speeds=[12.8,11.7,8.9,8.4,7.7,7.5,6.1,5.8,5.1,4.9,4.7,4.2]
const latency=i=>[24,31,48,56,63,75,89,124,157,184,208,232][i]+round%7
const locations=()=>names
let region='all',descending=false,collapsed=false,minutes=1,privateIP=false,editing=false,stats=false
const visible=[true,true,true,true]
const demo=$('#preview')
$('#rail').innerHTML=macIcons['panel-left']
$('#rail').onclick=()=>demo.classList.toggle('compact')
new ResizeObserver(()=>demo.style.setProperty('--scale',demo.clientWidth/980)).observe(demo)
tabs.forEach((tab,i)=>{
  tab.insertAdjacentHTML('afterbegin',Object.values(macIcons)[i])
  tab.onclick=()=>{page=i;query='';editing=false;render();$('#screen').scrollTop=0}
})
function map(i){
  const [lon,lat,zh,english]=geo[codes[i]]
  let dots=''
  const top=Math.min(80,lat+25.2)
  for(let y=2.75;y<108;y+=5.5) for(let x=2.75;x<240;x+=5.5){
    const u=x/240,v=y/108
    const row=Math.floor((80-top+v*42)/140*48)
    const col=Math.floor(((lon+(u-.48)*86+540)%360)/360*96)
    if(land[row]?.[col]==='#')dots+=`M${x} ${y}h.01`
  }
  const pin=(top-lat)/42*108
  return `<svg class="region" viewBox="0 0 240 108"><path d="${dots}" stroke="#459aff" stroke-opacity=".46" stroke-width="2.9" stroke-linecap="round"/><circle cx="115" cy="${pin}" r="17" fill="#449aff22"/><circle cx="115" cy="${pin}" r="5" fill="#53a7ff" stroke="#172535" stroke-width="2"/><text x="126" y="${pin+4}" font-size="12" fill="#61abff">${t(zh,english)}</text></svg>`
}
function modes(){
 return '<div class="modes">'+[t('规则','Rule'),t('全局','Global'),t('直连','Direct')].map((v,i)=>action('mode-'+i,(i===2?'›':macIcons[i?'wifi':'route'])+' '+v,`aria-pressed="${mode===i}"`)).join('')+'</div>'
}
const toggle=(id,label,value)=>`<button id="${id}" class="switch" role="switch" aria-checked="${value&&running}" ${running?'':'disabled'}>${macIcons[id==='proxy'?'link':'route']}${label}${running&&value?' ✓':''}</button>`
const switches=()=>toggle('proxy',t('系统代理','System proxy'),proxy)+toggle('tun',t('TUN 模式','TUN mode'),tun)
const cardNames=()=>[t('代理服务','Proxy service'),t('实时流量','Live traffic'),t('IP 信息','IP info'),t('代理组','Proxy groups')]
let elapsed=180, frameIndex=0
function plot(){
 const points=minutes===1?[17,20,43,53,48,36,46,55,98,91,74,26,28,47,21,12,26,39,97,116,125,72,83,51,6,8,19,67,55,27,35,69]:[14,46,21,50,88,22,43,32,88,54,113,68,73,102,23,48,17,23,38,12,27,54,42,72,65,67,44,23,39,42,87,62]
 if(frameIndex)points.push(...points.splice(0,frameIndex%points.length))
 const line=arr=>arr.reduce((d,y,i)=>i?d+` Q${(i-1)*20} ${130-arr[i-1]} ${i*20-10} ${130-(arr[i-1]+y)/2}`:`M0 ${130-y}`,'')
 const a=line(points),b=line(points.map((v,i)=>v*.13+6+5*Math.sin(i*.6)))
 return `<svg class="plot" viewBox="0 0 610 130" preserveAspectRatio="none"><path stroke="#ffffff16" stroke-dasharray="3 6" d="M0 12H610M0 66H610M0 120H610"/>${running?`<path d="${a}V130H0Z" fill="#519eff40"/><path d="${a}" stroke="#54a7ff" fill="none" stroke-width="2.5"/><path d="${b}" stroke="#39bfb2" stroke-width="2.5" fill="none"/>`:''}</svg>`
}
function dashboard(){
 const labels=cardNames()
 const node=flag(selected)+' '+names[selected]
 const ms=running?latency(selected)+' ms':'—'
 const cards=[
 `<section class="box service"><div class="heroRow"><div><b>${running?'<em>●</em>':'○'}　${labels[0]}</b>　${running?'<span id="elapsed">'+clockText()+'</span>':t('已停止','Stopped')}<br>${action('nodes',node+' ﹀')}<br><em>${ms}</em>　${action('delay',macIcons.zap+t('测速','Test'),running?'':'disabled')}</div>${map(selected)}</div><div class="controls">${switches()}${modes()}</div></section>`,
 `<section class="box live"><div class="flex"><b>${labels[1]}</b><div class="range">${[1,5].map(i=>action('range-'+i,i+t(' 分钟',' min'),`aria-pressed="${minutes===i}"`)).join('')}</div>${action('stats',t('流量统计','Usage')+' ›')}</div>
 <div class="graphs"><div><span>﹀ ${t('实时下载','Download')}</span><strong>${running?'4.87':'0'} <small>MiB/s</small></strong><em>︿ ${t('实时上传','Upload')}</em><strong>${running?'362':'0'} <small>KiB/s</small></strong></div><div>${plot()}<div class="axis"><span>${minutes*60+t(' 秒前','s ago')}</span><span>${minutes*30+t(' 秒前','s ago')}</span><span>${t('现在','Now')}</span></div></div></div>
 <div class="totals"><span>${t('今日','Today')}　↓ 3.73 GiB　↑ 1.60 GiB</span><span>${t('本月','Month')}　↓ 11.83 GiB　↑ 3.78 GiB</span></div>
 ${stats?'<div class="totals">'+t('本周','Week')+'　↓ 7.54 GiB　↑ 2.41 GiB</div>':''}</section>`,
 `<section class="box ip"><div class="flex"><b>${labels[2]}</b>${action('refreship',t('刷新','Refresh'))}</div>${running?map(selected):''}<strong>${running?(privateIP?'•••.•••.•••.•••':'203.0.113.'+(4+selected+ipRound)): '—'} ${action('mask',macIcons[privateIP?'eye-off':'eye'],'aria-label="IP"')}</strong>${running?flag(selected)+' '+names[selected].slice(0,-3)+' · '+t('机房','Hosting')+'<br>'+t('风险分','Risk')+' <em>8 / 100</em>':'—'}</section>`,
 `<section class="box group"><div class="flex"><b>${labels[3]}</b>${action('nodes',t('查看全部','View all')+' ›')}</div>○　PROXY<div class="flex"><strong>${node}</strong><em>${ms}</em></div><div class="totals">PROXY <b>${node}</b></div></section>`]
 return (editing?'<div class="controls edit">'+labels.map((l,i)=>action('card-'+i,(visible[i]?'✓ ':'')+l,`aria-pressed="${visible[i]}"`)).join('')+'</div>':'')+'<div class="dashboard">'+cards.filter((_,i)=>visible[i]).join('')+'</div>'
}
let ipRound=0
function groupPanel(){
 return `<div class="sheet"><button class="flex fold" data-action="fold"><b>PROXY　12</b><em>${running?latency(selected)+' ms':'—'}　${collapsed?'⌄':'⌃'}</em></button><small>${t('手动选择','Manual')} · ${flag(selected)} ${names[selected]}</small>${collapsed?'':`<div class="tools filters">${search(t('搜索节点','Search nodes'))}${action('sort',(descending?'↓ ':'↑ ')+t('延迟排序','Latency'))}${action('delay',macIcons.zap,'aria-label="测试延迟 / Test latency"'+(running?'':' disabled'))}</div><div class="flags">${['all',...new Set(codes)].map(c=>action('region-'+c,(c==='all'?t('全部 12','All 12'):flag(codes.indexOf(c))+' '+codes.filter(k=>k===c).length),`aria-pressed="${region===c}"`)).join('')}</div><div id="nodeList"></div>`}</div>`
}
function nodeList(){
 let ids=names.map((_,i)=>i).filter(i=>(region==='all'||region===codes[i])&&[names[i],codes[i],...geo[codes[i]].slice(2)].join(' ').toLowerCase().includes(query.toLowerCase()))
 if(descending)ids.reverse()
 $('#nodeList').innerHTML=ids.map(i=>`<button class="choice" data-action="node-${i}" aria-pressed="${selected===i}" ${running?'':'disabled'}><b>${selected===i?'✓ ':''}${flag(i)} ${names[i]}</b><small>ss　UDP <em>${running?latency(i)+' ms':'—'}</em></small></button>`).join('')||t('没有匹配项','No matches')
}
function render(){
 clearInterval(refreshTimer)
 if(page===3&&running&&!paused)refreshTimer=setInterval(()=>{tick++;updateRows()},2000)
 const focus=document.activeElement
 const pos=$('#screen').scrollTop
 tabs.forEach((tab,i)=>{tab.setAttribute('aria-pressed',page===i);tab.title=tab.textContent})
 const state=v=>running&&v?t('已开启','On'):t('已关闭','Off')
 $('#rates').innerHTML=[ [t('系统代理','System proxy'),state(proxy)],[t('TUN 模式','TUN mode'),state(tun)],[t('上传速度','Upload'),running?'362 KiB/s':'0 B/s'],[t('下载速度','Download'),running?'4.87 MiB/s':'0 B/s'] ].map(([k,v])=>`<div class="flex">${k}<span>${v}</span></div>`).join('')
 const title=page===1?t('代理组','Proxy groups'):tabs[page].textContent
 const extra=page===0?action('editcards',editing?t('完成','Done'):t('编辑卡片','Edit cards')):page===1?modes():''
 $('#screen').innerHTML=`<div class="line">${title}${extra}</div>`+(page?panels[page](names):dashboard())
 if($('#find'))$('#find').value=query
 updateRows()
 $('#screen').scrollTop=pos
 if(focus.id)document.getElementById(focus.id)?.focus({preventScroll:true})
 else if(focus.dataset.action)document.querySelector('[data-action="'+focus.dataset.action+'"]')?.focus({preventScroll:true})
}
// Everything below is local to this preview. No browser proxy settings are read or written.
let measured=false
let refreshTimer
let mode=0, profile=0, filter=0, query='', round=0, paused=false, tick=0
const profiles=['Daily.yaml','Studio.yaml']
const hosts=['github.com','google.com','apple.com','microsoft.com','youtube.com','telegram.org','x.com','openai.com']
const apps=['git','Chrome','Safari','Edge','YouTube','Telegram','X','ChatGPT']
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
  ;(viewer.open?viewer:document.body).append(dlg)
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
const panels=[null,groupPanel,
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
    ${measured?nodes.map((node,i)=>`<div class="sample">${node}${i===selected?' ✓':''}<span>${speeds[i]} MiB/s</span></div>`).join('') : `<small>${t('演示数据，不产生下载流量。','Simulated results. No files are downloaded.')}</small>`}</div>
    <div class="tools"><b>${t('网站连通性','Connectivity')}</b>${action('delay',t('全部测试','Test all'),running?'':'disabled')}</div>
    <div class="grid">${[2,3,1,0,4,6].map(i=>`<div class="node">${badge(i)} ${hosts[i]}<small>${running&&round?'HTTP 200 · '+latency(i%4)+' ms':t('未测试','Not tested')}</small></div>`).join('')}</div>`,
  ()=>`<div class="tools"><b>${t('系统设置','System')}</b></div><div class="controls edit">${switches()}${action('power',running?t('停止服务','Stop service'):t('启动服务','Start service'))}</div>
    <div class="sheet"><b>${t('本地代理','Local proxy')}</b><div class="row">${t('端口设置','Port')}<span>7890</span></div><div class="row">${t('内核','Core')}<span>Concord</span></div></div>`
]
function updateRows(){
  if($('#nodeList')) nodeList()
  if($('#results')) $('#results').innerHTML=page===3 && !running ? t('暂无活动连接','No active connections') : entries(locations())
}
$('#screen').oninput=e=>{
  if(e.target.id==='find') query=e.target.value
  if(e.target.id==='filter') filter=e.target.selectedIndex
  updateRows()
}
$('#screen').onclick=e=>{
  if(e.target.closest('#proxy')){proxy=!proxy;return render()}
  if(e.target.closest('#tun')){tun=!tun;return render()}
  const button=e.target.closest('[data-action]')
  if(!button) return
  const [name,index]=button.dataset.action.split('-')
  const i=Number(index)
  if(name==='nodes')return tabs[1].click()
  if(name==='range')minutes=i
  if(name==='refreship')ipRound=(ipRound+1)%50
  if(name==='mask')privateIP=!privateIP
  if(name==='stats')stats=!stats
  if(name==='editcards')editing=!editing
  if(name==='card'&&(!visible[i]||visible.filter(Boolean).length>1))visible[i]=!visible[i]
  if(name==='region')region=index
  if(name==='fold')collapsed=!collapsed
  if(name==='sort')descending=!descending
  if(name==='power'){running=!running;elapsed=0}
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

const viewer=document.createElement('dialog')
viewer.id='viewer'
const original=demo.parentElement
document.body.append(viewer)
function enlarge(){
  viewer.append(demo)
  viewer.showModal()
  $('#expand').textContent='×'
}
viewer.onclose=()=>{
  original.append(demo)
  $('#expand').textContent='⤢'
}
viewer.onclick=e=>{if(e.target===viewer)viewer.close()}
$('#expand').onclick=()=>viewer.open?viewer.close():enlarge()
for (const button of document.querySelectorAll('[data-tab]')) {
  button.onclick=()=>{
    const tab=tabs[Number(button.dataset.tab)]
    tab.click()
    $('#screen').scrollTop=0
    if(innerWidth>730){enlarge();return}
    tab.focus({preventScroll:true})
    $('.window').scrollIntoView({block:'start'})
  }
}

function clockText(){
 return [Math.floor(elapsed/3600),Math.floor(elapsed/60)%60,elapsed%60].map(v=>String(v).padStart(2,'0')).join(':')
}
let inView=false
new IntersectionObserver(([entry])=>{inView=entry.isIntersecting}).observe(demo)
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
setInterval(()=>{
 if(!running||document.hidden||!inView)return
 elapsed++
 if($('#elapsed'))$('#elapsed').textContent=clockText()
 if(elapsed%2||reduce.matches||!$('.graphs .plot'))return
 frameIndex++
 $('.graphs .plot').outerHTML=plot()
 const down=(4.87+Math.sin(frameIndex*.65)*1.32).toFixed(2)
 const up=Math.round(362+Math.sin(frameIndex*.85)*65)
 const values=document.querySelectorAll('.graphs strong')
 values[0].firstChild.nodeValue=down+' '
 values[1].firstChild.nodeValue=up+' '
 const side=document.querySelectorAll('#rates span')
 side[2].textContent=up+' KiB/s'
 side[3].textContent=down+' MiB/s'
},1000)
