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
// Changing the preview zoom also changes its height. Ignore height-only
// resizes and apply width changes outside of the observer's layout cycle.
let previewWidth = 0
function sizePreview(){
 const width = demo.clientWidth
 if(width && width !== previewWidth){
  previewWidth = width
  demo.style.setProperty('--scale',width/980)
 }
}
sizePreview()
new ResizeObserver(()=>{
 if(demo.clientWidth !== previewWidth) requestAnimationFrame(sizePreview)
}).observe(demo)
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
function syncDemoTheme(){
 const light = (set.theme === 'system' ? document.documentElement.dataset.theme : set.theme) === 'light'
 demo.classList.toggle('light',light)
 syncPhonePreview(light)
}
document.addEventListener('themechange',syncDemoTheme)
function render(){
 syncDemoTheme()
 demo.style.setProperty('--accent',set.accent||'#1888f8')
 clearInterval(refreshTimer)
 if(page===3&&running&&!paused)refreshTimer=setInterval(()=>{tick++;updateRows()},2000)
 if(page===5&&running&&!logPaused)refreshTimer=setInterval(()=>{appendLog();const el=$('#logRows');if(el)el.innerHTML=logRows()},3000)
 const focus=document.activeElement
 const pos=$('#screen').scrollTop
 tabs.forEach((tab,i)=>{tab.setAttribute('aria-pressed',page===i);tab.title=tab.textContent})
 const state=v=>running&&v?t('已开启','On'):t('已关闭','Off')
 $('#rates').innerHTML=[ [t('系统代理','System proxy'),state(proxy)],[t('TUN 模式','TUN mode'),state(tun)],[t('上传速度','Upload'),running?'362 KiB/s':'0 B/s'],[t('下载速度','Download'),running?'4.87 MiB/s':'0 B/s'] ].map(([k,v])=>`<div class="flex">${k}<span>${v}</span></div>`).join('')
 const title=page===1?t('代理组','Proxy groups'):tabs[page].textContent
 const extra=page===0?action('editcards',editing?t('完成','Done'):t('编辑卡片','Edit cards')):page===1?modes():''
 $('#screen').innerHTML=`<div class="line">${title}${extra}</div>`+(page?panels[page](names):dashboard())
 if($('#find'))$('#find').value=query
 if(page!==7)updateRows()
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
// Keep rules with their profile when profiles are merged, removed or restored.
const currentRules=()=>profInfo[profile].rules ??= new Map()
const logs=[{id:1,t:'09:40:52',lv:'INFO',m:'Concord · 127.0.0.1:7890'},{id:2,t:'09:40:54',lv:'INFO',m:'Daily.yaml · Rule'},{id:3,t:'09:40:55',lv:'INFO',m:'System proxy · ON'},{id:4,t:'09:41:02',lv:'WARN',m:'subscription.example.invalid · timeout'}]
const coreLogs=[{id:1,t:'09:41:03',lv:'INFO',m:'[TCP] 198.51.100.10:51234 -> github.com:443'},{id:2,t:'09:41:05',lv:'DEBUG',m:'[DNS] google.com -> 192.0.2.20'},{id:3,t:'09:41:07',lv:'INFO',m:'[TCP] 198.51.100.10:51235 -> apple.com:443'},{id:4,t:'09:41:09',lv:'WARN',m:'[UDP] icmp timeout (demo)'},{id:5,t:'09:41:11',lv:'INFO',m:'[TCP] 198.51.100.10:51236 -> youtube.com:443'},{id:6,t:'09:41:13',lv:'ERROR',m:'[TCP] 198.51.100.10:51237 -> x.com:443'}]
let connFilter=0,connSort=0,connCloseAll=0,closed=new Set(),detailIdx=-1
let mergeOpen=false,mergeSel=new Set(),manageIdx=-1,manageAuto=true,manageVia=0,revealLink=false,removeArm=-1,removedProfile=null,profNotice='',importNotice=''
let logCore=false,logTab=0,logPaused=false,logAsc=false,logNotice='',logSeq=20
let testTab=0,siteBusy=-1,testedSites=new Set(),speedBusy=false,speedAuto=false,speedTimer=0,mediaState=['',''],webrtcState='',diagState='',testNotice=''
let setView=0,setNotice='',setConfirm='',openSection=new Set([0]),langSel='system'
const profInfo=[{remote:true,auto:true,interval:60,via:0,pct:37,usedN:3.7,totalN:10,exp:'2027-01-31',nodes:12,ago:62,ua:'',inc:'',exc:'',ren:''},{remote:false,auto:false,interval:0,via:0,pct:0,usedN:0,totalN:0,exp:'',nodes:12,ago:-1,ua:'',inc:'',exc:'',ren:''}]
const setDefaults={dock:true,shortcuts:true,login:false,silent:false,startupProxy:true,autoRestart:true,fallback:false,ipv6:true,sniffer:true,secureDns:false,kill:true,vault:true,customDns:false,fakeIp:true,theme:'system',accent:'',startPage:'0',logLevelSet:3,port:'7890',bypass:'',dnsMain:'',dnsFallback:'',geo:'weekly',channel:'stable',probeTimeout:'5'}
const set=Object.assign({},setDefaults)
const ACCENTS=['#2196f3','#00bcd4','#4caf50','#ff9800','#e91e63']
const siteNames=['GitHub','Google','Apple','Microsoft','YouTube','Telegram','X','OpenAI']
const badge = i => `<img class="mark" alt="" src="assets/marks/${hosts[i].split('.')[0]}.svg">`
const action=(id,label,extra='')=>`<button class="mini" data-action="${id}" ${extra}>${label}</button>`
const target=i=>{
  const value=currentRules().get(i)
  return typeof value==='number'?locations()[value]:value || base[i]
}
const choose=(items,current,id)=>`<select id="${id}" aria-label="${items[current]}">${items.map((v,i)=>`<option ${current===i?'selected':''}>${v}</option>`).join('')}</select>`
function search(placeholder) {
  return `<input type="search" id="find" aria-label="${placeholder}" placeholder="${placeholder}">`
}
function entries(nodes) {
  const rows=hosts.map((host,i)=>{
    const custom=currentRules().has(i)
    if (page===4 && ![true,!!base[i],!target(i),custom][filter]) return ''
    const out=target(i)
    const label=base[i]?'DOMAIN-SUFFIX,'+host: 'PROCESS-NAME,'+apps[i]
    if (![host,apps[i],out,label,'192.0.2.'+(i+1)].join(' ').toLowerCase().includes(query.toLowerCase())) return ''
    if(page===3) {
      const route=mode===2 || (!mode && out==='DIRECT')?'DIRECT':(out && out!=='PROXY' && !mode ? out : 'PROXY → '+nodes[selected])
      return `<div class="traffic"><span>${apps[i]}</span><span>${badge(i)}${host}:443</span><span>${route}</span><span>${[128,557,38,84,750,15,32,115][i]+tick*(i%3)} KiB</span></div>`
    }
    return `<div class="rule"><em>${out?'✓':''}</em>${badge(i)}<span><i class="p-tag">${base[i]?t('网站','Website'):t('应用','App')}</i>${i+1}　${label}</span>${out?'<b class="p-dest">'+esc(out)+'</b>':''}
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
    <small id="edkind"></small><small>${running?t('应用规则优先于网站和订阅规则。修改后会自动重启服务，已有连接可能短暂中断。','App rules take priority over website and subscription rules. Changes restart the service automatically, which may briefly interrupt connections.'):t('应用规则优先于网站和订阅规则。保存后将在下次启动时生效。','App rules take priority over website and subscription rules. Changes take effect at the next start.')}</small><small id="ederr" role="alert"></small>
    <div class="tools"><button value="cancel">${t('取消','Cancel')}</button><button class="mini" value="ok">${t('保存分流','Save')}</button></div></form>`
  ;(viewer.open?viewer:document.body).append(dlg)
  dlg.onchange=e=>{if(e.target.id==='host'){$('#dest').selectedIndex=Math.max(0,dest.indexOf(target(e.target.selectedIndex)));$('#edkind').textContent=base[e.target.selectedIndex]?t('网站','Website'):t('应用','App')}}
  dlg.onclick=e=>{if(e.target.closest('[value=ok]')&&!$('#dest').value){e.preventDefault();$('#ederr').textContent=t('请选择有效目标','Choose a valid target');return}if(e.target===dlg) dlg.close()}
  dlg.onclose=()=>{
    if(dlg.returnValue==='ok'){
      currentRules().set($('#host').selectedIndex,$('#dest').selectedIndex>=2 ? $('#dest').selectedIndex-2 : $('#dest').value)
      filter=0
      query=''
      render()
    }
    dlg.remove()
  }
  dlg.showModal()
}
const panels=[null,groupPanel,profilesPanel,connectionsPanel,rulesPanel,logsPanel,testsPanel,settingsPanel]
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const seg=(id,labels,cur)=>`<span class="p-seg">${labels.map((l,i)=>action(id+'-'+i,l,`aria-pressed="${cur===i}"`)).join('')}</span>`
const spark=seed=>`<svg class="p-spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true"><polyline points="${Array.from({length:10},(_,k)=>`${k*11},${18+Math.round(Math.sin((k+tick*.7)*1.3+seed)*10)}`).join(' ')}"/></svg>`
function startSpeed(auto){if(!running||speedBusy)return;speedBusy=true;speedAuto=auto;render();speedTimer=setTimeout(()=>{speedBusy=false;measured=true;if(speedAuto)selected=0;render()},900)}
function saveManage(i){
  const p=profInfo[i],name=($('#pm-name')?.value||'').trim()
  if(!name||name.length>64){profNotice=t('名称应为 1 到 64 个字符。','Names must be 1 to 64 characters.');render();return}
  let interval=0
  if(p.remote&&manageAuto){interval=Number(($('#pm-interval')?.value||'').trim());if(!Number.isInteger(interval)||interval<1||interval>10080){profNotice=t('自动更新间隔应为 1 到 10080 分钟。','The update interval must be 1 to 10080 minutes.');render();return}}
  profiles[i]=name;p.auto=manageAuto;p.via=manageVia;p.interval=interval;p.ua=$('#pm-ua')?.value||'';p.inc=$('#pm-inc')?.value||'';p.exc=$('#pm-exc')?.value||'';p.ren=$('#pm-ren')?.value||''
  manageIdx=-1;profNotice=t('订阅已保存（演示）','Subscription saved (demo)');render()
}
function removeProfile(i){
  if(profiles.length<=1){profNotice=t('这是最后一份配置。服务运行时不能移除，当前连接不受影响；停止服务后才能移除。','This is the last configuration. It cannot be removed while the service runs; connections stay as they are. Stop the service first.');removeArm=-1;render();return}
  removedProfile={name:profiles[i],info:profInfo[i],index:i}
  profiles.splice(i,1);profInfo.splice(i,1)
  mergeSel.clear();manageIdx=-1
  if(profile===i)profile=0;else if(profile>i)profile--
  if(manageIdx===i)manageIdx=-1
  removeArm=-1;render()
}
function agoText(x){return x<0?t('尚未更新','Not updated yet'):x===0?t('刚刚更新','Updated just now'):x<60?t(x+' 分钟前更新',x+' min ago'):t(Math.floor(x/60)+' 小时前更新',Math.floor(x/60)+' h ago')}
function profilesPanel(){
  const remoteN=profInfo.filter(p=>p.remote).length
  let h=`<div class="p-page"><div class="p-head"><b>${t('我的订阅','My subscriptions')}</b><small>${profiles.length}</small><span class="p-spacer"></span>${profiles.length>=2?action('mergetoggle',t('合并订阅','Merge subscriptions')):''}${remoteN>=2?action('updall',t('全部更新','Update all')):''}</div>`
  h+=`<div class="p-import"><input type="text" id="plinks" readonly value="https://example.invalid/demo.yaml" autocomplete="off" placeholder="${t('演示订阅链接','Sample subscription URL')}" aria-label="${t('演示订阅链接','Sample subscription URL')}">${action('importlink',t('导入','Import'))}<span class="p-menu">${action('newlocal',t('本地文件','Local file'))}${action('newqr',t('二维码导入','Import QR'))}${action('newpaste',t('剪贴板二维码','Paste QR'))}</span></div>`
  if(importNotice)h+=`<div class="p-notice warn" role="alert">${esc(importNotice)}</div>`
  if(profNotice)h+=`<div class="p-notice" role="status">${esc(profNotice)}</div>`
  if(removedProfile)h+=`<div class="p-notice">${t('已移除','Removed')}「${esc(removedProfile.name)}」<small>${t('撤销会放回原位置；下次导入、更新或编辑后无法再撤销。','Undo puts it back where it was. The next import, update or edit ends the undo.')}</small>${action('undoremove',t('撤销移除','Undo removal'))}</div>`
  if(mergeOpen&&profiles.length>=2){
    h+=`<div class="sheet p-merge"><div class="flex"><b>${t('合并订阅','Merge subscriptions')}</b><small>${t('已选','Selected')} ${mergeSel.size} / 2</small></div><div class="p-chips">${profiles.map((n,i)=>action('merge-'+i,esc(n),`aria-pressed="${mergeSel.has(i)}"`)).join('')}</div><div class="p-import"><input id="mergename" autocomplete="off" placeholder="${t('合并后的订阅名称','Merged subscription name')}" aria-label="${t('合并后的订阅名称','Merged subscription name')}">${action('mergetoggle',t('取消','Cancel'))}${action('mergego',t('生成合并订阅','Create merged'),mergeSel.size>=2?'':'disabled')}</div></div>`
  }
  if(!profiles.length)h+=`<div class="sheet p-empty"><b>${t('添加第一份配置','Add your first configuration')}</b><small>${t('导入 Clash 订阅链接或本地 YAML / JSON 文件后自动选中。','Import a Clash subscription link or a local YAML / JSON file and it will be selected automatically.')}</small></div>`
  h+='<div class="p-pgrid">'+profiles.map((name,i)=>{
    const p=profInfo[i],active=i===profile
    let c=`<section class="sheet p-pcard"><div class="flex"><b>${esc(name)}</b><span>${p.remote?`<span class="p-badge">${t('远程订阅','Remote subscription')}</span>`:`<span class="p-badge">${t('本地配置','Local config')}</span>`}${active?`<span class="p-badge on">${t('使用中','Active')}</span>`:''}</span></div>`
    if(p.remote&&p.totalN)c+=`<div class="p-meter"><i style="width:${p.pct}%"></i></div><small>${t('已用','Used')} ${p.usedN} GiB / ${p.totalN} GiB · ${t('剩余','Remaining')} ${(p.totalN-p.usedN).toFixed(1)} GiB · ${p.exp} ${t('到期','Expires')}</small>`
    c+=`<small>${t('节点','Nodes')}: ${p.nodes} · ${agoText(p.ago)}${p.remote&&p.auto?' · '+t('每 '+p.interval+' 分钟自动更新','Updates every '+p.interval+' min'):''}</small>`
    if(manageIdx===i&&p){
      c+=`<div class="p-editor">
      <div class="p-field"><label for="pm-name">${t('订阅名称','Subscription name')}</label><input id="pm-name" value="${esc(name)}" maxlength="64"></div>`
      if(p.remote)c+=`<div class="p-field"><label>${t('订阅链接','Subscription link')}</label><span class="p-link">${revealLink?'https://example.invalid/sub••••••••':'••••••••'}</span>${action('reveal',revealLink?macIcons['eye-off']:macIcons.eye,'aria-label="'+t('显示','Show')+'"')}</div>
      <div class="p-field"><label>${t('自动更新','Auto update')}</label><button class="pswitch" data-action="manageauto" role="switch" aria-checked="${manageAuto}"><i></i></button><span>${manageAuto?`<input id="pm-interval" inputmode="numeric" value="${p.interval||60}" aria-label="${t('每','Every')}"> ${t('分钟更新','minutes')}`:''}</span></div>
      <div class="p-field"><label>${t('更新方式','Update via')}</label>${seg('via',[t('自动','Auto'),t('直连','Direct'),t('通过代理','Proxy')],manageVia)}</div>
      <div class="p-field"><label>User-Agent</label><input id="pm-ua" value="${esc(p.ua)}" placeholder="${t('自定义 User-Agent（留空使用默认）','Custom User-Agent (blank uses default)')}" maxlength="256"></div>`
      c+=`<div class="p-field"><label>${t('包含节点','Include')}</label><input id="pm-inc" value="${esc(p.inc)}" placeholder="${t('仅保留含关键字节点（逗号分隔，留空不限）','Include nodes containing (comma-separated)')}"></div>
      <div class="p-field"><label>${t('排除节点','Exclude')}</label><input id="pm-exc" value="${esc(p.exc)}" placeholder="${t('排除含关键字节点（逗号分隔）','Exclude nodes containing (comma-separated)')}"></div>
      <div class="p-field"><label>${t('节点重命名','Rename')}</label><input id="pm-ren" value="${esc(p.ren)}" placeholder="${t('节点重命名（每项 旧=>新，逗号分隔）','Rename nodes (old=>new, comma-separated)')}"></div>`
      if(removeArm===i)c+=`<div class="p-notice danger">${t('仅移除订阅及缓存，保留源文件。','Only the subscription and its cache are removed. The source file is kept.')}<div class="p-cardfoot">${action('removecancel',t('取消','Cancel'))}${action('removeok-'+i,t('确认移除','Confirm removal'))}</div></div>`
      else c+=`<div class="p-cardfoot">${action('removeprofile-'+i,t('移除','Remove'))}</div>`
      c+=`<div class="p-cardfoot">${action('managercancel',t('取消','Cancel'))}${action('checkprof-'+i,t('检查配置','Check configuration'))}${action('savemanage-'+i,t('保存','Save'))}</div></div>`
    }
    c+=`<div class="p-cardfoot">${active?action('profile-'+i,t('使用中','Active'),'disabled'):action('profile-'+i,t('切换','Use'))}${p.remote?action('upd-'+i,t('更新','Update')):''}${action('manage-'+i,t('管理订阅','Manage subscription'),'aria-expanded="'+(manageIdx===i)+'"')}</div></section>`
    return c
  }).join('')+'</div></div>'
  return h
}
function connList(){
  const rows=hosts.map((host,i)=>{
    const out=target(i),direct=mode===2||(!mode&&out==='DIRECT')
    const route=direct?'DIRECT':(out&&out!=='PROXY'&&!mode?out:'PROXY → '+names[selected])
    return{i,host,app:apps[i],route,direct,down:[128,557,38,84,750,15,32,115][i]+tick*(i%3),up:[42,180,12,30,240,6,11,39][i]+tick*(i%2)}
  }).filter(r=>!closed.has(r.i)&&(!query||[r.host,r.app,'192.0.2.'+(r.i+1),r.route].join(' ').toLowerCase().includes(query.toLowerCase()))&&(connFilter===0||(connFilter===1?!r.direct:r.direct)))
  if(connSort)rows.sort((a,b)=>connSort===1?b.down-a.down:b.up-a.up)
  return rows
}
function routeOf(i){const out=target(i);return mode===2||(!mode&&out==='DIRECT')?'DIRECT':(out&&out!=='PROXY'&&!mode?out:'PROXY → '+names[selected])}
function connRows(){
  const rows=connList()
  if(!rows.length)return `<small class="empty">${t('没有匹配的连接','No matching connections')}</small>`
  return rows.map(r=>`<div class="p-crow" data-action="conn-${r.i}" role="button" tabindex="0" aria-label="${t('查看连接详情','View connection details')}"><span class="p-cmain">${badge(r.i)}<b>${esc(r.app)}</b><small>${esc(r.host)}:443 · 192.0.2.${r.i+1}</small></span><span class="p-croute">${esc(r.route)}</span><span class="p-band">↓ ${r.down} KiB</span><span class="p-band">↑ ${r.up} KiB</span>${action('closeconn-'+r.i,'×','aria-label="'+t('断开此连接','Close this connection')+'"')}</div>`).join('')
}
function connectionsPanel(){
  const total=running?hosts.length-closed.size:0
  let h=`<div class="p-page"><div class="p-head"><b>${t('活动连接','Active')}</b><small id="connCount">${running?total+' '+t('条连接','connections'):''}</small><span class="p-spacer"></span>${action('pause',paused?t('继续刷新','Resume'):t('暂停刷新','Pause'),running&&!paused||paused?'':'disabled')}${action('connmore','⋯','aria-label="'+t('更多操作','More actions')+'"'+(running?'':' disabled'))}</div>`
  if(connCloseAll===1)h+=`<div class="p-notice">${action('closeall',t('全部断开','Close all'),running?'':'disabled')}</div>`
  if(connCloseAll===2)h+=`<div class="p-notice danger">${t('确认全部断开','Confirm close all')}<div class="p-cardfoot">${action('closeallcancel',t('取消','Cancel'))}${action('closeallok',t('确认全部断开','Confirm close all'))}</div></div>`
  if(running)h+=`<div class="p-traffic"><div class="sheet p-tp"><div><small>${t('下载速度','Down/s')}</small><strong>${paused?'4.87':'4.87'} <small>MiB/s</small></strong></div>${spark(0)}</div><div class="sheet p-tp"><div><small>${t('上传速度','Up/s')}</small><strong>362 <small>KiB/s</small></strong></div>${spark(2)}</div></div>`
  h+=`<div class="p-tools">${search(t('搜索域名、进程或 IP','Search domain, process or IP'))}${seg('connfilter',[t('全部','All'),t('代理','Proxy'),t('直连','Direct')],connFilter)}<select id="connsort" aria-label="${t('排序','Sort')}">${[t('默认顺序','Default order'),t('下载优先','Download first'),t('上传优先','Upload first')].map((s,i)=>`<option ${connSort===i?'selected':''}>${s}</option>`).join('')}</select></div>`
  if(detailIdx>=0&&!closed.has(detailIdx)){
    const i=detailIdx
    h+=`<div class="sheet p-detail"><div class="flex"><b>${t('连接详情','Connection details')}</b>${action('detailclose','×','aria-label="'+t('关闭','Close')+'"')}</div>
    ${[[t('目标 / 进程','Destination / App'),esc(hosts[i])+':443 · '+esc(apps[i])],[t('目标 IP','Destination IP'),'192.0.2.'+(i+1)],[t('来源地址','Source'),'198.51.100.10:'+(51230+i)],[t('入站类型','Inbound'),'HTTP · 7890'],[t('开始时间','Started'),'09:41:0'+i],[t('链路 / 规则','Chain / Rule'),esc(routeOf(i))]].map(([k,v])=>`<div class="p-inforow"><span>${k}</span><b>${v}</b></div>`).join('')}
    <div class="p-cardfoot">${action('rulehost-'+i,t('按域名建规则','Rule for host'))}${action('ruleapp-'+i,t('按进程建规则','Rule for app'))}</div></div>`
  }
  h+=`<div class="sheet"><div class="p-chead"><span>${t('目标 / 进程','Destination / App')}</span><span>${t('出口 / 规则','Exit / Rule')}</span><span class="p-band">${t('下载量','Downloaded')}</span><span class="p-band">${t('上传量','Uploaded')}</span><span></span></div><div id="results"></div></div>`
  if(!running)h+=`<div class="p-notice">${t('启动服务后可查看经过 Clash Lite 的连接。','Start the service to see connections through Clash Lite.')}</div>`
  return h+'</div>'
}
function rulesPanel(){
  const filters=[t('全部','All'),t('订阅已有','Profile'),t('未设置','Unset'),t('自定义','Custom')]
  let h=`<div class="p-page"><div class="p-head">${seg('ruletab',[t('应用与网站分流','App and website routing'),t('自定义规则','Custom rules')],filter===3?1:0)}<span class="p-spacer"></span><small>${esc(profiles[profile]||'—')} · ${t('自定义','Custom')} ${currentRules().size} / ${t('订阅','Profile')} 5 · ${running?t('运行中','Running'):t('已停止','Stopped')}</small></div>`
  if(running&&mode!==0)h+=`<div class="p-notice warn">${t('分流仅在规则模式下生效','Routing only works in rule mode')} ${action('mode-0',t('切换到规则模式','Switch to rule mode'))}</div>`
  h+=`<div class="sheet"><div class="p-tools"><b>${t('应用与网站分流','App and website routing')}</b>${action('add','＋','aria-label="'+t('添加分流','Add route')+'"')}<span class="p-spacer"></span><small>${running?t('应用规则优先于网站和订阅规则。修改后会自动重启服务，已有连接可能短暂中断。','App rules take priority over website and subscription rules. Changes restart the service automatically, which may briefly interrupt connections.'):t('应用规则优先于网站和订阅规则。保存后将在下次启动时生效。','App rules take priority over website and subscription rules. Changes take effect at the next start.')}</small></div>
  <div class="p-tools">${search(t('搜索进程、规则或输入网站域名','Search processes or rules, or enter a website domain'))}${choose(filters,filter,'filter')}${action('refresh',t('刷新','Refresh'))}${action('pickapp',t('选择程序','Choose app'))}</div>
  <div id="results"></div></div>`
  return h+'</div>'
}
function logEntries(){return logCore?coreLogs:logs}
function logTime(){const s=9*3600+41*60+7+logSeq,p=n=>String(n).padStart(2,'0');return p(Math.floor(s/3600)%24)+':'+p(Math.floor(s/60)%60)+':'+p(s%60)}
const logTpl={app:[['INFO','route github.com -> PROXY (demo)'],['INFO','dns cache refreshed (demo)'],['WARN','slow upstream (demo)'],['INFO','health check ok (demo)']],core:[['INFO','[TCP] 198.51.100.10:51300 -> google.com:443'],['DEBUG','[DNS] youtube.com -> 192.0.2.30'],['INFO','[TCP] 198.51.100.10:51301 -> telegram.org:443'],['INFO','[TCP] 198.51.100.10:51302 -> apple.com:443']]}
function appendLog(){const arr=logCore?coreLogs:logs,tpl=logTpl[logCore?'core':'app'][logSeq%4];arr.push({id:++logSeq,t:logTime(),lv:tpl[0],m:tpl[1]});if(arr.length>200)arr.splice(0,arr.length-200)}
function logRows(){
  let list=logEntries().filter(e=>{
    let ok
    if(logCore){const need=set.logLevelSet;ok=need>0&&['ERROR','WARN','INFO','DEBUG'].indexOf(e.lv)<need}
    else ok=logTab===0||(logTab===1&&e.lv==='INFO')||(logTab===2&&e.lv==='WARN')||(logTab===3&&e.lv==='ERROR')
    return ok&&(!query||[e.t,e.lv,e.m].join(' ').toLowerCase().includes(query.toLowerCase()))
  })
  if(!logAsc)list=list.slice().reverse()
  if(!list.length)return `<small class="empty">${t('暂无匹配记录','No matching records')}</small>`
  let out='',prev=null,run=0
  const flush=()=>{if(prev)out+=`<div class="p-lrow" data-action="logcopy-${prev.id}" role="button" tabindex="0" title="${t('点击记录模拟复制','Select a row to simulate copying')}"><span>${prev.t}</span><b class="lv-${prev.lv}">${prev.lv}</b><span>${esc(prev.m)}${run>1?`<small>${t('已折叠','')} ${run-1} ${t('条重复记录','repeats hidden')}</small>`:''}</span></div>`}
  for(const e of list){if(prev&&prev.lv===e.lv&&prev.m===e.m){run++;continue}flush();prev=e;run=1}
  flush()
  return out
}
function logsPanel(){
  const levels=logCore?['','DEBUG','INFO','WARN','ERROR']:['','INFO','WARN','ERROR']
  const cnt=lv=>logEntries().filter(e=>!lv||e.lv===lv).length
  let h=`<div class="p-page"><div class="p-head">${seg('logsrc',[t('应用事件','App events'),t('内核日志','Core logs')],logCore?1:0)}<span class="p-spacer"></span>${action('logpause',logPaused?t('继续刷新','Resume'):t('暂停刷新','Pause'))}${action('logexport',t('导出','Export'))}${action('logclear',t('清空','Clear'))}</div>`
  if(logCore)h+=`<div class="p-tools"><small>${t('记录级别','Log level')}</small>${seg('corelev',[t('关闭','Off'),t('错误','Error'),t('警告','Warning'),t('信息','Info'),t('调试','Debug')],set.logLevelSet)}<small>${!running?t('服务启动后开始记录，最多保留 1000 条。','Logging starts once the service is running. Up to 1000 entries are kept.'):set.logLevelSet===0?t('已关闭内核日志。','Core logging is off.'):t('实时读取内核日志，最多保留 1000 条，不写入磁盘。','Reading core logs live. Up to 1000 entries are kept and nothing is written to disk.')}</small></div>`
  h+=`<div class="p-tools">${seg('loglv',levels.map((lv,i)=>`${lv||t('全部','All')} ${cnt(lv)}`),logTab)}${search(t('搜索日志','Search logs'))}${action('logorder',logAsc?t('时间 ↑','Time ↑'):t('时间 ↓','Time ↓'))}</div>`
  if(logNotice)h+=`<div class="p-notice" role="status">${esc(logNotice)}</div>`
  h+=`<div class="sheet"><div class="p-lhead"><span>${t('时间','Time')}</span><span>${t('级别','Level')}</span><span>${t('事件内容','Message')}</span><span class="p-spacer"></span><small>${logCore?t('内核日志','Core logs'):t('本次面板会话 · 应用日志','This session · App logs')} · ${logEntries().length} ${t('条记录','records')}</small></div><div id="logRows"></div><small class="p-copyhint">${t('点击记录模拟复制','Select a row to simulate copying')}</small></div>`
  return h+'</div>'
}
function testsPanel(){
  let h=`<div class="p-page"><div class="p-head">${seg('testtab',[t('连通性','Connectivity'),t('下载测速','Download'),t('诊断','Diagnosis')],testTab)}</div>`
  if(testNotice)h+=`<div class="p-notice" role="status">${esc(testNotice)}</div>`
  if(testTab===0){
    h+=`<div class="sheet"><div class="p-head"><b>${t('网站连通性','Website connectivity')}</b><span class="p-spacer"></span>${action('testall',t('全部测试','Test all'),!running||siteBusy>=0?'disabled':'')}</div>`
    if(!running)h+=`<div class="p-notice warn">${t('启动带 HTTP 或混合端口的代理后即可测试。','Start the proxy with an HTTP or mixed port to run tests.')}</div>`
    h+='<div class="p-sites">'+hosts.map((host,i)=>{
      const st=siteBusy===99||siteBusy===i?t('测试中…','Testing…'):testedSites.has(i)?`HTTP 200 · ${latency(i%4)} ms`:t('未测试','Not tested')
      return `<div class="node p-site"><div class="flex">${badge(i)}<span><b>${esc(siteNames[i])}</b><small>${esc(host)}</small></span>${action('testone-'+i,t('测试','Test'),!running||siteBusy>=0?'disabled':'')}</div><span class="p-badge ${testedSites.has(i)?'on':''}">${st}</span></div>`
    }).join('')+'</div></div>'
  }else if(testTab===1){
    h+=`<div class="sheet"><div class="p-head"><b>${t('下载测速','Download speed test')}</b><small>${t('Cloudflare 下载 · 每个独立节点 4 MiB','Cloudflare download · 4 MiB per individual node')}</small></div>
    <div class="p-tools"><select id="speedgroup" aria-label="PROXY"><option>PROXY</option></select>${action('measure',t('只测速','Test only'),!running||speedBusy?'disabled':'')}${action('fast',t('测速并选最快','Test and pick fastest'),!running||speedBusy?'disabled':'')}${speedBusy?action('speedstop',t('停止','Stop')):''}</div>`
    if(speedBusy)h+=`<small>${t('测试中…','Testing…')}</small>`
    else if(measured)h+=names.map((_,i)=>i).sort((a,b)=>speeds[b]-speeds[a]).map(i=>`<div class="p-speedrow"><span>${flag(i)} ${esc(names[i])}${i===selected?' ✓':''}</span><span>${speeds[i]} MiB/s · ${latency(i)} ms</span></div>`).join('')
    else h+=`<small>${t('演示数据，不产生下载流量。','Simulated results. No files are downloaded.')}</small>`
    h+='</div>'
  }else{
    h+=`<div class="sheet"><b>${t('隐私与流媒体检测','Privacy and streaming checks')}</b><small>${t('系统代理仅覆盖遵循代理的请求。TUN 处理进入虚拟网卡的流量，双开仍遵循分流规则。浏览器可能独立解析 DNS 或发送 WebRTC 流量。','The system proxy only covers requests that follow proxy settings. TUN handles traffic entering the virtual adapter, and with both on, routing rules still apply. Browsers may resolve DNS on their own or send WebRTC traffic.')}</small>
    <div class="p-mediarow"><span>${t('检测 WebRTC 和公网 IP','Check WebRTC and public IP')}</span><b>${esc(webrtcState)}</b>${action('webrtc',t('检测','Check'))}</div>`
    h+=[['Netflix','www.netflix.com'],['Disney+','www.disneyplus.com']].map(([name],idx)=>`<div class="p-mediarow"><b>${name}</b><span>${esc(mediaState[idx]||t('未验证','Not verified'))}</span>${action('media-'+idx,t('检测','Check'),!running||mediaState[idx]===t('检测中…','Checking…')?'disabled':'')}${action('openmedia-'+idx,t('打开官网','Open website'))}</div>`).join('')
    h+=`<small>${t('通过当前代理检查站点响应。页面地区来自跳转网址，播放权限请登录官网确认。','Checks site responses through the current proxy. The page region comes from the redirect URL. Sign in on the website to confirm playback rights.')}</small></div>`
    h+=`<div class="sheet"><div class="p-head"><b>${t('本地启动检查','Local startup checks')}</b><small>${t('状态来自当前服务。','Status comes from the current service.')}</small></div>
    ${[[t('YAML 配置','YAML configuration'),profiles[profile]?t('已选择','Selected'):t('未选择','Not selected')],[t('服务状态','Service status'),running?t('运行中','Running'):t('已停止','Stopped')],[t('流量采样','Traffic sampling'),running?t('已收到','Received'):t('等待采样','Waiting for samples')],[t('混合端口','Mixed port'),'127.0.0.1:'+(set.port||7890)]].map(([k,v])=>`<div class="p-inforow"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>`
    h+=`<div class="sheet"><b>${t('一键诊断','Diagnose')}</b><small>${t('检查内核、端口、代理接管与联网状态，报告自动脱敏。','Checks the core, port, proxy takeover and network. The report is redacted automatically.')}</small><div class="p-cardfoot">${action('diagnose',diagState==='run'?t('诊断中…','Running…'):t('开始诊断','Start diagnosis'),diagState==='run'?'disabled':'')}</div>`
    if(diagState==='done')h+=[[t('内核','Core'),t('就绪','Ready')],[t('端口','Port'),t('未被占用','Not in use')],['system-proxy',proxy?t('已开启','On'):t('已关闭','Off')],['TUN',tun?t('已开启','On'):t('已关闭','Off')],[t('联网','Network'),running?t('网站可达','Site reachable'):t('服务已停止','Service stopped')]].map(([k,v])=>`<div class="p-inforow"><span>${k}</span><b>${v}</b></div>`).join('')
    h+='</div>'
  }
  return h+'</div>'
}
const sswitch=(key,label)=>`<button class="pswitch" data-action="set-${key}" role="switch" aria-checked="${!!set[key]}" aria-label="${esc(label)}"><i></i></button>`
const srow=(label,ctrl,hint)=>`<div class="p-srow"><div class="p-slabel">${label}${hint?`<small>${hint}</small>`:''}</div>${ctrl}</div>`
function confirmRow(key,text,ok){
  if(setConfirm!==key)return ''
  return `<div class="p-notice danger">${text}<div class="p-cardfoot">${action('setcancelconfirm',t('取消','Cancel'))}${action('setconfirmok-'+key,ok)}</div></div>`
}
function buildConfig(){
  return['profile: '+(profiles[profile]||'-'),'mode: '+['rule','global','direct'][mode],'mixed-port: '+(set.port||7890),'system-proxy: '+proxy,'tun: '+tun,'selected: PROXY -> '+names[selected],'custom-routes: '+currentRules().size,'log-level: '+['off','error','warning','info','debug'][set.logLevelSet],'dns-custom: '+set.customDns].join('\n')
}
function viewConfig(){
  const dlg=document.createElement('dialog');dlg.className='editor'
  dlg.innerHTML=`<form method="dialog"><b>${t('生成的有效配置（已脱敏）','Generated effective config (redacted)')}</b><pre class="p-cfg" id="cfgpre"></pre><div class="tools"><button value="cancel">${t('关闭','Close')}</button></div></form>`
  ;(viewer.open?viewer:document.body).append(dlg)
  dlg.querySelector('#cfgpre').textContent=buildConfig()
  dlg.onclick=e=>{if(e.target===dlg)dlg.close()}
  dlg.onclose=()=>dlg.remove()
  dlg.showModal()
}
function settingsPanel(){
  const q=query.trim().toLowerCase()
  const themeIdx=['light','dark','system'].indexOf(set.theme)
  const S=[
   {label:t('通用','General'),group:0,kw:'通用 general 语言 language 主题 theme 浅色 深色 系统 配色 accent 快捷键 shortcuts 程序坞 dock',body:
     srow(t('关闭窗口后保留在程序坞','Keep icon in Dock when closed'),sswitch('dock',t('关闭窗口后保留在程序坞','Keep icon in Dock when closed')),t('关闭窗口时应用会在顶部菜单栏继续运行，需从菜单栏点击退出才会关闭。','Closing the window keeps the app running in the menu bar; use Quit from the menu bar to exit.'))
    +srow(t('语言','Language'),`<select id="langset" aria-label="${t('语言','Language')}">${[[ 'system',t('跟随系统','Follow system')],['zh','简体中文'],['en','English']].map(([v,l])=>`<option value="${v}" ${langSel===v?'selected':''}>${l}</option>`).join('')}</select>`)
    +srow(t('主题模式','Theme'),seg('settheme',[t('浅色','Light'),t('深色','Dark'),t('系统','System')],themeIdx<0?2:themeIdx))
    +srow(t('主题配色','Accent color'),`<span class="p-swatches">${ACCENTS.map((c,i)=>`<button class="p-swatch" data-action="accent-${i}" style="background:${c}" aria-pressed="${set.accent===c}" aria-label="${c}"></button>`).join('')}</span>`+`<input id="accenthex" value="${esc(set._hex!==undefined?set._hex:set.accent)}" placeholder="#RRGGBB" aria-label="${t('主题配色','Accent color')}">${action('accentsave',t('保存','Save'))}${set.accent?action('accentreset',t('默认','Default')):''}`)
    +srow(t('全局快捷键','Global shortcuts'),sswitch('shortcuts',t('全局快捷键','Global shortcuts')),t('Ctrl+Alt+C 打开窗口，Ctrl+Alt+P 开关系统代理，Ctrl+Alt+T 开关 TUN，Ctrl+Alt+M 切换代理模式。','Ctrl+Alt+C opens the window, Ctrl+Alt+P toggles the system proxy, Ctrl+Alt+T toggles TUN, Ctrl+Alt+M switches the proxy mode.'))},
   {label:t('启动与运行','Startup'),group:0,kw:'启动 startup 登录后自动启动 login 静默启动 silent 系统代理 startup 崩溃 重启 crash 启动页面 start page',body:
     srow(t('登录后自动启动 Clash Lite','Launch at login'),sswitch('login',t('登录后自动启动 Clash Lite','Launch at login')),t('当前用户登录后以普通权限启动，TUN 需单独授权。','Starts with normal permissions after the current user signs in. TUN needs separate authorization.'))
    +srow(t('静默启动','Silent start'),sswitch('silent',t('静默启动','Silent start')),t('启动时只显示托盘图标，不打开窗口。再次打开 Clash Lite 可显示窗口。','Start with only the tray icon and no window. Open Clash Lite again to show the window.'))
    +srow(t('启动时恢复系统代理','Restore system proxy at startup'),sswitch('startupProxy',t('启动时恢复系统代理','Restore system proxy at startup')))
    +srow(t('内核崩溃后自动重启','Restart the core after a crash'),sswitch('autoRestart',t('内核崩溃后自动重启','Restart the core after a crash')),t('内核意外退出时，5 分钟内最多自动重启 3 次，并恢复原来的系统代理或 TUN。','When the core exits unexpectedly, restart it up to 3 times in 5 minutes and restore the previous system proxy or TUN.'))
    +srow(t('启动页面','Start page'),`<select id="setstartpage" aria-label="${t('启动页面','Start page')}">${tabs.map((tb,i)=>`<option value="${i}" ${set.startPage==String(i)?'selected':''}>${esc(tb.textContent.trim())}</option>`).join('')}</select>`)},
   {label:t('代理与网络','Proxy & network'),group:1,kw:'网络 network 系统代理 system proxy tun 端口 port 混合端口 ipv6 嗅探 sniffer 绕过 bypass 局域网',body:
     srow(t('系统代理','System proxy'),toggle('proxy',t('系统代理','System proxy'),proxy),t('修改当前网络服务的代理设置，首次开启需授权。','Changes the proxy settings of the active network service. Asks for permission the first time.'))
    +srow(t('虚拟网卡模式（TUN）','Virtual network adapter (TUN)'),toggle('tun',t('TUN 模式','TUN mode'),tun),t('接管所有应用的流量，首次开启需授权。','Routes traffic from every app. Asks for permission the first time.'))
    +srow(t('混合端口','Mixed port'),`<input id="setport" inputmode="numeric" value="${esc(set.port)}" placeholder="${t('跟随配置','From profile')}" aria-label="${t('混合端口','Mixed port')}">${action('saveport',t('保存端口','Save port'))}`,t('清空后保存可跟随配置，修改会短暂中断连接。','Save an empty value to use the profile port. Changing it briefly interrupts connections.')+(running&&/^\d+$/.test(set.port)?`<br>${t('正在监听','Listening on')} 127.0.0.1:${esc(set.port)}`:''))
    +srow(t('端口占用时顺延','Use the next port if busy'),sswitch('fallback',t('端口占用时顺延','Use the next port if busy')),t('端口被占用时向后尝试其他端口，下次启动服务时生效。','When the port is taken, later ports are tried. Takes effect the next time the service starts.'))
    +srow('IPv6',sswitch('ipv6','IPv6'),t('关闭后阻断 IPv6 连接，也不再解析 IPv6 地址；开启时沿用订阅的设置。修改会重启服务。','Off blocks IPv6 connections and IPv6 address lookups. On keeps the subscription setting. Changing it restarts the service.'))
    +srow(t('域名嗅探','Domain sniffing'),sswitch('sniffer',t('域名嗅探','Domain sniffing')),t('识别 HTTP、TLS 和 QUIC 流量中的目标域名，提高按域名分流与直连准确度。修改会重启服务。','Inspects HTTP, TLS and QUIC handshakes to recover hostnames for domain rules. Changing it restarts the service.'))
    +srow(t('不走代理的地址','Bypass proxy for'),`<input id="setbypass" value="${esc(set.bypass)}" placeholder="*.corp.example, 192.168.*" aria-label="${t('不走代理的地址','Bypass proxy for')}">`,t('用逗号或空格分隔，例如 *.corp.example、192.168.*。本机地址始终不走代理；保存后立即重新应用系统代理。','Separate with commas or spaces, such as *.corp.example or 192.168.*. Local addresses always skip the proxy. Saving reapplies the system proxy immediately.'))},
   {label:t('安全','Security'),group:1,kw:'安全 security 断网保护 kill switch 加密 dns doh 密钥环 订阅链接 keyring',body:
     srow(t('断网保护','Kill switch'),sswitch('kill',t('断网保护','Kill switch')),t('主程序运行时，内核异常会保留系统代理，防止使用系统代理的应用直连。','Keeps apps using the system proxy from connecting directly if the core fails.'))
    +confirmRow('kill',t('关闭后，如果服务异常退出，应用可能绕过代理直接联网。确定关闭断网保护吗？','If the service fails, apps may connect directly without the proxy. Turn off the kill switch?'),t('关闭断网保护','Turn off kill switch'))
    +srow(t('加密 DNS','Encrypted DNS'),sswitch('secureDns',t('加密 DNS','Encrypted DNS')),t('使用 Cloudflare DoH / DoT，保留订阅域名策略。修改会重启服务。','Uses Cloudflare DoH / DoT and keeps the subscription domain policies. Changing it restarts the service.'))
    +srow(t('保护订阅链接','Protect subscription links'),sswitch('vault',t('保护订阅链接','Protect subscription links')),t('钥匙串保存密钥。关闭后链接将以明文保存。','The key is stored in Keychain. When turned off, links are saved in plain text.'))
    +confirmRow('vault',t('关闭后订阅链接将以明文保存在本机。确定关闭保护？','Subscription links will be stored in plain text on this computer. Turn off protection?'),t('关闭保护','Turn off protection'))},
   {label:'DNS',group:1,kw:'dns 自定义 dns 主 dns fake-ip 缓存',body:
     srow(t('自定义 DNS','Custom DNS'),sswitch('customDns',t('自定义 DNS','Custom DNS')),set.customDns?t('替换订阅和「加密 DNS」的解析服务器，保留订阅中未覆盖的域名策略。修改会重启服务。','Replaces the resolvers of the subscription and Encrypted DNS, and keeps domain policies the subscription does not override. Changing it restarts the service.'):t('先填写主 DNS 再开启，开启或修改会重启服务。','Fill in the main DNS before turning this on. Turning it on or changing it restarts the service.'))
    +srow(t('主 DNS','Main DNS'),`<input id="dnsmain" value="${esc(set.dnsMain)}" placeholder="1.1.1.1" aria-label="${t('主 DNS','Main DNS')}">`)
    +srow(t('备用 DNS','Fallback DNS'),`<input id="dnsfallback" value="${esc(set.dnsFallback)}" placeholder="${t('可留空','Optional')}" aria-label="${t('备用 DNS','Fallback DNS')}">`)
    +srow('Fake-IP',sswitch('fakeIp','Fake-IP'),t('仅在 TUN 模式下生效，修改会重启服务。','Only takes effect in TUN mode. Changing it restarts the service.'))
    +`<div class="p-cardfoot">${action('savedns',t('保存 DNS','Save DNS'))}${action('flushdns',t('清除 DNS 缓存','Clear DNS cache'))}</div>`},
   {label:t('Geo 数据','Geo data'),group:1,kw:'geo 数据 geoip geosite mmdb 更新',body:
     srow(t('自动更新','Auto update'),`<select id="setgeo" aria-label="${t('自动更新','Auto update')}">${[['off',t('关闭','Off')],['daily',t('每天','Daily')],['weekly',t('每周','Weekly')],['monthly',t('30 天','30 days')]].map(([v,l])=>`<option value="${v}" ${set.geo===v?'selected':''}>${l}</option>`).join('')}</select>`,t('通过运行中的代理下载，更新成功后将重启内核。失败后 6 小时再试。','Downloads through the running proxy. After a successful update the core restarts. Retries after 6 hours on failure.'))
    +`<div class="p-cardfoot">${action('geodl',t('更新 Geo 数据','Update Geo data'))}${action('georeset',t('恢复随包数据','Restore bundled data'))}</div>`},
   {label:t('高级','Advanced'),group:2,kw:'高级 advanced 日志级别 log level 测速 probe 超时 timeout 恢复默认 reset 配置 config',body:
     srow(t('记录级别','Log level'),seg('corelev',[t('关闭','Off'),t('错误','Error'),t('警告','Warning'),t('信息','Info'),t('调试','Debug')],set.logLevelSet),t('内核写入日志的详细程度，在「日志」页查看。','How much detail the core writes to its log. View it on the Logs page.'))
    +srow(t('测速超时','Probe timeout'),`<input id="settimeout" inputmode="numeric" value="${esc(set.probeTimeout)}" aria-label="${t('超时','Timeout')}">`)
    +srow(t('查看生成的配置','View generated config'),action('viewconfig',t('查看配置','View config')),t('预览当前订阅叠加本机设置后的有效配置，密钥与节点凭据已打码。','Preview the effective config from the active profile and local settings. Secrets are masked.'))
    +srow(t('恢复默认设置','Reset settings'),action('setreset',t('恢复默认','Reset')),t('设置页中的选项（含自定义 DNS）恢复为默认值。订阅、规则、流量记录和开机自启不受影响。','Puts the options on this page, including custom DNS, back to their defaults. Subscriptions, rules, traffic history and launch at login stay as they are.'))
    +confirmRow('reset',t('确定恢复默认设置？当前的选择和自定义 DNS 会被清除，服务可能会重启。','Reset all settings? Your choices and custom DNS will be cleared, and the service may restart.'),t('恢复默认','Reset'))},
   {label:t('数据与存储','Data & storage'),group:2,kw:'数据 存储 data 备份 backup 恢复 restore 目录 folder',body:
     srow(t('数据目录','Data folder'),action('storageopen',t('打开','Open')),t('演示中不访问本机文件。','This demo does not access local files.'))
    +srow(t('备份与恢复','Backup & restore'),action('exportbackup',t('导出备份','Export backup'))+action('restorebackup',t('恢复备份','Restore backup')))},
   {label:t('版本与更新','Version and updates'),group:3,kw:'更新 update 版本 version 稳定版 beta 渠道 channel',body:
     srow(t('更新渠道','Channel'),seg('setchannel',[t('稳定版','Stable'),t('测试版','Beta')],set.channel==='beta'?1:0))
    +srow(t('检查更新','Check for updates'),action('checkupdate',t('检查更新','Check')))},
   {label:t('关于','Updates & about'),group:3,kw:'关于 about 版本 version 许可 license 官网 website 源代码 source 交流群 community',body:
     `<div class="p-about"><b>${t('轻量桌面代理客户端。','A lightweight desktop proxy client.')}</b><small>${t('个人使用、学习和修改都可以；未经另行授权，不要把原创代码用于盈利。Concord 内核是独立程序，以 GPL-3.0-or-later 分发。','Personal use, study and changes are welcome; do not use the original code for profit without separate permission. The Concord core is GPL-3.0-or-later.')}</small></div>`
    +[[t('版本','Version'),'0.6.0-rc.1'],[t('内核','Core'),'Concord'],[t('界面框架','UI framework'),'—']].map(([k,v])=>`<div class="p-inforow"><span>${k}</span><b>${v}</b></div>`).join('')
    +`<div class="p-cardfoot">${action('aboutlink',t('官网','Website'))}${action('aboutlink',t('源代码','Source code'))}${action('aboutlink',t('交流群','Community'))}</div>`},
  ]
  const shown=S.map((s,i)=>({...s,idx:i})).filter(s=>!q||s.kw.toLowerCase().includes(q))
  let h=`<div class="p-page"><div class="p-head">${seg('setview',[t('卡片','Cards'),t('折叠','Collapse')],setView)}${search(t('搜索设置','Search settings'))}${action('power',running?t('停止服务','Stop service'):t('启动服务','Start service'))}</div>`
  if(setNotice)h+=`<div class="p-notice" role="status">${esc(setNotice)}</div>`
  if(!shown.length)h+=`<div class="sheet p-empty">${t('没有匹配的设置','No matching settings')}</div>`
  else if(setView===0)h+='<div class="p-setgrid">'+shown.map(s=>`<section class="sheet p-setcard"><h3>${s.label}</h3>${s.body}</section>`).join('')+'</div>'
  else{
    const groups=[t('常规与启动','General & startup'),t('网络与安全','Network & security'),t('高级与数据','Advanced & data'),t('版本与关于','Updates & about')]
    h+=groups.map((g,gi)=>{
      const items=shown.filter(s=>s.group===gi);if(!items.length)return ''
      return `<div class="p-group"><small class="p-glabel">${g}</small>`+items.map(s=>`<section class="sheet p-fold"><button class="p-foldhead" data-action="setfold-${s.idx}" aria-expanded="${openSection.has(s.idx)}"><b>${s.label}</b><span>${openSection.has(s.idx)?'⌃':'⌄'}</span></button>${openSection.has(s.idx)?s.body:''}</section>`).join('')+'</div>'
    }).join('')
  }
  return h+'</div>'
}
function updateRows(){
  if($('#nodeList')) nodeList()
  if($('#results')) $('#results').innerHTML=page===3?(running?connRows():`<small class="empty">${t('启动服务后可查看经过 Clash Lite 的连接。','Start the service to see connections through Clash Lite.')}</small>`):entries(locations())
  if($('#logRows')) $('#logRows').innerHTML=logRows()
  const cc=$('#connCount');if(cc&&page===3){const total=running?hosts.length-closed.size:0;cc.textContent=!running?'':((query||connFilter)?connList().length+' / '+total+' ':'')+total+' '+t('条连接','connections')}
}
$('#screen').oninput=e=>{
  if(e.target.id==='find') query=e.target.value
  if(e.target.id==='filter') filter=e.target.selectedIndex
  if(e.target.id==='connsort') connSort=e.target.selectedIndex
  if(e.target.id==='langset'){langSel=e.target.value;if(langSel==='en'&&!en)$('#lang').click();if(langSel==='zh'&&en)$('#lang').click()}
  if(e.target.id==='setstartpage') set.startPage=e.target.value
  if(e.target.id==='setbypass') set.bypass=e.target.value
  if(e.target.id==='dnsmain') set.dnsMain=e.target.value
  if(e.target.id==='dnsfallback') set.dnsFallback=e.target.value
  if(e.target.id==='setgeo') set.geo=e.target.value
  if(e.target.id==='setport') set.port=e.target.value
  if(e.target.id==='settimeout') set.probeTimeout=e.target.value
  if(e.target.id==='accenthex') set._hex=e.target.value
  if(page===7){if(e.target.id==='find'&&!e.isComposing)render();return}
  updateRows()
}
$('#screen').onkeydown=e=>{
  if(e.target.matches('[role=button][data-action]')&&[' ','Enter'].includes(e.key)){
    e.preventDefault()
    e.target.click()
  }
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
  if(name==='remove') currentRules().delete(i)
  if(name==='mode') mode=i
  if(name==='profile') profile=i
  if(name==='node') selected=i
  if(name==='measure') return startSpeed(false)
  if(name==='fast') return startSpeed(true)
  if(name==='delay') round++
  if(name==='refresh'){query='';filter=0}
  if(name==='pause') paused=!paused
  if(name==='pickapp') return edit(0)
  if(name==='ruletab') filter=i?3:0
  if(name==='connfilter') connFilter=i
  if(name==='conn') detailIdx=i
  if(name==='detailclose') detailIdx=-1
  if(name==='closeconn'){closed.add(i);if(detailIdx===i)detailIdx=-1}
  if(name==='connmore') connCloseAll=connCloseAll?0:1
  if(name==='closeall') connCloseAll=2
  if(name==='closeallcancel') connCloseAll=0
  if(name==='closeallok'){hosts.forEach((_,k)=>closed.add(k));connCloseAll=0;detailIdx=-1}
  if(name==='rulehost'||name==='ruleapp'){detailIdx=-1;tabs[4].click();setTimeout(()=>edit(i),0);return}
  if(name==='importlink'){
    // Keep the preview local and never ask for a visitor's subscription URL.
    let nm='Demo.yaml',k=2
    while(profiles.includes(nm))nm='Demo'+(k++)+'.yaml'
    profiles.push(nm)
    profInfo.push({remote:true,auto:true,interval:60,via:0,pct:4,usedN:.4,totalN:10,exp:'2027-01-31',nodes:12,ago:-1,ua:'',inc:'',exc:'',ren:''});profile=profiles.length-1;importNotice='';profNotice=t('已导入并选中（演示）','Imported and selected (demo)')
  }
  if(name==='newlocal'){let nm='Local.yaml',k=2;while(profiles.includes(nm))nm='Local'+(k++)+'.yaml';profiles.push(nm);profInfo.push({remote:false,auto:false,interval:0,via:0,pct:0,usedN:0,totalN:0,exp:'',nodes:12,ago:-1,ua:'',inc:'',exc:'',ren:''});profile=profiles.length-1}
  if(name==='newqr'||name==='newpaste') importNotice=t('演示不读取二维码或剪贴板，请点击导入使用示例订阅。','Use Import for a sample profile. This demo does not read QR codes or your clipboard.')
  if(name==='mergetoggle') mergeOpen=!mergeOpen
  if(name==='merge'){mergeSel.has(i)?mergeSel.delete(i):mergeSel.add(i)}
  if(name==='mergego'){if(mergeSel.size>=2){const nm=($('#mergename')?.value||'').trim().slice(0,64)||t('合并订阅','Merged subscription');profiles.push(nm);profInfo.push({remote:true,auto:true,interval:60,via:0,pct:20,usedN:2,totalN:10,exp:'2027-01-31',nodes:24,ago:-1,ua:'',inc:'',exc:'',ren:''});profile=profiles.length-1;mergeOpen=false;mergeSel.clear();profNotice=t('已生成合并订阅（演示）','Merged subscription created (demo)')}}
  if(name==='updall'){profInfo.forEach(p=>{if(p.remote)p.ago=0});profNotice=t('已更新全部远程订阅（演示）','All remote subscriptions updated (demo)')}
  if(name==='upd'){const p=profInfo[i];if(p){p.ago=0;profNotice=t('已更新（演示）','Updated (demo)')}}
  if(name==='manage'){manageIdx=manageIdx===i?-1:i;if(manageIdx>=0){manageAuto=profInfo[i].auto;manageVia=profInfo[i].via;removeArm=-1}}
  if(name==='manageauto') manageAuto=!manageAuto
  if(name==='via') manageVia=i
  if(name==='reveal') revealLink=!revealLink
  if(name==='managercancel') manageIdx=-1
  if(name==='savemanage') return saveManage(i)
  if(name==='removeprofile') removeArm=i
  if(name==='removeok') return removeProfile(i)
  if(name==='removecancel') removeArm=-1
  if(name==='undoremove'){if(removedProfile){mergeSel.clear();manageIdx=-1;if(profile>=removedProfile.index)profile++;profiles.splice(removedProfile.index,0,removedProfile.name);profInfo.splice(removedProfile.index,0,removedProfile.info);removedProfile=null;profNotice=''}}
  if(name==='checkprof') profNotice=t('检查配置：未发现问题（演示）','Configuration check: no problems found (demo)')
  if(name==='logsrc'){logCore=!!i;logTab=0;logNotice=''}
  if(name==='loglv') logTab=i
  if(name==='logpause') logPaused=!logPaused
  if(name==='logorder') logAsc=!logAsc
  if(name==='logexport') logNotice=t('模拟导出 ','Simulated export of ')+logEntries().length+t(' 条日志。',' log lines.')
  if(name==='logclear'){logCore?coreLogs.length=0:logs.length=0;logNotice=''}
  if(name==='logcopy') logNotice=t('模拟复制，剪贴板未更改。','Simulated copy. Clipboard unchanged.')
  if(name==='testtab') testTab=i
  if(name==='testone'){siteBusy=i;render();setTimeout(()=>{testedSites.add(i);siteBusy=-1;render()},650);return}
  if(name==='testall'){siteBusy=99;render();setTimeout(()=>{hosts.forEach((_,k)=>testedSites.add(k));siteBusy=-1;render()},900);return}
  if(name==='media'){mediaState[i]=t('检测中…','Checking…');render();const k=i;setTimeout(()=>{mediaState[k]=t('网站可达','Site reachable');render()},700);return}
  if(name==='openmedia') testNotice=t('通过当前代理检查站点响应。页面地区来自跳转网址，播放权限请登录官网确认。','Checks site responses through the current proxy. The page region comes from the redirect URL. Sign in on the website to confirm playback rights.')
  if(name==='webrtc') webrtcState='WebRTC · 203.0.113.'+(4+selected)+' · '+t('未验证','Not verified')
  if(name==='diagnose'){diagState='run';render();setTimeout(()=>{diagState='done';render()},800);return}
  if(name==='speedstop'){clearTimeout(speedTimer);speedBusy=false}
  if(name==='settheme') set.theme=['light','dark','system'][i]
  if(name==='setview') setView=i
  if(name==='setfold'){openSection.has(i)?openSection.delete(i):openSection.add(i)}
  if(name==='setchannel') set.channel=i?'beta':'stable'
  if(name==='corelev') set.logLevelSet=i
  if(name==='accent'){set.accent=ACCENTS[i]||'';set._hex=undefined}
  if(name==='accentreset'){set.accent='';set._hex=undefined;setNotice=''}
  if(name==='accentsave'){const v=($('#accenthex')?.value||'').trim();if(!v){set.accent='';setNotice=''}else if(/^#[0-9a-fA-F]{6}$/.test(v)){set.accent=v;setNotice=t('已保存','Saved')}else setNotice=t('请输入 6 位十六进制色值（如 #00BCDF）','Enter a 6-digit hex color (e.g. #00BCDF)')}
  if(name==='saveport'){const v=($('#setport')?.value||'').trim();if(!v){set.port='';setNotice=t('已跟随配置端口','Using the profile port')}else if(/^\d+$/.test(v)&&+v>=1&&+v<=65535){set.port=v;setNotice=t('已保存','Saved')}else setNotice=t('请输入 1 到 65535，或留空跟随配置。','Enter 1 to 65535, or leave it empty to use the profile port.')}
  if(name==='savedns'){set.dnsMain=$('#dnsmain')?.value||'';set.dnsFallback=$('#dnsfallback')?.value||'';setNotice=set.customDns&&!set.dnsMain.trim()?t('需先填写主 DNS','Enter primary DNS first'):t('DNS 已保存（演示）','DNS saved (demo)')}
  if(name==='flushdns') setNotice=t('DNS 缓存已清除（演示）','DNS cache cleared (demo)')
  if(name==='viewconfig') return viewConfig()
  if(name==='setreset') setConfirm='reset'
  if(name==='setcancelconfirm') setConfirm=''
  if(name==='setconfirmok'){const key=button.dataset.action.slice(13);if(key==='reset'){Object.assign(set,setDefaults);logTab=0}else set[key]=false;setConfirm='';setNotice=key==='reset'?t('已恢复默认设置','Settings reset to defaults'):''}
  if(name==='geodl') setNotice=t('Geo 数据已更新（演示）','Geo data updated (demo)')
  if(name==='georeset') setNotice=t('已恢复随包 Geo 数据（演示）','Bundled Geo data restored (demo)')
  if(name==='checkupdate') setNotice=t('已是最新版本（演示数据）','You are on the latest version (demo data)')
  if(name==='exportbackup') setNotice=t('已生成演示备份，不写入文件。','Demo backup created. Nothing was written to disk.')
  if(name==='restorebackup') setNotice=t('恢复备份仅在演示中模拟。','Restore is simulated in this demo.')
  if(name==='storageopen') setNotice=t('演示中不访问本机文件。','This demo does not access local files.')
  if(name==='aboutlink') setNotice=t('演示中不打开外部链接。','External links are not opened in this demo.')
  if(button.dataset.action.startsWith('set-')){const key=button.dataset.action.slice(4);if((key==='kill'||key==='vault')&&set[key])setConfirm=key;else{set[key]=!set[key];if(key==='kill'||key==='vault')setConfirm=''}setNotice=''}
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
  sizePreview()
  $('#expand').textContent='×'
}
viewer.onclose=()=>{
  original.append(demo)
  sizePreview()
  $('#expand').textContent='⤢'
}
viewer.onclick=e=>{if(e.target===viewer)viewer.close()}
$('#expand').onclick=()=>viewer.open?viewer.close():enlarge()
for (const button of document.querySelectorAll('[data-tab]')) {
  button.onclick=()=>{
    const tab=tabs[Number(button.dataset.tab)]
    tab.click()
    $('#screen').scrollTop=0
    enlarge()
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
