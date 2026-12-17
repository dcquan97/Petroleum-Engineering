import { articleHttpsUrl } from './article-document.ts'

const safe = new Set(['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'br', 'strong', 'em', 'u', 'a'])
const dropped = new Set(['script', 'style', 'iframe', 'object', 'embed', 'template', 'svg', 'math', 'noscript', 'img', 'video', 'audio', 'link', 'meta'])

// Parse into an inert template, never move the original elements to the editor.
export function cleanArticlePaste(html: string, document: Document): string {
  if (!html || html.length > 300_000) return ''
  const input = document.createElement('template')
  input.innerHTML = html
  const out = document.createElement('div')
  function append(node: ChildNode, target: HTMLElement, depth: number) {
    if (depth > 12) return
    if (node.nodeType === 3) {
      target.append(document.createTextNode(node.textContent ?? ''))
      return
    }
    if (node.nodeType !== 1) return
    const element = node as HTMLElement
    const original = element.localName
    if (dropped.has(original) || element.namespaceURI !== 'http://www.w3.org/1999/xhtml') return
    const tag = ({ b: 'strong', i: 'em', h1: 'h2', h5: 'h4', h6: 'h4', div: 'p' } as Record<string, string>)[original] ?? original
    const href = tag === 'a' ? articleHttpsUrl(element.getAttribute('href'))?.href : undefined
    const copy = safe.has(tag) && (tag !== 'a' || href) ? document.createElement(tag) : target
    if (copy !== target) {
      if (href) copy.setAttribute('href', href)
      const start = element.getAttribute('start')
      if (tag === 'ol' && start && /^[1-9]\d{0,2}$/.test(start)) copy.setAttribute('start', start)
      target.append(copy)
    }
    for (const child of element.childNodes) append(child, copy, depth + 1)
  }
  for (const node of input.content.childNodes) append(node, out, 0)
  return out.textContent?.trim() ? out.innerHTML : ''
}
