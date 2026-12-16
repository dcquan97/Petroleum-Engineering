import type { PublicPage } from '../../shared/site-routes.ts'

export const navigationLabels: Record<PublicPage, string> = {
  home: 'Home', about: 'About', programme: 'Programme', study: 'Study & Careers',
  research: 'Research & Innovation', people: 'People', global: 'Global & Industry',
  alumni: 'Students & Alumni', news: 'News & Events', impact: 'Data & Impact', contact: 'Contact',
}

export const navigationRows = [
  { kind: 'shortcuts', pages: ['home', 'study', 'alumni', 'impact', 'contact'] },
  { kind: 'core', pages: ['about', 'programme', 'research', 'people', 'global', 'news'] },
] as const satisfies readonly { kind: string, pages: readonly PublicPage[] }[]

export const audienceLinks = [
  { page: 'research', label: 'I am a researcher' },
  { page: 'global', label: 'I represent a university' },
  { page: 'global', label: 'I am an employer' },
  { page: 'study', label: 'I am a student or alumnus' },
] as const

export const footerLinks = [
  { page: 'alumni', label: 'Student stories' },
  { page: 'news', label: 'News & events' },
  { page: 'people', label: 'Meet our experts' },
  { page: 'global', label: 'Collaborate with us' },
] as const

export const competencies = [
  { title: 'Process & equipment design', description: 'Equipment sizing, piping and process design.', colour: '#19a5c4', path: 'M8 3h8v18H8zM8 9h8M8 15h8' },
  { title: 'Refining, gas & plant operations', description: 'Operate and troubleshoot industrial units.', colour: '#f28c28', path: 'M3 7l5 5-5 5M10 7l5 5-5 5M19 4v16' },
  { title: 'Simulation & process optimisation', description: 'Model, control and improve plant performance.', colour: '#1fb6c9', path: 'M3 20V4M3 20h18M6 15l5-5 3 3 6-7' },
  { title: 'Pipelines, corrosion & asset integrity', description: 'Transport systems, corrosion and protection.', colour: '#d4a017', path: 'M3 12h4M17 12h4', circle: [12, 12, 5] },
  { title: 'HSE & process safety', description: 'Risk assessment, safe design and operations.', colour: '#e5484d', path: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z' },
  { title: 'Hydrogen & renewable energy', description: 'Low-carbon fuels and sustainable energy systems.', colour: '#2f9e62', path: 'M20 4v16', circle: [9, 12, 6] },
] as const
