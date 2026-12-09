import { afterAll, beforeAll, expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'
import { supplementalQuestions } from '../../src/data/questions/supplemental'
import { practiceSets } from '../../src/data/practice'

const owner = '00000000-0000-4000-8000-000000000051'
const student = '00000000-0000-4000-8000-000000000052'
let database: Awaited<ReturnType<typeof openIsolatedPostgres>>
beforeAll(async () => {
  database = await openIsolatedPostgres()
  await database.query('insert into auth.users values ($1),($2)', [owner,student])
  expect((await database.query('select * from kidquill_private.admin_roles')).rows).toHaveLength(0)
  await database.query('insert into kidquill_private.admin_roles(user_id) values($1)', [owner])
},30_000)
afterAll(async () => { await database?.close() })

function as<T>(user: string, sql: string, params: unknown[] = [], role = 'authenticated') {
  return database.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user])
    await tx.exec(role === 'anon' ? 'set local role anon' : 'set local role authenticated')
    return tx.query<T>(sql, params)
  })
}
const question = supplementalQuestions[0]
const session = {
  id:'adaptive-test', language:'c', topic:'adaptive', kind:'adaptive', mode:'mixed',
  questionIds:[question.id], questionVersions:[1], index:0, startedAt:1, updatedAt:2, status:'complete',
  attempts:[{ questionId:question.id, selected:['b'], correct:true, at:2, day:'2026-12-08' }],
}
const write = (kind:string,id:string,content:unknown,user=student) => as<{ result:{ revision:number; content:unknown } }>(
  user,'select public.kidquill_write_evidence($1,$2,$3,$4) as result',[user,kind,id,JSON.stringify(content)])

it('adds exact supplemental keys/sets and grades pinned adaptive versions without rewriting accepted attempts',async () => {
  const counts=await database.query('select (select count(*)::int from kidquill_private.question_versions) as keys,(select count(*)::int from kidquill_private.lesson_sets) as sets')
  expect(counts.rows).toEqual([{keys:340,sets:65}])
  for(const topic of ['structures','files']) {
    const subset=supplementalQuestions.filter(item=>item.topic===topic)
    const keys=await database.query('select id,option_ids,correct_ids from kidquill_private.question_versions where topic=$1 order by id',[topic])
    expect(keys.rows).toEqual([...subset].sort((a,b)=>a.id.localeCompare(b.id,'en')).map(q=>({id:q.id,option_ids:q.options.map(option=>option.id),correct_ids:q.correctOptionIds})))
    const sets=await database.query<{question_ids:string[]}>('select question_ids from kidquill_private.lesson_sets where topic=$1',[topic])
    expect(sets.rows.map(row=>row.question_ids)).toEqual(expect.arrayContaining(practiceSets(subset).map(set=>set.ids)))
    for (const set of practiceSets(subset)) {
      const id=`fixed-${set.ids[0]}`
      const payload={...session,id,topic,kind:'lesson',mode:undefined,questionVersions:undefined,status:'active',questionIds:set.ids,
        attempts:[{...session.attempts[0],questionId:set.ids[0]}]}
      expect((await write('session',id,payload)).rows[0].result.content).toMatchObject({ attempts:[{correct:false}] })
    }
  }
  const first=(await write('session',session.id,session)).rows[0].result
  expect(first.content).toMatchObject({attempts:[{correct:false}],questionVersions:[1]})
  const replay=(await write('session',session.id,{...session,attempts:[{...session.attempts[0],selected:['a']}]})).rows[0].result
  expect(replay).toEqual(first)
  await expect(write('session',session.id,{...session,questionVersions:[2]})).rejects.toThrow('Unknown question version')
  expect((await as(owner,'select * from public.kidquill_evidence')).rows).toEqual([])
  await expect(as(student,'select * from kidquill_private.question_versions')).rejects.toThrow(/permission denied/)
})

it('merges objective ties, attempt-bound hints and postponements and rejects fabricated evidence',async () => {
  const item={lessonId:'program-structure',objectiveId:'entry',at:100,checked:true}
  const first=(await write('objective','program-structure/entry',item)).rows[0].result
  expect((await write('objective','program-structure/entry',item)).rows[0].result).toEqual(first)
  await write('objective','program-structure/entry',{...item,checked:false})
  expect((await write('objective','program-structure/entry',item)).rows[0].result.content).toMatchObject({checked:false})
  await expect(write('objective','program-structure/fake',{...item,objectiveId:'fake'})).rejects.toThrow('Unknown lesson or objective')
  const attemptKey=`${session.id}/${question.id}/2`
  const hint={sessionId:session.id,questionId:question.id,at:2,selected:['b'],used:true,version:1}
  await expect(write('hint',attemptKey,{...hint,selected:['a']})).rejects.toThrow('Hint does not match')
  await write('hint',attemptKey,hint)
  expect((await write('hint',attemptKey,{...hint,used:false})).rows[0].result.content).toMatchObject({used:true,version:1})
  const note={sessionId:session.id,questionId:question.id,at:2,until:172800000}
  await write('postpone',attemptKey,note)
  expect((await write('postpone',attemptKey,{...note,until:86400000})).rows[0].result.content).toMatchObject({until:172800000})
  await expect(as(owner,'select public.kidquill_write_evidence($1,$2,$3,$4)',[student,'visit','program-structure','{}'])).rejects.toThrow('Account changed')
})

it('authorizes only an explicitly provisioned admin; preserves versions, audits changes and deletes student evidence',async () => {
  const doc={id:'c-structures-definition',kind:'question',title:'Review snapshot',provenance:{source:'manual'},data:{
    objective:'members',references:[],misconceptions:{},
    question:{id:'c-structures-definition',language:'c',topic:'structures',type:'output',level:11,difficulty:'beginner',
      version:1, question:'What is printed?', code:'struct Value { int n; }; struct Value v = {3}; printf("%d", v.n);',
      options:[{id:'a',text:'3'},{id:'b',text:'1'}], correctOptionIds:['a'],
      explanation:'The initializer stores 3 in n, and printf prints that member.',tags:[]},
  }}
  const rpc=(action:string, version=0, sequence=0,user=owner,document=doc,boundOwner=user)=>as<{ result:{version:number;sequence:number;state:string} }>(user,
    'select public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8) as result',
    [boundOwner,action,doc.kind,doc.id,version,sequence,JSON.stringify(document),'Controlled editorial review in fixture.'])
  expect((await as(student,'select * from public.kidquill_studio_versions')).rows).toEqual([])
  await expect(rpc('create',0,0,student)).rejects.toThrow('Studio permission required')
  await expect(rpc('create',0,0,owner,doc,student)).rejects.toThrow('Studio permission required')
  expect((await rpc('create')).rows[0].result).toMatchObject({version:2,sequence:1,state:'draft'})
  expect((await rpc('create')).rows[0].result.version).toBe(2)
  await expect(rpc('publish',2,1)).rejects.toThrow('Invalid content transition')
  await rpc('validate',2,1)
  await expect(rpc('review',2,2)).rejects.toThrow('Controlled GCC C17 evidence')
  await rpc('edit',2,2,owner,{...doc,data:{...doc.data,verification:{method:'gcc-c17',evidence:'Test-only artifact'}}} as typeof doc)
  await rpc('validate',2,3)
  await rpc('review',2,4)
  expect((await rpc('publish',2,5)).rows[0].result.state).toBe('published')
  await rpc('archive',2,6)
  expect((await rpc('restore',2,7)).rows[0].result).toMatchObject({state:'published',version:3})
  await expect(rpc('edit',3,1)).rejects.toThrow('Invalid content transition')
  expect((await as(student,'select * from public.kidquill_studio_versions')).rows).toHaveLength(0)
  await expect(as(student,'insert into kidquill_private.admin_roles(user_id) values($1)',[student])).rejects.toThrow(/permission denied/)
  const reportId='00000000-0000-4000-8000-000000000053'
  const submit=()=>as(student,'select public.kidquill_report_question($1,$2,1,$3,$4)',[reportId,question.id,'answer','Check this answer'])
  await submit(); await submit()
  for (const ending of ['054','055','056','057']) await as(student,
    "select public.kidquill_report_question($1,$2,1,'other','Fixture report')",
    [`00000000-0000-4000-8000-000000000${ending}`,question.id])
  await expect(as(student,"select public.kidquill_report_question($1,$2,1,'other','Over quota')",
    ['00000000-0000-4000-8000-000000000058',question.id])).rejects.toThrow('Report limit reached')
  expect((await as(student,'select id from public.kidquill_question_reports')).rows).toHaveLength(0)
  await expect(as(owner,'select reporter_id from public.kidquill_question_reports')).rejects.toThrow(/permission denied/)
  await as(owner,'select public.kidquill_resolve_report($1,$2)',[owner,reportId])
  expect((await as(owner,"select operation from public.kidquill_studio_audit where operation='resolve'")).rows).toHaveLength(1)
  await database.query('delete from auth.users where id=$1',[student])
  expect((await database.query('select * from public.kidquill_evidence')).rows).toHaveLength(0)
  expect((await database.query('select * from public.kidquill_question_reports')).rows).toHaveLength(0)
  await database.query('delete from auth.users where id=$1',[owner])
  expect((await database.query('select * from kidquill_private.admin_roles')).rows).toHaveLength(0)
  expect((await database.query('select author_id,reviewer_id from public.kidquill_studio_versions')).rows).toEqual([
    {author_id:null,reviewer_id:null},{author_id:null,reviewer_id:null},
  ])
})

it('rechecks revoked Studio roles and cannot recreate deleted-user rows with a retained claim', async () => {
  const disposable = '00000000-0000-4000-8000-000000000066'
  await database.query('insert into auth.users(id) values ($1)', [disposable])
  await database.query('insert into kidquill_private.admin_roles(user_id) values ($1)', [disposable])
  const role = () => as(disposable, 'select public.kidquill_is_admin() as allowed')
  const act = () => as(disposable, `select public.kidquill_studio_change($1,'create','settings','phase5-revocation',0,0,
    '{"id":"phase5-revocation","kind":"settings","title":"Fixture","data":{}}','')`, [disposable])
  expect((await role()).rows).toEqual([{ allowed: true }])

  await database.query('delete from kidquill_private.admin_roles where user_id=$1', [disposable])
  expect((await role()).rows).toEqual([{ allowed: false }])
  await expect(act()).rejects.toThrow('Studio permission required')
  await write('visit', 'program-structure', { lessonId: 'program-structure', at: 10 }, disposable)

  await database.query('delete from auth.users where id=$1', [disposable])
  expect((await as(disposable, 'select revision from public.kidquill_evidence')).rows).toEqual([])
  await expect(write('visit', 'program-structure', { lessonId: 'program-structure', at: 11 }, disposable))
    .rejects.toThrow(/foreign key/)
})
