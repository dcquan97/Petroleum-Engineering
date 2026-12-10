# Petroleum Engineering — University CMS V1
## Codex development brief

Owner-approved architecture: Nuxt 4 / Vue 3 / TypeScript, Tailwind CSS 4 + Nuxt UI 4, Ruby on Rails 8.1, Ruby 3.4, PostgreSQL, Active Record, Pundit, Active Storage, REST API /api/v1, Docker Compose. Verify supported stable patch releases and compatibility; commit dependency lockfiles. No NestJS/Prisma. Prefer a modular monolith; do not introduce Redis, Elasticsearch or microservices without demonstrated need.

## Source and boundaries
- Baseline demo commit: 8d5b422b9a6b1a9e82f70ab66ff89aaa1a21d522.
- Work in a dedicated Petroleum-Engineering checkout on branch codex/university-cms-v1. Confirm repository identity and Git root before writing. Never use another project's workspace or database.
- Preserve root index.html and the working GitHub Pages demo until explicitly approved to replace it. No changes to main, production services, DNS or existing databases. No secrets, passwords, personal records, host paths or environment credentials in the public repository.
- Codex implements; review and acceptance are independent. Report actual test commands, results, changed files and limitations. Never claim a build or deployment succeeded without evidence.

## Baseline audit (static review; not runtime test)
- README and index.html constitute the static demo. HTML contains styles, markup templates, hash routing, client-side data store and admin editor.
- Public routes in index.html: home, about, programme, study, research, people, global, alumni, news, impact, contact; individual posts; admin.
- Lines 103–107 contain sample faculty, publication, partner and indicator datasets. Some rank bands conflict; never publish example rankings, DOI, affiliations or other academic claims as verified. Keep samples explicitly labelled in a demo-only fixture; production starts empty/unpublished until approved.
- Lines 146–156 implement the localStorage shim and an always-authorized demo user. Replace, not port, these mechanisms for real CMS.
- Lines 173–204 implement admin views for dashboard, posts, editor, site info, profile and team. Preserve user-facing functionality while introducing server-enforced authorization, durable storage and content revisions.
- Lines 205–211 implement hash navigation and demo contact form (nothing sent). Use real routes in Nuxt; preserve old hash links through a migration adapter where practical. Contact form must be disabled/labelled until an approved delivery path, privacy notice and abuse protection exist.

## Repository layout
- frontend/ — Nuxt app, public and admin layouts, typed API client, accessible components, test fixtures, Dockerfile.
- backend/ — Rails, controllers/models/policies/services, migrations, tests, Dockerfile.
- infrastructure/ — nginx templates, backup/restore scripts, local/staging runbooks.
- docs/ — decisions, schema/API spec, acceptance reports.
- compose.yaml — isolated local/staging app, DB and media volumes, optional worker; prod overlay only once verified. .env.example and .dockerignore; no credentials.
- netlify.toml — Netlify frontend build context and environment-dependent API routing; verify against actual Nuxt adapter and Netlify preview build. Never hardcode domains or credentials.

## Release milestones
1. M0 — baseline inventory, route/content mapping, dependency/version compatibility and initial architecture notes. Confirm correct checkout. Capture reference screenshots when browser available. Preserve demo.
2. M1 — bootstrap real Nuxt and Rails apps; PostgreSQL migrations; health/live and readiness endpoints; lockfiles; Dockerfiles and Compose with isolated named volumes and healthchecks. Add CI for lint, typecheck, tests, build and security scans; no deploy on CI. If sandbox cannot install dependencies or run Docker, report blocked rather than fabricating lockfiles/results.
3. M2 — migrate public pages and responsive visual identity to Nuxt layouts/components. English primary, Vietnamese translation-ready; proper page metadata, sitemap, canonical URLs from configuration, accessibility. Public SSR/hybrid rendering on Netlify or Docker; admin noindex, no shared cache, client-render if needed.
4. M3 — authentication, per-site authorization, audit and secure content CRUD. Data model: sites, users, memberships/roles, pages/posts, content translations/revisions, navigation, site settings, media; scope resources by site with DB constraints and explicit authorization. Initially one site, no full multitenancy UI. Roles: site admin, editor, publisher (document matrix and ensure editors cannot self-escalate). No publicly seeded admin accounts; bootstrap via protected operator command. Public endpoints only return published/approved records. Admin endpoints deny unauthenticated access and enforce policies for each record/action. Draft, preview, publish, unpublish, revision restore; audit actor/action/time. No sample records automatically published.
5. M4 — academic modules: faculty, programmes, publications, research themes, partners, impact indicators, news and events. Evidence URL, source, reviewed_at, reviewer, verification status; support valid DOI/ORCID links without inventing records. CMS-managed navigation and site branding. Tiptap structured content with server-side validation/sanitization and safe rendering; media uploads with type/size checks, authorization, safe filenames and private draft attachments.
6. M5 — deployment candidate and verification. Netlify preview for frontend, Docker for Rails/PostgreSQL. Also support self-hosted Nuxt Docker and future school domain. Same-origin /api/v1 via tested proxy/BFF to configurable HTTPS backend; preserve Set-Cookie, host/origin semantics, CSRF token and multipart uploads. Secure HttpOnly host-only session cookies, appropriate SameSite, login rotation, logout invalidation, rate limiting, CSRF on unsafe requests; no browser localStorage auth tokens. If proxy cannot meet tests, keep admin on a single HTTPS backend origin or use self-hosted same-origin deployment; do not weaken auth. No public DB port; backend secrets remain on server. No cache for admin/auth/private data. Readiness requires HTTPS endpoint reachable from Netlify, proper TLS and explicit trusted origins. Separate staging/production database, credentials, hostnames and volumes.
7. M6 — acceptance: lint/typecheck, unit + request/authorization tests (Minitest), Brakeman and dependency audit, Vitest/Playwright for actual login, role boundaries, draft not exposed, edit/publish visible in a second browser, logout, CSRF, uploads, SSR SEO, bilingual routes, mobile, restart persistence; Docker build + healthchecks; backup DB AND media, restore into isolated DB/volume and verify. Provide operations manual, migration and rollback plan; do not expose sample/unchecked content to public.

## Initial Codex task (M0–M1)
Read baseline source, map routes and demo data to implementation modules, then scaffold frontend and backend and prepare the Docker/Netlify configuration. Work in small reviewable changes. Use non-root runtime containers where possible, explicit version pins and environment-based configuration. No actual production deployment. Start by reporting Git root/origin/HEAD and whether toolchain dependencies are accessible; if scope is not the project, stop WORKSPACE_BLOCKED. Use tests and acceptance criteria above as checkpoints. No claims of PASS without actual evidence. Stop before touching existing production or privileged Docker operations.
