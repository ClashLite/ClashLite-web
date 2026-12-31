// Mirror ClashLite-Rules/scripts/build.py for the two validated snapshots.
// This module works on public lists only; it never loads a user's subscription.
const routing = (() => {
  const categories = {
    china:['office','other','social','media','media','shop','shop','ai','dev','games','other','other','other','media','ai','dev','ai','office','media'],
    international:['other','social','ai','dev','dev','office','media','shop','games','other','other','other','ai','ai','dev','dev','dev','dev','dev','dev','dev','dev','dev','dev','ai','office','media']
  }
  const apps = [
    ['ChatGPT','ai',/^(chatgpt|openai|oaistatic|oaiusercontent|codex)([. -]|$)/,'openai','GPT OpenAI'],
    ['Claude','ai',/^(claude|anthropic)/],['Gemini','ai',/^gemini/],['DeepSeek','ai',/^deepseek/],
    ['GitHub','dev',/^(github|ghcr)/,'github'],['Telegram','social',/^(telegram|t\.me)/,'telegram','电报'],
    ['WeChat','social',/^(weixin|wechat|wecom)/,null,'微信'],['QQ','social',/^qq(\.|nt|im)/],
    ['Discord','social',/^discord/],['Bilibili','media',/^bili/,null,'哔哩哔哩 B站'],
    ['YouTube','media',/^(youtube|youtu\.be|ytimg)/,'youtube','油管'],
    ['Douyin','media',/^(douyin|amemv|iesdouyin)/,null,'抖音'],['Spotify','media',/^spotify/],
    ['Steam','games',/^steam/],['Epic Games','games',/^epicgames/],['Netflix','media',/^netflix/],
    ['Taobao','shop',/^taobao/,null,'淘宝'],['Feishu','office',/^(feishu|larksuite|lark\.)/,null,'飞书'],
    ['WPS','office',/^(wps|kdocs)/],['Microsoft','office',/^(microsoft|office\.com)/,'microsoft','微软'],
    ['Google','other',/^google/,'google','谷歌'],['Apple','other',/^apple\./,'apple','苹果']
  ]
  function groupOK(name) {
    return !!name && name.trim()===name && !/^(DIRECT|REJECT|REJECT-DROP|PASS)$/i.test(name)
      && !/[,\p{C}\p{Zl}\p{Zp}]|[^\S ]/u.test(name)
  }
  function index(snapshot) {
    const rows = []
    function add(kind,value,area,category,platform='',flags=[]) {
      const key = value.toLowerCase()
      const app = area==='private' ? null : apps.find(a=>a[2].test(key))
      const [name,tag,,mark,aliases] = app || []
      rows.push({kind,value,area,category:tag || category,platform,flags,key,name,mark,
        search:[value,name,aliases].filter(Boolean).join(' ').toLowerCase()})
    }
    for (const area of ['private','china','international']) {
      snapshot[area].forEach(([,entries],i)=>{
        for (const entry of entries) {
          const [kind,value,...flags] = entry.split(',')
          add(kind,value,area,categories[area]?.[i] || 'lan','',flags)
        }
      })
    }
    for (const [platform,regions] of Object.entries(snapshot.apps)) {
      for (const [area,names] of Object.entries(regions)) {
        for (const name of names) add('PROCESS-NAME',name,area,'other',platform)
      }
    }
    add('GEOSITE','cn','china','other')
    add('GEOIP','CN','china','other')
    return rows
  }
  function target(area,options) {
    const direct = options.mode==='mainland' ? 'china' : 'international'
    return area==='private' || area===direct ? 'DIRECT' : options.group
  }
  const active = (row,options) => !row.platform || row.platform===options.platform
  const rule = (row,options) => [row.kind,row.value,target(row.area,options),...row.flags].join(',')
  function yaml(snapshot,rows,options) {
    if (!groupOK(options.group)) throw Error('Invalid group')
    const lines = rows.filter(r=>active(r,options)).map(r=>rule(r,options))
    if (options.full) lines.push('MATCH,'+target('international',options))
    const quote = !/^[\p{L}\p{N}._ -]+$/u.test(options.group)
    const output = lines.map(line=>'- '+(quote?JSON.stringify(line):line)).join('\n')
    return 'rules:\n'+output+'\n'+(options.dns?'\n'+snapshot.dns[options.mode]:'')
  }

  // IPv4 / IPv6 prefix matching is local. No DNS query is necessary.
  function ipBits(value) {
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) {
      const octets = value.split('.').map(Number)
      if (octets.every(n=>n<=255)) return octets.map(n=>n.toString(2).padStart(8,'0')).join('')
    }
    if (!value.includes(':') || !/^[\da-f:]+$/i.test(value)) return ''
    const halves = value.split('::')
    const left = halves[0] ? halves[0].split(':') : []
    const right = halves[1] ? halves[1].split(':') : []
    const missing = 8-left.length-right.length
    if (halves.length>2 || (halves.length===2?missing<1:missing!==0)) return ''
    const words = [...left,...Array(missing).fill('0'),...right]
    if (words.every(s=>/^[\da-f]{1,4}$/i.test(s))) return words.map(h=>parseInt(h,16).toString(2).padStart(16,'0')).join('')
    return ''
  }
  function matches(row,query) {
    if (row.search.includes(query)) return true
    if (row.kind==='DOMAIN-SUFFIX') return query.endsWith('.'+row.key)
    if (!row.kind.startsWith('IP-CIDR')) return false
    const [address,width] = row.value.split('/')
    const ip = ipBits(query), net = ipBits(address)
    return ip && ip.length===net.length && ip.startsWith(net.slice(0,+width))
  }

  // Compare supported literal lines with the exported list. Never interpret arbitrary YAML.
  function conflicts(text,rows,options) {
    const seen = new Map(), found = []
    const rules = rows.filter(row=>active(row,options))
    for (const r of rules) seen.set(r.kind+','+r.key,target(r.area,options))
    if (options.full) seen.set('MATCH',target('international',options))
    let skipped=0,examined=0,same=0
    for (let line of text.split(/\r?\n/)) {
      line = line.trim()
      if (!line || /^#|^rules:$/.test(line)) continue
      line = line.replace(/^-\s*/,'').replace(/\s+#.*$/,'').replace(/^(['"])(.*)\1$/,'$2')
      const [type,raw,group,...flags] = line.split(',').map(x=>x.trim())
      const kind = type.toUpperCase()
      const value = raw?.toLowerCase()
      const dest = kind==='MATCH'?raw:group
      if (!dest || !value || !/^(MATCH|DOMAIN|DOMAIN-SUFFIX|PROCESS-NAME|IP-CIDR6?|GEOSITE|GEOIP)$/.test(kind)
        || (kind==='MATCH' && group!==undefined) || (flags.length && flags.join(',')!=='no-resolve')) {
        skipped++
        continue
      }
      examined++
      const key = kind==='MATCH'?'MATCH':kind+','+value
      const matches = new Set()
      if (seen.has(key)) matches.add(seen.get(key))
      if (kind==='DOMAIN' || kind==='DOMAIN-SUFFIX') {
        for (const r of rules) {
          if ((r.kind==='DOMAIN-SUFFIX' && (r.key===value || value.endsWith('.'+r.key))) ||
            (kind==='DOMAIN-SUFFIX' && r.kind.startsWith('DOMAIN') && r.key.endsWith('.'+value))) {
            matches.add(target(r.area,options))
          }
        }
      }
      const identical=matches.delete(dest)
      if (matches.size) found.push([kind==='MATCH'?'MATCH':kind+','+raw,dest,[...matches].join(' / ')])
      else if (identical) same++
    }
    return {examined,skipped,found,same}
  }
  return {index,target,yaml,active,rule,groupOK,matches,conflicts}
})()
