// Test-only stand-in (never deploy). Local test stand-in for the two Supabase endpoints the app uses:
//   POST /auth/v1/signup          (anonymous sign-in)
//   POST /rest/v1/rpc/<function>  (PostgREST-style RPC, run as `authenticated`)
// Realtime is intentionally absent, so the app's polling fallback is exercised.
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import pg from 'pg'

const SECRET = 'local-test-secret'
// Synthetic provider for PKCE flow tests only. No real Google requests.
let mockGoogleUser = null
const oauthCodes = new Map()
function mockOAuthCallback(url, uid) {
  const redirect = new URL(url.searchParams.get('redirect_to'))
  if (!['localhost','127.0.0.1'].includes(redirect.hostname)) throw new Error('local callbacks only')
  const code = crypto.randomUUID()
  oauthCodes.set(code, { uid, challenge: url.searchParams.get('code_challenge') })
  redirect.searchParams.set('code', code)
  return redirect.toString()
}
function tokenForMockGoogle(id) {
  const exp = Math.floor(Date.now()/1000)+86400
  const user = { id, aud: 'authenticated', role: 'authenticated', is_anonymous: false, email: 'mock-google@example.test',
    app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: {}, created_at: new Date().toISOString() }
  return { access_token: sign({ sub:id, role:'authenticated', aud:'authenticated', exp, is_anonymous:false }),
    token_type:'bearer', expires_in:86400, expires_at:exp, refresh_token:crypto.randomUUID(), user }
}
const ALLOWED = new Set([
  'get_player_profile', 'get_my_profile_stats', 'get_room_player_profile', 'save_player_profile', 'host_profile_game', 'join_profile_room', 'create_room', 'join_room', 'get_room_snapshot', 'update_room_settings', 'change_room_game',
  'library_cover', 'host_configured_game', 'list_library', 'host_library_game', 'prepare_host_entrance', 'start_game', 'submit_answer', 'next_round', 'play_again', 'list_categories', 'review_answers', 'review_player_answer', 'set_answer_reaction', 'set_scoreboard', 'vote_final_difficulty', 'set_final_stake', 'remove_player', 'unblock_player', 'report_incident',
  'get_wallet', 'get_daily_limits', 'list_catalog', 'purchase_item', 'equip_item', 'get_stickers', 'replace_sticker', 'get_match_reward', 'get_support', 'send_support', 'ack_support_thanks', 'get_ads', 'begin_ad', 'get_ad_attempt', 'confirm_ad', 'cancel_ad',
  'can_use_test_bots', 'get_room_chat', 'send_chat_message', 'delete_chat_message', 'set_chat_muted', 'set_chat_enabled',
])
// Test-only email/password users (admin allowlisting happens in the database).
const USERS = { 'admin@qeshta.test': { id: 'aaaaaaaa-0000-4000-8000-000000000001', password: 'correct-horse' },
                'player@qeshta.test': { id: 'bbbbbbbb-0000-4000-8000-000000000002', password: 'correct-horse' } }
const pool = new pg.Pool({
  host: process.env.PGHOST ?? '/tmp/pg', port: Number(process.env.PGPORT ?? 54329),
  user: process.env.PGUSER ?? 'postgres', database: process.env.E2E_DB ?? 'qeshta_e2e',
})
const DELAY_FILE = process.env.E2E_DELAY_FILE ?? '/tmp/qeshta-delay-submit-ms'

pool.on('error', (e) => console.error('pool error (ignored):', e.message))
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
function sign(payload) {
  const head = b64({ alg: 'HS256', typ: 'JWT' })
  const body = b64(payload)
  const sig = crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url')
  return `${head}.${body}.${sig}`
}
function verify(token) {
  const [h, b, s] = (token ?? '').split('.')
  if (!s) return null
  const expected = crypto.createHmac('sha256', SECRET).update(`${h}.${b}`).digest('base64url')
  if (expected !== s) return null
  return JSON.parse(Buffer.from(b, 'base64url').toString())
}

function send(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
  })
  res.end(body === undefined ? '' : JSON.stringify(body))
}

const readBody = (req) =>
  new Promise((resolve) => {
    let d = ''
    req.on('data', (c) => (d += c))
    req.on('end', () => resolve(d ? JSON.parse(d) : {}))
  })

http
  .createServer(async (req, res) => {
    if (req.method === 'OPTIONS') return send(res, 204)
    const url = new URL(req.url, 'http://x')

    if (url.pathname === '/auth/v1/user/identities/authorize' && req.method === 'GET') {
      const claims = verify((req.headers.authorization ?? '').replace(/^Bearer /, ''))
      if (!claims) return send(res, 401, { msg: 'unauthenticated' })
      if (mockGoogleUser && mockGoogleUser !== claims.sub)
        return send(res, 422, { code:422, error_code:'identity_already_exists', msg:'Identity already exists' })
      return send(res, 200, { url: mockOAuthCallback(url, claims.sub) })
    }
    if (url.pathname === '/auth/v1/authorize' && req.method === 'GET') {
      const callback = mockOAuthCallback(url, mockGoogleUser ?? crypto.randomUUID())
      res.writeHead(302, { location: callback }); return res.end()
    }
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'pkce') {
      const body = await readBody(req)
      const entry = oauthCodes.get(body.auth_code)
      const challenge = crypto.createHash('sha256').update(body.code_verifier ?? '').digest('base64url')
      if (!entry || entry.challenge !== challenge) return send(res, 400, { msg: 'bad test code verifier' })
      oauthCodes.delete(body.auth_code)
      mockGoogleUser = entry.uid
      return send(res, 200, tokenForMockGoogle(entry.uid))
    }

    if (url.pathname === '/auth/v1/signup' && req.method === 'POST') {
      const id = crypto.randomUUID()
      const exp = Math.floor(Date.now() / 1000) + 86400
      const user = { id, aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }
      const access_token = sign({ sub: id, role: 'authenticated', aud: 'authenticated', exp, is_anonymous: true })
      return send(res, 200, { access_token, token_type: 'bearer', expires_in: 86400, expires_at: exp, refresh_token: crypto.randomUUID(), user })
    }

    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      const body = await readBody(req)
      const u = USERS[body.email]
      if (!u || u.password !== body.password) {
        return send(res, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
      }
      const exp = Math.floor(Date.now() / 1000) + 86400
      const user = { id: u.id, aud: 'authenticated', role: 'authenticated', email: body.email, is_anonymous: false, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }
      const access_token = sign({ sub: u.id, role: 'authenticated', aud: 'authenticated', exp, email: body.email, is_anonymous: false })
      return send(res, 200, { access_token, token_type: 'bearer', expires_in: 86400, expires_at: exp, refresh_token: crypto.randomUUID(), user })
    }
    if (url.pathname === '/auth/v1/logout') return send(res, 204)

    const m = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/)
    if (m && req.method === 'POST') {
      const fn = m[1]
      if (!ALLOWED.has(fn) && !fn.startsWith('admin_')) return send(res, 404, { message: 'not found' })
      // Test hook: simulate a slow uplink for answer submissions.
      if (fn === 'submit_answer' && fs.existsSync(DELAY_FILE)) {
        await new Promise((r) => setTimeout(r, Number(fs.readFileSync(DELAY_FILE, 'utf8'))))
      }
      const claims = verify((req.headers.authorization ?? '').replace(/^Bearer /, ''))
      const args = await readBody(req)
      const names = Object.keys(args)
      if (!names.every((n) => /^p_[a-z_]+$/.test(n))) return send(res, 400, { message: 'bad args' })
      const client = await pool.connect()
      try {
        await client.query('begin')
        await client.query(`set local role ${claims ? 'authenticated' : 'anon'}`)
        await client.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims ?? {})])
        const call = `select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`
        // Like PostgREST: arrays of objects are JSON; arrays of scalars are Postgres arrays.
        const values = names.map((n) => {
          const v = args[n]
          return Array.isArray(v) && v.some((x) => x !== null && typeof x === 'object') ? JSON.stringify(v) : v
        })
        const { rows } = await client.query(call, values)
        await client.query('commit')
        return send(res, 200, rows[0].r ?? null)
      } catch (e) {
        await client.query('rollback').catch(() => {})
        return send(res, 400, { code: e.code, message: e.message, details: null, hint: null })
      } finally {
        client.release()
      }
    }
    send(res, 404, { message: 'not found' })
  })
  .listen(54321, () => console.log('shim on :54321'))
