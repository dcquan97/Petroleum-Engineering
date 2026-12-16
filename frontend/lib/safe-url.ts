export function hasAsciiControl(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index)
    if (code < 32 || code === 127) return true
  }
  return false
}

export function safeHttpsUrl(value: unknown): URL | undefined {
  if (typeof value !== 'string' || value.length > 2048 || (/[\s\\]/.test(value) || hasAsciiControl(value)) || !value.startsWith('https://')) return
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password) return url
  } catch {
    return
  }
}
