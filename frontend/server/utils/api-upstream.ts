const privateOrigins = ['http://backend:3000', 'http://localhost:3000', 'http://127.0.0.1:3000']

export function upstreamOptions(config: { apiUpstream: string, apiAllowInsecureHttp: unknown, frontendPreview?: unknown }) {
  if (String(config.frontendPreview) === 'true') return { origin: '', allowInsecureHttp: false }

  return {
    origin: config.apiUpstream,
    allowInsecureHttp: String(config.apiAllowInsecureHttp) === 'true' && process.env.NETLIFY !== 'true',
  }
}

export function upstreamOrigin(value: string, allowInsecureHttp: boolean): URL {
  const url = new URL(value)
  const privateHttp = allowInsecureHttp && privateOrigins.includes(url.origin)
  if (
    (url.protocol !== 'https:' && !privateHttp)
    || url.username || url.password || url.pathname !== '/' || url.search || url.hash
  ) {
    throw new Error('Invalid API upstream origin')
  }
  return url
}

export async function readBytes(response: Response, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = response.body?.getReader()
  if (!reader) throw new Error('Missing upstream response body')

  let length = 0
  const chunks: Uint8Array[] = []
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      length += chunk.value.byteLength
      if (length > limit) {
        void reader.cancel().catch(() => {})
        throw new Error('Upstream response exceeds limit')
      }
      chunks.push(chunk.value)
    }
  } finally {
    reader.releaseLock()
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

export async function readJson(response: Response, limit: number): Promise<unknown> {
  return JSON.parse(new TextDecoder().decode(await readBytes(response, limit))) as unknown
}
