import { expect, it, vi } from 'vitest'
import { handleDeletion } from '../../supabase/functions/delete-account/handler'

it('deletes only the verified caller after explicit confirmation', async () => {
  const origin = 'https://kidquill.example'
  const identity = { identify: vi.fn(async (token: string) => token === 'accepted' ? 'verified-user' : null), deleteUser: vi.fn(async () => true) }
  const request = (owner: string, confirmation = 'DELETE', token = 'accepted', from = origin) => new Request(`${origin}/delete-account`, {
    method: 'POST', headers: { Origin: from, Authorization: `Bearer ${token}` }, body: JSON.stringify({ owner_id: owner, confirmation }),
  })
  expect((await handleDeletion(request('verified-user', 'DELETE', 'expired'), [origin], identity)).status).toBe(401)
  expect((await handleDeletion(request('another-user'), [origin], identity)).status).toBe(403)
  expect((await handleDeletion(request('verified-user', 'yes'), [origin], identity)).status).toBe(400)
  expect((await handleDeletion(request('verified-user', 'DELETE', 'accepted', 'https://other.example'), [origin], identity)).status).toBe(403)
  expect(identity.deleteUser).not.toHaveBeenCalled()
  const accepted = await handleDeletion(request('verified-user'), [origin], identity)
  expect(accepted.status).toBe(200)
  expect(accepted.headers.get('Cache-Control')).toBe('no-store')
  expect(await accepted.json()).toEqual({ deleted: true })
  expect(identity.deleteUser).toHaveBeenCalledExactlyOnceWith('verified-user')
})
