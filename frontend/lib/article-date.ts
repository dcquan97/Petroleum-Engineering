const publicationDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function articlePublicationDate(value?: string): string | undefined {
  if (!value) return
  const date = new Date(value)
  if (Number.isFinite(date.getTime())) return publicationDateFormatter.format(date)
}
