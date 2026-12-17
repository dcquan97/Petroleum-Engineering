import { parseArticleDocument } from './article-document.ts'
import { articlePreviewParagraphs } from './article-preview.ts'
import type { Item } from '../shared/admin.ts'
import type { PublicRecord } from '../shared/public-content.ts'

export function articleMatchesPublished(item: Item, record: PublicRecord): boolean {
  const draftDocument = parseArticleDocument(item.articleDocument)?.document
  return item.slug === record.slug && item.title === record.title && item.summary === record.summary
    && JSON.stringify(articlePreviewParagraphs(item.body)) === JSON.stringify(record.paragraphs)
    && JSON.stringify(draftDocument) === JSON.stringify(parseArticleDocument(record.articleDocument)?.document)
}
