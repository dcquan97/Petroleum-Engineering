#!/usr/bin/env bash
# Runner-only. Input images and their locked dependencies must already be local.
set -euo pipefail
umask 077

fail() { printf '%s\n' "$*" >&2; exit 1; }
[[ $# == 1 || $# == 2 ]] || fail 'Usage: run-p0-acceptance.sh /path/to/candidate [browser|armed-netlify|npm-audit|full]'
mode=${2:-full}
case "$mode" in browser|armed-netlify|npm-audit|full) ;; *) fail 'Unknown acceptance mode.' ;; esac
candidate=$(cd "$1" && pwd -P)
overlay=$(cd -- "$(dirname -- "$0")" && pwd -P)
case "$candidate,$overlay" in *$'\n'*) fail 'Invalid source path.' ;; esac
[[ "$candidate" != *,* && "$overlay" != *,* ]] || fail 'Source paths must not contain commas.'
[[ -s "$candidate/frontend/package-lock.json" && -s "$candidate/backend/Gemfile.lock" ]] || fail 'Candidate lockfiles missing.'
[[ ! -e "$candidate/.git" && ! -e "$candidate/frontend/node_modules" ]] || fail 'Use a clean exported candidate, not a working checkout.'
for source in "$candidate/frontend" "$candidate/backend"; do
  [[ -z $(find "$source" -name '.env' -o -name '.env.*' ! -name '.env.example' -o -name '.npmrc' -o -name '.bundle' -o -name 'master.key') ]] ||
    fail 'Unexpected local configuration in the candidate export.'
done

: "${P0_NODE_TEST_IMAGE:?Local locked Node/Playwright image required}"
images=("$P0_NODE_TEST_IMAGE")
if [[ "$mode" == browser || "$mode" == full ]]; then
  : "${P0_FRONTEND_IMAGE:?Local candidate node-server image required}"
  : "${P0_RUBY_TEST_IMAGE:?Local locked Ruby test image required}"
  : "${P0_POSTGRES_IMAGE:?Local PostgreSQL 17.9 image required}"
  images+=("$P0_FRONTEND_IMAGE" "$P0_RUBY_TEST_IMAGE" "$P0_POSTGRES_IMAGE")
fi
[[ -z ${DOCKER_HOST:-} ]] || fail 'Select the local rootless Docker context without a DOCKER_HOST override.'
endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}' "$(docker context show)")
[[ "$endpoint" == unix://* && -S ${endpoint#unix://} ]] || fail 'Use the local rootless Docker socket.'
[[ $(stat -Lc '%u' -- "${endpoint#unix://}") == "$EUID" ]] || fail 'Run as the rootless socket owner so bind paths are accessible.'
docker info --format '{{json .SecurityOptions}}' | grep -q 'name=rootless' || fail 'Rootless Docker required.'
for image in "${images[@]}"; do
  [[ "$image" =~ (^|@)sha256:[a-f0-9]{64}$ ]] || fail 'Images must be pinned by digest or local image ID.'
  docker image inspect "$image" >/dev/null || fail 'A pinned image is not available locally.'
done

work=$(mktemp -d)
nonce=$(openssl rand -hex 6)
project="petroleum-p0-$nonce"
network="$project-net"
containers=()
network_created=false
cleanup() {
  if ((${#containers[@]})); then docker rm -fv "${containers[@]}" >/dev/null 2>&1 || true; fi
  if "$network_created"; then docker network rm "$network" >/dev/null 2>&1 || true; fi
  rm -rf -- "$work"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
result=0
gate() {
  local label=$1
  shift
  if "$@"; then
    printf 'PASS %s\n' "$label"
  else
    local status=$?
    printf 'FAIL %s (exit %s)\n' "$label" "$status" >&2
    if [[ "$result" == 0 ]]; then result=$status; fi
  fi
}

input=(--mount "type=bind,src=$candidate/frontend,dst=/candidate/frontend,readonly"
       --mount "type=bind,src=$candidate/backend,dst=/candidate/backend,readonly")
node_container() {
  local container_network=$1
  shift
  docker run --pull=never --rm -i --network "$container_network" "${input[@]}" --workdir /app \
    "$@" --entrypoint sh "$P0_NODE_TEST_IMAGE" -eu -c '
      test "$(node -p process.versions.node)" = 24.24.0
      cp -R /candidate/frontend/. .
      cmp -s package-lock.json /opt/p0/frontend/package-lock.json
      cp -a /opt/p0/frontend/node_modules .
      node -e "process.exit(require(\"@playwright/test/package.json\").version === \"1.57.0\" ? 0 : 1)"
      exec sh -eu -s
    '
}

if [[ "$mode" == armed-netlify ]]; then
  node_container none <<'ARMED'
export BRANCH=staging/netlify-cms-v1 CONTEXT=branch-deploy NETLIFY=true NITRO_PRESET=netlify
export CMS_STAGING_CANDIDATE=true CMS_STAGING_OPT_IN=true CMS_FRONTEND_PREVIEW=false
export CMS_STAGING_SITE_ORIGIN=https://cms.p0.test:8443 CMS_STAGING_API_ORIGIN=https://api.p0.test:9443
export NUXT_PUBLIC_ALLOW_INDEXING=false NUXT_ADMIN_ENABLED=false NUXT_PUBLIC_CONTENT_ENABLED=false
node --input-type=module -e 'import {resolveCmsBuild} from "./shared/staging.ts";
  const build = resolveCmsBuild(process.env); if (build.mode !== "staging") process.exit(1)'
npm run build
test -d dist
functions=.netlify/functions-internal
test -n "$(find "$functions" -type f \( -name '*.mjs' -o -name '*.js' \) -print -quit)"
for origin in "$CMS_STAGING_SITE_ORIGIN" "$CMS_STAGING_API_ORIGIN"; do
  grep -rFq --include='*.mjs' --include='*.js' -- "$origin" "$functions"
done
printf '%s\n' 'Armed staging preset artifacts contain both disposable HTTPS origins.'
ARMED
  exit $?
fi

if [[ "$mode" == npm-audit ]]; then
  : "${P0_AUDIT_OUTPUT:?An empty private directory under the socket owner is required}"
  audit_output=$(cd "$P0_AUDIT_OUTPUT" && pwd -P)
  [[ "$audit_output" != *,* && $(stat -c '%u:%a' "$audit_output") == "$EUID:700" ]] || fail 'Expected a private audit output directory.'
  [[ -z $(find "$audit_output" -mindepth 1 -print -quit) ]] || fail 'Audit output directory must be empty.'
  node_container bridge --mount "type=bind,src=$audit_output,dst=/audit" <<'NPM_AUDIT'
umask 077
result=0
npm ls --all --json >/audit/installed-tree.json 2>/audit/installed-tree.stderr || result=1
for scope in production all; do
  set --
  if [ "$scope" = production ]; then set -- --omit=dev; fi
  status=0
  npm audit --json "$@" --registry=https://registry.npmjs.org --userconfig=/dev/null --globalconfig=/dev/null \
    >"/audit/$scope.json" 2>"/audit/$scope.stderr" || status=$?
  printf '%s\n' "$status" >"/audit/$scope.exit"
  node -e 'const fs=require("node:fs"); const r=JSON.parse(fs.readFileSync(process.argv[1]));
    if (r.error || !r.metadata?.vulnerabilities) process.exit(2);
    console.log(JSON.stringify({scope:process.argv[2], counts:r.metadata.vulnerabilities}))' "/audit/$scope.json" "$scope" || result=1
  if [ "$status" -ne 0 ]; then result=1; fi
done
exit "$result"
NPM_AUDIT
  exit $?
fi

db="$project-db"
request_db="petroleum_cms_${nonce}_request_test"
db_user="p0_$nonce"
db_password=$(openssl rand -hex 24)
printf 'POSTGRES_DB=%s\nPOSTGRES_USER=%s\nPOSTGRES_PASSWORD=%s\n' "$request_db" "$db_user" "$db_password" > "$work/postgres.env"
write_rails_env() {
  printf 'RAILS_ENV=test\nRACK_ENV=test\nBUNDLE_GEMFILE=/work/Gemfile\nBUNDLE_FROZEN=true\nBUNDLE_WITHOUT=\nCMS_TEST_DATABASE_URL=postgresql://%s:%s@db/%s\n' \
    "$db_user" "$db_password" "$1" > "$2"
}
write_rails_env "$request_db" "$work/request.env"

docker network create --driver bridge --internal "$network" >/dev/null
network_created=true
docker run --pull=never --detach --name "$db" --network "$network" --network-alias db \
  --tmpfs /var/lib/postgresql/data --env-file "$work/postgres.env" "$P0_POSTGRES_IMAGE" >/dev/null
containers+=("$db")
for ((attempt=0; attempt<45; attempt++)); do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U "$db_user" -d "$request_db" >/dev/null 2>&1; then break; fi
  sleep 1
done
[[ $(docker exec "$db" psql -XAt -U "$db_user" -d "$request_db" -c 'SHOW server_version_num') == 170009 ]] || fail 'Expected PostgreSQL 17.9.'

rails_container() {
  local env_file=$1
  shift
  docker run --pull=never --network "$network" "${input[@]}" --env-file "$env_file" --workdir /work \
    "$@" --entrypoint sh "$P0_RUBY_TEST_IMAGE" -eu -c '
      test "$(ruby -e "print RUBY_VERSION")" = 3.4.8
      cp -R /candidate/backend/. .
      cmp -s Gemfile.lock /opt/p0/Gemfile.lock
      bundle check >/dev/null
      ruby -r ./test/support/runner_preflight -e "RunnerPreflight.validate!(ENV)"
      if [ -f /p0-boot.sh ]; then exec sh -eu /p0-boot.sh; fi
      exec sh -eu -s
    '
}

if [[ "$mode" == full ]]; then
gate rails-migrations-and-minitest rails_container "$work/request.env" --rm -i <<'RAILS'
verify_layout() {
  EXPECT_LAYOUT="$1" bundle exec rails runner '
    expected = ENV.fetch("EXPECT_LAYOUT") == "present"
    ActiveRecord::Base.connection_pool.with_connection do |db|
      column = db.column_exists?(:content_items, :visual_layout, :jsonb)
      constraint = db.check_constraint_exists?(:content_items, name: "content_items_visual_layout")
      abort "Unexpected visual layout schema" unless column == expected && constraint == expected
    end'
}
bundle exec rails db:migrate
verify_layout present
printf '%s\n' 'Migration 20261212000000: up verified'
VERSION=20261212000000 bundle exec rails db:migrate:down
verify_layout absent
printf '%s\n' 'Migration 20261212000000: rollback verified'
VERSION=20261212000000 bundle exec rails db:migrate:up
verify_layout present
printf '%s\n' 'Migration 20261212000000: reapply verified'
ruby bin/test-backend
RAILS
gate brakeman rails_container "$work/request.env" --rm -i <<'BRAKEMAN'
bundle exec brakeman --no-pager
BRAKEMAN


gate netlify-preview-artifact node_container none <<'NETLIFY'
CONTEXT=deploy-preview NETLIFY=true NITRO_PRESET=netlify CMS_FRONTEND_PREVIEW=true \
  NUXT_PUBLIC_ALLOW_INDEXING=false NUXT_ADMIN_ENABLED=false NUXT_PUBLIC_CONTENT_ENABLED=false npm run build
test -d dist
test -n "$(find .netlify/functions-internal -type f \( -name '*.mjs' -o -name '*.js' \) -print -quit)"
printf '%s\n' 'Netlify preview artifact verified: dist and internal function bundle'
NETLIFY

# The scanner and its two ecosystem advisory databases are prepared in the test image.
gate scoped-lockfile-audit node_container none <<'AUDIT'
export OSV_SCANNER_LOCAL_DB_CACHE_DIRECTORY=/opt/p0/osv-db
test -d "$OSV_SCANNER_LOCAL_DB_CACHE_DIRECTORY"
osv-scanner scan source --offline --offline-vulnerabilities \
  --lockfile=/app/package-lock.json --lockfile=/candidate/backend/Gemfile.lock
AUDIT
fi

cms_origin=https://cms.p0.test:8443
api_origin=https://api.p0.test:9443
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=Petroleum-P0-Test-CA \
  -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' -addext 'keyUsage=critical,keyCertSign,cRLSign' \
  -keyout "$work/ca.key" -out "$work/ca.crt" >/dev/null 2>&1
openssl req -newkey rsa:2048 -nodes -subj /CN=cms.p0.test -keyout "$work/tls.key" -out "$work/tls.csr" >/dev/null 2>&1
printf 'subjectAltName=DNS:cms.p0.test,DNS:api.p0.test\nextendedKeyUsage=serverAuth\nbasicConstraints=critical,CA:FALSE\n' > "$work/tls.ext"
openssl x509 -req -in "$work/tls.csr" -CA "$work/ca.crt" -CAkey "$work/ca.key" -CAcreateserial \
  -days 1 -extfile "$work/tls.ext" -out "$work/tls.crt" >/dev/null 2>&1
# The proven frontend image runs as an unprivileged user.
chmod 644 "$work/ca.crt"
chmod 600 "$work/ca.key" "$work/tls.key"

cat > "$work/proxy.cjs" <<'PROXY'
const fs = require('node:fs')
const http = require('node:http')
const https = require('node:https')
const tls = { key: fs.readFileSync('/tls.key'), cert: fs.readFileSync('/tls.crt') }
for (const [port, host, upstream] of [[8443, 'cms.p0.test', 'web'], [9443, 'api.p0.test', 'rails']]) {
  https.createServer(tls, (request, response) => {
    if (request.headers.host !== `${host}:${port}` || !request.url.startsWith('/')) {
      response.writeHead(400).end()
      return
    }
    const headers = { ...request.headers }
    for (const name of Object.keys(headers)) {
      if (name === 'forwarded' || name.startsWith('x-forwarded-') || name === 'x-real-ip') delete headers[name]
    }
    headers['x-forwarded-proto'] = 'https'
    headers['x-forwarded-host'] = request.headers.host
    const connection = http.request({ hostname: upstream, port: 3000, path: request.url, method: request.method, headers, agent: false }, reply => {
      response.writeHead(reply.statusCode, reply.headers)
      reply.pipe(response)
    })
    connection.on('error', () => response.writeHead(502).end())
    request.pipe(connection)
  }).listen(port, '0.0.0.0')
}
PROXY

proxy="$project-tls"
docker run --pull=never --detach --name "$proxy" --network "$network" --network-alias cms.p0.test --network-alias api.p0.test \
  --mount "type=bind,src=$work/tls.crt,dst=/tls.crt,readonly" --mount "type=bind,src=$work/tls.key,dst=/tls.key,readonly" \
  --mount "type=bind,src=$work/proxy.cjs,dst=/proxy.cjs,readonly" --entrypoint node "$P0_NODE_TEST_IMAGE" /proxy.cjs >/dev/null
containers+=("$proxy")

cat > "$work/boot.sh" <<'BOOT'
bundle exec rails db:migrate
bundle exec rails runner '
  Site.transaction do
    site = Site.create!(slug: ENV.fetch("CMS_E2E_SITE"), name: "Disposable P0 fixture")
    { "publisher" => "", "editor" => "EDITOR_", "site_admin" => "SITE_ADMIN_" }.each do |role, prefix|
      user = User.create!(email: ENV.fetch("CMS_E2E_#{prefix}EMAIL"), password: ENV.fetch("CMS_E2E_#{prefix}PASSWORD"))
      Membership.create!(site: site, user: user, role: role)
    end
  end'
exec bundle exec puma -C config/puma.rb
BOOT

scope=${P0_BROWSER_SCOPE:-full}
[[ "$scope" == full || "$scope" == focused ]] || fail 'Unknown browser scope.'
spec_mounts=()
for spec in academic cms visual-pages website-media; do
  source="$overlay/$spec.spec.ts"
  if [[ ! -f "$source" ]]; then source="$overlay/../../frontend/e2e/$spec.spec.ts"; fi
  [[ -f "$source" ]] || fail "Missing test overlay: $spec.spec.ts."
  spec_mounts+=(--mount "type=bind,src=$source,dst=/p0-$spec.spec.ts,readonly")
done
for engine in chromium-desktop webkit-mobile; do
  browser_db="petroleum_cms_${nonce}_${engine%%-*}_test"
  docker exec "$db" createdb -U "$db_user" "$browser_db"
  write_rails_env "$browser_db" "$work/rails.env"
  site="p0-$nonce-${engine%%-*}"
  {
    printf 'CMS_E2E_WRITE=true\nCMS_E2E_VISUAL_PAGES=true\nCMS_E2E_SITE=%s\nCMS_E2E_WEBSITE_SITE=%s\nCMS_E2E_ORIGIN=%s\n' "$site" "$site" "$cms_origin"
    for role in '' EDITOR_ SITE_ADMIN_; do
      printf 'CMS_E2E_%sEMAIL=%s@fixture.test\nCMS_E2E_%sPASSWORD=%s\n' "$role" "p0-${role,,}$nonce" "$role" "$(openssl rand -hex 24)"
    done
  } > "$work/browser.env"
  printf 'CMS_PUBLIC_SITE_SLUG=%s\nCMS_ADMIN_ORIGIN=%s\nSECRET_KEY_BASE=%s\n' "$site" "$cms_origin" "$(openssl rand -hex 64)" >> "$work/rails.env"

  rails="$project-${engine%%-*}-rails"
  web="$project-${engine%%-*}-web"
  rails_container "$work/rails.env" --detach --name "$rails" --network-alias rails --env-file "$work/browser.env" \
    --mount "type=bind,src=$work/boot.sh,dst=/p0-boot.sh,readonly" >/dev/null
  containers+=("$rails")
  docker run --pull=never --detach --name "$web" --network "$network" --network-alias web \
    --mount "type=bind,src=$work/ca.crt,dst=/p0-ca.crt,readonly" -e NODE_EXTRA_CA_CERTS=/p0-ca.crt \
    -e NUXT_API_UPSTREAM="$api_origin" -e NUXT_ADMIN_ORIGIN="$cms_origin" -e NUXT_PUBLIC_SITE_ORIGIN="$cms_origin" \
    -e NUXT_ADMIN_ENABLED=true -e NUXT_PUBLIC_CONTENT_ENABLED=true -e NUXT_PUBLIC_ALLOW_INDEXING=false \
    "$P0_FRONTEND_IMAGE" >/dev/null
  containers+=("$web")

  gate "$engine" node_container "$network" --shm-size 512m --env-file "$work/browser.env" -e P0_ENGINE="$engine" -e P0_API_ORIGIN="$api_origin" -e P0_BROWSER_SCOPE="$scope" \
    --mount "type=bind,src=$work/ca.crt,dst=/p0-ca.crt,readonly" -e NODE_EXTRA_CA_CERTS=/p0-ca.crt \
    "${spec_mounts[@]}" \
    --mount "type=bind,src=$overlay/p0-visual-boundaries.spec.ts,dst=/p0-visual-boundaries.spec.ts,readonly" <<'BROWSER'
cp /p0-ca.crt /usr/local/share/ca-certificates/p0-runner.crt
update-ca-certificates >/dev/null
mkdir -p "$HOME/.pki/nssdb"
if ! certutil -L -d "sql:$HOME/.pki/nssdb" >/dev/null 2>&1; then
  certutil -N -d "sql:$HOME/.pki/nssdb" --empty-password
fi
certutil -A -d "sql:$HOME/.pki/nssdb" -n p0-runner -t 'C,,' -i /p0-ca.crt
cp /p0-visual-boundaries.spec.ts e2e/
for spec in academic cms visual-pages website-media; do
  cp "/p0-$spec.spec.ts" "e2e/$spec.spec.ts"
done
node --input-type=module <<'JS'
import { spawnSync } from 'node:child_process'
import { browserTestEnvironment } from './scripts/browser-test-env.ts'
const env = browserTestEnvironment(process.env, true)
let ready = false
let readiness = {}
for (let attempt = 0; attempt < 60 && !ready; attempt++) {
  try {
    const api = await fetch(`${env.P0_API_ORIGIN}/api/v1/health/ready`, { signal: AbortSignal.timeout(1500) })
    const session = await fetch(`${env.CMS_E2E_ORIGIN}/api/v1/admin/session`, { signal: AbortSignal.timeout(1500) })
    const body = session.ok ? await session.json() : null
    readiness = { railsHttp: api.status, sessionHttp: session.status, anonymous: body?.identity === null }
    ready = api.ok && session.ok && body?.identity === null && /^[A-Za-z0-9_-]{43}$/.test(body.csrfToken)
  } catch (error) {
    readiness = { ...readiness, transport: error.cause?.code ?? error.name }
  }
  if (!ready) await new Promise(resolve => setTimeout(resolve, 1000))
}
if (!ready) throw new Error(`Trusted HTTPS readiness failed: ${JSON.stringify(readiness)}`)
const focused = env.P0_BROWSER_SCOPE === 'focused'
const matching = focused ? ['e2e/cms.spec.ts', 'e2e/visual-pages.spec.ts', 'e2e/website-media.spec.ts'] : []
const targetCount = focused ? 7 : 14
const result = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test',
  `--project=${env.P0_ENGINE}`, '--reporter=json', ...matching], { env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
const redactions = Object.entries(env).filter(([key, value]) => /(?:PASSWORD|SECRET|TOKEN|DATABASE_URL|CMS_E2E_.*EMAIL|CMS_E2E_.*SITE$)/i.test(key) && typeof value === 'string' && value.length >= 4)
  .map(([, value]) => value).sort((a, b) => b.length - a.length)
function sanitize(message) {
  for (const value of redactions) message = message.replaceAll(value, '[redacted]')
  return message.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '').replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b/gi, '[fixture-id]')
    .replace(/\b[A-Za-z0-9_-]{43,}\b/g, '[redacted]')
    .replace(/([?&][^=\s]+)=([^&\s]+)/g, '$1=[redacted]')
}
function summarize(messages, limit = 6) {
  let count = 0
  const seen = new Set()
  for (const message of messages) {
    for (const line of sanitize(message).split(/\r?\n/)) {
      const text = line.replace(/[\x00-\x1f\x7f]/g, '').trim()
      if (!text || /^at |^\d+ \||^\||Call log:|https?:\/\/[^\s/]+@|authorization|cookie|csrf.?token|password|secret/i.test(text)) continue
      const detail = text.slice(0, 180)
      if (seen.has(detail)) continue
      seen.add(detail)
      console.error(detail)
      if (++count === limit) return
    }
  }
}
let report
try { report = JSON.parse(result.stdout) } catch {
  summarize([result.error?.message, result.stderr].filter(Boolean))
  console.error('Playwright did not produce a test report.')
  process.exitCode = result.status || 1
}
if (report) {
  const { expected, unexpected, flaky, skipped } = report.stats
  console.log(JSON.stringify({ project: env.P0_ENGINE, scope: env.P0_BROWSER_SCOPE, targetCount, expected, unexpected, flaky, skipped }))
  if (result.status !== 0 || expected !== targetCount || unexpected || flaky || skipped) {
    summarize((report.errors ?? []).map(error => error.message).filter(Boolean))
    function failingStep(steps = []) {
      for (const step of steps) {
        const nested = failingStep(step.steps)
        if (nested || step.error) return nested ?? step
      }
    }
    function collect(suite) {
      for (const spec of suite.specs ?? []) for (const test of spec.tests ?? []) {
        if (test.status === 'expected') continue
        const file = (spec.file ?? suite.file ?? '').split(/[/\\]/).at(-1)
        const location = /^[\w.-]+\.spec\.[cm]?[jt]s$/.test(file) ? file : 'unknown spec'
        const line = Number.isInteger(spec.line) ? spec.line : '?'
        const title = sanitize(spec.title).replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, 160)
        console.error(`${location}:${line} [${test.status}] ${title}`)
        const failedAttempt = (test.results ?? []).findLast(attempt => ['failed', 'timedOut', 'interrupted'].includes(attempt.status))
        const steps = failedAttempt?.steps ?? []
        const failure = failingStep(steps)
        const step = failure ?? steps.at(-1)
        if (step?.title) {
          const stepLine = Number.isInteger(step.location?.line) ? step.location.line : line
          const stepTitle = sanitize(step.title).replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, 140)
          console.error(`${location}:${stepLine} ${failure ? 'Failed step' : 'Last recorded step'}: ${stepTitle}`)
        }
        const messages = (test.results ?? []).flatMap(attempt => attempt.errors?.length ? attempt.errors : [attempt.error])
          .map(error => error?.message).filter(Boolean)
        if (failure?.error?.message) messages.unshift(failure.error.message)
        summarize(messages, step?.title ? 4 : 5)
      }
      for (const child of suite.suites ?? []) collect(child)
    }
    for (const suite of report.suites ?? []) collect(suite)
    process.exitCode = result.status || 1
  }
}
JS
BROWSER
  docker rm -fv "$web" "$rails" >/dev/null
done
exit "$result"
