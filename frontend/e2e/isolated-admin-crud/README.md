# Admin feedback browser fixture

Runs the built Nuxt app against an in-memory synthetic upstream. Do not load
the upstream shim in any deployment. No production requests or records are used.

1. Build: `CMS_SELFHOST_STAGING=true npm run build`.
2. Create a disposable test certificate:
   `openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=petroleum-staging.xtremepc.vn' -addext 'subjectAltName=DNS:petroleum-staging.xtremepc.vn' -keyout /tmp/petro-key.pem -out /tmp/petro-cert.pem`.
3. Set absolute paths for `QA_PLAYWRIGHT` (the installed playwright/index.mjs),
   `QA_CHROMIUM`, `QA_TLS_KEY`, `QA_TLS_CERT`. Optionally set `QA_SCREENSHOT_DIR`
   to an existing directory to capture the screenshots.
4. Run `node e2e/isolated-admin-crud/browser-feedback.mjs .output/server/index.mjs`.
