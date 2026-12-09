import { liveQuery } from 'dexie'
import { workspaceDatabase } from '../database'
import { acceptPull, acceptPush } from './replica'
import { pullRecords, pushRecord } from './repository'
import { evidenceEnabled } from '../database/evidence'

export type SyncState = { status: 'connecting' | 'syncing' | 'synced' | 'offline' | 'retrying'; pending: number; last: number; conflicts: number }
const initial: SyncState = { status: 'connecting', pending: 0, last: 0, conflicts: 0 }
const offline = () => !navigator.onLine

export function startSync(owner: string, scope: string, notify: (state: SyncState) => void) {
  const database = workspaceDatabase(scope)
  let state = { ...initial }
  let controller: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  let failures = 0
  let requested = false
  function update(patch: Partial<SyncState>) {
    if (!stopped) { state = { ...state, ...patch }; notify(state) }
  }
  function schedule(ms = 500) {
    if (stopped) return
    if (controller) { requested = true; return }
    clearTimeout(timer)
    // Recheck while offline too: a missed browser "online" event must not stop the queue forever.
    if (offline()) update({ status: 'offline' })
    timer = setTimeout(() => void run(), offline() ? 5_000 : ms)
  }
  async function run() {
    if (stopped || controller) return
    if (offline()) { update({ status: 'offline' }); schedule(); return }
    const active = new AbortController()
    controller = active
    const timeout = setTimeout(() => active.abort(), 20_000)
    update({ status: 'syncing' })
    try {
      const queued = await database.pending.limit(24).toArray()
      for (const sent of queued) {
        active.signal.throwIfAborted()
        const reply = await pushRecord(owner, sent, active.signal)
        active.signal.throwIfAborted()
        await acceptPush(database, sent, reply.record, reply.conflict)
        if (reply.conflict) update({ conflicts: state.conflicts + 1 })
      }
      const cursor = (await database.metadata.get('cursor'))?.value ?? 0
      const page = await pullRecords(owner, cursor, active.signal)
      active.signal.throwIfAborted()
      await acceptPull(database, page)
      const evidence = evidenceEnabled
        ? await (await import('./evidence-replica')).syncEvidence(database, owner, active.signal)
        : { pending: 0, more: false, conflicts: 0 }
      const last = Date.now()
      await database.metadata.put({ key: 'last', value: last })
      const pending = (await database.pending.count()) + evidence.pending
      failures = 0
      update({ status: pending || page.length === 100 || evidence.more ? 'syncing' : 'synced', pending, last, conflicts: state.conflicts + evidence.conflicts })
      requested ||= pending > 0 || page.length === 100 || evidence.more
    } catch {
      failures++
      update({ status: offline() ? 'offline' : 'retrying' })
    } finally {
      clearTimeout(timeout)
      controller = undefined
      const interval = failures ? Math.min(120_000, 2000 * 2 ** Math.min(failures - 1, 6)) : requested ? 500 : 15_000
      requested = false
      schedule(interval)
    }
  }
  const subscription = liveQuery(async () => (await database.pending.count()) + (evidenceEnabled ? await database.evidencePending.count() : 0)).subscribe({
    next: pending => {
      const changed = state.pending !== pending
      update({ pending })
      if (changed && pending > 0 && !failures) schedule()
    },
    error: () => update({ status: 'retrying' }),
  })
  const connected = () => { failures = 0; schedule(0) }
  const disconnected = () => { controller?.abort(); update({ status: 'offline' }) }
  window.addEventListener('online', connected)
  window.addEventListener('offline', disconnected)
  void database.metadata.get('last').then(value => update({ last: value?.value ?? 0 })).catch(() => {})
  schedule(0)
  return {
    retry: connected,
    stop() {
      stopped = true
      clearTimeout(timer)
      controller?.abort()
      subscription.unsubscribe()
      window.removeEventListener('online', connected)
      window.removeEventListener('offline', disconnected)
    },
  }
}
