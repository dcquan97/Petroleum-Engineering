> **Tài liệu lịch sử, không dùng để deploy.** Staging đã chuyển sang server riêng và không dùng Netlify. Xem [địa chỉ vận hành hiện tại](../../README.md).

# Ứng viên tích hợp Netlify CMS staging

Dành cho nhánh `staging/netlify-cms-v1` và một site Netlify riêng có kiểm soát truy cập. Chỉ dùng fixture. Cấu hình nguồn chưa được build/deploy trên Netlify và Compose chưa chạy.

## Hợp đồng cấu hình tối thiểu

| Phạm vi | Biến hoặc giá trị |
| --- | --- |
| Netlify build | `BRANCH=staging/netlify-cms-v1` do Netlify cung cấp; `CONTEXT=branch-deploy` hoặc `production` trên site staging riêng. Không giả mạo hai biến hệ thống |
| Netlify build | `CMS_STAGING_CANDIDATE=true` từ TOML staging, `CMS_STAGING_OPT_IN=true` do operator cung cấp khi được duyệt. Đặt `CMS_STAGING_SITE_ORIGIN` và `CMS_STAGING_API_ORIGIN` là hai origin HTTPS DNS chính xác, khác nhau |
| Netlify Functions runtime | `NUXT_STAGING_ENABLED=true`, `NUXT_ADMIN_ORIGIN` bằng site origin đã build, `NUXT_API_UPSTREAM` bằng API origin đã build. Có thể đặt `NUXT_PUBLIC_SITE_ORIGIN` cùng site origin; mặc định kế thừa giá trị build |
| Công tắc runtime | `NUXT_ADMIN_ENABLED=true` cho admin; `NUXT_PUBLIC_CONTENT_ENABLED=true` cho nội dung fixture đã duyệt. Cả hai mặc định tắt và có thể bật riêng sau kiểm tra |
| Rails staging | `CMS_ADMIN_ORIGIN` bằng origin Netlify, `CMS_ALLOWED_HOSTS` chứa đúng DNS host HTTPS của Rails, `CMS_DATABASE_URL` trỏ DB staging trên service `db`, `CMS_PUBLIC_SITE_SLUG` bằng site fixture, `SECRET_KEY_BASE` riêng |
| Compose staging | `STAGING_POSTGRES_PASSWORD` riêng cho role khởi tạo DB; `STAGING_API_PORT` tùy chọn, mặc định `18082`. Kiểm cổng trước khi dùng |

Origin phải ở dạng chuẩn HTTPS với DNS host, không có slash cuối, path, query, fragment hoặc userinfo. Không bật `CMS_FRONTEND_PREVIEW` đồng thời; không set `NUXT_FRONTEND_PREVIEW`, `NUXT_ADMIN_PREVIEW_BLOCKED`, `NUXT_API_ALLOW_INSECURE_HTTP` hoặc `NUXT_PUBLIC_ALLOW_INDEXING` thành true. Giữ flag lập chỉ mục tắt. Các env Functions phải được cấu hình đúng scope/context của runtime; khai báo build trong TOML không phải cấu hình cho Functions. Nếu đổi origin cần build lại đúng cặp và cập nhật runtime tương ứng. Deploy preview hoặc sai nhánh/flag/origin sẽ dùng chế độ đóng. Chính sách build nằm trong module Nitro được sinh lúc build; chỉ thay biến runtime không thể cấp chế độ staging cho artifact preview.

Netlify và Nitro đặt noindex. Admin và luồng dữ liệu cùng origin, không thay đổi xác thực cookie, CSRF, phân quyền hay lọc dữ liệu đã xuất bản. Noindex chỉ điều khiển lập chỉ mục. Cần lớp hạn chế truy cập ở site Netlify trước khi dùng dù chỉ có fixture.

## Quy trình staging backend sau khi được duyệt

1. Kiểm tra project `petroleum-cms-netlify-v1`, mạng, volumes và cổng loopback dự kiến đều dành riêng cho đợt staging này. Dùng env staging bảo mật đặt ngoài repo. Giữ project riêng khỏi `petroleum-engineering-staging`; không nhập tên volume hiện hữu, không dùng `down -v`, không đổi mật khẩu bằng cách thay env rồi chạy lại trên volume cũ.
2. Với checkout backend và cả lockfile đã kiểm, nạp đường dẫn env qua biến shell `CMS_STAGING_ENV_FILE`. Các lệnh dưới đây chỉ dành cho operator trên hạ tầng được duyệt:

```sh
docker compose -p petroleum-cms-netlify-v1 -f docs/staging/compose.yaml --env-file "$CMS_STAGING_ENV_FILE" config --quiet
docker compose -p petroleum-cms-netlify-v1 -f docs/staging/compose.yaml --env-file "$CMS_STAGING_ENV_FILE" up -d --wait db
docker compose -p petroleum-cms-netlify-v1 -f docs/staging/compose.yaml --env-file "$CMS_STAGING_ENV_FILE" exec db createuser -U postgres --no-superuser --no-createdb --no-createrole --pwprompt petroleum_staging_app
docker compose -p petroleum-cms-netlify-v1 -f docs/staging/compose.yaml --env-file "$CMS_STAGING_ENV_FILE" exec db createdb -U postgres --owner petroleum_staging_app petroleum_cms_staging
docker compose -p petroleum-cms-netlify-v1 -f docs/staging/compose.yaml --env-file "$CMS_STAGING_ENV_FILE" build backend
docker compose -p petroleum-cms-netlify-v1 -f docs/staging/compose.yaml --env-file "$CMS_STAGING_ENV_FILE" run --rm --no-deps backend bundle exec rails db:migrate
docker compose -p petroleum-cms-netlify-v1 -f docs/staging/compose.yaml --env-file "$CMS_STAGING_ENV_FILE" run --rm --no-deps backend bundle exec rails cms:bootstrap
docker compose -p petroleum-cms-netlify-v1 -f docs/staging/compose.yaml --env-file "$CMS_STAGING_ENV_FILE" up -d backend
```

Chỉ chạy bước tạo role/DB trên instance mới. Dùng mật khẩu role ứng dụng khác với role bootstrap; truyền bằng prompt không echo. `CMS_DATABASE_URL` dùng role ứng dụng, database `petroleum_cms_staging`, hostname `db` và mật khẩu được URI-encode. Lệnh `cms:bootstrap` yêu cầu TTY, tạo site và site admin trong giao dịch, hỏi mật khẩu không echo và dừng nếu site/user tồn tại. Nhập định danh fixture do operator chuẩn bị, khớp slug public, không dùng người thật. Repo chưa có công cụ cấp editor/publisher từ xa; bắt đầu với site admin fixture để smoke test. Chạy các kịch bản nhiều vai trò sau khi có fixture roles do operator được phép cấp.

Rails chạy production, yêu cầu `SECRET_KEY_BASE` và `CMS_ALLOWED_HOSTS`, dùng `force_ssl` và Active Storage volume riêng. DB không có host port. API chỉ xuất loopback, cổng mặc định chưa được kiểm tra rảnh. Ingress HTTPS riêng phải có chứng thư tin cậy, gửi `Host` Rails đã cho phép và tự đặt scheme HTTPS sau khi bỏ header forwarding từ client; giữ `Origin` browser hợp lệ để kiểm CSRF. Không nới SSL hoặc CORS để xử lý lỗi. Tạo bản sao đồng bộ DB/media và xác minh restore ở project khác trước khi tiếp tục với dữ liệu cần lưu giữ.

## Cổng GO

- [ ] Người dùng đã duyệt hai origin chính xác, ingress TLS và lớp bảo vệ truy cập site staging; xác nhận không tác động stack cũ.
- [ ] Netlify Functions tới được upstream qua HTTPS; HTTP chỉ do ingress xử lý, Rails không nhận trực tiếp từ mạng ngoài. Xác minh Host/scheme, readiness và kết nối DB có xác thực.
- [ ] Build thật với đúng nhánh/lockfile, chỉ mục source phục hồi đúng, `dist` và SSR adapter hoạt động. Xác nhận private/no-store và noindex, kể cả alias và error pages.
- [ ] Từ trình duyệt thật, xác minh người ngoài không vào được staging; ở origin đã duyệt kiểm login/logout, cookie/CSRF cùng origin, role, draft/published và media. Không gửi cookie hay key vào log. Kiểm fixture và xóa/reset theo kế hoạch thử.
- [ ] Khi có lỗi, tắt runtime opt-in/feature switches; giữ site đóng cho đến khi qua cổng. Playwright launcher hiện chỉ chấp nhận HTTPS `.test`; nếu origin Netlify thực nằm ngoài miền này, cần test thủ công trên site được bảo vệ hoặc runner riêng đã duyệt phù hợp profile hiện tại.

Runner M5 vẫn có blocker được báo `E_HOST ipv4_loopback`. Guard DB test giữ nguyên và không dùng Compose staging để né guard. Trong phạm vi công cụ hiện tại chưa thể tạo ingress, xác nhận cổng/volume thực, provision env Netlify, chạy Docker hoặc kiểm trình duyệt HTTPS.
