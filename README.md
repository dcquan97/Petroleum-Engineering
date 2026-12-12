# Petroleum Engineering — UD–DUT · CMS V1

Website chuyên ngành Kỹ thuật Dầu khí, phát triển từ demo HTML của Đoàn Trung Quân. Bản UI Parity chuyển giao diện gốc sang Nuxt, giữ hệ thống quản trị và lưu trữ Rails/PostgreSQL thay vì localStorage. Đây là bản **staging để nghiệm thu**, chưa phải website chính thức của trường.

## 1. Địa chỉ và phiên bản

- [Website staging](https://petroleum-engineering.netlify.app/)
- [Kiểm tra kết nối frontend](https://petroleum-engineering.netlify.app/api/v1/health/ready)
- [Kiểm tra API backend](https://petroleum-api-staging.xtremepc.vn/api/v1/health/ready)
- [Trang đăng nhập CMS](https://petroleum-engineering.netlify.app/admin/login) — chỉ mở sau khi bật tính năng và bảo vệ staging.
- [Demo thiết kế gốc](https://dcquan97.github.io/Petroleum-Engineering/) và [README demo gốc](docs/LEGACY-DEMO-README.md).
- Nhánh triển khai staging: `staging/netlify-cms-v1`. Nhánh `main` giữ demo nguyên bản; `preview/netlify-v1` chỉ xem frontend, không kết nối CMS.
- Commit staging đã được chủ dự án xác nhận healthcheck OK trước thay đổi UI: `2bc6338`. Bản UI Parity được định danh bởi commit chứa README này; xem Deploy details trên Netlify để xác nhận SHA thực tế đã publish.

## 2. Kiến trúc và phạm vi mã nguồn

```text
Browser (HTTPS)
  -> Netlify / Nuxt SSR + API BFF cùng origin
  -> HTTPS / Cloudflare / Nginx
  -> Rails API v1 / PostgreSQL staging + Active Storage
```

| Thành phần | Phiên bản / chức năng |
| --- | --- |
| Frontend | Nuxt 4.2, Vue 3.5, TypeScript 5.9, Tailwind 4.1, Nuxt UI 4.2 |
| Build | Node 24.11.1, npm 11, package-lock.json cố định |
| Backend | Ruby 3.4.8, Rails 8.1, Puma 7, Pundit |
| Dữ liệu | PostgreSQL 17.9, Active Storage; volume database và media riêng |
| Xác thực | Session cookie HttpOnly/Secure, CSRF và kiểm tra origin, phân quyền theo site |
| Test | Node test runner, Minitest; Playwright Chromium/WebKit |

Nhánh GitHub này chứa gói frontend và cấu hình Netlify; **không chứa checkout backend đầy đủ, compose backend, dữ liệu DB hay secrets**. Mã nguồn backend và tài liệu Docker đầy đủ phải lấy từ bản bàn giao riêng của người vận hành. Không thể khởi động toàn bộ backend chỉ từ nhánh GitHub public này.

```text
index.html                  Demo HTML gốc (không dùng cho Netlify Nuxt)
frontend/
  app/components/           Hero SVG, competency cards, menu, nội dung
  app/layouts/              Public và Admin
  app/pages/                11 trang public, news detail, CMS
  app/assets/css/            Theme, responsive, dark mode
  app/composables/           Session, API, theme
  server/api/v1/            BFF, proxy có giới hạn đường dẫn và method
  server/utils/             Chính sách staging, proxy, health
  shared/                   Kiểu dữ liệu, routing, bộ lọc
  test/                     Unit tests
  e2e/                      Browser tests
  scripts/                  Test launcher
  package-lock.json         Dependency lock
netlify.toml                Build / noindex
docs/LEGACY-DEMO-README.md   Tài liệu demo nguyên bản
```

Trong checkout backend riêng còn có `backend/`, `compose.yaml`, `docs/staging/compose.yaml`, `docs/staging/README.md` và báo cáo kỹ thuật `docs/UI-PARITY-REPORT.md`.

## 3. Phát triển frontend tại máy cá nhân

Cài Git, Node.js 24.11.1 (Node 24.x, tối thiểu 24.11.1) và npm 11.x. Không ghi token hoặc mật khẩu vào Git.

```bash
git clone --branch staging/netlify-cms-v1 https://github.com/dcquan97/Petroleum-Engineering.git
cd Petroleum-Engineering/frontend
npm ci --include=dev
npm run dev
```

Mở địa chỉ dev server do Nuxt hiển thị (thường là http://localhost:3000). Frontend mặc định không mở Admin hoặc nội dung CMS từ upstream. Không giả lập chế độ staging bằng cách nới kiểm tra origin. Dùng backend test riêng và cấu hình dev đã được duyệt khi cần thử dữ liệu.

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

Không thay lockfile tùy tiện. Chỉ chạy lint/typecheck/build và ghi kết quả sau khi thực sự thực hiện; không coi danh sách lệnh này là bằng chứng các lệnh đều đã PASS.

## 4. Netlify staging

Kết nối repository, chọn production branch của **site staging riêng** là `staging/netlify-cms-v1`. File `netlify.toml` đã đặt base `frontend`, build `npm ci --include=dev && npm run build && test -d dist`, publish `dist`, Nitro preset `netlify`, Node 24.11.1 và `CMS_STAGING_CANDIDATE=true`.

Project configuration → Environment variables → Add a variable → Import from a .env file. Áp dụng đúng context của site staging và scope Builds + Functions (hoặc All scopes). Hai origin phải chính xác, không dấu / cuối:

```dotenv
CMS_STAGING_OPT_IN=true
CMS_STAGING_SITE_ORIGIN=https://petroleum-engineering.netlify.app
CMS_STAGING_API_ORIGIN=https://petroleum-api-staging.xtremepc.vn
NUXT_STAGING_ENABLED=true
NUXT_ADMIN_ORIGIN=https://petroleum-engineering.netlify.app
NUXT_API_UPSTREAM=https://petroleum-api-staging.xtremepc.vn
NUXT_PUBLIC_SITE_ORIGIN=https://petroleum-engineering.netlify.app
NUXT_ADMIN_ENABLED=false
NUXT_PUBLIC_CONTENT_ENABLED=false
NUXT_PUBLIC_ALLOW_INDEXING=false
```

`CMS_STAGING_CANDIDATE` nằm trong TOML; `BRANCH` và `CONTEXT` do Netlify cung cấp, không giả mạo. Không bật `CMS_FRONTEND_PREVIEW`, `NUXT_FRONTEND_PREVIEW`, `NUXT_ADMIN_PREVIEW_BLOCKED` hoặc `NUXT_API_ALLOW_INSECURE_HTTP`. Sai nhánh, opt-in, origin hoặc runtime config sẽ đóng kết nối theo thiết kế. Deploy Preview không tương đương site staging tích hợp.

Deploys → Trigger deploy → Deploy project without cache. Kiểm branch, commit, trạng thái Published và healthcheck. Healthcheck 200 với JSON status ok chứng minh upstream health và kết nối DB tối thiểu, không chứng minh CMS đã lưu bài.

**Noindex không phải bảo vệ truy cập.** Phải thiết lập lớp kiểm soát truy cập cho site staging trước khi bật Admin. Sau khi kiểm chứng, bật riêng `NUXT_ADMIN_ENABLED=true` để thử Admin, và `NUXT_PUBLIC_CONTENT_ENABLED=true` chỉ khi cần công khai fixture trên site được bảo vệ. Redeploy khi thay đổi cấu hình. Không nhập thông tin thật trước nghiệm thu.

## 5. Backend Docker staging (checkout riêng, operator có quyền)

Dùng Docker Compose và môi trường Docker được cấp riêng cho Petroleum. Không dùng project/volume production hoặc stack demo cũ. Backend Rails chạy `RAILS_ENV=production` trên **dữ liệu staging**, không đồng nghĩa triển khai production chính thức. DB không publish cổng; Rails chỉ bind loopback 127.0.0.1:18082. Kiểm cổng, mạng và tên volume trước khi tạo mới.

Tệp env nằm ngoài Git, quyền đọc giới hạn (0600), các giá trị bí mật được tạo tại server:

| Biến | Giá trị hoặc mục đích |
| --- | --- |
| STAGING_POSTGRES_PASSWORD | Mật khẩu bootstrap PostgreSQL riêng |
| CMS_DATABASE_URL | DSN role ứng dụng petroleum_staging_app, DB petroleum_cms_staging, host db; mật khẩu được URI-encode |
| SECRET_KEY_BASE | Secret Rails riêng |
| CMS_ALLOWED_HOSTS | petroleum-api-staging.xtremepc.vn |
| CMS_ADMIN_ORIGIN | https://petroleum-engineering.netlify.app |
| CMS_PUBLIC_SITE_SLUG | petroleum-staging |
| STAGING_API_PORT | 18082, sau khi xác nhận cổng dành riêng |

Từ checkout backend đầy đủ, đặt `CMS_STAGING_ENV_FILE` trỏ đến file env staging thực. Các lệnh dưới đây giả định Docker context đã được operator xác nhận đúng. Với hệ thống đã chạy, **không lặp lại bước tạo DB/role**.

```bash
dc() {
  docker compose -p petroleum-cms-netlify-v1 \
    -f docs/staging/compose.yaml \
    --env-file "$CMS_STAGING_ENV_FILE" "$@"
}
dc config --quiet
dc ps -a
```

Chỉ trên instance mới và chưa có dữ liệu: `dc up -d --wait db`; tạo role ứng dụng không có superuser/createdb/createrole bằng `dc exec db createuser -U postgres --no-superuser --no-createdb --no-createrole --pwprompt petroleum_staging_app`; tạo DB bằng `dc exec db createdb -U postgres --owner petroleum_staging_app petroleum_cms_staging`. Mật khẩu role được nhập tương tác và phải khớp DSN.

```bash
dc build backend
dc run --rm --no-deps backend bundle exec rails db:migrate
dc up -d --no-deps backend
dc ps -a
dc logs --tail=40 backend
curl -fsS -H 'Host: petroleum-api-staging.xtremepc.vn' \
  -H 'X-Forwarded-Proto: https' \
  http://127.0.0.1:18082/api/v1/health/ready
```

Không chạy migration lại chỉ vì lỗi frontend. Không dùng `down -v`, không đổi mật khẩu DB bằng cách thay env trên volume cũ, không xóa dữ liệu. Che secrets trước khi chia sẻ log.

## 6. DNS, Nginx, HTTPS

- Cloudflare: trỏ hostname backend về origin được duyệt. Giữ SSL Full (strict); không hạ chế độ SSL toàn zone.
- Certbot cấp certificate riêng đúng hostname. Có thể dùng DNS-01: `certbot certonly --manual --preferred-challenges dns --cert-name petroleum-api-staging.xtremepc.vn -d petroleum-api-staging.xtremepc.vn`. Tạo TXT `_acme-challenge.petroleum-api-staging` với giá trị mới Certbot cung cấp; chỉ nhấn Enter sau khi truy vấn 1.1.1.1 và 8.8.8.8 trả đúng mã.
- Virtual host Nginx riêng dùng certificate và key của hostname này, không ghi đè cấu hình site khác. Chỉ proxy `/api/v1/` đến loopback 18082; giữ Host, đặt X-Forwarded-Proto=https và X-Forwarded-Port=443, bỏ Forwarded từ client, ghi đè các forwarding header; không cache API, giới hạn body phù hợp với upload 2 MiB.
- Kiểm tra `nginx -t` trước reload; kiểm tra local HTTPS bằng `curl --resolve petroleum-api-staging.xtremepc.vn:443:127.0.0.1 https://petroleum-api-staging.xtremepc.vn/api/v1/health/ready`, sau đó public backend rồi Netlify.
- Chứng chỉ hiện tại theo thông báo Certbot của operator hết hạn **12/03/2027**. Cấp thủ công DNS-01 chưa có tự động gia hạn. Cần cấu hình DNS plugin/hook dùng token giới hạn quyền DNS trong zone, giữ token ngoài Git, kiểm tra dry-run và reload Nginx sau khi gia hạn. Chưa xác nhận đã cấu hình tự động.
- Không mở cổng PostgreSQL/Rails trực tiếp ra Internet. Không dùng curl -k hoặc vô hiệu hóa TLS để coi test đạt.

## 7. Khởi tạo Admin và quản trị CMS

Chỉ thực hiện khi lớp hạn chế truy cập staging đã được xác nhận, DB đúng project và chưa có site fixture. Dùng TTY:

```bash
dc run --rm --no-deps backend bundle exec rails cms:bootstrap
```

Nhập slug `petroleum-staging` (khớp CMS_PUBLIC_SITE_SLUG), tên site thử nghiệm, email thử nghiệm và mật khẩu riêng 12–72 byte, xác nhận mật khẩu tại terminal. Lệnh dừng nếu site/user đã tồn tại. Không gửi mật khẩu qua chat hay Git. Chưa có màn hình tạo người dùng/đổi vai trò, không tự sửa DB để cấp quyền.

| Vai trò | Quyền chính trong site |
| --- | --- |
| editor | Tạo/sửa/xem trước nháp, xem/khôi phục phiên bản, gửi duyệt học thuật, tải tệp riêng |
| publisher | Quyền nội dung cùng site và duyệt/xuất bản/gỡ xuất bản, công khai PNG được phép |
| site_admin | Quyền publisher và quản trị cài đặt website/menu của site |

Đăng nhập bằng mã site + email + mật khẩu. Kiểm site đang làm việc. Màn hình Dashboard hiển thị thống kê từ API được phân quyền, tối đa 250 mục (có ghi chú giới hạn); biểu đồ theo tháng cập nhật, không phải ngày tạo. Tìm kiếm/lọc hiện áp dụng trên trang danh sách đã tải.

- Nội dung: tạo bản nháp Trang hoặc Bài viết, nhập slug, tiêu đề, tóm tắt, văn bản; lưu, xem trước riêng tư, sửa và xuất bản theo quyền. Kiểm tra public chỉ khi kênh nội dung được bật. Gỡ xuất bản giữ lại nháp. Xóa bản nháp có xác nhận.
- Học thuật: chọn hồ sơ, chương trình, nghiên cứu, công bố hoặc chỉ số tác động; nhập nguồn HTTPS kiểm chứng. Gửi duyệt → người có quyền đối chiếu → duyệt minh chứng hoặc trả nháp → xuất bản. Sửa minh chứng cần duyệt lại. Không tự điền QS, DOI hay số liệu chưa xác minh.
- Phiên bản: xem lịch sử và khôi phục vào nháp, không ghi đè bản public cho đến khi xuất bản lại.
- Thư viện tệp: PNG/JPEG/WebP tĩnh hoặc PDF tối đa 2 MiB; JPEG/WebP chuyển PNG, cạnh dài tối đa 800 px. Tệp mới riêng tư; chỉ PNG đủ quyền mới công khai. PDF riêng tư. Upload thực tế cần nghiệm thu.
- Website/menu (site_admin): tên, SEO, banner, logo PNG, liên hệ, menu/tuyến hợp lệ, thứ tự và hiển thị; lưu nháp rồi xuất bản cài đặt. Dùng menu mặc định nếu cần.
- Hướng dẫn nội bộ tại `/admin/guide`; đăng xuất khi hoàn thành.

UI Parity giữ hero, SVG, 6 năng lực, header/footer, màu, Georgia, sidebar, mobile nav và dark mode. Dữ liệu demo về cá nhân/đối tác/chỉ số chưa kiểm chứng không trở thành dữ liệu thật. Những tính năng còn thiếu API: quản lý tài khoản/team/avatar, lịch sử đăng nhập, nhân bản bài, tìm kiếm toàn kho, số từ, taxonomy và DOI/citation chuyên biệt, form liên hệ gửi thật. Chưa hỗ trợ toàn bộ chức năng demo gốc.

## 8. Kiểm thử và nghiệm thu

```bash
cd frontend
node scripts/run-tests.mjs unit
```

Browser launcher yêu cầu origin HTTPS thuộc namespace disposable .test; không nới guard để chạy trên Netlify thật. Chỉ chạy `node scripts/run-tests.mjs browser-read` trong môi trường test cô lập đã cấu hình CMS_E2E_ORIGIN và Playwright đúng lockfile. Browser-write yêu cầu CMS_E2E_WRITE=true cùng đầy đủ các fixture role và site test đúng phạm vi; không trỏ production. Site Netlify thực cần kiểm thử thủ công có bảo vệ hoặc runner riêng đã duyệt.

Checklist nghiệm thu:
- [ ] Đối chiếu ảnh demo/candidate trên Chromium và WebKit, 320/390/768/1024/1440 px, light/dark; kiểm menu, CTA, không tràn ngang, focus/Tab/Escape.
- [ ] Xác nhận guest bị lớp bảo vệ chặn; người chưa login bị Admin/API từ chối. Kiểm cookie, CSRF thiếu/sai, origin sai, phân quyền và không đọc khác site.
- [ ] Tạo fixture nháp, reload, xem preview, publish, đọc public, chỉnh sửa, kiểm phiên bản, gỡ xuất bản.
- [ ] Upload PNG/JPEG/WebP/PDF, kiểm MIME/size, tải riêng và công khai đúng quyền.
- [ ] Xác minh persistence bằng API và bằng chứng PostgreSQL staging, kiểm tra sau restart có phê duyệt, giữ volume.
- [ ] Dọn fixture và kiểm tra rollback. Không ghi secret vào bằng chứng.

Bằng chứng đã có ngày 12/12/2026: snapshot UI `ui-parity-v1-001`, Docker frontend build exit 0, frontend unit 40/40 trên runner, báo cáo Codex 35/35 test gói tái dựng và 4/4 Ruby decoder offline (26 assertions). Backend build và migration đã thành công ở đợt trước; người vận hành xác nhận backend và Netlify health OK ở commit 2bc6338. **Chưa có build Netlify xác nhận cho commit UI mới, chưa có visual diff/browser PASS hoặc nghiệm thu đăng nhập/ghi DB qua HTTPS.** Backend runner test còn guard E_HOST ipv4_loopback; không bỏ guard. Cảnh báo /home/app và image_processing cần rà soát riêng; pipeline ảnh hiện dùng Ruby/ImageMagick, chưa chứng minh upload thực tế đạt.

## 9. Backup, restore và rollback

Định kỳ tạo bản sao DB bằng pg_dump từ instance staging đúng project, lưu riêng bản media và cấu hình cần thiết trong kho bảo mật; bảo đảm dữ liệu DB/media cùng thời điểm (quiesce thao tác ghi theo quy trình được duyệt). Mã hóa, checksum, phân quyền, retention và lưu bản ngoài máy chủ. Không đặt bản dump vào Git. Tài liệu này không tuyên bố job backup/restore đã chạy.

Trước mỗi migration hoặc release, ghi lại SHA, image digest, version schema, Netlify deploy ID, cấu hình không bí mật và điểm backup. Khôi phục vào project/DB/volume test **khác** trước khi cho phép restore thật, đối chiếu record/attachment và healthcheck. Không chạy down -v hoặc ghi đè volume đang hoạt động.

Nếu frontend lỗi: tắt feature flags khi cần, publish lại bản Netlify trước đó đã xác minh hoặc revert commit trên nhánh staging; baseline trước UI Parity là 2bc6338. Không force-push main. Nếu backend lỗi: cô lập dịch vụ Petroleum, dùng image/version đã kiểm chứng và giữ DB/media; chỉ rollback schema/restore sau phê duyệt và đối chiếu tương thích. Nếu ingress lỗi: hoàn nguyên riêng virtual host Petroleum đã lưu, nginx -t rồi reload; không tác động các vhost khác.

## 10. Xử lý sự cố

| Triệu chứng | Kiểm tra |
| --- | --- |
| 526 Invalid SSL certificate | SNI/hostname SAN, chứng chỉ origin hết hạn hoặc vhost sai. Kiểm local HTTPS và certificate riêng; giữ Full strict |
| 502 / connection refused | Rails chưa nghe 18082 hoặc proxy sai; dc ps, logs, curl local. Không chạy lại migration vô cớ |
| Backend OK, Netlify 503 unavailable | Branch/commit, đủ build/runtime env, origin không slash cuối, scope Functions, preview flag, clear cache redeploy; kiểm thêm Cloudflare chặn request upstream |
| Admin không mở | Kiểm lớp bảo vệ truy cập, đúng artifact staging và NUXT_ADMIN_ENABLED; không bỏ guard |
| Đăng nhập/CSRF lỗi | Đúng site, origin, cookie và phiên, không mở CORS tùy tiện |
| Không thấy bài public | Đúng site slug, cờ public, trạng thái xuất bản và duyệt minh chứng |
| Ảnh lỗi | Giới hạn 2 MiB, loại tệp, quyền storage/temp, ImageMagick và quyền xuất bản; PDF không public |
| E_HOST ipv4_loopback trong runner | Kiểm isolation và test config bằng quy trình được duyệt; không nới test guard |

## 11. Trước khi bàn giao chính thức

Giữ demo gốc làm chuẩn thiết kế; kiểm tra giao diện, chức năng, tài liệu, dữ liệu học thuật và quyền truy cập. Xác minh backup/restore, SSL renewal, giám sát, tên miền chính thức và nguồn dữ liệu. Chỉ sau khi chủ dự án phê duyệt mới chuyển production. Không đưa secrets, tài khoản thật hoặc dữ liệu nhạy cảm vào repository public.

## Admin V2 — Visual CMS P0 (ứng viên staging)

Bản nâng cấp P0 bổ sung danh mục 11 trang cố định, chỉnh sửa nội dung trang và bố cục trang chủ, xem trước ở ba kích thước, quản trị thương hiệu/menu, bản nháp, xuất bản và lịch sử phiên bản. Public site tiếp tục giữ thiết kế gốc; quyền editor, publisher và site admin được giữ nguyên.

Bộ kiểm thử ứng viên nâng cấp: frontend 45/45, Rails 52/52 (547 assertions trên backend không thay đổi), Chromium 14/14, WebKit 14/14 sau lần chạy lại cùng ứng viên. Node.js 24.24.0, Nuxt 4.7.1, Nuxt UI 4.13.2. Build Docker và Netlify staging đã thành công trong môi trường thử nghiệm. **Chưa xác nhận phát hành lên staging thật.** Xem [báo cáo Admin V2 P0](docs/ADMIN-V2-REPORT.md) để biết phạm vi, kiểm thử, rủi ro còn lại và điều kiện phát hành.

P0 không bao gồm trình sửa rich text toàn diện, đa ngôn ngữ, chỉnh sửa mọi khối tĩnh, quản lý người dùng mới hoặc P1/P2. Không dùng dữ liệu thật chưa được duyệt trong staging.
