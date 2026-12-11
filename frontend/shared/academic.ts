export const academicKinds = ['faculty', 'programme', 'research_theme', 'publication', 'impact_indicator'] as const
export type AcademicKind = typeof academicKinds[number]

export const academicCollections = {
  people: ['faculty'],
  programme: ['programme'],
  research: ['research_theme', 'publication'],
  impact: ['impact_indicator'],
} as const satisfies Record<string, readonly AcademicKind[]>

export function isAcademicKind(value: unknown): value is AcademicKind {
  return academicKinds.some(kind => value === kind)
}

export function collectionAcademicKinds(collection: string): readonly AcademicKind[] | undefined {
  return Object.hasOwn(academicCollections, collection)
    ? academicCollections[collection as keyof typeof academicCollections]
    : undefined
}
