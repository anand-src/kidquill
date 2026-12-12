import type { BrowserContext, Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { createHash } from 'node:crypto'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'
import { adminPaths } from '../../src/features/admin/routes'

export const adminEmail = 'studio-fixture@example.test'
export const studentEmail = 'learner-fixture@example.test'
export const secondStudentEmail = 'second-learner@example.test'
export const newStudentEmail = 'new-learner@example.test'
export const studentUsername = 'learner_fixture'
export const secondStudentUsername = 'second_learner'
const base = `http://127.0.0.1:${process.env.KIDQUILL_STUDIO_TEST_PORT ?? '4182'}`
const project = 'http://127.0.0.1:54322'
const users: Record<string, string> = {
  [adminEmail]: '00000000-0000-4000-8000-000000000061',
  [studentEmail]: '00000000-0000-4000-8000-000000000062',
  [secondStudentEmail]: '00000000-0000-4000-8000-000000000063',
  [newStudentEmail]: '00000000-0000-4000-8000-000000000064',
}
const map = {
  kidquill_is_admin: [],
  kidquill_studio_change: ['owner_id','action','item_kind','item_id','item_version','expected_sequence','document','note'],
  kidquill_write_evidence: ['owner_id','record_kind','stable_id','proposed'],
  kidquill_write_learning: ['owner_id','record_kind','stable_id','proposed','base_revision','keep_existing'],
  kidquill_report_question: ['report_id','item_id','item_version','reason','message'],
  kidquill_resolve_report: ['owner_id','report_id'],
  kidquill_studio_import: ['owner_id','documents','note'],
  kidquill_import_new_questions: ['owner_id','documents','note'],
  kidquill_published_catalog: [],
  kidquill_start_published: ['run','quiz_id','quiz_version'],
  kidquill_grade_published: ['run','question_id','selected'],
  kidquill_start_learning_session: ['p_language','p_topic','p_kind','p_mode','p_question_ids','p_question_versions'],
  kidquill_my_profile: [],
  kidquill_question_inventory: [],
  kidquill_check_username: ['p_username'],
  kidquill_save_profile: ['p_username','p_display_name','p_avatar_key','p_leaderboard','p_public_profile','p_hide_display_name','p_hide_stats'],
  kidquill_gamification_summary: [],
  kidquill_session_rewards: ['p_session'],
  kidquill_leaderboard: ['p_period','p_language','p_limit','p_offset'],
}
const reads: Record<string,string> = {
  kidquill_studio_versions: 'select * from public.kidquill_studio_versions order by created_at desc limit 200 offset $1',
  kidquill_question_reports: 'select id,question_id,question_version,category,detail,created_at,resolved_at from public.kidquill_question_reports order by created_at desc limit 200 offset $1',
  kidquill_evidence: 'select * from public.kidquill_evidence where revision>$1 order by revision limit 100',
  kidquill_learning: 'select * from public.kidquill_learning where revision>$1 order by revision limit 100',
  kidquill_studio_audit: 'select * from public.kidquill_studio_audit order by at desc limit 200 offset $1',
}

export async function studioFixture() {
  const database = await openIsolatedPostgres()
  await database.query('insert into auth.users values ($1),($2),($3),($4)', Object.values(users))
  // Explicit fixture provisioning. No hosted Auth identity or admin role is assumed.
  await database.query('insert into kidquill_private.admin_roles(user_id) values($1)', [users[adminEmail]])
  // Completed learner profiles for the signed-in student fixtures. The real
  // onboarding gate redirects accounts without one, which is not what these
  // Studio/Publishing tests are exercising.
  await database.query(`insert into public.kidquill_profiles(user_id,username,display_name,leaderboard_enabled,public_profile_enabled)
    values ($1,$3,'Learner Fixture',true,true),($2,$4,'Second Learner',true,true)
    on conflict (user_id) do nothing`, [users[studentEmail], users[secondStudentEmail], studentUsername, secondStudentUsername])
  const principal = (email: string) => ({
    id: users[email], email, aud:'authenticated', role:'authenticated', created_at:'2026-12-08T00:00:00Z',
    app_metadata:{}, user_metadata:{ administrator: email === studentEmail },
  })
  function session(email: string) {
    const user = principal(email)
    const expires_at = Math.floor(Date.now() / 1000) + 3600
    const encode = (part: unknown) => Buffer.from(JSON.stringify(part)).toString('base64url')
    return { access_token:`${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:user.id,aud:user.aud,exp:expires_at})}.fixture`,
      token_type:'bearer', refresh_token:'fixture', expires_at, expires_in:3600, user }
  }
  let swapNextOAuthWorkspace = false
  const oauthFlows = new Map<string, { challenge: string; email: string }>()
  async function wire(context: BrowserContext) {
    await context.route(`${project}/**`, async route => {
      const request = route.request()
      const url = new URL(request.url())
      const body = request.postDataJSON() as Record<string, unknown> | null
      const headers = {
        'access-control-allow-origin': base, 'access-control-allow-methods':'GET,POST,OPTIONS',
        'access-control-allow-headers':request.headers()['access-control-request-headers'] ?? '*',
      }
      const send = (json:unknown,status=200) => route.fulfill({status,headers,json})
      if (request.method()==='OPTIONS') return route.fulfill({status:204,headers})
      if (url.pathname === '/auth/v1/authorize') {
        const target = new URL(url.searchParams.get('redirect_to') ?? '')
        const studio = target.searchParams.get('workspace') === 'studio'
        const code = `fixture-oauth-${oauthFlows.size}`
        oauthFlows.set(code, { challenge: url.searchParams.get('code_challenge') ?? '', email: studio ? adminEmail : studentEmail })
        if (swapNextOAuthWorkspace) {
          if (studio) target.searchParams.delete('workspace')
          else target.searchParams.set('workspace', 'studio')
          swapNextOAuthWorkspace = false
        }
        target.searchParams.set('code', code)
        // WebKit cannot fulfill a routed request with a redirect response.
        return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(target.href)})</script>` })
      }
      if (url.pathname==='/auth/v1/token') {
        if (url.searchParams.get('grant_type') === 'pkce') {
          const flow = oauthFlows.get(String(body?.auth_code))
          const challenge = createHash('sha256').update(String(body?.code_verifier)).digest('base64url')
          if (flow?.challenge !== challenge) return send({ code: 'bad_code_verifier' }, 400)
          return send(session(flow.email))
        }
        if (body?.password==='isolated-fixture-only' && typeof body.email==='string' && users[body.email]) return send(session(body.email))
        return send({ code: 'invalid_credentials', message: 'Invalid login credentials' }, 400)
      }
      if (url.pathname==='/auth/v1/otp' || url.pathname==='/auth/v1/recover') return send({})
      if (url.pathname==='/auth/v1/verify') {
        if (body?.type === 'recovery' && body.token_hash === 'studio-fixture-recovery') return send(session(adminEmail))
        if (body?.token === '112233' && typeof body.email === 'string' && users[body.email]) return send(session(body.email))
        return send({ code: 'otp_expired', message: 'Code is invalid or expired' }, 403)
      }
      if (url.pathname==='/auth/v1/logout') return route.fulfill({status:204,headers})
      const token=request.headers().authorization?.split('.')[1]
      const user=token ? (JSON.parse(Buffer.from(token,'base64url').toString()) as {sub?:string}).sub : undefined
      const email=Object.keys(users).find(email=>users[email]===user)
       if ((!user || !email) && !['/rest/v1/rpc/kidquill_published_catalog','/rest/v1/rpc/kidquill_leaderboard'].includes(url.pathname)) return send({message:'Sign in required'},401)
       if (url.pathname==='/auth/v1/user' && email) return send(principal(email))
      try {
        if (url.pathname==='/functions/v1/delete-account') {
           if (!user || body?.owner_id!==user || body.confirmation!=='DELETE') return send({deleted:false},403)
          await database.query('delete from auth.users where id=$1',[user])
          return send({deleted:true})
        }
        const name=url.pathname.split('/').at(-1)!
        const result=await database.transaction(async tx=>{
           await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user ?? ''])
           await tx.exec(user ? 'set local role authenticated' : 'set local role anon')
          if (url.pathname.includes('/rpc/') && Object.hasOwn(map,name)) {
             const params=map[name as keyof typeof map].map(key=>['document','documents','proposed'].includes(key) ? JSON.stringify(body?.[key]) : body?.[key])
            const reply=await tx.query<{reply:unknown}>(`select public.${name}(${params.map((_,i)=>`$${i+1}`).join(',')}) as reply`,params)
            return reply.rows[0].reply
          }
          if (Object.hasOwn(reads,name)) {
            const number=name==='kidquill_learning'||name==='kidquill_evidence'
              ? Number(url.searchParams.get('revision')?.slice(3)??0) : Number(url.searchParams.get('offset')??0)
            return (await tx.query(reads[name],[number])).rows
          }
          throw new Error('Unknown fixture route')
        })
        return send(result)
      } catch (error) {
        const problem=error as {message:string;code?:string}
        return send({message:problem.message,code:problem.code},problem.code==='42501'?403:400)
      }
    })
  }
  return { wire, database, swapNextOAuthWorkspace: () => { swapNextOAuthWorkspace = true }, close: () => database.close() }
}
export async function signIn(page: Page,email:string) {
  // The isolated fixture grants a session; Studio independently decides access.
  if (new URL(page.url()).pathname !== adminPaths.login) await page.goto(adminPaths.login)
  await page.getByLabel('Email',{exact:true}).fill(email)
  await page.getByLabel('Password',{exact:true}).fill('isolated-fixture-only')
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Overview',exact:true}).or(page.getByRole('heading',{name:'Not an administrator'})))
    .toBeVisible({timeout:20_000})
}

export async function signInStudent(page: Page, email: string) {
  await page.goto('/#/sign-in')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill('isolated-fixture-only')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}
