<script lang="ts">
import { defineComponent, h } from 'vue'
import type { PropType, VNodeChild } from 'vue'
import { articleHttpsUrl, parseArticleDocument, parseArticleImage } from '~~/lib/article-document'
import type { ArticleDocument, ArticleNode } from '~~/lib/article-document'

import ArticleMediaFigure from './ArticleMediaFigure.vue'

const tags = { paragraph: 'p', bulletList: 'ul', orderedList: 'ol', listItem: 'li' } as const
const marks = { bold: 'strong', italic: 'em', underline: 'u' } as const

function renderNode(node: ArticleNode, preview: boolean, assetIds: Record<string, number>): VNodeChild {
  if (node.type === 'articleImage') {
    const image = parseArticleImage(node.attrs)
    return image ? h(ArticleMediaFigure, { image, preview, assetId: assetIds[image.key] }) : null
  }
  if (node.type === 'hardBreak') return h('br')
  if (node.type === 'text') {
    return (node.marks ?? []).reduceRight<VNodeChild>((text, mark) => {
      if (mark.type !== 'link') return h(marks[mark.type], [text])
      const url = articleHttpsUrl(mark.attrs?.href)
      if (!url) return text
      if (preview) return h('span', { class: 'site-text-link' }, [text])
      return h('a', { class: 'site-text-link', href: url.href, rel: 'noreferrer noopener' }, [text])
    }, node.text ?? '')
  }
  const children = (node.content ?? []).map(child => renderNode(child, preview, assetIds))
  switch (node.type) {
    case 'doc': return children
    case 'heading': {
      const level = node.attrs?.level
      const tag = level === 4 ? 'h4' : level === 3 ? 'h3' : 'h2'
      return h(tag, children)
    }
    case 'orderedList': return h('ol', { start: node.attrs?.start }, children)
    default: return h(tags[node.type], children)
  }
}

export default defineComponent({
  props: {
    document: Object as PropType<ArticleDocument>,
    paragraphs: { type: Array as PropType<string[]>, default: () => [] },
    preview: Boolean,
    coverPostSlug: { type: String, default: undefined },
    assetIds: { type: Object as PropType<Record<string, number>>, default: () => ({}) },
  },
  setup(props) {
    return () => {
      const parsed = parseArticleDocument(props.document)
      const body = parsed
        ? parsed.document.doc.content?.map(node => renderNode(node, props.preview, props.assetIds))
        : props.paragraphs.map(paragraph => h('p', { class: 'whitespace-pre-line' }, paragraph))
      const cover = parsed?.document.version === 2 ? parsed.document.cover : undefined
      if (cover) {
        body?.unshift(h(ArticleMediaFigure, { image: cover, preview: props.preview, assetId: props.assetIds[cover.key], coverPostSlug: props.coverPostSlug }))
      }
      return h('div', { class: 'article-document space-y-5 leading-relaxed' }, body)
    }
  },
})
</script>

<style>
.article-document :is(ul, ol) { padding-inline-start: 1.75rem; }
.article-document ul { list-style: disc; }
.article-document ol { list-style: decimal; }
.article-document li > :is(ul, ol) { margin-block-start: .35rem; }
.article-document li + li { margin-block-start: .35rem; }
.article-document :is(h2, h3, h4) { line-height: 1.25; font-weight: 700; }
.article-document h2 { font-size: 1.65rem; }
.article-document h3 { font-size: 1.35rem; }
.article-document h4 { font-size: 1.15rem; }
.article-document p:empty { min-height: 1em; }
</style>
