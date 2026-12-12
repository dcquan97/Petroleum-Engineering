<script setup lang="ts">
import type { WebsiteDraft } from '#shared/website'
import { publicPaths } from '~~/lib/site-routes'
import { sectionIntro, sections } from '~/utils/public-copy'

const props = defineProps<{ section: keyof typeof sections }>()
const section = sections[props.section]
const website = useState<WebsiteDraft | null>('public-website', () => null)
const [{ data: listing }, { data: result }] = await Promise.all([
  usePublishedList(section.collection),
  usePublishedPost(props.section, 'pages'),
])
const page = computed(() => result.value?.state === 'ready' ? result.value.record : null)
usePublicSeo(() => ({
  ...sectionIntro(props.section, page.value, website.value),
  path: publicPaths[props.section],
}))
</script>

<template>
  <PublicPageView :section="props.section" :page="page" :website="website" :listing="listing ?? undefined" />
</template>
