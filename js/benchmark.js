(() => {
  const {icon,esc,select,dialog,load,download} = toolsUI
  const root = $('#bench')
  const systems = {windows:'Windows', macos:'macOS', android:'Android'}
  let builds
  const base = repo+'/blob/main/docs/benchmarks/'
  const open = () => t('打开界面','Window open')
  const specs = {
    windows:{
      date:'2026-12-26', name:'Windows 11 ARM64', build:'0e7a2e5', cpu:'4 vCPU · 6 GiB', core:'v0.1.1+3',
      metrics:()=>[['private',t('专用工作集','Private working set')],['commit',t('提交内存','Commit')],['working_set',t('总工作集','Working set')]],
      phases:()=>[['open',open()],['tray',t('隐藏到托盘 35 秒后','In tray after 35 s')]],
      parts:r=>[+r['app_'+metric+'_mib'],+r['concord_'+metric+'_mib']],
      method:()=>t('在 Parallels 虚拟机中加载 GeoSite 和 Country 数据。启动 6 秒后和隐藏窗口 35 秒后各用 Argus 采集 12 次，每秒一次。原始数据还保留了隐藏 5 秒后的一次读数，不计入两组中位数。',
        'The Parallels VM loaded GeoSite and Country data. Argus sampled at 1 Hz for 12 seconds starting 6 seconds after launch and 35 seconds after hiding. The extra reading at 5 seconds in the tray is excluded from the medians.')
    },
    macos:{
      date:'2026-12-23', name:'macOS 27.3', build:'0.6.0-beta.3', cpu:'Apple M4 · 16 GiB', core:'v0.1.0+3',
      metrics:()=>[['footprint',t('物理内存占用','Physical footprint')]],
      phases:()=>[['open',open()],['tray',t('窗口进程退出 60 秒后','60 s after window exit')]],
      parts:r=>[(+r.window_bytes + +r.tray_bytes)/2**20,+r.concord_bytes/2**20],
      method:()=>t('使用 proc_pid_rusage 读取物理内存。打开窗口 6 秒后开始采样，再结束窗口进程，保留菜单栏和内核，60 秒后复测。每组按 1 Hz 采集 12 次。客户端含窗口和菜单栏，不含 WindowServer。',
        'Physical footprint via proc_pid_rusage at 1 Hz. Sampling began 6 seconds after opening and 60 seconds after ending the window process. The app includes the window and menu bar agent, excluding WindowServer.')
    },
    android:{
      date:'2026-12-31', name:'Android 17 · ARM64', build:'0.6.3 Dev', cpu:'Xiaomi 24129PN74C', core:'v0.1.1+5',
      metrics:()=>[['daily',t('120 节点 · 首页与退出','120 nodes · Home and exit')],
        ['home_then_remove_task',t('120 节点 · 移除任务','120 nodes · Task removed')],
        ['connected_grid',t('1,200 节点 · 在线双列','1,200 nodes · Online grid')],
        ['remove_task',t('1,200 节点 · 移除任务','1,200 nodes · Task removed')],
        ['offline_grid',t('1,200 节点 · 离线双列','1,200 nodes · Offline grid')],
        ['offline_single',t('1,200 节点 · 离线单列','1,200 nodes · Offline list')]],
      phases:()=>['daily','home_then_remove_task'].includes(metric)
        ? [['home',t('重新打开首页','Home reopened')],[metric==='daily'?'back':metric,metric==='daily'?t('退出界面后','After exiting'):t('移除任务后','Task removed')]]
        : [['before',t('优化前','Before')],['after',t('优化后','After')]],
      parts:r=>[+r.ui_pss_kib/1024,+r.vpn_pss_kib/1024],
      method:()=>t('在小米真机上使用合成订阅，通过 dumpsys meminfo 分别读取 UI 与 VPN 服务的 PSS。每组 5 次，打开界面时每 6 秒采样，退出后每 5 秒采样。大列表加载至第 25 页。仅将应用切到后台时仍会保留 UI 进程。',
        'A Xiaomi device used synthetic profiles. We sampled UI and VPN PSS with dumpsys meminfo five times, every 6 s with the UI open or 5 s after exit. Large lists reached page 25. Switching apps alone keeps the UI alive.')
    }
  }
  let data, releases, system, metric, format, spec, reportId, options
  const translated = value => t(value.zh,value.en)
  function chooseReport(id, scenario) {
    const original = specs[system]
    const published = Object.entries(data.reports || {}).filter(([,row])=>row.meta.platform===system)
    options = [['original',original.date+' · '+original.build],
      ...published.map(([slug,{meta:m}])=>[slug,m.date+' · '+m.version+' '+m.build])]
      .sort((a,b)=>b[1].localeCompare(a[1]))
    reportId = options.some(([key])=>key===id) ? id : options[0][0]
    spec = original
    if (reportId !== 'original') {
      const {meta:m,revision,csv} = data.reports[reportId]
      spec = {
        meta:m, date:m.date, build:m.version+' '+m.build, name:m.os, cpu:m.device, core:m.core, csv,
        metrics:()=>system==='android' ? [['pss','PSS']] : system==='windows' ?
          original.metrics().slice(0,2) : original.metrics(),
        phases:()=>m.groups.map(g=>[g.phase,translated(g.label)]),
        parts:original.parts, method:()=>translated(m.method),
        source:repo+'/blob/'+encodeURIComponent(revision)+'/docs/benchmarks/'+encodeURIComponent(reportId)+'/report.json'
      }
    }
    const metrics = spec.metrics()
    metric = metrics.some(([key])=>key===scenario) ? scenario : metrics[0][0]
  }
  function sourceUrl(kind,path) {
    const src = data.sources?.[kind]
    return src ? repo+'/blob/'+encodeURIComponent(src.revision)+'/docs/benchmarks/'+path : base+path
  }
  const rows = csv => {
    const [head,...lines] = csv.trim().split(/\r?\n/), keys = head.split(',')
    return lines.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[keys[i],v])))
  }
  function median(a) {
    const values = [...a].sort((x,y)=>x-y)
    return (values[(a.length-1)>>1]+values[a.length>>1])/2
  }
  // Keep half-even rounding in sync with the benchmark reports.
  const display = new Intl.NumberFormat('en',{minimumFractionDigits:1,maximumFractionDigits:1,roundingMode:'halfEven'})
  const number = value => display.format(value)
  const legend = names => names.map((s,i)=>'<span class="dot s'+i+'">'+esc(s)+'</span>').join('')
  const pair = (name,value) => '<div><dt>'+name+'</dt><dd>'+value+'</dd></div>'
  function chooseOS(key) {
    const [os,scenario] = key.split('-')
    system = Object.hasOwn(systems,os) ? os : 'windows'
    chooseReport(null,scenario)
    format = Object.keys(builds).find(k=>k.startsWith(system)) || Object.keys(builds)[0]
  }

  function samples() {
    const values = rows(spec.csv || data[system])
    return spec.phases().map(([key,name]) => {
      const subset = values.filter(r=>r.phase===key || (r.build===key && r.phase===metric))
      const parts = subset.map(spec.parts)
      const totals = parts.map(([a,b])=>a+b)
      const split = [0,1].map(i=>median(parts.map(r=>r[i])))
      return {name,totals,split,median:median(totals)}
    })
  }

  // Draw the actual sample intervals, never an interpolated smoothing curve.
  function chart(groups) {
    const count = groups[0].totals.length
    const ceiling = Math.ceil(Math.max(...groups.flatMap(g=>g.totals))*1.1/5)*5
    const x = i=>100*i/(count-1)
    const y = n=>100*(1-n/ceiling)
    const grid = Array.from({length:6},(_,i)=>'<span class="grid-line" style="top:'+20*i+'%"><span>'+(ceiling-i*ceiling/5)+'</span></span>').join('')
    const axis = Array.from({length:count},(_,i)=>'<span class="x-label" style="left:'+x(i)+'%">'+(i+1)+'</span>').join('')
    const lines = groups.map(({totals},i)=>{
      const path = totals.map((v,j)=>(j?'L':'M')+x(j).toFixed(3)+' '+y(v).toFixed(3)).join(' ')
      return '<g class="s'+i+'"><defs><linearGradient id="fade'+i+'" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">'+
        '<stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity=".015"/></linearGradient></defs>'+
        '<path d="'+path+' L100 100H0Z" fill="url(#fade'+i+')"/><path d="'+path+'" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke" fill="none"/></g>'
    }).join('')
    return '<div class="sample-plot" tabindex="0" role="slider" aria-label="'+t('逐次采样，使用左右方向键','Samples. Use left or right arrows')+'" aria-valuemin="1" aria-valuemax="'+count+'" aria-valuenow="1">'+
      grid+axis+'<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+lines+'</svg>'+
      '<div class="guide-line" hidden><i class="s0"></i><i class="s1"></i><div class="chart-tip"></div></div></div>'
  }
  function connectChart(groups) {
    const plot = $('.sample-plot'), track = $('.guide-line')
    const last = groups[0].totals.length-1
    const ceiling = +plot.querySelector('.grid-line span').textContent
    let index = 0
    function show(i) {
      index = Math.max(0,Math.min(last,i))
      track.hidden = false
      track.style.left = index/last*100+'%'
      const label = t('第 '+(index+1)+' 次采样','Sample '+(index+1))
      const vals = groups.map((g,j)=>{
        const value = g.totals[index]
        track.querySelector('.s'+j).style.top = (1-value/ceiling)*100+'%'
        return g.name+' · '+number(value)+' MiB'
      })
      const tip = track.querySelector('.chart-tip')
      tip.innerHTML = '<b>'+label+'</b>'+legend(vals)
      const width = plot.clientWidth
      tip.style.maxWidth=width+'px'
      tip.style.left = Math.max(-index/last*width,Math.min(10,width*(1-index/last)-tip.offsetWidth))+'px'
      plot.setAttribute('aria-valuenow',index+1)
      plot.setAttribute('aria-valuetext',[label,...vals].join(', '))
    }
    const follow = e=>{
      const rect = plot.getBoundingClientRect()
      const next = Math.round((e.clientX-rect.left)/rect.width*last)
      if (next!==index || track.hidden) show(next)
    }
    plot.onpointermove = plot.onpointerdown = follow
    plot.onpointerleave = e=>{ if (e.pointerType!=='touch') track.hidden=true }
    plot.onblur = () => { track.hidden=true }
    plot.onfocus = () => show(index)
    plot.onkeydown = e=>{
      const next = {ArrowRight:index+1,ArrowUp:index+1,ArrowLeft:index-1,ArrowDown:index-1,Home:0,End:last}[e.key]
      if (next!==undefined) { e.preventDefault(); show(next) }
      if (e.key==='Escape') track.hidden=true
    }
  }
  function reportLink() {
    if (system==='android' && !spec.meta && !data.sources?.android) {
      return '<button class="text-action" id="local-method">'+t('采样说明','Sampling notes')+icon('arrow')+'</button>'
    }
    const link = spec.source || sourceUrl(system,spec.date+'/README.md')
    return '<a class="simple-link" href="'+esc(link)+'">'+t('查看完整报告','Full report')+icon('external')+'</a>'
  }
  function methodology() {
    dialog($('#method'),'method-name',t('测试方法','Methodology'),
      '<p>'+esc(spec.method())+'</p><h3>'+t('统计口径','How totals are calculated')+'</h3><p>'+
      t('先合计每次采样的进程内存，再取各组中位数。分项中位数单独计算，四舍五入后相加可能略有差异。图表按各组的采样序号对齐。',
        'Each total is the median of per-sample sums. Component medians are calculated separately and may not add up after rounding. Each series uses its own sample index.')+
      '</p><p class="hint">'+icon('info')+t('仅代表所列设备和场景。不同系统的内存口径不同，无法直接排名。','Results apply to the listed devices and scenarios. Different OS memory metrics cannot be ranked directly.')+
      '</p><div class="hub-actions"><button class="hub-button primary" id="method-csv">'+icon('download')+t('下载原始 CSV','Download raw CSV')+'</button></div>')
    $('#method-csv').onclick = raw
  }
  function raw() {
    download(spec.csv || data[system],'clashlite-'+system+'-'+spec.date+'.csv','text/csv')
  }

  function sizes() {
    const records = releases.sizes.filter(r=>r[2][format])
    const size = r=>r[2][format]/2**20
    const max = Math.max(...records.map(size))
    const [tag,date] = records.at(-1)
    const first = records[0][0]
    $('#build-history').innerHTML = '<div class="hub-heading"><h2>'+t('安装包体积','Package size')+'</h2><div class="hub-actions">'+
      select('package-type',t('安装包','Package'),Object.entries(builds),format)+
      '<button class="icon-action" id="export-sizes" title="'+t('导出体积记录','Export sizes')+'" aria-label="'+t('导出体积记录','Export sizes')+'">'+icon('download')+'</button></div></div>'+
      '<div class="size-history">'+records.map(r=>'<a href="'+repo+'/releases/tag/'+esc(r[0])+'" title="'+esc(r[0])+' · '+esc(r[1])+' · '+size(r).toFixed(2)+' MiB">'+
        '<div><b>'+number(size(r))+'</b><i style="height:'+size(r)/max*100+'%"></i></div><span>'+esc(r[0])+'</span></a>').join('')+'</div>'+
      '<p class="hint">'+icon('info')+t('正式版发布附件 · 单位 MiB · '+first+' 至 '+tag+'，截至 '+date+'。点击柱形查看该版本。','Stable assets in MiB · '+first+' to '+tag+' as of '+date+'. Select a bar for release notes.')+'</p>'
    const historyPlot = $('.size-history')
    historyPlot.scrollLeft = historyPlot.scrollWidth
    $('#package-type').onchange = e=>{ format=e.target.value; sizes(); $('#package-type').focus({preventScroll:true}) }
    $('#export-sizes').onclick = ()=>download('version,date,package,bytes\n'+records.map(([v,d,item])=>[v,d,format,item[format]].join(',')).join('\n')+'\n','clashlite-'+format+'-sizes.csv','text/csv')
  }

  function startup() {
    const samples = rows(data.startup)
    const stages = [['main_ms',t('进入 main','Enter main')],['present_ms',t('首帧提交','First frame')],['show_ms',t('窗口显示返回','Window shown')]]
    return '<section class="hub-panel startup"><div class="hub-heading"><h2>'+t('进程冷启动','Process startup')+'</h2>'+
      '<button id="export-startup" class="text-action">'+icon('download')+t('原始数据','Raw data')+'</button></div>'+
      '<dl class="environment">'+stages.map(([key,title])=>pair(title,median(samples.map(r=>+r[key])).toFixed(2)+' ms')).join('')+'</dl>'+
      '<p class="outline-note hint">'+icon('info')+'<span>'+t('Windows 11 x64 · 0.5.6 Dev · 5 次独立启动的中位数。空白配置，未启动内核，保留系统缓存。','Windows 11 x64 · 0.5.6 Dev · Median of five launches with a blank profile, warm system caches and no core. ')+
      '<a class="simple-link" href="'+esc(sourceUrl('startup','2026-12-22-startup.md'))+'">'+t('测试记录','Test log')+icon('external')+'</a></span></p></section>'
  }
  function render() {
    const android = system==='android', m = spec.meta
    const groups = samples(), count = groups[0].totals.length
    const max = Math.max(...groups.map(g=>g.median))*1.08
    const parts = android ? [t('界面','UI'),'VPN'] : [t('客户端','App'),t('内核','Core')]
    const choices = spec.metrics()
    const current = choices.find(([v])=>v===metric)[1]
    $('#context').textContent = [spec.name+(!m && system==='windows'?t(' 虚拟机',' VM'):''),spec.date,spec.build].join(' · ')
    root.innerHTML = '<div class="bench-controls"><div class="segments" role="group" aria-label="'+t('测试平台','Test platform')+'">'+
      Object.entries(systems).map(([id,name])=>'<button data-os="'+id+'" aria-pressed="'+(id===system)+'">'+name+'</button>').join('')+'</div>'+
      '<div class="hub-actions">'+(options.length>1?select('report-id',t('测试报告','Report'),options,reportId):'')+
      (choices.length>1?select('measure',t('测试指标或场景','Metric or scenario'),choices,metric):'')+
      '<a class="hub-button" href="#build-history">'+icon('package')+t('安装包体积','Package size')+'</a></div></div>'+
      '<div class="bench-pair"><section class="hub-panel usages"><h2>'+t('内存占用','Memory use')+'</h2><p class="minor">'+
      (android?'PSS':current)+' · '+t('每组 '+count+' 次的中位数','Median of '+count+' per state')+'</p>'+
      groups.map(g=>'<div class="sample-row"><div><span>'+esc(g.name)+'</span><b>'+number(g.median)+'<small>MiB</small></b></div>'+
        '<div class="split-bar">'+g.split.map((v,i)=>'<span class="s'+i+'" style="width:'+v/max*100+'%"></span>').join('')+'</div>'+
        '<div class="legend">'+legend(parts.map((p,i)=>p+' '+number(g.split[i])))+'</div></div>').join('')+
      '</section><section class="hub-panel sample-view"><div class="hub-heading"><h2>'+t('采样记录','Sample history')+'</h2>'+
      '<div class="legend">'+legend(groups.map(g=>g.name))+'</div></div><p class="minor">'+t('进程合计','All measured processes')+' · MiB</p>'+
      chart(groups)+'<p class="axis-caption">'+t('采样序号','Sample number')+' · '+
      (m?t('每 '+m.interval_s+' 秒一次',m.interval_s+' s intervals'):android?t('界面打开时每 6 秒，退出后每 5 秒','Every 6 s while open, 5 s after exit'):t('间隔 1 秒','1 s intervals'))+'</p></section></div>'+
      '<section class="hub-panel setup"><div class="hub-heading"><h2>'+t('测试环境','Test setup')+'</h2>'+reportLink()+'</div>'+
      '<dl class="environment">'+pair(t('设备','Device'),esc(spec.cpu))+pair(t('内核','Core'),'Concord '+esc(spec.core))+
      pair(t('配置','Profile'),m?esc(translated(m.profile)):android?current:t('12 个本地测试节点','12 loopback nodes'))+
      pair(t('网络','Network'),m?esc(translated(m.network)):android?(metric.startsWith('offline')?t('VPN 已断开','VPN off'):t('VPN 已连接','VPN on')):t('系统代理与 TUN 关闭','System proxy and TUN off'))+'</dl>'+
      '<p class="hint outline-note">'+icon('info')+(m?esc(spec.method()):android?t('Android 17 开发包，使用合成订阅。退出界面不等同于切到后台。','Android 17 Dev build, synthetic profiles. Exiting the UI differs from backgrounding it.'):
        t('仅测量一次空闲会话。实际使用时，流量、规则和界面操作都会影响占用。','One idle session. Traffic, rules and UI activity can change memory use.'))+'</p></section>'+
      '<section class="hub-panel" id="build-history"></section>'+(!m && system==='windows'?startup():'')
    connectChart(groups)
    sizes()
    if ($('#report-id')) $('#report-id').onchange = e=>{
      chooseReport(e.target.value)
      history.replaceState(null,'','#'+system)
      render()
      $('#report-id').focus({preventScroll:true})
    }
    if ($('#measure')) $('#measure').onchange = e=>{
      metric=e.target.value
      history.replaceState(null,'','#'+system+(metric===choices[0][0]?'':'-'+metric))
      render()
      $('#measure').focus({preventScroll:true})
    }
    if ($('#local-method')) $('#local-method').onclick = methodology
    if ($('#export-startup')) $('#export-startup').onclick = ()=>download(data.startup,'clashlite-startup.csv','text/csv')
    root.querySelectorAll('[data-os]').forEach(el=>el.onclick = ()=>{
      if (system===el.dataset.os) return
      chooseOS(el.dataset.os)
      history.replaceState(null,'','#'+system)
      render()
      root.querySelector('[data-os="'+system+'"]').focus({preventScroll:true})
    })
  }
  load(root,['benchmarks','experiments'],(values,experiments)=>{
    data=values
    releases=experiments
    builds=toolsUI.packageLabels(new Set(releases.sizes.flatMap(row=>Object.keys(row[2]))))
    chooseOS(location.hash.slice(1))
    onLang.push(render)
    $('#how').disabled = $('#raw').disabled = false
    $('#raw').onclick=raw
    $('#how').onclick=methodology
    render()
    if (location.hash==='#build-history') $('#build-history').scrollIntoView()
    window.addEventListener('hashchange',()=>{
      const key=location.hash.slice(1)
      if (Object.hasOwn(systems,key.split('-')[0])) { chooseOS(key);render() }
    })
  })
})()
