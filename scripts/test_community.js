// Test the same transformation that is used by the roadmap refresh button.
const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')
const feed = runInNewContext(readFileSync(require.resolve('../js/community.js'),'utf8')+'\ncommunityFeed')
const saved = require('../data/community.json')
const link = 'https://github.com/ClashLite/Clash-Lite/issues/1'
const value = raw => ({name:{raw}})
const card = {content:{title:'Example',html_url:link},fields:[
  {name:'Status',value:value('开发中')},
  {name:'模块',value:value('性能')},
  {name:'平台',value:[value('Windows'),value('Linux')]}
]}

test('refresh ignores drafts, archived items, duplicates and external links',()=>{
  const rows = feed.projectItems([null,card,card,{...card,archived_at:'2026-12-10'},
    {content:{title:'draft'}},{content:{html_url:'https://example.org/'}},
    {content:{html_url:'https://github.com/ClashLite/../issues/1'}}])
  assert.equal(rows.length,1)
  assert.equal(rows[0].status,'开发中')
  assert.equal(rows[0].module,'性能')
  assert.deepEqual(Array.from(rows[0].platforms),['Windows','Linux'])
})

test('missing project fields fail a refresh, blank fields stay unassigned',()=>{
  assert.throws(()=>feed.projectItems([{...card,fields:[]}]),/fields changed/)
  const [blank] = feed.projectItems([{...card,fields:card.fields.map(({name})=>({name,value:null}))}])
  assert.equal(blank.status,'')
  assert.equal(blank.platforms.length,0)
})

test('the site preserves the published issue titles and keeps actionable stages first',()=>{
  assert.equal(feed.normalize(saved.items).length,saved.items.length)
  const rows = feed.normalize([{title:'A',url:link,status:'已发布'},
    {title:'B',url:link+'2',status:'开发中'},{title:'C',url:link+'3',status:'收集建议'}])
  assert.deepEqual(Array.from(rows,x=>x.title),['B','C','A'])
})

test('contributor totals come only from the selected repositories',()=>{
  const rows = [{id:7,login:'alice',repos:{'Clash-Lite':3,'scoop-bucket':4,'fork':100}},
    {id:3,login:'robot[bot]',repos:{'Clash-Lite':75}},{id:9,repos:{'Clash-Lite':23}}]
  const visible = feed.contributors(rows,'')
  assert.equal(visible.length,1)
  assert.equal(visible[0].commits,7)
  assert.equal(feed.contributors(rows,'scoop-bucket')[0].commits,4)
  assert.equal(feed.contributors(rows,'ClashLite-web').length,0)
})
