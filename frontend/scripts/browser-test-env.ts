const fixtureVariables = [
  'CMS_E2E_SITE',
  'CMS_E2E_EMAIL',
  'CMS_E2E_PASSWORD',
  'CMS_E2E_EDITOR_EMAIL',
  'CMS_E2E_EDITOR_PASSWORD',
  'CMS_E2E_WEBSITE_SITE',
  'CMS_E2E_SITE_ADMIN_EMAIL',
  'CMS_E2E_SITE_ADMIN_PASSWORD',
]

export function browserTestOrigin(value: string | undefined): string {
  let origin: URL | undefined
  try {
    origin = value ? new URL(value) : undefined
  } catch {
    // Report a fixed message below without exposing the input.
  }
  if (!origin || origin.protocol !== 'https:' ||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+test$/.test(origin.hostname) ||
    origin.port === '0' || (value !== origin.origin && value !== `${origin.origin}/`)) {
    throw new Error('Set CMS_E2E_ORIGIN to a canonical HTTPS origin in the disposable .test namespace.')
  }
  return origin.origin
}

export function browserTestEnvironment(env: NodeJS.ProcessEnv, write: boolean): NodeJS.ProcessEnv {
  const origin = browserTestOrigin(env.CMS_E2E_ORIGIN)
  if (write) {
    if (env.CMS_E2E_WRITE !== 'true') throw new Error('Set CMS_E2E_WRITE=true to opt into the disposable write profile.')
    const site = env.CMS_E2E_SITE ?? ''
    if (fixtureVariables.some(key => !env[key]) ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(site) ||
      site.length > 100 || site !== env.CMS_E2E_WEBSITE_SITE) {
      throw new Error('Provide all fixture roles and use the same disposable site for content, public reads and website tests.')
    }
  }

  const childEnv = { ...env, CMS_E2E_ORIGIN: origin, CMS_E2E_WRITE: write ? 'true' : 'false' } as NodeJS.ProcessEnv
  if (!write) for (const key of fixtureVariables) Reflect.deleteProperty(childEnv, key)
  return childEnv
}
