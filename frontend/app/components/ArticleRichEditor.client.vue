<script setup lang="ts">
import { Node } from '@tiptap/core'
import type { JSONContent } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { cleanArticlePaste } from '~~/lib/article-paste'
import { articleHttpsUrl, parseArticleImage } from '~~/lib/article-document'
import type { ArticleDocument, ArticleImage, ArticleMark, ArticleNode } from '~~/lib/article-document'

const model = defineModel<ArticleDocument>({ required: true })
const props = defineProps<{ disabled: boolean }>()
const transaction = ref(0)
const linkOpen = ref(false)
const linkValue = ref('')
const linkError = ref('')
const pickerOpen = ref(false)
const selectedImage = ref<ArticleImage>()
const imageButton = useTemplateRef<HTMLButtonElement>('imageButton')
const linkInput = useTemplateRef<HTMLInputElement>('linkInput')
const linkButton = useTemplateRef<HTMLButtonElement>('linkButton')

// A separate group confines media to the document root, outside lists and paragraphs.
const ArticleRoot = Node.create({ name: 'doc', topNode: true, content: '(block | articleImage)+' })
const ArticleImageBlock = Node.create({
  name: 'articleImage',
  atom: true,
  addAttributes: () => ({
    key: { default: '', rendered: false },
    alt: { default: '', rendered: false },
    caption: { default: '', rendered: false },
  }),
  // The editor uses a selectable placeholder. Only the preview fetches image bytes.
  renderHTML: ({ node }) => ['div', { class: 'article-image-placeholder', contenteditable: 'false' },
    [node.attrs.alt, node.attrs.caption].filter(Boolean).join(' · ')],
})

// StarterKit's link and ordered list add default presentation attrs. Persist only
// the semantic fields of the document. All incoming API data uses the closed parser.
function editorNode(value: JSONContent): ArticleNode {
  const type = value.type as ArticleNode['type']
  const node: ArticleNode = { type }
  if (value.text !== undefined) node.text = value.text
  if (type === 'text' && value.marks?.length) {
    node.marks = value.marks.map((mark): ArticleMark => mark.type === 'link'
      ? { type: 'link', attrs: { href: typeof mark.attrs?.href === 'string' ? mark.attrs.href : '' } }
      : { type: mark.type as ArticleMark['type'] })
  }
  if (type === 'articleImage') {
    node.attrs = { key: value.attrs?.key, alt: value.attrs?.alt, caption: value.attrs?.caption }
  }
  if (type === 'heading') node.attrs = { level: value.attrs?.level }
  if (type === 'orderedList' && typeof value.attrs?.start === 'number' && value.attrs.start !== 1) {
    node.attrs = { start: value.attrs.start }
  }
  if (value.content?.length) node.content = value.content.map(editorNode)
  return node
}

const editor = useEditor({
  content: model.value.doc,
  editable: !props.disabled,
  extensions: [StarterKit.configure({
    document: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    trailingNode: false,
    heading: { levels: [2, 3, 4] },
    link: {
      autolink: false,
      linkOnPaste: false,
      openOnClick: false,
      isAllowedUri: value => !!articleHttpsUrl(value),
    },
  }), ArticleRoot, ArticleImageBlock],
  editorProps: {
    attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Nội dung văn bản' },
    transformPastedHTML: html => cleanArticlePaste(html, document),
    handleDOMEvents: {
      paste: (view, event) => {
        const clipboard = event.clipboardData
        const html = clipboard?.getData('text/html')
        if (html && cleanArticlePaste(html, document)) return false
        event.preventDefault()
        const text = clipboard?.getData('text/plain')
        if (text) view.pasteText(text.slice(0, 24_000), event)
        return true
      },
    },
    handleDrop: (_view, event, _slice, moved) => {
      if (moved) return false
      event.preventDefault()
      return true
    },
  },
  onTransaction: () => { transaction.value++ },
  onUpdate: ({ editor }) => {
    const doc = editorNode(editor.getJSON())
    model.value = model.value.version === 2 || doc.content?.some(node => node.type === 'articleImage')
      ? { ...model.value, version: 2, doc }
      : { version: 1, doc }
  },
})

watch(() => props.disabled, disabled => editor.value?.setEditable(!disabled, false))
watch(model, (value) => {
  const current = editor.value
  if (!current || JSON.stringify(editorNode(current.getJSON())) === JSON.stringify(value.doc)) return
  current.commands.setContent(value.doc, { emitUpdate: false })
})

function openImages() {
  const selection = editor.value?.state.selection
  const node = selection?.$from.nodeAfter
  selectedImage.value = selection && node?.type.name === 'articleImage' && selection.to === selection.from + node.nodeSize
    ? parseArticleImage(node.attrs)
    : undefined
  pickerOpen.value = true
}

function closeImages() {
  pickerOpen.value = false
  selectedImage.value = undefined
  imageButton.value?.focus()
}

function removeImage() {
  const current = editor.value
  if (!current || props.disabled || !selectedImage.value) return
  const { selection } = current.state
  const node = selection.$from.nodeAfter
  if (node?.type.name !== 'articleImage' || selection.to !== selection.from + node.nodeSize) return
  current.chain().focus().deleteSelection().run()
  pickerOpen.value = false
}

function saveImage(image: ArticleImage) {
  const current = editor.value
  if (!current || props.disabled) return
  const { selection } = current.state
  const node = { type: 'articleImage', attrs: image }
  const selected = selection.$from.nodeAfter
  if (selectedImage.value && selected?.type.name === 'articleImage' && selection.to === selection.from + selected.nodeSize) {
    current.chain().focus().updateAttributes('articleImage', image).run()
  } else {
    const { $to } = selection
    const position = $to.depth ? $to.after(1) : $to.pos
    current.chain().focus().insertContentAt(position, node).run()
  }
  pickerOpen.value = false
}

const tools = [
  { key: 'h2', label: 'Tiêu đề cấp 2', caption: 'H2' },
  { key: 'h3', label: 'Tiêu đề cấp 3', caption: 'H3' },
  { key: 'h4', label: 'Tiêu đề cấp 4', caption: 'H4' },
  { key: 'bold', label: 'In đậm', caption: 'Đậm' },
  { key: 'italic', label: 'In nghiêng', caption: 'Nghiêng' },
  { key: 'underline', label: 'Gạch chân', caption: 'Gạch chân' },
  { key: 'bulletList', label: 'Danh sách dấu đầu dòng', caption: '• Danh sách' },
  { key: 'orderedList', label: 'Danh sách đánh số', caption: '1. Danh sách' },
  { key: 'undo', label: 'Hoàn tác', caption: 'Hoàn tác' },
  { key: 'redo', label: 'Làm lại', caption: 'Làm lại' },
] as const

type Tool = typeof tools[number]['key']

function headingLevel(key: Tool): 2 | 3 | 4 | undefined {
  if (key === 'h2') return 2
  if (key === 'h3') return 3
  if (key === 'h4') return 4
}

function runTool(key: Tool, execute: boolean) {
  const current = editor.value
  if (!current) return false
  const chain = execute ? current.chain().focus() : current.can().chain()
  const level = headingLevel(key)
  if (level) return chain.toggleHeading({ level }).run()
  switch (key) {
    case 'bold': return chain.toggleBold().run()
    case 'italic': return chain.toggleItalic().run()
    case 'underline': return chain.toggleUnderline().run()
    case 'bulletList': return chain.toggleBulletList().run()
    case 'orderedList': return chain.toggleOrderedList().run()
    case 'undo': return chain.undo().run()
    case 'redo': return chain.redo().run()
    default: return false
  }
}

function active(key: Tool) {
  const level = headingLevel(key)
  if (level) return editor.value?.isActive('heading', { level })
  if (key !== 'undo' && key !== 'redo') return editor.value?.isActive(key)
}

const toolbar = computed(() => {
  // Recompute selection, active marks and history after each transaction.
  void transaction.value
  return tools.map(tool => ({ ...tool, enabled: runTool(tool.key, false), active: active(tool.key) }))
})

async function openLink() {
  linkValue.value = editor.value?.getAttributes('link').href ?? ''
  linkError.value = ''
  linkOpen.value = true
  await nextTick()
  linkInput.value?.focus()
}

function closeLink() {
  linkOpen.value = false
  linkValue.value = ''
  linkError.value = ''
  linkButton.value?.focus()
}

function saveLink() {
  const href = articleHttpsUrl(linkValue.value.trim())
  if (!href) {
    linkError.value = 'Nhập URL HTTPS hợp lệ, không chứa thông tin đăng nhập.'
    return
  }
  editor.value?.chain().focus().extendMarkRange('link').setLink({ href: href.href }).run()
  linkOpen.value = false
}

function removeLink() {
  editor.value?.chain().focus().extendMarkRange('link').unsetLink().run()
  linkOpen.value = false
}
</script>

<template>
  <div v-if="editor" class="article-editor min-w-0 rounded border border-petroleum-line" aria-label="Trình soạn thảo bài viết">
    <div class="flex flex-wrap gap-1 border-b border-petroleum-line p-2" role="group" aria-label="Định dạng bài viết">
      <button v-for="tool in toolbar" :key="tool.key" class="article-tool" type="button"
        :aria-label="tool.label" :title="tool.label" :aria-pressed="tool.active" :disabled="disabled || !tool.enabled"
        @mousedown.prevent @click="runTool(tool.key, true)">{{ tool.caption }}</button>
      <button ref="linkButton" class="article-tool" type="button" :disabled="disabled"
        :aria-expanded="linkOpen" aria-controls="article-link-editor" @mousedown.prevent @click="openLink">Liên kết</button>
      <button ref="imageButton" class="article-tool" type="button" :disabled="disabled" :aria-expanded="pickerOpen"
        @mousedown.prevent @click="openImages">Ảnh nội dung</button>
    </div>
    <div v-if="linkOpen" id="article-link-editor" class="grid gap-2 border-b border-petroleum-line p-3" @keydown.esc.stop.prevent="closeLink">
      <label>URL liên kết (HTTPS)
        <input ref="linkInput" v-model="linkValue" type="url" maxlength="2048" @keydown.enter.prevent="saveLink">
      </label>
      <p v-if="linkError" role="alert">{{ linkError }}</p>
      <div class="flex flex-wrap gap-2">
        <button class="article-tool" type="button" @click="saveLink">Áp dụng</button>
        <button class="article-tool" type="button" @click="removeLink">Gỡ liên kết</button>
        <button class="article-tool" type="button" @click="closeLink">Đóng</button>
      </div>
    </div>
    <ArticleMediaPicker v-if="pickerOpen" :initial="selectedImage" :disabled="disabled"
      action="Áp dụng ảnh nội dung" @select="saveImage" @cancel="closeImages" />
    <button v-if="pickerOpen && selectedImage" type="button" class="article-tool" :disabled="disabled"
      @click="removeImage">Gỡ ảnh nội dung đã chọn</button>
    <p class="px-3 pt-2 text-sm">Dán giữ tiêu đề, danh sách và liên kết HTTPS. Dùng Ctrl/⌘ + Shift + V để dán văn bản thuần.</p>
    <EditorContent :editor="editor" class="article-document" />
  </div>
</template>

<style scoped>
.article-editor :deep(.tiptap) {
  min-height: 18rem;
  outline-offset: -3px;
  overflow-wrap: anywhere;
  padding: clamp(.75rem, 3vw, 1.75rem);
  white-space: pre-wrap;
}
.article-editor :deep(.tiptap > * + *) { margin-top: .8rem; }
.article-editor :deep(.tiptap a) { color: var(--pe-link); text-decoration: underline; }
.article-editor :deep(.article-image-placeholder) { padding: .65rem; border: 1px dashed currentColor; cursor: pointer; }
.article-editor :deep(.ProseMirror-selectednode) { outline: 2px solid currentColor; }
.article-tool { min-height: 2.5rem; padding: .35rem .6rem; border: 1px solid transparent; border-radius: .4rem; }
.article-tool[aria-pressed="true"], .article-tool:hover:not(:disabled) { border-color: currentColor; }
.article-tool:disabled { opacity: .5; }
</style>
