import { articlePreviewParagraphs } from './article-preview.ts'
import { safeHttpsUrl } from './safe-url.ts'
import { mediaPath } from '../shared/website.ts'

const blocks = ['paragraph', 'heading', 'bulletList', 'orderedList'] as const
const mediaBlocks = [...blocks, 'articleImage'] as const
const inline = ['text', 'hardBreak'] as const
const markTypes = ['bold', 'italic', 'underline', 'link'] as const

export type ArticleMark = { type: typeof markTypes[number], attrs?: { href: string } }
export type ArticleImage = { key: string, alt: string, caption: string }
export type ArticleSeo = { title: string, description: string }
export const articleMediaLimit = 12
export const articleAltLimit = 180
export const articleCaptionLimit = 300
export const articleSeoTitleLimit = 70
export const articleSeoDescriptionLimit = 160

export type ArticleNode = {
  type: typeof mediaBlocks[number] | typeof inline[number] | 'doc' | 'listItem'
  attrs?: Partial<ArticleImage> & { level?: 2 | 3 | 4, start?: number }
  text?: string
  marks?: ArticleMark[]
  content?: ArticleNode[]
}
export type ArticleDocument =
  | { version: 1, doc: ArticleNode }
  | { version: 2, doc: ArticleNode, cover?: ArticleImage, seo?: ArticleSeo }

function object(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

function keys(value: Record<string, unknown>, required: string[], optional: string[] = []): boolean {
  return required.every(key => Object.hasOwn(value, key))
    && Object.keys(value).every(key => required.includes(key) || optional.includes(key))
}

export function articleHttpsUrl(value: unknown): URL | undefined {
  if (typeof value !== 'string' || /[^\x21-\x7e]|["<>^`{|}]|%(?![0-9a-f]{2})/i.test(value)) return
  const authority = /^https:\/\/([^/?#:]+)(?::(\d+))?(?=[/?#]|$)/.exec(value)
  if (!authority || !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z](?:[a-z0-9-]*[a-z0-9])?$/i.test(authority[1] ?? '')
    || (authority[2] !== undefined && (Number(authority[2]) < 1 || Number(authority[2]) > 65535))) return
  return safeHttpsUrl(value)
}

function parseMarks(value: unknown): ArticleMark[] | undefined {
  if (!Array.isArray(value) || value.length > markTypes.length) return
  const marks: ArticleMark[] = []
  for (const entry of value) {
    const mark = object(entry)
    const type = markTypes.find(candidate => candidate === mark?.type)
    if (!mark || !type || marks.some(existing => existing.type === type)) return
    if (type === 'link') {
      const attrs = object(mark.attrs)
      if (!keys(mark, ['type', 'attrs']) || !attrs || !keys(attrs, ['href'])
        || typeof attrs.href !== 'string' || !articleHttpsUrl(attrs.href)) return
      marks.push({ type, attrs: { href: attrs.href } })
    } else {
      if (!keys(mark, ['type'])) return
      marks.push({ type })
    }
  }
  return marks
}

const characterCount = (text: string) => [...text].length

function boundedText(value: unknown, limit: number): value is string {
  return typeof value === 'string' && value.length <= limit * 2 && characterCount(value) <= limit
    && !/[\p{Cc}\p{Cs}<>]/u.test(value)
}

export function parseArticleImage(value: unknown): ArticleImage | undefined {
  const data = object(value)
  if (!data || !keys(data, ['key', 'alt', 'caption'])) return
  const { key, alt, caption } = data
  if (typeof key !== 'string' || !mediaPath(key) || !boundedText(alt, articleAltLimit)
    || !/[^\p{White_Space}]/u.test(alt) || !boundedText(caption, articleCaptionLimit)) return
  return { key, alt, caption }
}

function parseArticleSeo(value: unknown): ArticleSeo | undefined {
  const data = object(value)
  if (!data || !keys(data, ['title', 'description']) || !boundedText(data.title, articleSeoTitleLimit)
    || !boundedText(data.description, articleSeoDescriptionLimit)) return
  return { title: data.title, description: data.description }
}

export function parseArticleDocument(value: unknown): { document: ArticleDocument, body: string } | undefined {
  const envelope = object(value)
  if (!envelope || (envelope.version !== 1 && envelope.version !== 2)) return
  const richMedia = envelope.version === 2
  if (!keys(envelope, ['version', 'doc'], richMedia ? ['cover', 'seo'] : [])) return
  const cover = parseArticleImage(envelope.cover)
  const seo = parseArticleSeo(envelope.seo)
  if ((Object.hasOwn(envelope, 'cover') && !cover) || (Object.hasOwn(envelope, 'seo') && !seo)) return
  let remaining = 600
  let imageCount = cover ? 1 : 0
  const paragraphs: string[] = []

  function walk(value: unknown, allowed: readonly ArticleNode['type'][], depth: number): ArticleNode | undefined {
    if (depth > 10 || --remaining < 0) return
    const input = object(value)
    const type = allowed.find(candidate => candidate === input?.type)
    if (!input || !type) return
    if (type === 'text') {
      if (!keys(input, ['type', 'text'], ['marks']) || typeof input.text !== 'string'
        || !input.text || input.text.includes('\0') || input.text.length > 6000 || characterCount(input.text) > 3000) return
      const node: ArticleNode = { type, text: input.text }
      if (Object.hasOwn(input, 'marks')) {
        const marks = parseMarks(input.marks)
        if (!marks) return
        node.marks = marks
      }
      return node
    }
    if (type === 'articleImage') {
      const attrs = parseArticleImage(input.attrs)
      if (!keys(input, ['type', 'attrs']) || !attrs || ++imageCount > articleMediaLimit) return
      return { type, attrs }
    }
    if (type === 'hardBreak') return keys(input, ['type']) ? { type } : undefined
    const node: ArticleNode = { type }
    const textBlock = type === 'heading' || type === 'paragraph'
    if (type === 'heading') {
      const attrs = object(input.attrs)
      const level = attrs?.level
      if (!keys(input, ['type', 'attrs'], ['content']) || !attrs || !keys(attrs, ['level'])
        || (level !== 2 && level !== 3 && level !== 4)) return
      node.attrs = { level }
    } else if (type === 'orderedList') {
      if (!keys(input, ['type', 'content'], ['attrs'])) return
      if (Object.hasOwn(input, 'attrs')) {
        const attrs = object(input.attrs)
        const start = attrs?.start
        if (!attrs || !keys(attrs, ['start']) || typeof start !== 'number' || !Number.isInteger(start)
          || start < 1 || start > 999) return
        node.attrs = { start }
      }
    } else if (!keys(input, textBlock ? ['type'] : ['type', 'content'], textBlock ? ['content'] : [])) return

    const children = Object.hasOwn(input, 'content') ? input.content : []
    if (!Array.isArray(children) || children.length > remaining || (!textBlock && !children.length)
      || (type === 'listItem' && object(children[0])?.type !== 'paragraph')) return
    const allowedChildren = textBlock ? inline : type === 'bulletList' || type === 'orderedList' ? ['listItem'] as const : type === 'doc' && richMedia ? mediaBlocks : blocks
    const content: ArticleNode[] = []
    for (const child of children) {
      const parsed = walk(child, allowedChildren, depth + 1)
      if (!parsed) return
      content.push(parsed)
    }
    if (Object.hasOwn(input, 'content')) node.content = content
    if (textBlock) {
      const text = inlineText(content)
      if (characterCount(text) > 3000) return
      paragraphs.push(text)
    }
    return node
  }

  const doc = walk(envelope.doc, ['doc'], 1)
  if (!doc) return
  const document: ArticleDocument = richMedia ? { version: 2, doc } : { version: 1, doc }
  if (document.version === 2) {
    if (cover) document.cover = cover
    if (seo) document.seo = seo
  }
  const body = paragraphs.join('\n\n')
  const legacy = articlePreviewParagraphs(body)
  if (characterCount(body) > 24000 || legacy.length > 30 || legacy.some(text => characterCount(text) > 3000)) return
  const json = JSON.stringify(document).replace(/[<>&\u2028\u2029]/g, char => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)
  if (new TextEncoder().encode(json).length > 64 * 1024) return
  return { document, body }
}

function inlineText(content: ArticleNode[]): string {
  return content.map(node => node.type === 'hardBreak' ? '\n' : node.text ?? '').join('')
}

// Only used on local editor state. The renderer always requires the validated schema.
export function articlePlainText(document: ArticleDocument): string {
  const paragraphs: string[] = []
  const stack = [document.doc]
  while (stack.length) {
    const node = stack.pop()!
    if (node.type === 'paragraph' || node.type === 'heading') {
      paragraphs.push(inlineText(node.content ?? []))
    } else if (node.content) {
      for (let i = node.content.length - 1; i >= 0; i--) stack.push(node.content[i]!)
    }
  }
  return paragraphs.join('\n\n')
}

export function articleFromPlainText(body: string): ArticleDocument {
  return {
    version: 1,
    doc: {
      type: 'doc',
      content: body.split('\n\n').map((paragraph) => {
        const content: ArticleNode[] = []
        for (const [index, line] of paragraph.split('\n').entries()) {
          if (index) content.push({ type: 'hardBreak' })
          if (line) content.push({ type: 'text', text: line })
        }
        return content.length ? { type: 'paragraph', content } : { type: 'paragraph' }
      }),
    },
  }
}

export function articleSlug(title: string): string {
  return title.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100).replace(/-$/, '')
}

export function articleWordCount(body: string): number {
  let count = 0
  for (const segment of new Intl.Segmenter('vi', { granularity: 'word' }).segment(body)) {
    if (segment.isWordLike) count++
  }
  return count
}
