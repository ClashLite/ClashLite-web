// Run with node --test scripts/test_routing.js. Uses the browser code without a DOM.
const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')
const [current, previous] = require('../data/rules.json')
const routing = runInNewContext(readFileSync(require.resolve('../js/routing.js'),'utf8')+'\nrouting')
const rows = routing.index(current)
const options = {mode:'mainland',group:'PROXY',full:false,dns:false,platform:''}

test('only full presets get MATCH and local network exceptions are always direct',()=>{
  for (const source of [current,previous]) {
    for (const mode of ['mainland','overseas']) {
      const state = {...options, mode}
      const db = routing.index(source)
      const snippet = routing.yaml(source,db,state)
      assert.match(snippet,/- IP-CIDR,10\.0\.0\.0\/8,DIRECT,no-resolve\n/)
      assert.doesNotMatch(snippet,/MATCH,|PROCESS-NAME,|^dns:/m)
      const full = routing.yaml(source,db,{...state,full:true})
      assert.equal(full,snippet+'- MATCH,'+(mode==='mainland'?'PROXY':'DIRECT')+'\n')
      assert.equal(full.trim().split('\n').length,1+source.count)
    }
  }
})

test('app rules for one platform follow domains but precede geographic defaults',()=>{
  for (const [platform,count] of [['windows',308],['macos',245],['linux',161]]) {
    const text=routing.yaml(current,rows,{...options,platform,dns:true})
    assert.equal(text.match(/PROCESS-NAME,/g).length,count)
    assert.ok(text.lastIndexOf('DOMAIN')<text.indexOf('PROCESS-NAME'))
    assert.ok(text.lastIndexOf('PROCESS-NAME')<text.indexOf('GEOSITE,cn'))
    assert.ok(text.endsWith(current.dns.mainland))
  }
})

test('validate group names and quote special characters in YAML',()=>{
  for (const group of ['', ' ', 'direct', 'REJECT', 'REJECT-DROP', 'PASS', 'a,b','a\nb',' abc','abc ']) {
    assert.throws(()=>routing.yaml(current,rows,{...options,group}),/Invalid group/)
  }
  const group='香港 #1: "测试"'
  const text=routing.yaml(current,rows,{...options,group,full:true})
  assert.equal(JSON.parse(text.trim().split('\n').at(-1).slice(2)),'MATCH,'+group)
})

test('domain suffixes respect boundaries, IPs match the correct subnet',()=>{
  const matches = (value,query)=>routing.matches(rows.find(r=>r.value===value),query)
  assert.ok(matches('github.com','api.github.com'))
  assert.ok(!matches('github.com','fakegithub.com'))
  assert.ok(matches('172.16.0.0/12','172.31.255.255'))
  assert.ok(!matches('172.16.0.0/12','172.32.0.0'))
  assert.ok(matches('fc00::/7','fd12::4'))
  assert.ok(!matches('fc00::/7','fc12::1::2'))
})

test('conflict reports honor preset, exclusions, and partial coverage',()=>{
  const lines = ['rules:', '- DOMAIN,api.github.com,DIRECT', 'IP-CIDR,10.0.0.0/8,DIRECT,no-resolve',
    'PROCESS-NAME,ChatGPT.exe,DIRECT','MATCH,DIRECT','RULE-SET,Remote,DIRECT'].join('\n')
  const result = routing.conflicts(lines,rows,options)
  assert.equal(result.skipped,1)
  assert.equal(result.examined,4)
  assert.equal(result.same,1)
  assert.equal(result.found.length,1)
  assert.equal(result.found[0][0],'DOMAIN,api.github.com')
  assert.equal(routing.conflicts(lines,rows,{...options,platform:'windows',full:true}).found.length,3)
  assert.equal(routing.conflicts(lines,rows,{...options,mode:'overseas',full:true}).found.length,0)
})
