import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { browserTestEnvironment } from './browser-test-env.ts'

const root = new URL('../', import.meta.url)
const lockPath = new URL('package-lock.json', root)
const cwd = fileURLToPath(root)
const [profile, ...extra] = process.argv.slice(2)

function fail(message) {
  console.error(message)
  process.exit(1)
}

if (extra.length || !['unit', 'browser-read', 'browser-write'].includes(profile)) {
  fail('Usage: node scripts/run-tests.mjs unit|browser-read|browser-write')
}
if (!existsSync(lockPath)) fail('package-lock.json is required.')

let args
let env
if (profile === 'unit') {
  const files = readdirSync(new URL('test/', root)).filter(name => name.endsWith('.test.mjs')).sort()
  if (!files.length) fail('No frontend unit tests were found.')
  args = ['--test', '--test-isolation=none', ...files.map(name => `test/${name}`)]
} else {
  try {
    env = browserTestEnvironment(process.env, profile === 'browser-write')
  } catch (error) {
    fail(error.message)
  }

  const packageDirectory = new URL('node_modules/@playwright/test/', root)
  const manifestPath = new URL('package.json', packageDirectory)
  const cli = new URL('cli.js', packageDirectory)
  if (!existsSync(manifestPath) || !existsSync(cli)) fail('Install locked Playwright dependencies in the test container first.')
  const installed = JSON.parse(readFileSync(manifestPath, 'utf8')).version
  const locked = JSON.parse(readFileSync(lockPath, 'utf8')).packages?.['node_modules/@playwright/test']?.version
  if (!locked || installed !== locked) fail('Installed Playwright does not match package-lock.json. Use npm ci in the test container.')

  args = [fileURLToPath(cli), 'test', '--config=playwright.config.ts', '--project=chromium-desktop', '--project=webkit-mobile']
}

const result = spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit' })
if (result.error || result.signal) fail('Unable to complete the selected frontend test profile.')
process.exit(result.status ?? 1)
