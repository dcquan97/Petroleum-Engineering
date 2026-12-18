import { isFrontendPreviewBuild } from './preview.ts'

export const stagingBranch = 'staging/netlify-cms-v1'
const selfHostedStaging = {
  mode: 'staging',
  siteOrigin: 'https://petroleum-staging.xtremepc.vn',
  apiOrigin: 'https://petroleum-api-staging.xtremepc.vn',
} as const

type Environment = Readonly<Record<string, string | undefined>>
export type CmsBuild =
  | { mode: 'standard' | 'preview' }
  | { mode: 'staging', siteOrigin: string, apiOrigin: string }

function canonicalHttpsOrigin(value: string | undefined): string | undefined {
  if (!value) return
  try {
    const url = new URL(value)
    const dnsHost = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/.test(url.hostname)
    if (url.protocol === 'https:' && dnsHost && url.port !== '0' && value === url.origin) return url.origin
  } catch {
    // Invalid origins keep the candidate closed.
  }
}

export function resolveCmsBuild(env: Environment): CmsBuild {
  // A dedicated local release must not inherit CI/Netlify selectors. The
  // exact staging origins are embedded in the built artifact, not supplied by
  // the deploy command or learned from arbitrary forwarded headers.
  if (env.CMS_SELFHOST_STAGING !== undefined) {
    if (env.CMS_SELFHOST_STAGING !== 'true' || env.NETLIFY !== undefined
      || env.BRANCH !== undefined || env.CONTEXT !== undefined
      || env.CMS_STAGING_CANDIDATE !== undefined || env.CMS_STAGING_OPT_IN !== undefined
      || env.CMS_STAGING_SITE_ORIGIN !== undefined || env.CMS_STAGING_API_ORIGIN !== undefined
      || ![undefined, 'false'].includes(env.CMS_FRONTEND_PREVIEW)) return { mode: 'preview' }
    return selfHostedStaging
  }

  const stagingRequested = env.BRANCH === stagingBranch || env.CMS_STAGING_CANDIDATE !== undefined
    || env.CMS_STAGING_OPT_IN !== undefined
  if (!stagingRequested) return { mode: isFrontendPreviewBuild(env) ? 'preview' : 'standard' }

  if (env.BRANCH !== stagingBranch || env.CMS_STAGING_CANDIDATE !== 'true' || env.CMS_STAGING_OPT_IN !== 'true'
    || ![undefined, 'false'].includes(env.CMS_FRONTEND_PREVIEW)
    || (env.CONTEXT !== 'production' && env.CONTEXT !== 'branch-deploy')) return { mode: 'preview' }

  const siteOrigin = canonicalHttpsOrigin(env.CMS_STAGING_SITE_ORIGIN)
  const apiOrigin = canonicalHttpsOrigin(env.CMS_STAGING_API_ORIGIN)
  if (!siteOrigin || !apiOrigin || siteOrigin === apiOrigin) return { mode: 'preview' }

  return { mode: 'staging', siteOrigin, apiOrigin }
}

type CmsRuntimeShape = {
  stagingEnabled: unknown
  frontendPreview: unknown
  adminPreviewBlocked: unknown
  adminEnabled: unknown
  adminOrigin: string
  apiUpstream: string
  apiAllowInsecureHttp: unknown
  publicContentEnabled: unknown
  public: { siteOrigin: string, allowIndexing: unknown, indexingBlocked: unknown }
}

export function applyCmsBuildPolicy<T extends CmsRuntimeShape>(build: CmsBuild, config: T) {
  if (build.mode === 'standard' && String(config.stagingEnabled) !== 'true') return config

  const active = build.mode === 'staging' && String(config.stagingEnabled) === 'true'
    && String(config.frontendPreview) === 'false' && String(config.adminPreviewBlocked) === 'false'
    && String(config.apiAllowInsecureHttp) === 'false' && String(config.public.allowIndexing) === 'false'
    && config.adminOrigin === build.siteOrigin && config.apiUpstream === build.apiOrigin
    && config.public.siteOrigin === build.siteOrigin

  return {
    ...config,
    frontendPreview: !active,
    adminPreviewBlocked: !active,
    adminEnabled: active && String(config.adminEnabled) === 'true',
    adminOrigin: active ? config.adminOrigin : '',
    apiUpstream: active ? config.apiUpstream : '',
    apiAllowInsecureHttp: false,
    publicContentEnabled: active && String(config.publicContentEnabled) === 'true',
    public: { ...config.public, siteOrigin: active ? config.public.siteOrigin : '', allowIndexing: false, indexingBlocked: true },
  }
}

// Use only for the two public News endpoints. Other CMS routes and the
// standard/preview behavior remain governed by their original feature flags.
export function applyCmsNewsPolicy<T extends CmsRuntimeShape>(build: CmsBuild, config: T) {
  const resolved = applyCmsBuildPolicy(build, config)
  return build.mode === 'staging' && resolved.frontendPreview === false
    ? { ...resolved, publicContentEnabled: true }
    : resolved
}
