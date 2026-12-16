import type { ContentFields } from '../shared/admin.ts'
import { hasAsciiControl, safeHttpsUrl } from './safe-url.ts'
import { isPublicPage, publicPaths } from './site-routes.ts'
import type { PublicPage } from './site-routes.ts'

export const homeSections = ['stats', 'banner', 'body', 'competencies', 'pathways'] as const
export type HomeSection = typeof homeSections[number]
export type HomeSettings = {
  sections: { kind: HomeSection, visible: boolean }[]
  heroLabel: string
  heroImage: string
  heroAlt: string
  actions: { label: string, target: string }[]
  competencyTitle: string
  competencyIntro: string
  cards: { title: string, description: string }[]
}
export type VisualLayout = { version: 1, home?: HomeSettings, bodyVisible?: boolean }
export type PageText = Pick<ContentFields, 'title' | 'summary'> & { paragraphs: string[], visualLayout?: VisualLayout }

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

function exact(value: unknown, keys: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}

function text(value: unknown, limit: number, optional = false): value is string {
  return typeof value === 'string' && value.length <= limit && !hasAsciiControl(value)
    && (optional || value.trim().length > 0)
}

export function visualTarget(value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (Object.values(publicPaths).some(path => path === value)) return true
  const url = safeHttpsUrl(value)
  return !!url && url.port !== '0' && /^[\x21-\x7e]+$/.test(value)
    && /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(url.hostname)
}

export function parseVisualLayout(value: unknown, slug: PublicPage): VisualLayout | undefined {
  if (!isPublicPage(slug)) return
  if (slug !== 'home') {
    if (exact(value, ['version', 'bodyVisible']) && value.version === 1 && typeof value.bodyVisible === 'boolean') {
      return { version: 1, bodyVisible: value.bodyVisible }
    }
    return
  }

  if (!exact(value, ['version', 'home']) || value.version !== 1) return
  const home = value.home
  if (!exact(home, ['sections', 'heroLabel', 'heroImage', 'heroAlt', 'actions', 'competencyTitle', 'competencyIntro', 'cards'])) return
  const { sections, heroLabel, heroImage, heroAlt, actions, competencyTitle, competencyIntro, cards } = home
  if (!Array.isArray(sections) || sections.length !== homeSections.length
    || !sections.every(section => exact(section, ['kind', 'visible']) && homeSections.some(kind => kind === section.kind) && typeof section.visible === 'boolean')
    || new Set(sections.map(section => section.kind)).size !== sections.length
    || !text(heroLabel, 70, true) || !text(heroImage, 36, true) || (heroImage !== '' && !uuid.test(heroImage))
    || !text(heroAlt, 180, !heroImage)
    || !text(competencyTitle, 100) || !text(competencyIntro, 350, true)
    || !Array.isArray(actions) || actions.length > 3 || !actions.every(action => exact(action, ['label', 'target']) && text(action.label, 70) && visualTarget(action.target))
    || !Array.isArray(cards) || cards.length !== 6 || !cards.every(card => exact(card, ['title', 'description']) && text(card.title, 100) && text(card.description, 350))) return

  return { version: 1, home: { sections, heroLabel, heroImage, heroAlt, actions, competencyTitle, competencyIntro, cards } }
}

export function pageParagraphs(body: string): string[] {
  return body.split(/\r?\n[ \t]*\r?\n/).map(paragraph => paragraph.trim()).filter(Boolean)
}

export function validPageText(fields: ContentFields): boolean {
  const paragraphs = pageParagraphs(fields.body)
  return fields.title.trim().length > 0 && fields.title.length <= 180 && fields.summary.length <= 700
    && fields.body.length <= 24000 && ![fields.title, fields.summary, fields.body].some(value => value.includes('\0'))
    && paragraphs.length <= 30 && paragraphs.every(paragraph => paragraph.length <= 3000)
}
