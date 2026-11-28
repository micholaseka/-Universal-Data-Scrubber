import { Hono } from 'hono'
import { customAlphabet } from 'nanoid'

type Bindings = { DB: D1Database }

interface PresetRow {
  id: string
  title: string
  mode: string
  config_json: string
}

const MAX_CONFIG_BYTES = 10240
const MAX_DEPTH = 4
const MAX_ARRAY_ITEMS = 64
const MAX_STRING_CHARS = 500
const TOP_LEVEL_KEYS = new Set(['version', 'mode', 'clean', 'dedup', 'diff'])
const ID_PATTERN = /^[a-z0-9]{8}$/

const newId = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 8)
const encoder = new TextEncoder()

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Bounds size and depth so the endpoint cannot be used as free row storage.
 * Depth is counted from the config root (0), which allows the real preset shape:
 * config → clean → columns → columnName → rule.
 */
function isBoundedValue(value: unknown, depth: number): boolean {
  if (depth > MAX_DEPTH) return false
  if (typeof value === 'string') return value.length <= MAX_STRING_CHARS
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'boolean' || value === null) return true
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_ITEMS) return false
    return value.every((item) => isBoundedValue(item, depth + 1))
  }
  if (isPlainObject(value)) {
    return Object.values(value).every((item) => isBoundedValue(item, depth + 1))
  }
  return false
}

function isValidConfig(config: Record<string, unknown>, mode: string): boolean {
  if (config.version !== 1) return false
  if (Object.keys(config).some((key) => !TOP_LEVEL_KEYS.has(key))) return false
  if (config.mode !== undefined && config.mode !== mode) return false
  return isBoundedValue(config, 0)
}

const app = new Hono<{ Bindings: Bindings }>().basePath('/api')

app.get('/health', (c) => c.json({ ok: true }))

app.post('/presets', async (c) => {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'invalid_json' }, 400)
  }
  if (!isPlainObject(body)) return c.json({ error: 'invalid_body' }, 400)

  const { title, mode, config } = body
  if (typeof title !== 'string') return c.json({ error: 'invalid_title' }, 400)
  const trimmedTitle = title.trim()
  if (trimmedTitle.length < 3 || trimmedTitle.length > 100) {
    return c.json({ error: 'invalid_title' }, 400)
  }
  if (mode !== 'clean' && mode !== 'diff') return c.json({ error: 'invalid_mode' }, 400)
  if (!isPlainObject(config)) return c.json({ error: 'invalid_config' }, 400)
  if (!isValidConfig(config, mode)) return c.json({ error: 'invalid_config' }, 400)

  const configJson = JSON.stringify(config)
  if (encoder.encode(configJson).length > MAX_CONFIG_BYTES) {
    return c.json({ error: 'config_too_large' }, 400)
  }

  const id = newId()
  const createdAt = Math.floor(Date.now() / 1000)

  try {
    await c.env.DB.prepare(
      'INSERT INTO presets (id, title, mode, config_json, created_at, access_count) VALUES (?, ?, ?, ?, ?, 0)',
    )
      .bind(id, trimmedTitle, mode, configJson, createdAt)
      .run()
  } catch {
    return c.json({ error: 'internal_error' }, 500)
  }

  return c.json({ id, url: `/?preset=${id}` }, 201)
})

app.get('/presets/:id', async (c) => {
  const id = c.req.param('id')
  if (!ID_PATTERN.test(id)) return c.json({ error: 'invalid_id' }, 400)

  let row: PresetRow | null
  try {
    row = await c.env.DB.prepare(
      'SELECT id, title, mode, config_json FROM presets WHERE id = ?',
    )
      .bind(id)
      .first<PresetRow>()
  } catch {
    return c.json({ error: 'internal_error' }, 500)
  }
  if (!row) return c.json({ error: 'not_found' }, 404)

  // Statistics only: a failed counter update must not break the lookup.
  await c.env.DB.prepare('UPDATE presets SET access_count = access_count + 1 WHERE id = ?')
    .bind(id)
    .run()
    .catch(() => undefined)

  let config: unknown
  try {
    config = JSON.parse(row.config_json)
  } catch {
    return c.json({ error: 'internal_error' }, 500)
  }

  return c.json({ id: row.id, title: row.title, mode: row.mode, config })
})

app.onError((_err, c) => c.json({ error: 'internal_error' }, 500))

export const onRequest: PagesFunction<Bindings> = (context) =>
  app.fetch(context.request, context.env)
