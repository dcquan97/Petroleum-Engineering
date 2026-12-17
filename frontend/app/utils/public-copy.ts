import type { Collection } from '../../shared/public-content.ts'
import type { PublicPage } from '../../shared/site-routes.ts'
import type { PageText } from '../../shared/visual-page.ts'
import type { WebsiteDraft } from '../../shared/website.ts'

type SectionCopy = {
  title: string
  description: string
  topics?: { title: string, description: string }[]
  collection?: Collection
  empty?: string
}

export const homeCopy = {
  title: 'Petroleum Engineering',
  description: 'Explore the programme, laboratory work and career paths.',
  programmeLink: 'View programme',
  studyLink: 'Study and admissions',
  exploreTitle: 'Explore petroleum engineering',
  topics: [
    { page: 'programme', title: 'Programme overview', description: 'Explore the engineering concepts behind processing, transport and energy systems.' },
    { page: 'research', title: 'Research', description: 'Browse reviewed research information as it becomes available.' },
    { page: 'news', title: 'News and events', description: 'Find published notices and events as they become available.' },
  ],
} as const satisfies { topics: readonly { page: PublicPage, title: string, description: string }[], [key: string]: unknown }

export const sections: Record<Exclude<PublicPage, 'home'>, SectionCopy> = {
  about: {
    title: 'About the programme',
    description: 'Petroleum engineering brings together fluid mechanics, thermodynamics and systems design to study how energy and materials move through industrial processes.',
    topics: [
      { title: 'Engineering fundamentals', description: 'Use physical principles and quantitative models to reason about fluids, heat and materials.' },
      { title: 'Design and responsibility', description: 'Consider safety, reliability and environmental impact in engineering decisions.' },
    ],
  },
  programme: {
    title: 'Programme',
    description: 'Explore core concepts in petroleum engineering and their connections to industrial systems. The topics below describe the discipline in general.',
    collection: 'programme',
    empty: 'No reviewed programme information has been published.',
    topics: [
      { title: 'Process design', description: 'Apply mass and energy balances to understand process flows.' },
      { title: 'Fluids and transport', description: 'Study fluid behaviour, pressure losses and flow through pipes and equipment.' },
      { title: 'Refining and gas processing', description: 'Explore principles of separation, treatment and conversion.' },
      { title: 'Simulation and analysis', description: 'Use models to explore how operating conditions affect system performance.' },
      { title: 'Materials and safety', description: 'Consider corrosion, containment and methods for assessing industrial hazards.' },
      { title: 'Energy systems', description: 'Explore how energy efficiency and lower-carbon technologies influence engineering choices.' },
    ],
  },
  study: {
    title: 'Study with us',
    description: 'Explore the scientific and mathematical foundations relevant to petroleum engineering.',
    topics: [
      { title: 'Preparing to study', description: 'Mathematics, physics and chemistry provide a starting point for learning about engineering systems.' },
      { title: 'Admissions information', description: 'Approved entry requirements, dates and application instructions are currently unavailable.' },
    ],
  },
  research: {
    title: 'Research & innovation',
    description: 'Explore selected research in petroleum engineering, catalysis and process design.',
    collection: 'research',
    empty: 'No reviewed research items have been published.',
  },
  people: {
    title: 'People',
    description: 'Find published profiles in the petroleum engineering directory.',
    collection: 'people',
    empty: 'No reviewed profiles have been published.',
  },
  global: {
    title: 'Global & industry',
    description: 'Find published information about international collaboration and exchanges.',
    collection: 'global',
    empty: 'No reviewed collaboration information has been published.',
  },
  alumni: {
    title: 'Students & alumni',
    description: 'Find published alumni stories and notices.',
    collection: 'alumni',
    empty: 'No reviewed alumni items have been published.',
  },
  news: {
    title: 'News & events',
    description: 'Read published announcements and event information.',
    collection: 'news',
    empty: 'No reviewed news or events have been published.',
  },
  impact: {
    title: 'Data & impact',
    description: 'Find reviewed information about the outcomes and impact of petroleum engineering activity.',
    collection: 'impact',
    empty: 'No reviewed impact information has been published.',
  },
  contact: {
    title: 'Contact',
    description: 'Contact the Faculty Office with questions about the Petroleum Engineering programme.',
  },
}

// Verified against the current DUT institutional directory.
export const contactOffice = {
  title: 'Faculty Office',
  email: 'k.hmts@dut.udn.vn',
  institution: 'University of Science and Technology, The University of Danang',
  streetAddress: '54 Nguyễn Lương Bằng, Liên Chiểu Ward',
  cityAddress: 'Da Nang, Vietnam',
  directory: 'https://dut.udn.vn/Tintuc/Gioithieu/id/146',
  formNotice: 'This page does not have a contact form. Please email the Faculty Office.',
} as const

export const publicUi = {
  nav: 'Main navigation',
  contactInformation: 'Contact information for this website.',
  contactLink: 'Visit the contact page',
  menu: 'Menu',
  unavailable: 'Published information is temporarily unavailable.',
  source: 'View source',
  academicDetails: 'Details',
  evidenceReviewed: 'Evidence reviewed',
  postMissing: 'Article not found',
  postMissingDescription: 'This article is unavailable or has not been published.',
  postUnavailable: 'Article temporarily unavailable',
  backToNews: 'Back to news',
}

export function sectionIntro(slug: Exclude<PublicPage, 'home'>, page: PageText | null, website: WebsiteDraft | null) {
  const section = sections[slug]
  const contact = slug === 'contact' ? website : null
  return {
    title: page?.visualLayout ? page.title : section.title,
    description: (page?.visualLayout && page.summary) || contact?.contact_text
      || (contact?.contact_url ? publicUi.contactInformation : section.description),
  }
}
