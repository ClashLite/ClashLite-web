const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')
const read = name => readFileSync(require.resolve('../js/'+name+'.js'), 'utf8')
const data = name => JSON.parse(readFileSync(require.resolve('../data/'+name+'.json'), 'utf8'))

test('every published format has a usable package label and unknown targets stay hidden', () => {
  const js = read('explore')
  const labels = runInNewContext(js.slice(js.indexOf('function packageLabels('),js.indexOf('return {esc,icon')) + '\npackageLabels')
  const builds = new Set(data('experiments').sizes.flatMap(r=>Object.keys(r[2])))
  for (const key of ['linux-arm64.tar.gz','linux-x64.rpm','windows-arm64.zip','android-armeabi-v7a.apk','android-x86_64.apk']) builds.add(key)
  const result = labels([...builds,'unlisted','android-x64.tgz'])
  assert.equal(Object.keys(result).length,builds.size)
  assert.equal(result['linux-arm64.tar.gz'],'Linux · ARM64 TAR.GZ')
  assert.equal(result['android-armeabi-v7a.apk'],'Android · ARMv7 APK')
  assert.equal(result['macos-x64.dmg'],'macOS · Intel DMG')
})

test('a new measured series keeps its own device, units, profile and phases', () => {
  const js = read('benchmark')
  const spec = js.slice(js.indexOf('const systems ='),js.indexOf('// Draw the actual'))
  const original = data('benchmarks')
  const groups = ['start','end'].map(phase=>({phase,count:2,label:{zh:'测试',en:phase}}))
  const fixture = {
    revision:'a'.repeat(40),
    meta:{platform:'android',date:'2099-01-01',os:'Android test',build:'QA',version:'1.0.0',
      device:'fixture',core:'test',groups,method:{en:'independent',zh:'独立测试'}},
    csv:'phase,sample,ui_pss_kib,vpn_pss_kib,total_pss_kib\nstart,1,0,1024,1024\nstart,2,0,3072,3072\nend,1,1024,3072,4096\nend,2,1024,3072,4096\n'
  }
  const env = {repo:'https://example.invalid', t:(a,b)=>b, original, fixture}
  const result = runInNewContext(spec + `
    data = {...original, reports:{'2099-01-01':fixture}}
    builds = {'android-arm64-v8a.apk':'Android'}
    chooseOS('android')
    const fresh = [spec.cpu,spec.method(),metric,samples().map(g=>[g.name,g.median])]
    chooseReport('original','connected_grid')
    ;[fresh, spec.cpu, samples().map(g=>g.totals.length)]
  `, env)
  assert.deepEqual(JSON.parse(JSON.stringify(result)),[
    ['fixture','independent','pss',[['start',2],['end',4]]],
    'Xiaomi 24129PN74C',[5,5]
  ])
})

test('a partial desktop-only snapshot and CPUI never place Android in the desktop experiment', () => {
  const records=data('experiments')
  assert.ok(records.sizes.some(row=>Object.keys(row[2]).some(key=>key.startsWith('android-'))))
  assert.ok(Object.keys(records.cpui.files).every(k=>!k.startsWith('android-')))
})

test('the revision index covers exactly the light and dark previews in both languages', () => {
  const {createHash}=require('node:crypto')
  const index = data('previews')
  assert.equal(Object.keys(index).length,8)
  for (const [key,value] of Object.entries(index)) {
    assert.match(key,/^(home|android)-(zh|en)-(light|dark)\.webp$/)
    assert.equal(value,createHash('sha256').update(readFileSync(require.resolve('../assets/'+key))).digest('hex'))
  }
})
