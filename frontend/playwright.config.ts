import { defineConfig } from '@playwright/test'

import { browserTestOrigin } from './scripts/browser-test-env.ts'

const baseURL = browserTestOrigin(process.env.CMS_E2E_ORIGIN)

export default defineConfig({
  testDir: './e2e',
  use: { baseURL },
  workers: 1,
  projects: [
    { name: 'chromium-desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    { name: 'webkit-mobile', use: { browserName: 'webkit', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
})
