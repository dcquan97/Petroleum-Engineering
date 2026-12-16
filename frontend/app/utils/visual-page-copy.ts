import type { HomeSettings, VisualLayout } from '../../lib/visual-page.ts'
import { homeSections } from '../../lib/visual-page.ts'
import type { PublicPage } from '../../lib/site-routes.ts'
import { competencies } from './parity-copy.ts'
import { homeCopy, sections } from './public-copy.ts'

export function defaultHomeSettings(): HomeSettings {
  return {
    sections: homeSections.map(kind => ({ kind, visible: true })),
    heroLabel: '',
    heroImage: '',
    heroAlt: '',
    actions: [
      { label: homeCopy.programmeLink, target: '/programme' },
      { label: 'Contact us', target: '/contact' },
    ],
    competencyTitle: 'What our engineers learn',
    competencyIntro: 'Core petroleum engineering topics for students, employers and prospective partners.',
    cards: competencies.map(({ title, description }) => ({ title, description })),
  }
}

export function defaultLayout(page: PublicPage): VisualLayout {
  return page === 'home' ? { version: 1, home: defaultHomeSettings() } : { version: 1, bodyVisible: true }
}

export function defaultPageFields(page: PublicPage) {
  const copy = page === 'home' ? homeCopy : sections[page]
  return { title: copy.title, summary: copy.description, body: '' }
}
