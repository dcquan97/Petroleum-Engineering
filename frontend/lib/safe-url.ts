export function safeHttpsUrl(value: unknown): URL | undefined {
  if (typeof value !== 'string' || value.length > 2048 || /[\s\u0000-\u001f\u007f\\]/.test(value) || !value.startsWith('https://')) return
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password) return url
  } catch {
    return
  }
}
