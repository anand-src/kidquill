import { beforeAll, expect, it } from 'vitest'
import { bundledCatalog } from '../../src/features/studio/engine/catalog'
import { parseImport, validateDocument, type Catalog, type Document } from '../../src/features/studio/engine/content'

let catalog: Catalog
beforeAll(async () => { catalog = await bundledCatalog() })
const imported = (documents: unknown[]) => JSON.stringify({ version:1,documents })

it('reads actual bundled counts and validates representative authored records without altering them', () => {
  expect(catalog.filter(item=>item.kind==='question')).toHaveLength(10440)
  expect(catalog.filter(item=>item.kind==='lesson')).toHaveLength(34)
  expect(catalog.filter(item=>item.kind==='set')).toHaveLength(1092)
  for(const key of ['program-structure','c-operators-equal','set-c-structures-definition']) {
    const original=catalog.find(item=>item.id===key)
    expect(validateDocument(original,catalog).errors).toEqual([])
  }
})
it('rejects unsafe links, invalid options, broken references, and oversized or malformed imports', () => {
  const lesson=catalog.find(item=>item.kind==='lesson') as Extract<Document,{kind:'lesson'}>
  const q=catalog.find(item=>item.kind==='question') as Extract<Document,{kind:'question'}>
  const bad={...lesson,data:{...lesson.data,references:[{label:'Run',url:'javascript:alert(1)'}]}}
  expect(parseImport(imported([bad]),catalog).items[0].errors.join()).toContain('HTTPS')
  expect(validateDocument({...lesson,data:{...lesson.data,relatedSets:['missing']}},catalog).errors).toContain('Invalid related set missing.')
  const options=[{id:'a',text:'One'},{id:'b',text:' One '},{id:'c',text:'Two'},{id:'d',text:'Three'}]
  expect(validateDocument({...q,data:{...q.data,question:{...q.data.question,options}}},catalog).errors).toContain('Answer options repeat after normalization.')
  expect(parseImport('['.repeat(512001),catalog).error).toMatch(/512 KB/)
  expect(parseImport('{',catalog).error).toBe('Invalid JSON.')
})
it('previews repeat-safe additions and updates, detects duplicates and guards prerequisite cycles', () => {
  const topic=catalog.find(item=>item.kind==='topic') as Extract<Document,{kind:'topic'}>
  const newTopic={...topic,id:'new-topic',data:{...topic.data,prerequisites:[topic.id]}}
  const result=parseImport(imported([topic,newTopic,newTopic]),catalog)
  expect(result.items.map(item=>[item.disposition,item.errors.length])).toEqual([['unchanged',0],['addition',0],['addition',1]])
  const cycle={...topic,data:{...topic.data,prerequisites:['new-topic']}}
  expect(validateDocument(cycle,[...catalog,newTopic]).errors).toContain('Prerequisite cycle via new-topic.')
})
