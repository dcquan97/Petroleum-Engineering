# Petroleum Engineering — Admin V2 Visual CMS P0

Ngày tổng hợp: 12/12/2026. Phạm vi: staging riêng có kiểm soát truy cập; không phải production.

## Phạm vi
- 11 tuyến cố định: `/`, `/about`, `/programme`, `/study`, `/research`, `/people`, `/global`, `/alumni`, `/news`, `/impact`, `/contact`.
- Chỉnh sửa tiêu đề, mô tả, văn bản thuần, ẩn nội dung bổ sung. Trang chủ có ảnh PNG/alt, tối đa ba CTA, sáu thẻ năng lực và năm khối có thể sắp xếp/ẩn.
- Site admin quản trị thương hiệu, logo/banner, SEO trang chủ, liên hệ và menu tối đa 16 mục. Preview trang và cài đặt website là hai màn hình độc lập, ba kích thước 390/768/1200.
- Lưu nháp, xuất bản/gỡ xuất bản, khôi phục revision, kiểm tra lock_version. Public chỉ đọc nội dung đã xuất bản; media riêng tư kiểm tra phiên và quyền. Giữ thiết kế gốc và phân quyền editor, publisher, site admin.
- Không bao gồm P1/P2, rich text toàn diện, đa ngôn ngữ, chỉnh sửa mọi khối tĩnh, quản lý người dùng mới hoặc gửi biểu mẫu liên hệ.

## Bằng chứng nghiệm thu
| Hạng mục | Kết quả |
| --- | --- |
| Backend Rails không thay đổi | 52 runs, 547 assertions, 0 lỗi/skip |
| Migration 20261212000000 trên DB test | Up/down/up PASS |
| Brakeman, Ruby audit | 0 cảnh báo/lỗ hổng tại thời điểm kiểm |
| Frontend unit | 45/45 |
| Chromium desktop | 14/14 |
| WebKit mobile | 13/14 lần đầu do viewport target closed, nguyên nhân chưa xác định; retest cùng app, lock, timeout 14/14 |
| SSR login không JS | PASS với fixture trên hai engine |
| Node-server, Docker runtime, Netlify armed fixture | Build PASS cục bộ |

Tổng 125 ca đạt theo kết quả cuối của từng suite (tái sử dụng bằng chứng Rails không thay đổi). Node 24.24.0, Nuxt 4.7.1, Nuxt UI 4.13.2, Nitro 2.14.0 theo lock/build log. Lock SHA-256 `aa57e6a80f0f45037969ef56fccf0d44a1bddf31f0afa33309383e88528c766b` (528708 byte). Handoff được kiểm từng chunk, manifest và checksum; không tạo lock mới.

## Rủi ro dependency còn lại
Hai scope audit còn 10 mục: tar 7.5.24 (High) và minimatch 10.2.6 (Moderate), tám cảnh báo Moderate kế thừa. Không dùng force fix. Rà soát artifact fixture: 805 tệp, 571 JS, 174 source map, 3835 tham chiếu import/require tĩnh; không phát hiện manifest, import, đường dẫn source map hay marker đã kiểm của package bị cảnh báo. Codex review baseline không phát hiện đường gọi request/upload tới archive/glob liên quan. Bằng chứng ủng hộ rủi ro chủ yếu lúc build nhưng không chứng minh không có mã dễ tổn thương hoặc mọi đường gọi runtime. Inventory SHA-256 `b793d821b5b8c19cdec3b33cd30c06c30f4d24abeb501aea0e48df77f7983fd9`. Nitro metadata trong artifact ghi 2.13.6 trong khi lock/build log ghi 2.14.0; kiểm tra metadata khi Netlify build thực.

Chủ dự án chấp nhận rủi ro build còn lại **chỉ cho staging được bảo vệ** ngày 12/12/2026; rà soát lại không muộn hơn 11/01/2027. Không miễn bảo mật production. Netlify Private đã được xác minh qua HTTP 401 anonymous preflight trước khi triển khai backend.

## Triển khai và rollback
Migration thêm cột JSONB nullable `content_items.visual_layout` với check chỉ page/object; dữ liệu legacy có đường render tương thích. Chủ dự án miễn bản sao lưu DB/media riêng cho staging chưa có dữ liệu quan trọng. Giữ DB, tài khoản, media, env và volumes, không reset/bootstrap/down -v. Khi rollback ứng dụng, giữ cột additive để không mất layout; không tự ý rollback schema.

### Backend staging — hoàn tất 12/12/2026
- Xác minh đúng project staging riêng, DB, image đã kiểm thử, môi trường và volumes không đổi.
- Migration additive đã chạy thành công; lần đầu schema dump gặp lỗi ghi file trong container. Sau đó kiểm tra phiên bản migration, cột và constraint đạt; không chạy lại migration hoặc nới quyền container.
- Thay duy nhất backend; giữ image cũ để rollback. API readiness sau thay thế: HTTP thành công, JSON status ok.
- Biên bản backend-ready được đối chiếu với lock và image digest đã nghiệm thu. Không chứa mật khẩu hoặc dữ liệu thật trong repository.

**Trạng thái tại thời điểm bàn giao mã nguồn:** backend staging đã sẵn sàng. Frontend staging chờ Netlify triển khai đúng commit này; chưa xác nhận build/deploy thực tế, login, quyền, preview/bản nháp hoặc media trên staging. Kiểm tra metadata build, TLS, health, noindex, hạn chế truy cập và các chức năng trên môi trường thật trước khi xác nhận nghiệm thu. Không đưa lên main hoặc production.
