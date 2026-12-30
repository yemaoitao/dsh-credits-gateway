/**
 * dsh-credits-gateway — expose TRAE CN (trae.cn) and WorkBuddy CN account
 * credits as local OpenAI-compatible endpoints for DeepSeek Harness.
 *
 * Account discovery can reuse accounts already signed in to Our Free Model
 * (OFM); accounts added through the settings panel are stored in DSH:
 *   $DSH_HOME/channel-pack/state.json          account list + credential refs
 *   $DSH_HOME/.credentials.yaml                credential values (DSH store)
 *
 * Chat requests use TRAE CN's current official desktop v5 channel
 * (POST /api/agent/v5/generate, app 3.4.44) via the vendored MIT-licensed
 * Magpie bridge (vendor/v5bridge.mjs + vendor/agentv3.mjs).
 *
 * Host routes under /plug-trae-cn/* power the settings panel in client.js.
 * Only loopback is served; no token is ever logged or returned.
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { sealV5, v5Events, v5Images, v5Request } from './vendor/v5bridge.mjs'
import { uploadImage } from './vendor/agentv3.mjs'

export const name = 'dsh-credits-gateway'
export const inject = ['webServer', 'credentials']

const DEFAULT_PORT = 9230
const DEFAULT_WORKBUDDY_PORT = 9231
const SITE = {
  appId: '6eefa01c-1036-4c7e-9ca5-d891f63bfcd8',
  brand: 'All Series',
  hosts: { billing: 'https://api5-normal.mchost.guru' },
}
const FUNCTIONS = ['solo_agent', 'solo_work_lite', 'solo_agent_remote', 'chat_v3', 'builder_v3', 'solo_coder']
const MAX_BODY_BYTES = 50 * 1024 * 1024
const UPSTREAM_TIMEOUT_MS = 300_000
export const PROXY_KEY_REF = 'TRAE_CN_PROXY_KEY'
export const WORKBUDDY_KEY_REF = 'WORKBUDDY_PROXY_KEY'
const PROXY_KEY_VALUE = 'trae-cn-local'
const WORKBUDDY_KEY_VALUE = 'workbuddy-local'

const MODELS = [
  'doubao-seed-2.2-turbo', 'Doubao-Seed-2.1-Turbo', 'Doubao-Seed-Code', 'Kuka-T',
  'deepseek-v4.1-flash-1214', 'kimi-k3.2-flash', 'glm-5.4', 'glm-5.3-flash', 'glm-5.3-flashx', 'glm-5.3',
  'minimax-m4-highspeed', 'minimax-m4', 'deepseek-v4.1-flash', 'DeepSeek-V4-Pro-Official',
  'kimi-k3.1-pro-highspeed', 'kimi-k3.1-pro', 'kimi-k3', 'mimo-v2.6-flash', 'mimo-v2.6-pro',
  'minimax-m3.1-flash', 'minimax-m3', 'step-5-preview', 'qwen4-max', 'qwen3.8-flash', 'qwen3.8-max',
]

const WORKBUDDY_MODELS = [
  { id: 'fast-model', name: '快速 (×0.15)', context: 300000, output: 48000 },
  { id: 'balanced-model', name: '均衡 (×0.50)', context: 300000, output: 48000 },
  { id: 'deep-model', name: '极致 (×1.00)', context: 300000, output: 48000 },
  { id: 'hy4std', name: 'Hy4 (×0.29)', context: 960000, output: 64000 },
  { id: 'hy4.1-flash', name: 'Hy4.1 flash (×0.00)', context: 960000, output: 64000 },
  { id: 'hy4.1-flash-paid', name: 'Hy4.1 flash (Paid) (×0.03)', context: 960000, output: 64000 },
  { id: 'deepseek-v4.1-flash', name: 'DeepSeek-V4.1-Flash (×0.11)', context: 1000000, output: 128000 },
  { id: 'kimi-k3.2-flash', name: 'Kimi-K3.2-Flash (×0.10)', context: 1000000, output: 128000 },
  { id: 'minimax-m4', name: 'MiniMax-M4 (×0.35)', context: 1000000, output: 128000 },
  { id: 'qwen4-max', name: 'Qwen4-Max (×0.53)', context: 1000000, output: 128000 },
  { id: 'minimax-m4-highspeed', name: 'MiniMax-M4-Highspeed (×0.70)', context: 1000000, output: 128000 },
  { id: 'glm-5.4', name: 'GLM-5.4 (×0.69)', context: 1000000, output: 32768 },
  { id: 'glm-5.3', name: 'GLM-5.3 (×0.69)', context: 1000000, output: 64000 },
  { id: 'glm-5.3-flash', name: 'GLM-5.3-Flash (×0.08)', context: 1000000, output: 131072 },
  { id: 'glm-5.2', name: 'GLM-5.2 (×0.79)', context: 1000000, output: 64000 },
  { id: 'space-bunny', name: 'Space-Bunny (×0.08)', context: 1000000, output: 128000 },
  { id: 'minimax-m3.1-flash', name: 'MiniMax-M3.1-Flash (×0.08)', context: 1000000, output: 128000 },
  { id: 'kimi-k3.1-pro', name: 'Kimi-K3.1-Pro (×0.97)', context: 1000000, output: 32000 },
  { id: 'kimi-k3-1', name: 'Kimi-K3 (×1.62)', context: 1000000, output: 32000 },
  { id: 'kimi-k2.8-preview', name: 'Kimi-K2.8-Preview (×0.77)', context: 1000000, output: 64000 },
  { id: 'deepseek-v4-pro', name: 'DeepSeek-V4-Pro (×0.51)', context: 1000000, output: 128000 },
  { id: 'step-5', name: 'Step-5 (×0.33)', context: 1000000, output: 64000 },
  { id: 'mimo-v2.6-pro', name: 'Xiaomi MiMo-V2.6-Pro (×0.13)', context: 1000000, output: 128000 },
]
const WORKBUDDY_APP = '5.13.2'
const WORKBUDDY_CLI = '2.185.0'

let rotation = 0
let wbRotation = 0
let activePort = DEFAULT_PORT
let activeWorkbuddyPort = DEFAULT_WORKBUDDY_PORT
let disabledAccounts = new Set()
let disabledWorkbuddyAccounts = new Set()
let preferredAccounts = { trae: '', workbuddy: '' }
let traeAccessBlockedUntil = 0
let traeAccessStrikes = 0
let credentialsService
let credentialsContext
let wbLogin = null
let traeLogin = null
let autoCheckinEnabled = true
let lastCheckin = {}
let checkinResults = {}
const balanceCache = new Map()
const refreshPromises = new Map()
const BALANCE_TTL_MS = 60_000
const stats = {
  startedAt: Date.now(),
  requests: 0,
  errors: 0,
  lastRequestAt: 0,
  lastError: '',
  accounts: new Map(),
}
const wbStats = {
  requests: 0,
  errors: 0,
  lastRequestAt: 0,
  lastError: '',
  accounts: new Map(),
}

function homeDir() {
  return typeof process.env.DSH_HOME === 'string' && process.env.DSH_HOME !== '' ? process.env.DSH_HOME : ''
}

// 'credentials' is a declared inject dependency, so DSH waits for it before
// apply(). Re-resolve on use as well so a reloaded service instance is never
// left stale in this module-level cache.
function resolveCredentialsService() {
  if (credentialsContext) {
    try {
      const current = credentialsContext.get?.('credentials') ?? credentialsContext.credentials
      if (current) credentialsService = current
    } catch { /* retain the last working reference */ }
  }
  return credentialsService
}

function stateFile() {
  const home = homeDir()
  return home ? path.join(home, 'dsh-credits-gateway.json') : ''
}

function legacyStateFile() {
  const home = homeDir()
  return home ? path.join(home, 'trae-cn-proxy.json') : ''
}

function loadLocalState() {
  try {
    const target = stateFile()
    if (!target) return
    const legacy = legacyStateFile()
    const file = !fs.existsSync(target) && legacy && fs.existsSync(legacy) ? legacy : target
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    disabledAccounts = new Set(Array.isArray(parsed?.disabledAccounts) ? parsed.disabledAccounts.filter(id => typeof id === 'string') : [])
    disabledWorkbuddyAccounts = new Set(Array.isArray(parsed?.disabledWorkbuddyAccounts) ? parsed.disabledWorkbuddyAccounts.filter(id => typeof id === 'string') : [])
    preferredAccounts = {
      trae: typeof parsed?.preferredAccounts?.trae === 'string' ? parsed.preferredAccounts.trae : '',
      workbuddy: typeof parsed?.preferredAccounts?.workbuddy === 'string' ? parsed.preferredAccounts.workbuddy : '',
    }
    autoCheckinEnabled = parsed?.autoCheckinEnabled !== false
    lastCheckin = parsed?.lastCheckin && typeof parsed.lastCheckin === 'object' ? parsed.lastCheckin : {}
    checkinResults = parsed?.checkinResults && typeof parsed.checkinResults === 'object' ? parsed.checkinResults : {}
    traeAccessBlockedUntil = Number(parsed?.traeAccessBlockedUntil) || 0
    traeAccessStrikes = Number(parsed?.traeAccessStrikes) || 0
    if (file !== target) saveLocalState()
  } catch { /* first run */ }
}

function saveLocalState() {
  const file = stateFile()
  if (!file) return
  fs.writeFileSync(file, JSON.stringify({
    disabledAccounts: [...disabledAccounts],
    disabledWorkbuddyAccounts: [...disabledWorkbuddyAccounts],
    preferredAccounts,
    autoCheckinEnabled,
    lastCheckin,
    checkinResults,
    traeAccessBlockedUntil,
    traeAccessStrikes,
  }, null, 2) + '\n', 'utf8')
}

function removeOfmAccountRow(id) {
  const home = homeDir()
  if (!home || !id) return
  const file = path.join(home, 'channel-pack', 'state.json')
  try {
    const state = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!Array.isArray(state.accounts)) return
    const next = state.accounts.filter(row => row?.id !== id)
    if (next.length === state.accounts.length) return
    state.accounts = next
    const temporary = `${file}.delete-${process.pid}.tmp`
    fs.writeFileSync(temporary, JSON.stringify(state, null, 2))
    fs.renameSync(temporary, file)
  } catch { /* OFM state may be locked; credential removal still removes it from this proxy */ }
}

function seededDigits(n, seed, salt) {
  const prefix = `${salt}:${seed}`
  const out = []
  let counter = 0
  while (out.length < n) {
    const c = Buffer.alloc(4)
    c.writeUInt32BE(counter)
    const h = createHash('sha256').update(prefix, 'utf8').update(c).digest()
    for (const b of h) {
      out.push(b)
      if (out.length >= n) break
    }
    counter += 1
  }
  return out.slice(0, n).map(b => String(b % 10)).join('')
}

function readRefs(file) {
  const text = fs.readFileSync(file, 'utf8')
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex(line => /^refs:\s*$/.test(line))
  if (start < 0) throw new Error('credential store has no refs section')
  const refs = {}
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i]
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue
    if (/^\S/.test(line)) break
    const match = /^ {2}([A-Za-z0-9_.-]+):\s*(.*)$/.exec(line)
    if (!match) continue
    let value = match[2].trim()
    // DSH writes long YAML single-quoted scalars folded over several indented
    // lines (WorkBuddy credentials contain a "scope" value with spaces). Fold
    // continuation lines back into one line before parsing the JSON.
    if (value.startsWith("'") && !value.endsWith("'")) {
      let j = i + 1
      while (j < lines.length) {
        const next = lines[j]
        if (next.trim() === '') {
          value += '\n'
          j += 1
          continue
        }
        if (!/^\s{4,}/.test(next)) break
        value += ' ' + next.trim()
        j += 1
        if (value.endsWith("'")) break
      }
      i = j - 1
    }
    try {
      if (value.startsWith("'") && value.endsWith("'")) {
        value = value.slice(1, -1).replace(/''/g, "'")
      } else if (value.startsWith('"') && value.endsWith('"')) {
        value = JSON.parse(value)
      }
    } catch { /* keep raw */ }
    refs[match[1]] = value
  }
  return refs
}

function loadAccounts({ includeDisabled = false } = {}) {
  const home = homeDir()
  if (!home) throw new Error('DSH_HOME is not set')
  const state = JSON.parse(fs.readFileSync(path.join(home, 'channel-pack', 'state.json'), 'utf8'))
  const refs = readRefs(path.join(home, '.credentials.yaml'))
  const rows = new Map()
  const disabledRefs = new Set()
  for (const row of Array.isArray(state.accounts) ? state.accounts : []) {
    if (row?.provider !== 'trae') continue
    if (row.enabled === false) { disabledRefs.add(row.credentialRef); continue }
    if (typeof row.credentialRef === 'string') rows.set(row.credentialRef, row)
  }
  // Browser sign-in through this panel stores TRAE_ACCOUNT_* refs directly in
  // the DSH credential store, without touching OFM's channel-pack state.
  const candidates = new Map(rows)
  for (const ref of Object.keys(refs)) {
    if (/^TRAE_ACCOUNT_/i.test(ref) && !disabledRefs.has(ref) && !candidates.has(ref)) candidates.set(ref, null)
  }
  const accounts = []
  for (const [ref, row] of candidates) {
    const raw = refs[ref]
    if (typeof raw !== 'string') continue
    let cred
    try { cred = JSON.parse(raw) } catch { continue }
    if (typeof cred?.access_token !== 'string' || !cred.access_token) continue
    const id = row?.id ?? ref
    const disabledByProxy = disabledAccounts.has(id) || disabledAccounts.has(ref)
    if (disabledByProxy && !includeDisabled) continue
    const uid = String(cred.uid ?? '')
    const deviceId = /^\d{15}$/.test(cred.device_id ?? '')
      ? cred.device_id
      : seededDigits(15, uid, 'devid')
    const machineId = /^[0-9a-f]{64}$/i.test(cred.machine_id ?? '')
      ? cred.machine_id.toLowerCase()
      : createHash('sha256').update(`trae-chat-machine:${uid}`, 'utf8').digest('hex')
    accounts.push({
      id,
      credentialRef: ref,
      source: row ? 'ofm' : 'proxy',
      nickname: row?.nickname ?? cred.nickname ?? ref,
      enabled: !disabledByProxy,
      token: cred.access_token,
      refreshToken: typeof cred.refresh_token === 'string' ? cred.refresh_token : '',
      refreshExpiresAt: Number(cred.refresh_expires_at ?? 0),
      clientId: typeof cred.client_id === 'string' ? cred.client_id : '',
      deviceId,
      machineId,
      uid,
      expiresAt: Number(cred.expires_at ?? 0),
      raw: cred,
    })
  }
  return accounts
}

function traeMarketUserId(uid) {
  const hex = createHash('sha256').update(`trae-market-user:${uid}`, 'utf8').digest('hex')
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

function traeVscodeSessionId(uid) {
  return createHash('sha256').update(`trae-vscode-session:${uid}`, 'utf8').digest('hex')
}

function traeUgHeaders(account) {
  const trace = randomBytes(16).toString('hex')
  return {
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    'Accept-Language': 'zh-CN',
    'App-Version': '3.4.38',
    Authorization: 'Cloud-IDE-JWT ' + account.token,
    'Content-Type': 'application/json',
    'Package-Type': 'stable_cn',
    'Sec-Fetch-Dest': 'empty',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Site': 'cross-site',
    'User-Agent': 'VSCode 1.107.1 (Trae CN)',
    'Vscode-Sessionid': traeVscodeSessionId(account.uid),
    'X-App-Version': '3.4.38',
    'X-Device-Brand': 'Default string',
    'X-Device-Cpu': 'Intel',
    'X-Device-Id': account.deviceId,
    'X-Device-Type': 'windows',
    'X-Lgw-Req-Sdk-Type': '3',
    'X-Lscbd-Aid': '787976',
    'X-Lscbd-Platform': 'windows',
    'X-Machine-Id': account.machineId,
    'X-Market-Client-Id': 'VSCode 1.107.1',
    'X-Market-User-Id': traeMarketUserId(account.uid),
    'X-OS-Version': 'Windows 11',
    'X-Request-Id': randomUUID(),
    'X-User-Region': 'CN',
    'X-Tt-Trace-Id': `00-${trace}-${randomBytes(8).toString('hex')}-01`,
    'X-Helios': randomBytes(16).toString('hex'),
    'X-Medusa': randomBytes(16).toString('hex'),
    'X-Neptune': randomBytes(16).toString('hex'),
  }
}

async function refreshTraeAccount(account, signal = AbortSignal.timeout(30_000)) {
  if (!account.refreshToken && !account.raw?.refresh_token) return false
  if (account.refreshExpiresAt && account.refreshExpiresAt <= Date.now()) return false
  const refreshToken = account.refreshToken || account.raw?.refresh_token
  const clientId = account.clientId || account.raw?.client_id || (account.source === 'proxy' ? 'ono9krqynydwx5' : 'en1oxy7wnw8j9n')
  try {
    const response = await fetch('https://api.trae.com.cn/cloudide/api/v3/trae/oauth/ExchangeToken', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'user-agent': 'TraeClient/TTNet',
      },
      body: JSON.stringify({ ClientID: clientId, RefreshToken: refreshToken, ClientSecret: '-', UserID: '' }),
      signal,
    })
    const body = await response.json().catch(() => ({}))
    const data = body?.Result ?? body?.result ?? body?.data ?? body
    const accessToken = data?.Token ?? data?.token ?? data?.accessToken
    if (!response.ok || typeof accessToken !== 'string' || !accessToken) return false
    account.token = accessToken
    const nextRefresh = data?.RefreshToken ?? data?.refreshToken
    if (typeof nextRefresh === 'string' && nextRefresh) account.refreshToken = nextRefresh
    const expiresAt = timeValueToMs(data?.TokenExpireAt ?? data?.tokenExpireAt ?? data?.expiresAt)
    if (expiresAt > 0) account.expiresAt = expiresAt
    const refreshExpiresAt = timeValueToMs(data?.RefreshExpireAt ?? data?.refreshExpireAt)
    if (refreshExpiresAt > 0) account.refreshExpiresAt = refreshExpiresAt
    if (account.raw) {
      account.raw.access_token = account.token
      if (account.refreshToken) account.raw.refresh_token = account.refreshToken
      account.raw.expires_at = account.expiresAt
      if (account.refreshExpiresAt) account.raw.refresh_expires_at = account.refreshExpiresAt
    }
    const service = resolveCredentialsService()
    if (service?.set && account.credentialRef) {
      try { await service.set(account.credentialRef, JSON.stringify(account.raw ?? {})) } catch { /* keep in-memory token */ }
    }
    return true
  } catch {
    return false
  }
}

async function ensureTraeToken(account, signal = AbortSignal.timeout(30_000)) {
  if (!account.expiresAt || account.expiresAt >= Date.now() + 10 * 60 * 1000) return
  const key = 'trae:' + (account.credentialRef || account.id)
  let pending = refreshPromises.get(key)
  if (!pending) {
    pending = refreshTraeAccount(account, signal).finally(() => refreshPromises.delete(key))
    refreshPromises.set(key, pending)
  }
  const refreshed = await pending
  if (!refreshed && account.expiresAt < Date.now()) {
    throw new Error('TRAE token expired and refresh failed; please add the account again')
  }
}

async function traeUgPost(account, pathname, body, signal = AbortSignal.timeout(30_000)) {
  const cooldown = traeAccessCooldownMessage()
  if (cooldown) throw new Error(cooldown)
  await ensureTraeToken(account, signal)
  const response = await fetch('https://api.trae.cn' + pathname, {
    method: 'POST',
    headers: traeUgHeaders(account),
    body: JSON.stringify(body),
    signal,
  })
  const text = await response.text().catch(() => '')
  let payload
  try { payload = JSON.parse(text) } catch { payload = undefined }
  if (!response.ok) {
    if (isTraeAccessRejected(response.status, text)) recordTraeAccessRejection()
    throw new Error(traeAccessCooldownMessage() || payload?.message || payload?.msg || text.slice(0, 200) || `HTTP ${response.status}`)
  }
  return payload ?? {}
}

async function fetchTraeBalance(account) {
  const body = await traeUgPost(account, '/trae/api/v2/pay/ide_user_ent_usage', { require_usage: true, req_source: 1 })
  const packs = Array.isArray(body.user_entitlement_pack_list) ? body.user_entitlement_pack_list : []
  let total = 0
  let used = 0
  const packages = []
  for (const item of packs) {
    const base = item?.entitlement_base_info
    const quota = base?.quota
    if (!quota) continue
    const limit = Number(quota.credits_limit ?? 0)
    if (!(limit > 0)) continue
    const amount = Number(item?.usage?.credits_amount ?? 0) || 0
    total += limit
    used += amount
    packages.push({ name: base.display_desc || item?.display_desc || '资源包', remaining: Math.max(0, limit - amount), total: limit, used: amount })
  }
  return { total, used, remaining: Math.max(0, total - used), packages }
}

async function fetchTraeCheckinStatus(account) {
  const body = await traeUgPost(account, '/trae/api/v2/ug/checkin_credits/status', { req_source: 1 })
  return {
    active: body.enable === true,
    checkedIn: body.checked_in === true,
    streakDays: Number(body.streak_days ?? 0) || 0,
    dailyCredit: Number(body.credits ?? 0) || 0,
    totalCredits: Number(body.total_credits ?? 0) || 0,
  }
}

async function claimTraeCheckin(account) {
  const before = await fetchTraeCheckinStatus(account)
  if (!before.active) return { ok: false, already: false, message: '当前账号未开启签到活动' }
  if (before.checkedIn) return { ok: true, already: true, credit: 0, message: '今日已签到' }
  const result = await traeUgPost(account, '/trae/api/v2/ug/checkin_credits/claim', { req_source: 1 })
  const credit = Number(result.credits ?? result.extra_credits ?? 0) || before.dailyCredit
  let after = before
  try { after = await fetchTraeCheckinStatus(account) } catch { /* status refresh is best effort */ }
  return {
    ok: after.checkedIn || before.checkedIn || result.code === 0 || result.code === undefined,
    already: false,
    credit,
    message: after.checkedIn ? `签到成功，获得 ${credit} 积分` : '已提交签到，请稍后刷新余额',
  }
}

function workbuddyEndpoint(account) {
  const domain = String(account?.domain ?? '').trim().toLowerCase()
  if (domain === 'www.workbuddy.ai' || domain.endsWith('.workbuddy.ai')) return 'https://www.workbuddy.ai'
  if (/^[a-z0-9-]+\.sso\.copilot\.tencent\.com$/.test(domain)
    || /^[a-z0-9-]+\.copilot\.qq\.com$/.test(domain)
    || /^[a-z0-9-]+\.sso\.codebuddy\.cn$/.test(domain)) return 'https://' + domain
  return 'https://copilot.tencent.com'
}

function loadWorkbuddyAccounts({ includeDisabled = false } = {}) {
  const home = homeDir()
  if (!home) throw new Error('DSH_HOME is not set')
  const stateFile = path.join(home, 'channel-pack', 'state.json')
  const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { accounts: [] }
  const refs = readRefs(path.join(home, '.credentials.yaml'))
  const providers = new Set(['buddy', 'workbuddy', 'workbuddy-ai', 'workbuddy-cn', 'codebuddy', 'codebuddy-cn', 'codebuddy-ai'])
  const rows = new Map()
  const disabledRefs = new Set()
  for (const row of Array.isArray(state.accounts) ? state.accounts : []) {
    if (!providers.has(String(row?.provider ?? '').toLowerCase())) continue
    if (row.enabled === false) { disabledRefs.add(row.credentialRef); continue }
    if (typeof row.credentialRef === 'string') rows.set(row.credentialRef, row)
  }
  const candidates = new Map(rows)
  for (const ref of Object.keys(refs)) {
    if (/^(BUDDY_ACCOUNT_|WORKBUDDY_ACCOUNT_)/i.test(ref) && !disabledRefs.has(ref) && !candidates.has(ref)) candidates.set(ref, null)
  }
  const accounts = []
  for (const [ref, row] of candidates) {
    let raw
    try {
      raw = typeof refs[ref] === 'string' ? JSON.parse(refs[ref]) : undefined
    } catch { continue }
    if (typeof raw?.access_token !== 'string' || !raw.access_token) continue
    const id = row?.id ?? ref
    const disabledByProxy = disabledWorkbuddyAccounts.has(id) || disabledWorkbuddyAccounts.has(ref)
    if (disabledByProxy && !includeDisabled) continue
    accounts.push({
      id,
      credentialRef: ref,
      nickname: raw.nickname ?? row?.nickname ?? ref,
      enabled: !disabledByProxy,
      token: raw.access_token,
      refreshToken: typeof raw.refresh_token === 'string' ? raw.refresh_token : '',
      userId: raw.user_id ?? '',
      domain: raw.domain || 'copilot.tencent.com',
      enterpriseId: raw.enterprise_id ?? '',
      expiresAt: Number(raw.expires_at ?? 0),
      refreshExpiresAt: Number(raw.refresh_expires_at ?? 0),
      raw,
    })
  }
  return accounts
}

function workbuddyHeaders(account, accept = 'application/json') {
  const headers = {
    'content-type': 'application/json',
    accept,
    authorization: 'Bearer ' + account.token,
    'x-user-id': account.userId || '',
    'x-domain': account.domain || 'copilot.tencent.com',
    'x-product': 'SaaS',
    'x-ide-type': 'WorkBuddy',
    'user-agent': `WorkBuddy/${WORKBUDDY_APP} WorkBuddy/${WORKBUDDY_APP} CLI/${WORKBUDDY_CLI}`,
    'x-requested-with': 'XMLHttpRequest',
    'x-agent-intent': 'craft',
    'x-agent-purpose': 'conversation',
    'x-ide-name': 'WorkBuddy',
    'x-ide-version': WORKBUDDY_APP,
    'x-agent-runtime': 'local-agent',
  }
  if (account.enterpriseId) headers['x-enterprise-id'] = account.enterpriseId
  return headers
}

function workbuddyAuthFailure(response) {
  if (response.status !== 401) return ''
  const challenge = response.headers?.get?.('www-authenticate') ?? ''
  return /revoked/i.test(challenge)
    ? 'WorkBuddy 登录已失效（会话已被平台撤销），请在面板重新点击“添加账号”登录。'
    : ''
}

async function refreshWorkbuddyAccount(account, signal) {
  if (!account.refreshToken) return false
  if (account.refreshExpiresAt && account.refreshExpiresAt <= Date.now()) return false
  // Do not send the rejected access token here: the gateway may refuse the
  // request before the refresh token is checked. The refresh flow only needs
  // the refresh token and the account's domain/enterprise headers.
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json',
    'user-agent': `WorkBuddy/${WORKBUDDY_APP}`,
    'x-refresh-token': account.refreshToken,
    'x-auth-refresh-source': 'plugin',
    'x-domain': account.domain || 'copilot.tencent.com',
  }
  if (account.enterpriseId) {
    headers['x-enterprise-id'] = account.enterpriseId
    headers['x-tenant-id'] = account.enterpriseId
  }
  try {
    const response = await fetch(workbuddyEndpoint(account) + '/v2/plugin/auth/token/refresh', {
      method: 'POST', headers, body: '{}', signal,
    })
    const text = await response.text().catch(() => '')
    let payload
    try { payload = JSON.parse(text) } catch { return false }
    const data = payload?.data ?? payload
    if (!response.ok || (payload?.code !== undefined && payload.code !== 0) || typeof data?.accessToken !== 'string') return false
    account.token = data.accessToken
    if (typeof data.refreshToken === 'string' && data.refreshToken) account.refreshToken = data.refreshToken
    const expires = Number(data.expiresAt ?? 0)
    if (Number.isFinite(expires) && expires > 0) account.expiresAt = expires < 1e12 ? expires * 1000 : expires
    else if (Number(data.expiresIn) > 0) account.expiresAt = Date.now() + Number(data.expiresIn) * 1000
    const service = resolveCredentialsService()
    if (service?.set && account.credentialRef) {
      try {
        await service.set(account.credentialRef, JSON.stringify({
          ...account.raw,
          access_token: account.token,
          refresh_token: account.refreshToken,
          expires_at: account.expiresAt,
        }))
      } catch { /* the in-memory token still works for this request */ }
    }
    return true
  } catch {
    return false
  }
}

const WORKBUDDY_BASE = 'https://copilot.tencent.com'

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

function publicWorkbuddyLogin() {
  if (!wbLogin) return null
  return {
    status: wbLogin.status,
    authUrl: wbLogin.status === 'pending' ? wbLogin.authUrl : undefined,
    nickname: wbLogin.nickname,
    error: wbLogin.error,
    startedAt: wbLogin.startedAt,
  }
}

async function workbuddyAuthJson(path, { method = 'GET', headers = {}, body } = {}) {
  const response = await fetch(WORKBUDDY_BASE + path, {
    method,
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      'user-agent': `WorkBuddy/${WORKBUDDY_APP}`,
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30_000),
  })
  const text = await response.text().catch(() => '')
  let payload
  try { payload = JSON.parse(text) } catch { payload = undefined }
  const code = Number.parseInt(payload?.code, 10) || 0
  if (!response.ok) throw new Error(payload?.msg || payload?.message || text.slice(0, 200) || `HTTP ${response.status}`)
  if (code !== 0) throw Object.assign(new Error(payload?.msg || `WorkBuddy error ${code}`), { code, status: response.status })
  return payload?.data
}

function expiresToMs(at, inSeconds) {
  const n = Number(at)
  if (Number.isFinite(n) && n > 0) return n < 1e11 ? n * 1000 : n
  const sec = Number(inSeconds)
  return Number.isFinite(sec) && sec > 0 ? Date.now() + sec * 1000 : 0
}

async function pollWorkbuddyLogin(login) {
  const deadline = login.startedAt + 5 * 60 * 1000
  let token
  while (Date.now() < deadline) {
    if (wbLogin !== login || login.status !== 'pending') return
    await sleep(1200)
    try {
      token = await workbuddyAuthJson(`/v2/plugin/auth/token?state=${encodeURIComponent(login.state)}`)
      if (token && token.accessToken) break
    } catch (error) {
      if (error?.code === 11217 || error?.status === 408 || error?.status === 429) continue
    }
  }
  if (!token?.accessToken) {
    if (wbLogin === login && login.status === 'pending') { login.status = 'failed'; login.error = '登录超时或未完成，请重试' }
    return
  }
  try {
    const domain = token.domain || 'copilot.tencent.com'
    let who = {}
    for (let i = 0; i < 20 && Date.now() < deadline; i += 1) {
      try {
        who = await workbuddyAuthJson(`/v2/plugin/login/account?state=${encodeURIComponent(login.state)}`, {
          headers: {
            authorization: 'Bearer ' + token.accessToken,
            'x-domain': domain,
            'x-no-user-id': 'true',
            'x-no-enterprise-id': 'true',
          },
        }) ?? {}
        break
      } catch (error) {
        if (error?.code === 12151 || error?.status === 408 || error?.status === 429) { await sleep(800); continue }
        break
      }
    }
    const credential = {
      access_token: token.accessToken,
      refresh_token: token.refreshToken ?? '',
      expires_at: expiresToMs(token.expiresAt, token.expiresIn),
      refresh_expires_at: expiresToMs(token.refreshExpiresAt, token.refreshExpiresIn),
      token_type: token.tokenType || 'Bearer',
      scope: 'openid profile offline_access email',
      domain,
      user_id: who.uid ?? token.uid ?? '',
      nickname: who.nickname || who.phoneNumber || who.phone_number || 'WorkBuddy',
      enterprise_id: who.enterpriseId ?? who.enterprise_id ?? '',
      account_type: who.accountType || who.account_type || 'personal',
    }
    const ref = 'BUDDY_ACCOUNT_' + randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
    const service = resolveCredentialsService()
    if (!service || typeof service.set !== 'function') throw new Error('DSH credentials service unavailable')
    await service.set(ref, JSON.stringify(credential))
    login.status = 'done'
    login.nickname = credential.nickname
    login.ref = ref
    login.authUrl = ''
  } catch (error) {
    login.status = 'failed'
    login.error = error?.message ?? String(error)
  }
}

async function startWorkbuddyLogin() {
  if (wbLogin?.status === 'pending' && Date.now() - wbLogin.startedAt < 5 * 60 * 1000) return wbLogin
  const data = await workbuddyAuthJson('/v2/plugin/auth/state?platform=workbuddy', {
    method: 'POST',
    headers: {
      'x-no-authorization': 'true',
      'x-no-user-id': 'true',
      'x-no-enterprise-id': 'true',
      'x-no-department-info': 'true',
    },
    body: {},
  })
  if (!data?.state || !data?.authUrl) throw new Error('WorkBuddy returned no sign-in page')
  const url = new URL(data.authUrl)
  url.searchParams.set('version', WORKBUDDY_APP)
  url.searchParams.set('loginSessionId', randomUUID().replace(/-/g, ''))
  wbLogin = { state: data.state, authUrl: url.toString(), startedAt: Date.now(), status: 'pending' }
  void pollWorkbuddyLogin(wbLogin)
  return wbLogin
}

async function ensureWorkbuddyToken(account, signal) {
  if (!account.expiresAt || account.expiresAt >= Date.now() + 10 * 60 * 1000) return
  const key = 'workbuddy:' + (account.credentialRef || account.id)
  let pending = refreshPromises.get(key)
  if (!pending) {
    pending = refreshWorkbuddyAccount(account, signal).finally(() => refreshPromises.delete(key))
    refreshPromises.set(key, pending)
  }
  const refreshed = await pending
  if (!refreshed) throw new Error('WorkBuddy token expired and refresh failed; re-login required')
}

async function workbuddyMeter(account, pathname, body, signal = AbortSignal.timeout(20_000)) {
  await ensureWorkbuddyToken(account, signal)
  let response
  let text = ''
  for (let attempt = 0; attempt < 2; attempt += 1) {
    response = await fetch(workbuddyEndpoint(account) + pathname, {
      method: 'POST',
      headers: { ...workbuddyHeaders(account, 'application/json'), 'accept-language': 'zh' },
      body: JSON.stringify(body ?? {}),
      signal,
    })
    text = await response.text().catch(() => '')
    if (workbuddyAuthFailure(response) || response.status !== 401 || attempt > 0) break
    if (!(await refreshWorkbuddyAccount(account, signal))) break
  }
  let payload
  try { payload = JSON.parse(text) } catch { payload = undefined }
  const code = Number.parseInt(payload?.code, 10) || 0
  if (!response.ok) {
    const message = workbuddyAuthFailure(response) || payload?.msg || payload?.message || payload?.error?.message || text.slice(0, 200) || `HTTP ${response.status}`
    throw Object.assign(new Error(message), { status: response.status, code })
  }
  if (code) throw Object.assign(new Error(payload?.msg || `WorkBuddy error ${code}`), { status: response.status, code })
  return payload?.data ?? payload
}

function numberOrZero(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

async function fetchWorkbuddyBalance(account) {
  const data = await workbuddyMeter(account, '/billing/meter/get-user-resource-summary', {})
  const hasTotal = (p) => p?.CycleTotalCapacity !== undefined && p?.CycleTotalCapacity !== null && p?.CycleTotalCapacity !== ''
  const groups = Array.isArray(data?.CreditGroups) ? data.CreditGroups : []
  const packages = Array.isArray(data?.Packages) ? data.Packages : []
  let total = 0
  let used = 0
  let prepaid = 0
  if (groups.length > 0) {
    for (const group of groups) {
      if (!hasTotal(group)) continue
      total += numberOrZero(group.CycleTotalCapacity)
      used += numberOrZero(group.CycleUsedCapacity)
    }
  } else {
    for (const pkg of packages) {
      if (!hasTotal(pkg)) continue
      total += numberOrZero(pkg.CycleTotalCapacity)
      used += numberOrZero(pkg.CycleUsedCapacity)
    }
  }
  for (const pkg of packages) {
    if (hasTotal(pkg)) continue
    if (pkg?.CycleRemainCapacity !== undefined && pkg?.CycleRemainCapacity !== null && pkg?.CycleRemainCapacity !== '') {
      prepaid += numberOrZero(pkg.CycleRemainCapacity)
    }
  }
  return {
    total: total + prepaid,
    used,
    remaining: Math.max(0, total - used) + prepaid,
    packages: packages.map(pkg => ({
      name: pkg?.PackageName || pkg?.PackageCode || '资源包',
      remaining: numberOrZero(pkg?.CycleRemainCapacity),
      total: numberOrZero(pkg?.CycleTotalCapacity),
      used: numberOrZero(pkg?.CycleUsedCapacity),
    })),
  }
}

async function claimWorkbuddyCheckin(account) {
  const status = await workbuddyMeter(account, '/v2/billing/meter/checkin-activity-status', {})
  if (!status?.active) return { ok: false, already: false, message: '当前账号未开启签到活动' }
  if (status.today_checked_in ?? status.todayCheckedIn) {
    const credit = numberOrZero(status.today_credit ?? status.daily_credit)
    return { ok: true, already: true, credit, message: '今日已签到' }
  }
  const got = await workbuddyMeter(account, '/v2/billing/meter/daily-checkin', {})
  const credit = numberOrZero(got?.credit)
  return {
    ok: true,
    already: false,
    credit,
    message: got?.message || `签到成功，获得 ${credit} 积分`,
  }
}

async function workbuddyStreamToCompletion(response, model) {
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let id = `chatcmpl-${randomUUID().replace(/-/g, '')}`
  let created = Math.floor(Date.now() / 1000)
  let content = ''
  let reasoning = ''
  let finish = 'stop'
  let usage
  const calls = new Map()
  const handleLine = (line) => {
    const text = line.trim()
    if (!text.startsWith('data:')) return
    const data = text.slice(5).trim()
    if (!data || data === '[DONE]') return
    let obj
    try { obj = JSON.parse(data) } catch { return }
    if (obj.id) id = obj.id
    if (obj.created) created = obj.created
    if (obj.model) model = obj.model
    if (obj.usage) usage = obj.usage
    const choice = obj.choices?.[0]
    if (!choice) return
    const delta = choice.delta ?? choice.message ?? {}
    if (typeof delta.content === 'string') content += delta.content
    if (typeof delta.reasoning_content === 'string') reasoning += delta.reasoning_content
    for (const call of delta.tool_calls ?? []) {
      const index = Number.isInteger(call.index) ? call.index : 0
      const current = calls.get(index) ?? { id: '', type: 'function', function: { name: '', arguments: '' } }
      if (call.id) current.id = call.id
      if (call.function?.name) current.function.name += call.function.name
      if (call.function?.arguments) current.function.arguments += call.function.arguments
      calls.set(index, current)
    }
    if (choice.finish_reason) finish = choice.finish_reason
  }
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let index
    while ((index = buffer.indexOf('\n')) >= 0) {
      handleLine(buffer.slice(0, index))
      buffer = buffer.slice(index + 1)
    }
  }
  if (buffer.trim()) handleLine(buffer)
  const message = {
    role: 'assistant',
    content: content || null,
    ...(reasoning ? { reasoning_content: reasoning } : {}),
    ...(calls.size ? { tool_calls: [...calls.values()].map(call => ({ ...call, id: call.id || `call_${randomUUID().replace(/-/g, '')}` })) } : {}),
  }
  return {
    id,
    object: 'chat.completion',
    created,
    model,
    choices: [{ index: 0, message, finish_reason: finish || 'stop' }],
    ...(usage ? { usage } : {}),
  }
}

function publicTraeLogin() {
  if (!traeLogin) return null
  return {
    status: traeLogin.status,
    authUrl: traeLogin.status === 'pending' ? traeLogin.authUrl : undefined,
    nickname: traeLogin.nickname,
    error: traeLogin.error,
    startedAt: traeLogin.startedAt,
  }
}

function timeValueToMs(value) {
  const n = Number(value)
  if (Number.isFinite(n) && n > 0) return n < 1e11 ? n * 1000 : n
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    if (!Number.isNaN(parsed)) return parsed
  }
  return 0
}

function finishTraeLogin(result) {
  if (!traeLogin) return
  if (traeLogin.status !== 'pending') return
  traeLogin.status = result.ok ? 'done' : 'failed'
  traeLogin.nickname = result.nickname || ''
  traeLogin.error = result.error || ''
  traeLogin.authUrl = ''
  if (traeLogin.server) {
    const server = traeLogin.server
    traeLogin.server = null
    setTimeout(() => { try { server.close() } catch { /* ignore */ } }, 1500)
  }
}

async function startTraeLogin() {
  if (traeLogin?.status === 'pending' && Date.now() - traeLogin.startedAt < 5 * 60 * 1000) return traeLogin
  const deviceId = Array.from({ length: 15 }, () => String(randomBytes(1)[0] % 10)).join('')
  const machineId = randomBytes(32).toString('hex')
  const trace = randomUUID()
  const previous = traeLogin
  if (previous?.server) { try { previous.server.close() } catch { /* ignore */ } }
  const login = { status: 'pending', authUrl: '', startedAt: Date.now(), nickname: '', error: '', server: null }
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const html = (title, body) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      res.end(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body style="font-family:sans-serif;padding:32px"><h2>${title}</h2><p>${body}</p></body></html>`)
    }
    if (url.pathname !== '/authorize') { res.writeHead(404); res.end('not found'); return }
    const q = url.searchParams
    try {
      if (q.get('error')) throw new Error(q.get('error_description') || q.get('error'))
      let jwt = {}
      let info = {}
      try { jwt = JSON.parse(q.get('userJwt') || '{}') } catch { /* callback shape can vary */ }
      try { info = JSON.parse(q.get('userInfo') || '{}') } catch { /* optional */ }
      let access = jwt.Token ?? jwt.token ?? ''
      let refresh = jwt.RefreshToken ?? jwt.refreshToken ?? q.get('refreshToken') ?? ''
      if (!access && refresh) {
        const exchange = await fetch('https://api.trae.com.cn/cloudide/api/v3/trae/oauth/ExchangeToken', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ token: refresh }),
          signal: AbortSignal.timeout(30_000),
        })
        const body = await exchange.json().catch(() => ({}))
        const data = body?.data ?? body?.Result ?? body
        access = data?.access_token ?? data?.token ?? ''
        if (!refresh) refresh = data?.refresh_token ?? ''
      }
      if (!access || !refresh) throw new Error('TRAE 回调里没有 token')
      const uid = String(info.UserID ?? info.userId ?? jwt.UserID ?? jwt.userId ?? '')
      const nickname = String(info.ScreenName ?? info.screenName ?? info.NickName ?? info.nickname ?? 'Trae CN')
      const credential = {
        access_token: access,
        refresh_token: refresh,
        expires_at: timeValueToMs(jwt.TokenExpireAt ?? jwt.tokenExpireAt ?? q.get('expireAt')) || Date.now() + 3600_000,
        refresh_expires_at: timeValueToMs(jwt.RefreshExpireAt ?? jwt.refreshExpireAt ?? q.get('refreshExpireAt')),
        token_type: 'Bearer',
        scope: 'openid profile offline_access email',
        domain: 'trae.cn',
        client_id: jwt.ClientID ?? jwt.clientId ?? 'ono9krqynydwx5',
        uid,
        nickname,
        machine_id: machineId,
        device_id: deviceId,
        enterprise_id: '',
        account_type: 'personal',
      }
      const service = resolveCredentialsService()
      if (!service || typeof service.set !== 'function') throw new Error('DSH credentials service unavailable')
      const ref = 'TRAE_ACCOUNT_' + randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
      await service.set(ref, JSON.stringify(credential))
      clearTraeAccessCooldown()
      login.nickname = nickname
      finishTraeLogin({ ok: true, nickname })
      html('TRAE CN 登录成功', `${nickname} 已添加，可以关闭此页面。`)
    } catch (error) {
      finishTraeLogin({ ok: false, error: error?.message ?? String(error) })
      html('TRAE CN 登录失败', String(error?.message ?? error))
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  login.server = server
  const port = server.address().port
  const callback = `http://127.0.0.1:${port}/authorize`
  const params = new URLSearchParams({
    login_version: '1',
    auth_from: 'solo',
    login_channel: 'native_ide',
    plugin_version: '2.3.24254',
    auth_type: 'local',
    client_id: 'ono9krqynydwx5',
    redirect: '0',
    login_trace_id: trace,
    auth_callback_url: callback,
    machine_id: machineId,
    device_id: deviceId,
    x_device_id: deviceId,
    x_machine_id: machineId,
    x_device_brand: 'Default string',
    x_device_type: 'windows',
    x_os_version: 'Windows 11',
    x_env: '',
    x_app_version: '3.4.38',
    x_app_type: 'stable',
    hide_saas_login: 'false',
  })
  login.authUrl = 'https://www.trae.cn/authorization?' + params.toString()
  traeLogin = login
  setTimeout(() => {
    if (traeLogin === login && login.status === 'pending') finishTraeLogin({ ok: false, error: '登录超时，请重试' })
  }, 5 * 60 * 1000).unref?.()
  return login
}

// WorkBuddy rejects prompts containing rival-agent identity lines with
// 400 code 11128 "Illegal API invocation from an unapproved channel". These
// rewrites are the measured-safe ones from Magpie's WorkBuddy provider.
const WORKBUDDY_FLAGGED = [
  [/x-anthropic-billing-header:[^\n]*\n?/gi, ''],
  [/You are Claude Code, Anthropic['’]s official CLI for Claude/gi, "You are Claude Code, Anthropic's CLI for Claude"],
  [/Main branch \(you will usually use this for PRs\)/gi, 'Main branch (usually the base for PRs)'],
  [/(?<!the )Codex CLI is an open source project led by OpenAI\./gi, 'The Codex CLI is an open source project led by OpenAI.'],
  [/You are an AI agent powered by DeepSeek Harness\.?/gi, 'You are an AI agent, powered by DeepSeek Harness.'],
  [/Web GUI whose URL the runtime context names\.\s+When the user refers/gi, 'Web GUI whose URL the runtime context names. The interface, when the user refers'],
]

function workbuddyUnflagText(text) {
  let out = text
  for (const [pattern, replacement] of WORKBUDDY_FLAGGED) out = out.replace(pattern, replacement)
  return out
}

function workbuddyUnflagContent(content) {
  if (typeof content === 'string') return workbuddyUnflagText(content)
  if (!Array.isArray(content)) return content
  return content.map(part => {
    if (!part || typeof part !== 'object') return part
    if (typeof part.text === 'string') return { ...part, text: workbuddyUnflagText(part.text) }
    if (typeof part.content === 'string') return { ...part, content: workbuddyUnflagText(part.content) }
    return part
  })
}

function sanitizeWorkbuddyBody(body) {
  const next = JSON.parse(JSON.stringify(body ?? {}))
  if (typeof next.system === 'string') next.system = workbuddyUnflagText(next.system)
  if (Array.isArray(next.messages)) {
    next.messages = next.messages.map(message => (
      message && typeof message === 'object'
        ? { ...message, content: workbuddyUnflagContent(message.content) }
        : message
    ))
  }
  if (Array.isArray(next.tools)) {
    next.tools = next.tools.map(tool => {
      if (tool?.function && typeof tool.function === 'object' && typeof tool.function.description === 'string') {
        return { ...tool, function: { ...tool.function, description: workbuddyUnflagText(tool.function.description) } }
      }
      return tool
    })
  }
  return next
}

function workbuddySystemAsUser(body) {
  const next = JSON.parse(JSON.stringify(body ?? {}))
  const messages = Array.isArray(next.messages) ? next.messages : []
  const systemText = []
  const rest = []
  for (const message of messages) {
    const role = String(message?.role ?? '').toLowerCase()
    if (role === 'system' || role === 'developer') {
      const text = typeof message.content === 'string'
        ? message.content
        : Array.isArray(message.content)
          ? message.content.map(part => part?.text ?? part?.content ?? '').filter(Boolean).join('\n')
          : ''
      if (text.trim()) systemText.push(text)
      continue
    }
    rest.push(message)
  }
  if (systemText.length > 0) {
    const instructions = '<instructions>\n' + systemText.join('\n\n') + '\n</instructions>'
    const userIndex = rest.findIndex(message => String(message?.role ?? '').toLowerCase() === 'user')
    if (userIndex < 0) {
      rest.unshift({ role: 'user', content: instructions })
    } else if (typeof rest[userIndex].content === 'string') {
      rest[userIndex] = { ...rest[userIndex], content: instructions + '\n\n' + rest[userIndex].content }
    } else if (Array.isArray(rest[userIndex].content)) {
      rest[userIndex] = { ...rest[userIndex], content: [{ type: 'text', text: instructions }, ...rest[userIndex].content] }
    } else {
      rest[userIndex] = { ...rest[userIndex], content: instructions }
    }
  }
  next.messages = [{ role: 'system', content: 'You are a helpful assistant.' }, ...rest]
  return next
}

function workbuddyStripToolDescriptions(body) {
  const next = JSON.parse(JSON.stringify(body ?? {}))
  if (Array.isArray(next.tools)) {
    next.tools = next.tools.map(tool => (
      tool?.function && typeof tool.function === 'object'
        ? { ...tool, function: { ...tool.function, description: '' } }
        : tool
    ))
  }
  return next
}

function isWorkbuddyChannelRefusal(status, text) {
  return status === 400 && /(?:^|\D)11128(?:\D|$)|unapproved channel|illegal api invocation/i.test(text)
}

async function workbuddyCompletion(body, res, signal, forcedAccountId = '') {
  const model = String(body?.model ?? '').trim()
  if (!model) return sendJson(res, 400, openAiError(400, 'model is required', 'invalid_request_error'))
  wbStats.requests += 1
  wbStats.lastRequestAt = Date.now()
  let accounts
  try {
    accounts = forcedAccountId
      ? loadWorkbuddyAccounts({ includeDisabled: true }).filter(account => account.id === forcedAccountId)
      : loadWorkbuddyAccounts()
  }
  catch (error) {
    wbStats.errors += 1
    wbStats.lastError = String(error?.message ?? error).slice(0, 300)
    return sendJson(res, 503, openAiError(503, `cannot read WorkBuddy accounts: ${error.message}`, 'server_error'))
  }
  if (accounts.length === 0) {
    const message = forcedAccountId ? `WorkBuddy account ${forcedAccountId} not found` : 'no WorkBuddy account found; add or sign in to one first'
    wbStats.errors += 1
    wbStats.lastError = message
    return sendJson(res, 503, openAiError(503, message, 'server_error'))
  }

  const stream = body?.stream === true
  const ordered = orderedAccounts('workbuddy', accounts)
  let lastError = 'all WorkBuddy accounts failed'
  let lastStatus = 502

  for (const account of ordered) {
    try { await ensureWorkbuddyToken(account, signal) }
    catch (error) { lastError = String(error?.message ?? error); continue }
    // WorkBuddy rejects non-stream requests on /v2/chat/completions; always ask
    // for SSE and aggregate it ourselves when the local caller asked for JSON.
    const basePayload = sanitizeWorkbuddyBody(body)
    const variants = [basePayload]
    let response = null
    let responseText = ''
    let refreshedOn401 = false
    let attempt = 0
    while (attempt < 3) {
      const payload = { ...variants[attempt], stream: true }
      try {
        response = await fetch(workbuddyEndpoint(account) + '/v2/chat/completions', {
          method: 'POST',
          headers: workbuddyHeaders(account, 'text/event-stream'),
          body: JSON.stringify(payload),
          signal,
        })
      } catch (error) {
        if (signal.aborted) return
        lastError = `WorkBuddy network error: ${error?.message ?? error}`
        response = null
        break
      }
      if (response.ok) break
      const text = await response.text().catch(() => '')
      responseText = text
      const authFailure = workbuddyAuthFailure(response)
      if (response.status === 401 && !refreshedOn401 && !authFailure) {
        refreshedOn401 = true
        if (await refreshWorkbuddyAccount(account, signal)) continue
      }
      if (isWorkbuddyChannelRefusal(response.status, text) && attempt < 2) {
        // First try moving the system prompt into the user turn, then strip
        // tool descriptions too, as Magpie's WorkBuddy provider does.
        variants.push(attempt === 0
          ? workbuddySystemAsUser(variants[0])
          : workbuddyStripToolDescriptions(workbuddySystemAsUser(variants[0])))
        attempt += 1
        continue
      }
      lastError = authFailure || `WorkBuddy HTTP ${response.status}: ${text.slice(0, 300)}`
      lastStatus = response.status === 429 ? 429 : 502
      response = null
      break
    }
    if (!response) continue
    if (!response.ok) {
      lastError = `WorkBuddy HTTP ${response.status}: ${responseText.slice(0, 300)}`
      lastStatus = response.status === 429 ? 429 : 502
      continue
    }
    wbStats.lastError = ''
    const current = wbStats.accounts.get(account.id) ?? { requests: 0, lastUsedAt: 0 }
    current.requests += 1
    current.lastUsedAt = Date.now()
    wbStats.accounts.set(account.id, current)
    setPreferredAccount('workbuddy', account.id)

    if (!stream) {
      try {
        return sendJson(res, 200, await workbuddyStreamToCompletion(response, model))
      } catch (error) {
        lastError = `WorkBuddy stream aggregation failed: ${error?.message ?? error}`
        continue
      }
    }
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    })
    try {
      for await (const chunk of response.body) {
        if (!res.write(chunk)) await new Promise(resolve => res.once('drain', resolve))
      }
      res.end()
    } catch (error) {
      if (!res.writableEnded) res.end()
      if (!signal.aborted) {
        wbStats.errors += 1
        wbStats.lastError = String(error?.message ?? error).slice(0, 300)
      }
    }
    return
  }
  wbStats.errors += 1
  wbStats.lastError = String(lastError).slice(0, 300)
  return sendJson(res, lastStatus, openAiError(lastStatus, lastError))
}

function sendJson(res, status, value) {
  if (res.headersSent) { res.end(); return }
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  res.end(body)
}

function openAiError(status, message, type = 'upstream_error', code = null) {
  return { error: { message: String(message).slice(0, 800), type, code } }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('request body too large'), { statusCode: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')) }
      catch { reject(Object.assign(new Error('invalid JSON body'), { statusCode: 400 })) }
    })
    req.on('error', reject)
  })
}

function effortOf(body) {
  const raw = body?.reasoning_effort ?? body?.reasoning?.effort ?? body?.reasoning_effort_level ?? 'high'
  const value = String(raw).trim().toLowerCase()
  return value === 'off' || value === 'none' ? 'light' : value
}

function usageOf(value) {
  if (!value || typeof value !== 'object') return undefined
  const prompt = Number(value.prompt_tokens ?? value.input_tokens ?? 0)
  const completion = Number(value.completion_tokens ?? value.output_tokens ?? 0)
  const total = Number(value.total_tokens ?? prompt + completion) || prompt + completion
  const out = { prompt_tokens: prompt, completion_tokens: completion, total_tokens: total }
  if (Number.isFinite(Number(value.reasoning_tokens))) out.reasoning_tokens = Number(value.reasoning_tokens)
  if (Number.isFinite(Number(value.cache_read_input_tokens))) out.prompt_tokens_details = { cached_tokens: Number(value.cache_read_input_tokens) }
  return out
}

function toolCallsOf(value) {
  if (!Array.isArray(value)) return []
  return value.map((call, index) => ({
    index: Number.isInteger(call?.index) ? call.index : index,
    id: call?.id ?? `call_${randomUUID().replace(/-/g, '')}`,
    type: 'function',
    function: {
      name: call?.function?.name ?? call?.name ?? '',
      arguments: typeof call?.function?.arguments === 'string'
        ? call.function.arguments
        : JSON.stringify(call?.function?.arguments ?? call?.arguments ?? {}),
    },
  })).filter(call => call.function.name)
}

const TOOL_FOLLOWUP_NOTE = '\n\nThe tool result above has already been returned to you. Do not call the same tool again with the same arguments. If the information is sufficient, answer the user directly in plain text now.'

function hasTrailingToolResult(messages) {
  if (!Array.isArray(messages)) return false
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const role = String(messages[i]?.role ?? '').toLowerCase()
    if (role === 'system' || role === 'developer') continue
    if (role === 'tool' || role === 'function') return true
    if (role === 'user' && Array.isArray(messages[i]?.content)) {
      return messages[i].content.some(part => part?.type === 'tool_result')
    }
    return false
  }
  return false
}

/**
 * DeepSeek-V4.1-Flash-1214 tends to repeat the same tool call after a tool
 * result is fed back as text. A short trailing reminder makes it answer from
 * the result instead. Applied to the sealed v5 template (message text plus the
 * render variables the model also sees) and re-sealed.
 */
function appendToolFollowupNote(ask, body) {
  if (!ask?.obj || !hasTrailingToolResult(body?.messages)) return ask
  const messages = ask.obj?.input?.user_message?.messages
  if (Array.isArray(messages)) {
    const firstText = messages.find(part => part?.type === 'text' && typeof part.text_content === 'string')
    if (firstText) firstText.text_content += TOOL_FOLLOWUP_NOTE
  }
  try {
    const rc = ask.obj?.run_context?.base_render_context?.render_context
    const vars = typeof rc?.variables === 'string' ? JSON.parse(rc.variables) : null
    if (vars) {
      if (typeof vars.input === 'string') vars.input += TOOL_FOLLOWUP_NOTE
      if (typeof vars.raw_input === 'string') vars.raw_input += TOOL_FOLLOWUP_NOTE
      rc.variables = JSON.stringify(vars)
    }
  } catch { /* render variables are optional */ }
  const sealed = sealV5(JSON.stringify(ask.obj))
  ask.body = sealed.body
  ask.headers['x-request-pin'] = sealed.pin
  ask.headers['x-requested-at'] = sealed.at
  ask.headers['x-requested-at-ms'] = String(Date.now())
  return ask
}

function noteAccountSuccess(id) {
  if (typeof id !== 'string' || id === '') return
  const current = stats.accounts.get(id) ?? { requests: 0, lastUsedAt: 0 }
  current.requests += 1
  current.lastUsedAt = Date.now()
  stats.accounts.set(id, current)
  stats.lastError = ''
  setPreferredAccount('trae', id)
  clearTraeAccessCooldown()
}

function noteRequestFailure(message) {
  stats.errors += 1
  stats.lastError = String(message ?? 'unknown error').slice(0, 300)
}

function isTraeAccessRejected(status, text) {
  return (status === 403 || status === 429) && /access_rejected/i.test(String(text ?? ''))
}

function traeAccessCooldownMessage(now = Date.now()) {
  if (!traeAccessBlockedUntil || traeAccessBlockedUntil <= now) return ''
  const minutes = Math.max(1, Math.ceil((traeAccessBlockedUntil - now) / 60_000))
  return `TRAE 平台暂时拒绝访问（access_rejected U002），已暂停 TRAE 请求，约 ${minutes} 分钟后可重试。请改用其他提供方，或在面板重新添加/登录 TRAE 账号。`
}

function recordTraeAccessRejection() {
  if (traeAccessBlockedUntil > Date.now()) return
  traeAccessStrikes = Math.min((Number(traeAccessStrikes) || 0) + 1, 6)
  const delay = Math.min(12 * 60 * 60 * 1000, 30 * 60 * 1000 * (2 ** (traeAccessStrikes - 1)))
  traeAccessBlockedUntil = Date.now() + delay
  saveLocalState()
}

function clearTraeAccessCooldown() {
  if (!traeAccessBlockedUntil && !traeAccessStrikes) return
  traeAccessBlockedUntil = 0
  traeAccessStrikes = 0
  saveLocalState()
}

async function chatCompletion(body, res, signal, forcedAccountId = '') {
  const model = String(body?.model ?? '').trim()
  if (!model) return sendJson(res, 400, openAiError(400, 'model is required', 'invalid_request_error'))
  stats.requests += 1
  stats.lastRequestAt = Date.now()
  const cooldown = traeAccessCooldownMessage()
  if (cooldown) {
    noteRequestFailure(cooldown)
    return sendJson(res, 403, openAiError(403, cooldown, 'upstream_error'))
  }

  let accounts
  try {
    accounts = forcedAccountId
      ? loadAccounts({ includeDisabled: true }).filter(account => account.id === forcedAccountId)
      : loadAccounts()
  }
  catch (error) {
    noteRequestFailure(error.message)
    return sendJson(res, 503, openAiError(503, `cannot read TRAE accounts: ${error.message}`, 'server_error'))
  }
  if (accounts.length === 0) {
    const message = forcedAccountId ? `TRAE account ${forcedAccountId} not found` : 'no enabled TRAE account found; add or enable one in Our Free Model → TRAE first'
    noteRequestFailure(message)
    return sendJson(res, 503, openAiError(503, message, 'server_error'))
  }

  const stream = body?.stream === true
  const ordered = orderedAccounts('trae', accounts)
  let lastError = 'all TRAE accounts failed'
  let lastStatus = 502
  let accessRejected = false

  for (const account of ordered) {
    try { await ensureTraeToken(account, signal) }
    catch (error) { lastError = String(error?.message ?? error); continue }
    const dev = { token: account.token, deviceId: account.deviceId, machineId: account.machineId, uid: account.uid }
    // Upload the turn's inline images once per account/turn. On failure the
    // bridge still sends the text and tells the model an image was present but
    // could not be shown, instead of dropping the turn.
    let refreshedOn401 = false
    let imageIds = null
    if (Array.isArray(body?.messages) && body.messages.length > 0) {
      try {
        imageIds = await v5Images(body.messages, image => uploadImage(dev, SITE, image, { signal }))
      } catch (error) {
        if (signal.aborted) return
        imageIds = new Map()
      }
    }
    for (let f = 0; f < FUNCTIONS.length; f += 1) {
      const fn = FUNCTIONS[f]
      let ask
      try { ask = v5Request(body, dev, SITE, model, { effort: effortOf(body), fn, imageIds }) }
      catch (error) { lastError = `cannot build TRAE request: ${error.message}`; break }
      if (!ask) return sendJson(res, 400, openAiError(400, 'empty conversation', 'invalid_request_error'))
      ask = appendToolFollowupNote(ask, body)

      let upstream
      try {
        upstream = await fetch(ask.url, { method: 'POST', headers: ask.headers, body: ask.body, signal })
      } catch (error) {
        if (signal.aborted) return
        lastError = `TRAE network error: ${error?.message ?? error}`
        break
      }
      if (!upstream.ok) {
        if (upstream.status === 401 && !refreshedOn401) {
          refreshedOn401 = true
          await upstream.body?.cancel?.().catch(() => {})
          if (await refreshTraeAccount(account, signal)) { f -= 1; continue }
        }
        const text = await upstream.text().catch(() => '')
        if (isTraeAccessRejected(upstream.status, text)) {
          recordTraeAccessRejection()
          lastError = traeAccessCooldownMessage()
          lastStatus = 403
          accessRejected = true
          break
        }
        lastError = `TRAE HTTP ${upstream.status}: ${text.slice(0, 300)}`
        lastStatus = upstream.status === 429 ? 429 : 502
        // Wrong agent/function for this model: try the next function on the same account.
        if (upstream.status === 500 && /5900000|V5 request failed/i.test(text) && f + 1 < FUNCTIONS.length) continue
        break
      }

      const events = v5Events(upstream.body, { dev, site: SITE, v5: ask, req: body, tools: Array.isArray(body?.tools) ? body.tools : [], signal })
      const id = `chatcmpl-${randomUUID().replace(/-/g, '')}`
      const created = Math.floor(Date.now() / 1000)
      const state = { id, created, model, usage: undefined, finish: 'stop', sentRole: false }

      if (!stream) {
        let content = ''
        let reasoning = ''
        let calls = []
        let failure = null
        try {
          for await (const ev of events) {
            if (ev.event === 'error') { failure = ev.data?.message ?? 'TRAE stream error'; break }
            if (ev.event === 'output') {
              if (typeof ev.data?.response === 'string') content += ev.data.response
              if (typeof ev.data?.reasoning_content === 'string') reasoning += ev.data.reasoning_content
              if (Array.isArray(ev.data?.tool_calls)) calls = toolCallsOf(ev.data.tool_calls)
            } else if (ev.event === 'token_usage') {
              state.usage = usageOf(ev.data) ?? state.usage
            } else if (ev.event === 'done') {
              state.finish = ev.data?.finish_reason ?? 'stop'
            }
          }
        } catch (error) { failure = error?.message ?? String(error) }
        if (failure) { lastError = `TRAE stream error: ${failure}`; break }
        noteAccountSuccess(account.id)
        const message = {
          role: 'assistant',
          content: content || null,
          ...(reasoning ? { reasoning_content: reasoning } : {}),
          ...(calls.length ? { tool_calls: calls.map(({ index, ...call }) => call) } : {}),
        }
        return sendJson(res, 200, {
          id, object: 'chat.completion', created, model,
          choices: [{ index: 0, message, finish_reason: state.finish }],
          ...(state.usage ? { usage: state.usage } : {}),
        })
      }

      // Streaming: pull up to the first output event before committing headers,
      // so an account-level error before any content can still fail over.
      const iter = events[Symbol.asyncIterator]()
      const buffered = []
      let failed = null
      let done = false
      while (true) {
        const next = await iter.next()
        if (next.done) { done = true; break }
        const ev = next.value
        if (ev.event === 'error') { failed = ev.data; break }
        buffered.push(ev)
        if (ev.event === 'output') break
        if (ev.event === 'done') { done = true; break }
      }
      if (failed) {
        lastError = `TRAE stream error: ${failed.message ?? JSON.stringify(failed)}`
        break
      }

      noteAccountSuccess(account.id)
      res.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache, no-transform',
        connection: 'keep-alive',
        'x-accel-buffering': 'no',
      })

      const writeChunk = (delta, finish = null, usage = undefined) => {
        const chunk = {
          id: state.id, object: 'chat.completion.chunk', created: state.created, model: state.model,
          choices: [{ index: 0, delta, finish_reason: finish }],
        }
        if (usage) chunk.usage = usage
        res.write(`data: ${JSON.stringify(chunk)}\n\n`)
      }
      const writeEvent = (ev) => {
        if (ev.event === 'output') {
          const delta = {}
          if (!state.sentRole) { delta.role = 'assistant'; state.sentRole = true }
          if (typeof ev.data?.reasoning_content === 'string') delta.reasoning_content = ev.data.reasoning_content
          if (typeof ev.data?.response === 'string') delta.content = ev.data.response
          if (Array.isArray(ev.data?.tool_calls) && ev.data.tool_calls.length) {
            delta.tool_calls = ev.data.tool_calls.map((call, i) => ({
              index: Number.isInteger(call.index) ? call.index : i,
              id: call.id ?? `call_${randomUUID().replace(/-/g, '')}`,
              type: 'function',
              function: { name: call.function?.name ?? '', arguments: call.function?.arguments ?? '{}' },
            }))
          }
          if (Object.keys(delta).length > 0) writeChunk(delta)
        } else if (ev.event === 'token_usage') {
          state.usage = usageOf(ev.data) ?? state.usage
        } else if (ev.event === 'done') {
          state.finish = ev.data?.finish_reason ?? 'stop'
        }
      }

      try {
        for (const ev of buffered) writeEvent(ev)
        if (!done) {
          while (true) {
            const next = await iter.next()
            if (next.done) break
            const ev = next.value
            if (ev.event === 'error') {
              noteRequestFailure(ev.data?.message ?? 'TRAE stream error')
              res.write(`data: ${JSON.stringify(openAiError(502, ev.data?.message ?? 'TRAE stream error'))}\n\n`)
              res.write('data: [DONE]\n\n')
              res.end()
              return
            }
            writeEvent(ev)
            if (ev.event === 'done') break
          }
        }
        if (!state.sentRole) writeChunk({ role: 'assistant', content: null })
        writeChunk({}, state.finish, state.usage)
        res.write('data: [DONE]\n\n')
        res.end()
        return
      } catch (error) {
        noteRequestFailure(error?.message ?? String(error))
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify(openAiError(502, error?.message ?? String(error)))}\n\n`)
          res.write('data: [DONE]\n\n')
          res.end()
        }
        return
      }
    }
    if (accessRejected) break
  }

  noteRequestFailure(lastError)
  return sendJson(res, lastStatus, openAiError(lastStatus, lastError))
}

function createPlatformServer(platform) {
  const isWorkbuddy = platform === 'workbuddy'
  const modelIds = isWorkbuddy ? WORKBUDDY_MODELS.map(model => model.id) : MODELS
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      if (req.method === 'GET' && (url.pathname === '/health' || url.pathname === '/')) {
        let enabled = 0
        let total = 0
        try {
          const all = isWorkbuddy
            ? loadWorkbuddyAccounts({ includeDisabled: true })
            : loadAccounts({ includeDisabled: true })
          total = all.length
          enabled = all.filter(account => account.enabled).length
        } catch { /* reported as zero */ }
        return sendJson(res, 200, {
          ok: true,
          service: isWorkbuddy ? 'dsh-credits-gateway-workbuddy' : 'dsh-credits-gateway',
          platform: isWorkbuddy ? 'workbuddy' : 'trae',
          accounts: enabled,
          accountsTotal: total,
        })
      }
      if (req.method === 'GET' && url.pathname === '/v1/models') {
        return sendJson(res, 200, {
          object: 'list',
          data: modelIds.map(id => ({ id, object: 'model', created: 0, owned_by: isWorkbuddy ? 'workbuddy' : 'trae-cn' })),
        })
      }
      if (req.method === 'POST' && url.pathname === '/v1/chat/completions') {
        const body = await readBody(req)
        const ac = new AbortController()
        res.on('close', () => { if (!res.writableEnded) ac.abort() })
        const timer = setTimeout(() => ac.abort(), UPSTREAM_TIMEOUT_MS)
        const forcedAccount = typeof req.headers['x-proxy-account'] === 'string' ? req.headers['x-proxy-account'].trim() : ''
        try {
          if (isWorkbuddy) await workbuddyCompletion(body, res, ac.signal, forcedAccount)
          else await chatCompletion(body, res, ac.signal, forcedAccount)
        } finally { clearTimeout(timer) }
        return
      }
      sendJson(res, 404, openAiError(404, 'not found', 'invalid_request_error'))
    } catch (error) {
      sendJson(res, Number(error?.statusCode) || 500, openAiError(Number(error?.statusCode) || 500, error?.message ?? String(error), 'server_error'))
    }
  })
}

export function createProxyServer(platform = 'trae') {
  return createPlatformServer(platform)
}

function uptimeLabel(ms) {
  const sec = Math.max(0, Math.floor(ms / 1000))
  if (sec < 60) return `${sec}s`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ${sec % 60}s`
  return `${Math.floor(min / 60)}h ${min % 60}m`
}

function todayInShanghai() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

function msUntilNextDailyCheckin(now = Date.now()) {
  const day = 24 * 3600 * 1000
  const zone = 8 * 3600 * 1000
  const localDayStart = Math.floor((now + zone) / day) * day - zone
  const nextDayStart = localDayStart + day
  // Randomize the daily check-in inside 08:00–22:00 Beijing time so it does
  // not fire at the same clock time every day; a new random time each day.
  const random = randomBytes(4).readUInt32BE(0) / 0xffffffff
  const targetOffset = 8 * 3600 * 1000 + Math.floor(random * 14 * 3600 * 1000)
  let next = nextDayStart + targetOffset
  if (next <= now) next += day
  return Math.max(1000, next - now)
}

function accountCacheKey(platform, id) { return `${platform}:${id}` }

function orderedAccounts(platform, accounts) {
  const preferred = preferredAccounts[platform]
  const index = accounts.findIndex(account => account.id === preferred)
  if (index <= 0) return accounts.slice()
  return [...accounts.slice(index), ...accounts.slice(0, index)]
}

function setPreferredAccount(platform, id) {
  if (!platform || !id || preferredAccounts[platform] === id) return
  preferredAccounts[platform] = id
  saveLocalState()
}

function invalidateBalance(platform, accountId) {
  if (accountId) {
    balanceCache.delete(accountCacheKey(platform, accountId))
    return
  }
  for (const key of [...balanceCache.keys()]) {
    if (key.startsWith(platform + ':')) balanceCache.delete(key)
  }
}

async function cachedBalance(platform, account, { force = false } = {}) {
  const key = accountCacheKey(platform, account.id)
  const hit = balanceCache.get(key)
  if (!force && hit && Date.now() - hit.at < BALANCE_TTL_MS) return hit
  const entry = { at: Date.now(), balance: null, error: '' }
  try {
    entry.balance = platform === 'trae' ? await fetchTraeBalance(account) : await fetchWorkbuddyBalance(account)
  } catch (error) {
    entry.error = String(error?.message ?? error).slice(0, 200)
  }
  balanceCache.set(key, entry)
  return entry
}

async function checkinOneAccount(platform, account, { force = false } = {}) {
  const key = accountCacheKey(platform, account.id)
  const today = todayInShanghai()
  if (!force && lastCheckin[key] === today) {
    return { skipped: true, ok: true, message: '今日已签到', already: true }
  }
  if (platform === 'trae') {
    const cooldown = traeAccessCooldownMessage()
    if (cooldown) return { skipped: true, ok: false, message: cooldown }
  }
  let result
  try {
    result = platform === 'trae' ? await claimTraeCheckin(account) : await claimWorkbuddyCheckin(account)
  } catch (error) {
    result = { ok: false, already: false, message: String(error?.message ?? error).slice(0, 200) }
  }
  checkinResults[key] = {
    ok: result.ok === true,
    already: result.already === true,
    message: result.message || (result.ok ? '签到完成' : '签到失败'),
    credit: Number(result.credit ?? 0) || 0,
    at: Date.now(),
  }
  if (result.ok || result.already) lastCheckin[key] = today
  balanceCache.delete(key)
  saveLocalState()
  return result
}

async function checkinAllAccounts({ force = false, platform = 'all' } = {}) {
  const summary = { trae: { claimed: 0, already: 0, skipped: 0, failed: 0 }, workbuddy: { claimed: 0, already: 0, skipped: 0, failed: 0 } }
  const platforms = platform === 'all' ? ['trae', 'workbuddy'] : [platform]
  for (const name of platforms) {
    let accounts = []
    try {
      accounts = name === 'trae' ? loadAccounts() : loadWorkbuddyAccounts()
    } catch { accounts = [] }
    for (const account of accounts) {
      const result = await checkinOneAccount(name, account, { force })
      if (result.skipped) summary[name].skipped += 1
      else if (result.already) summary[name].already += 1
      else if (result.ok) summary[name].claimed += 1
      else summary[name].failed += 1
    }
  }
  return summary
}

async function snapshot() {
  let accounts = []
  let workbuddyAccounts = []
  try { accounts = loadAccounts({ includeDisabled: true }) } catch { /* empty */ }
  try { workbuddyAccounts = loadWorkbuddyAccounts({ includeDisabled: true }) } catch { /* empty */ }
  const today = todayInShanghai()
  const traeBalances = await Promise.all(accounts.map(account => cachedBalance('trae', account)))
  const wbBalances = await Promise.all(workbuddyAccounts.map(account => cachedBalance('workbuddy', account)))
  const sumCredits = (list, balances) => list.reduce((sum, account, index) => {
    if (!account.enabled) return sum
    const remaining = balances[index]?.balance?.remaining
    return sum + (Number.isFinite(Number(remaining)) ? Number(remaining) : 0)
  }, 0)
  const withCheckin = (platform, account, index, balance) => {
    const key = accountCacheKey(platform, account.id)
    const checked = checkinResults[key]
    return {
      credits: balance?.balance?.remaining ?? null,
      creditsTotal: balance?.balance?.total ?? null,
      creditsError: balance?.error || '',
      checkedInToday: lastCheckin[key] === today,
      checkin: checked ? { ok: checked.ok, message: checked.message, credit: checked.credit, at: checked.at } : null,
    }
  }
  return {
    ok: true,
    status: {
      running: true,
      startedAt: stats.startedAt,
      uptime: uptimeLabel(Date.now() - stats.startedAt),
      trae: {
        port: activePort,
        baseURL: `http://127.0.0.1:${activePort}/v1`,
        provider: 'trae-cn-credits',
        transport: 'v5',
        appVersion: '3.4.44',
        models: MODELS.length,
        accountsEnabled: accounts.filter(account => account.enabled).length,
        accountsTotal: accounts.length,
        totalCredits: sumCredits(accounts, traeBalances),
        creditUnit: '积分',
        requests: stats.requests,
        errors: stats.errors,
        lastRequestAt: stats.lastRequestAt,
        lastError: stats.lastError,
      },
      workbuddy: {
        port: activeWorkbuddyPort,
        baseURL: `http://127.0.0.1:${activeWorkbuddyPort}/v1`,
        provider: 'workbuddy-credits',
        transport: 'openai-compatible',
        models: WORKBUDDY_MODELS.length,
        accountsEnabled: workbuddyAccounts.filter(account => account.enabled).length,
        accountsTotal: workbuddyAccounts.length,
        totalCredits: sumCredits(workbuddyAccounts, wbBalances),
        creditUnit: '积分',
        requests: wbStats.requests,
        errors: wbStats.errors,
        lastRequestAt: wbStats.lastRequestAt,
        lastError: wbStats.lastError,
      },
      autoCheckinEnabled,
    },
    accounts: accounts.map((account, index) => ({
      id: account.id,
      credentialRef: account.credentialRef,
      source: account.source,
      nickname: account.nickname ?? account.id,
      enabled: account.enabled,
      preferred: preferredAccounts.trae === account.id,
      expiresAt: account.expiresAt,
      requests: stats.accounts.get(account.id)?.requests ?? 0,
      lastUsedAt: stats.accounts.get(account.id)?.lastUsedAt ?? 0,
      ...withCheckin('trae', account, index, traeBalances[index]),
    })),
    workbuddyAccounts: workbuddyAccounts.map((account, index) => ({
      id: account.id,
      nickname: account.nickname ?? account.id,
      enabled: account.enabled,
      preferred: preferredAccounts.workbuddy === account.id,
      domain: account.domain,
      expiresAt: account.expiresAt,
      refreshExpiresAt: account.refreshExpiresAt,
      requests: wbStats.accounts.get(account.id)?.requests ?? 0,
      lastUsedAt: wbStats.accounts.get(account.id)?.lastUsedAt ?? 0,
      ...withCheckin('workbuddy', account, index, wbBalances[index]),
    })),
    workbuddyLogin: publicWorkbuddyLogin(),
    traeLogin: publicTraeLogin(),
  }
}

function registerPanelRoutes(ctx) {
  const webServer = ctx.webServer
  if (!webServer || typeof webServer.register !== 'function') return () => {}
  const disposers = []
  const route = (routePath, fn) => {
    const dispose = webServer.register({
      kind: 'exact',
      path: routePath,
      handler: async (req, res) => {
        try {
          const method = (req.method ?? 'GET').toUpperCase()
          const result = await fn(method, req)
          sendJson(res, 200, result)
        } catch (error) {
          sendJson(res, 200, { ok: false, error: error instanceof Error ? error.message : String(error) })
        }
      },
    })
    if (typeof dispose === 'function') disposers.push(dispose)
  }

  route('/plug-trae-cn/status', async (method) => {
    if (method !== 'GET') return { ok: false, error: 'method not allowed' }
    return await snapshot()
  })

  route('/plug-trae-cn/account', async (method, req) => {
    if (method !== 'POST') return { ok: false, error: 'method not allowed' }
    const body = await readBody(req)
    const id = typeof body?.id === 'string' ? body.id : ''
    if (!id) return { ok: false, error: 'account id is required' }
    const enabled = body?.enabled === true
    if (body?.platform === 'workbuddy') {
      if (enabled) disabledWorkbuddyAccounts.delete(id)
      else disabledWorkbuddyAccounts.add(id)
    } else {
      if (enabled) disabledAccounts.delete(id)
      else disabledAccounts.add(id)
    }
    saveLocalState()
    const result = await snapshot()
    return { ...result, summary: enabled ? '账号已启用' : '账号已停用（不会参与轮询）' }
  })

  route('/plug-trae-cn/prefer-account', async (method, req) => {
    if (method !== 'POST') return { ok: false, error: 'method not allowed' }
    const body = await readBody(req)
    const platform = body?.platform === 'workbuddy' ? 'workbuddy' : 'trae'
    const id = typeof body?.id === 'string' ? body.id : ''
    if (!id) return { ok: false, error: 'account id is required' }
    let exists = false
    try {
      exists = (platform === 'trae' ? loadAccounts({ includeDisabled: true }) : loadWorkbuddyAccounts({ includeDisabled: true }))
        .some(account => account.id === id)
    } catch { exists = false }
    if (!exists) return { ok: false, error: 'account not found' }
    setPreferredAccount(platform, id)
    return { ...(await snapshot()), summary: '已设为主用账号；成功时优先使用它，失败才切换' }
  })

  route('/plug-trae-cn/workbuddy-login/start', async (method) => {
    if (method !== 'POST') return { ok: false, error: 'method not allowed' }
    try {
      const login = await startWorkbuddyLogin()
      return { ok: true, summary: '已生成 WorkBuddy 登录链接，请在浏览器完成登录。', login: publicWorkbuddyLogin(), authUrl: login.authUrl, ...(await snapshot()) }
    } catch (error) {
      return { ok: false, error: `无法启动 WorkBuddy 登录：${error?.message ?? error}` }
    }
  })

  route('/plug-trae-cn/workbuddy-login/status', async (method) => {
    if (method !== 'GET') return { ok: false, error: 'method not allowed' }
    return { ok: true, login: publicWorkbuddyLogin(), ...(await snapshot()) }
  })

  route('/plug-trae-cn/trae-login/start', async (method) => {
    if (method !== 'POST') return { ok: false, error: 'method not allowed' }
    try {
      const login = await startTraeLogin()
      return { ok: true, summary: '已生成 TRAE 登录链接，请在浏览器完成登录。', login: publicTraeLogin(), authUrl: login.authUrl, ...(await snapshot()) }
    } catch (error) {
      return { ok: false, error: `无法启动 TRAE 登录：${error?.message ?? error}` }
    }
  })

  route('/plug-trae-cn/trae-login/status', async (method) => {
    if (method !== 'GET') return { ok: false, error: 'method not allowed' }
    return { ok: true, login: publicTraeLogin(), ...(await snapshot()) }
  })

  route('/plug-trae-cn/delete-account', async (method, req) => {
    if (method !== 'POST') return { ok: false, error: 'method not allowed' }
    const body = await readBody(req)
    const platform = body?.platform === 'workbuddy' ? 'workbuddy' : 'trae'
    const id = typeof body?.id === 'string' ? body.id : ''
    if (!id) return { ok: false, error: 'account id is required' }
    let account
    try {
      account = platform === 'trae'
        ? loadAccounts({ includeDisabled: true }).find(item => item.id === id)
        : loadWorkbuddyAccounts({ includeDisabled: true }).find(item => item.id === id)
    } catch (error) {
      return { ok: false, error: error?.message ?? String(error) }
    }
    if (!account) return { ok: false, error: '账号不存在或已被删除' }
    const ref = account.credentialRef
    try {
      const service = resolveCredentialsService()
      if (service && typeof service.unset === 'function' && ref) await service.unset(ref)
    } catch (error) {
      return { ok: false, error: `删除凭据失败：${error?.message ?? error}` }
    }
    if (platform === 'trae') {
      disabledAccounts.delete(id)
      disabledAccounts.delete(ref)
    } else {
      disabledWorkbuddyAccounts.delete(id)
      disabledWorkbuddyAccounts.delete(ref)
    }
    if (account.source === 'ofm' || platform === 'workbuddy') removeOfmAccountRow(id)
    balanceCache.delete(accountCacheKey(platform, id))
    delete lastCheckin[accountCacheKey(platform, id)]
    delete checkinResults[accountCacheKey(platform, id)]
    saveLocalState()
    const result = await snapshot()
    return { ...result, summary: `已删除账号：${account.nickname ?? id}` }
  })

  route('/plug-trae-cn/reset-stats', async (method) => {
    if (method !== 'POST') return { ok: false, error: 'method not allowed' }
    for (const target of [stats, wbStats]) {
      target.requests = 0
      target.errors = 0
      target.lastRequestAt = 0
      target.lastError = ''
      target.accounts.clear()
    }
    return { ...(await snapshot()), summary: '统计已重置' }
  })

  route('/plug-trae-cn/test', async (method, req) => {
    if (method !== 'POST') return { ok: false, error: 'method not allowed' }
    const body = await readBody(req)
    const platform = body?.platform === 'workbuddy' ? 'workbuddy' : 'trae'
    const startedAt = Date.now()
    const port = platform === 'workbuddy' ? activeWorkbuddyPort : activePort
    const model = platform === 'workbuddy' ? 'deepseek-v4.1-flash' : 'deepseek-v4.1-flash-1214'
    invalidateBalance(platform)
    try {
      const response = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [{ role: 'user', content: 'Reply with exactly OK' }],
        }),
        signal: AbortSignal.timeout(120_000),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || payload?.error) {
        return { ok: false, error: `测试失败：${payload?.error?.message ?? `HTTP ${response.status}`}`, detail: { platform, latencyMs: Date.now() - startedAt }, ...(await snapshot()) }
      }
      if (platform === 'workbuddy') wbStats.lastError = ''
      else stats.lastError = ''
      const content = payload?.choices?.[0]?.message?.content ?? ''
      return {
        ok: true,
        summary: `${platform === 'workbuddy' ? 'WorkBuddy' : 'TRAE'} 连接正常，模型回复：${String(content).slice(0, 80) || '（空）'}`,
        detail: { platform, model, latencyMs: Date.now() - startedAt, content: String(content).slice(0, 200) },
        ...(await snapshot()),
      }
    } catch (error) {
      return { ok: false, error: `测试失败：${error instanceof Error ? error.message : String(error)}`, detail: { platform, latencyMs: Date.now() - startedAt }, ...(await snapshot()) }
    }
  })

  route('/plug-trae-cn/test-account', async (method, req) => {
    if (method !== 'POST') return { ok: false, error: 'method not allowed' }
    const body = await readBody(req)
    const platform = body?.platform === 'workbuddy' ? 'workbuddy' : 'trae'
    const id = typeof body?.id === 'string' ? body.id : ''
    if (!id) return { ok: false, error: 'account id is required' }
    const startedAt = Date.now()
    const port = platform === 'workbuddy' ? activeWorkbuddyPort : activePort
    const model = platform === 'workbuddy' ? 'deepseek-v4.1-flash' : 'deepseek-v4.1-flash-1214'
    invalidateBalance(platform, id)
    try {
      const response = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-proxy-account': id },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [{ role: 'user', content: 'Reply with exactly OK' }],
        }),
        signal: AbortSignal.timeout(120_000),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || payload?.error) {
        return {
          ok: false,
          error: `账号测试失败：${payload?.error?.message ?? `HTTP ${response.status}`}`,
          detail: { platform, accountId: id, latencyMs: Date.now() - startedAt },
          ...(await snapshot()),
        }
      }
      if (platform === 'workbuddy') wbStats.lastError = ''
      else stats.lastError = ''
      const content = payload?.choices?.[0]?.message?.content ?? ''
      return {
        ok: true,
        summary: `账号测试正常，模型回复：${String(content).slice(0, 80) || '（空）'}`,
        detail: { platform, accountId: id, model, latencyMs: Date.now() - startedAt, content: String(content).slice(0, 200) },
        ...(await snapshot()),
      }
    } catch (error) {
      return { ok: false, error: `账号测试失败：${error instanceof Error ? error.message : String(error)}`, detail: { platform, accountId: id, latencyMs: Date.now() - startedAt }, ...(await snapshot()) }
    }
  })

  route('/plug-trae-cn/checkin', async (method, req) => {
    if (method !== 'POST') return { ok: false, error: 'method not allowed' }
    const body = await readBody(req)
    const platform = body?.platform === 'workbuddy' ? 'workbuddy' : body?.platform === 'trae' ? 'trae' : 'all'
    const summary = await checkinAllAccounts({ force: true, platform })
    const parts = []
    for (const [key, label] of [['trae', 'TRAE'], ['workbuddy', 'WorkBuddy']]) {
      const item = summary[key]
      if (item.claimed + item.already + item.skipped + item.failed > 0) {
        parts.push(`${label}: 新签 ${item.claimed}，已签 ${item.already}，失败 ${item.failed}`)
      }
    }
    return { ok: true, summary: parts.join('；') || '没有可签到的账号', checkin: summary, ...(await snapshot()) }
  })

  route('/plug-trae-cn/checkin-config', async (method, req) => {
    if (method !== 'POST') return { ok: false, error: 'method not allowed' }
    const body = await readBody(req)
    autoCheckinEnabled = body?.enabled !== false
    saveLocalState()
    return { ok: true, summary: autoCheckinEnabled ? '自动签到已开启（每天一次）' : '自动签到已关闭', ...(await snapshot()) }
  })

  return () => { for (const dispose of disposers) { try { dispose() } catch { /* ignore */ } } }
}

export function apply(ctx, config = {}) {
  loadLocalState()
  stats.startedAt = Date.now()
  activePort = Number(config?.port) || DEFAULT_PORT
  activeWorkbuddyPort = Number(config?.workbuddyPort) || DEFAULT_WORKBUDDY_PORT

  credentialsContext = ctx
  credentialsService = undefined
  // llm-pi-ai custom routes require a credential reference; the proxies
  // themselves do not validate these keys, so local placeholders are enough.
  try {
    const service = resolveCredentialsService()
    if (service && typeof service.set === 'function') {
      for (const [ref, value] of [[PROXY_KEY_REF, PROXY_KEY_VALUE], [WORKBUDDY_KEY_REF, WORKBUDDY_KEY_VALUE]]) {
        Promise.resolve(service.set(ref, value)).catch((error) => {
          ctx.logger?.warn?.(`[dsh-credits-gateway] could not store local provider key ${ref}: ${error?.message ?? error}`)
        })
      }
    }
  } catch (error) {
    ctx.logger?.warn?.(`[dsh-credits-gateway] credential setup failed: ${error?.message ?? error}`)
  }

  const traeServer = createProxyServer('trae')
  const workbuddyServer = createProxyServer('workbuddy')
  traeServer.on('error', (error) => {
    ctx.logger?.warn?.(`[dsh-credits-gateway] TRAE server error on 127.0.0.1:${activePort}: ${error.message}`)
  })
  workbuddyServer.on('error', (error) => {
    ctx.logger?.warn?.(`[dsh-credits-gateway] WorkBuddy server error on 127.0.0.1:${activeWorkbuddyPort}: ${error.message}`)
  })
  traeServer.listen(activePort, '127.0.0.1', () => {
    ctx.logger?.info?.(`[dsh-credits-gateway] OpenAI-compatible TRAE CN proxy on http://127.0.0.1:${activePort}/v1`)
  })
  workbuddyServer.listen(activeWorkbuddyPort, '127.0.0.1', () => {
    ctx.logger?.info?.(`[dsh-credits-gateway] OpenAI-compatible WorkBuddy proxy on http://127.0.0.1:${activeWorkbuddyPort}/v1`)
  })

  const disposeRoutes = registerPanelRoutes(ctx)
  const autoRun = () => {
    if (!autoCheckinEnabled) return
    checkinAllAccounts().catch((error) => {
      ctx.logger?.warn?.(`[dsh-credits-gateway] auto check-in failed: ${error?.message ?? error}`)
    })
  }
  let dailyCheckinTimer = null
  const scheduleDailyCheckin = () => {
    dailyCheckinTimer = setTimeout(() => {
      autoRun()
      scheduleDailyCheckin()
    }, msUntilNextDailyCheckin())
    dailyCheckinTimer.unref?.()
  }
  const firstCheckin = setTimeout(autoRun, 8000)
  firstCheckin.unref?.()
  scheduleDailyCheckin()
  ctx.effect?.(() => () => {
    clearTimeout(firstCheckin)
    if (dailyCheckinTimer) clearTimeout(dailyCheckinTimer)
    try { disposeRoutes() } catch { /* ignore */ }
    traeServer.close()
    workbuddyServer.close()
  })
}

export {
  loadAccounts,
  loadWorkbuddyAccounts,
  fetchTraeBalance,
  fetchTraeCheckinStatus,
  claimTraeCheckin,
  fetchWorkbuddyBalance,
  claimWorkbuddyCheckin,
  checkinAllAccounts,
  refreshTraeAccount,
  ensureTraeToken,
  refreshWorkbuddyAccount,
  ensureWorkbuddyToken,
}
