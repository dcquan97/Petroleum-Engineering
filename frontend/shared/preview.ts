export function isFrontendPreviewBuild(env: Readonly<Record<string, string | undefined>>): boolean {
  return env.CMS_FRONTEND_PREVIEW === 'true'
    || env.CONTEXT === 'deploy-preview'
    || env.CONTEXT === 'branch-deploy'
    || env.BRANCH === 'preview/netlify-v1'
}

export function isAdminPage(path: string): boolean {
  return path === '/admin' || path.startsWith('/admin/')
}
