// Mirror ContentItem#paragraphs, including Ruby's horizontal blanks and String#strip.
export function articlePreviewParagraphs(body: string): string[] {
  return body.split(/\r?\n[\t\p{Zs}]*\r?\n/u)
    .map(paragraph => paragraph.replace(/^[\0\t-\r ]+|(?<![\0\t-\r ])[\0\t-\r ]+$/g, ''))
    .filter(paragraph => /[^\p{White_Space}]/u.test(paragraph))
}
