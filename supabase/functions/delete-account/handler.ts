interface IdentityService {
  identify(token: string): Promise<string | null>
  deleteUser(id: string): Promise<boolean>
}

export async function handleDeletion(request: Request, allowed: string[], identity: IdentityService) {
  const origin = request.headers.get('origin')
  if (!origin || !allowed.includes(origin)) return new Response(null, { status: 403 })
  const headers = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  }
  const respond = (body: object, status: number) => Response.json(body, { status, headers })
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return respond({ error: 'Method not allowed' }, 405)
  const token = request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
  if (!token) return respond({ error: 'Sign in required' }, 401)
  const reader = request.body?.getReader()
  if (!reader) return respond({ error: 'Confirmation required' }, 400)
  let text = ''
  let bytes = 0
  const decoder = new TextDecoder()
  while (true) {
    const part = await reader.read()
    if (part.done) break
    bytes += part.value.byteLength
    if (bytes > 512) { await reader.cancel(); return respond({ error: 'Request too large' }, 413) }
    text += decoder.decode(part.value, { stream: true })
  }
  let body: { owner_id?: unknown; confirmation?: unknown }
  try { body = JSON.parse(text + decoder.decode()) ?? {} }
  catch { return respond({ error: 'Invalid confirmation' }, 400) }
  if (body.confirmation !== 'DELETE' || typeof body.owner_id !== 'string') return respond({ error: 'Invalid confirmation' }, 400)
  try {
    const id = await identity.identify(token)
    if (!id) return respond({ error: 'Sign in required' }, 401)
    if (body.owner_id !== id) return respond({ error: 'Invalid confirmation' }, 403)
    if (!await identity.deleteUser(id)) return respond({ error: 'Account deletion could not be confirmed' }, 502)
    return respond({ deleted: true }, 200)
  } catch { return respond({ error: 'Account deletion unavailable' }, 503) }
}
