# Petroleum Engineering · UD–DUT

Website tiếng Anh của chương trình Kỹ thuật Dầu khí. Giao diện Nuxt và CMS Rails/PostgreSQL. Các địa chỉ sau là **môi trường staging**, không phải tên miền chính thức của Trường.

| Mục | Địa chỉ |
| --- | --- |
| Website staging | [Petroleum Engineering](https://petroleum-staging.xtremepc.vn/) |
| Đăng nhập CMS | [Admin staging](https://petroleum-staging.xtremepc.vn/admin/login) |
| Kiểm trạng thái web và đường kết nối API | [Readiness staging](https://petroleum-staging.xtremepc.vn/api/v1/health/ready) |
| Demo thiết kế gốc, không dùng CMS staging | [GitHub Pages](https://dcquan97.github.io/Petroleum-Engineering/) |

Staging đã chuyển sang server riêng. URL Netlify cũ đã ngừng phục vụ và không phải phương án dự phòng. Tên nhánh cũ là tên lịch sử, không phải chỉ dẫn deploy. Demo thiết kế tiếp tục tách riêng; xem [tài liệu demo](docs/LEGACY-DEMO-README.md).

## Cho người biên tập

1. Vào Admin staging bằng email và mật khẩu đã được cấp. Form của staging không yêu cầu mã site.
2. Chọn **Viết bài**, soạn tiếng Anh, thêm nguồn và mô tả ảnh, rồi **Lưu bản nháp**. Xem trước ở khung điện thoại và desktop.
3. Chỉ người có quyền mới xuất bản bài hoặc ảnh. Mở trang công khai trong phiên chưa đăng nhập để đối chiếu sau khi xuất bản. Nội dung học thuật cần minh chứng và duyệt theo quy trình riêng.
4. Không dùng dữ liệu cá nhân thật trên staging khi chưa được phép. Noindex chỉ hạn chế lập chỉ mục, không thay thế kiểm soát truy cập.

Xem mục **Hướng dẫn sử dụng** trong Admin để biết quy trình chi tiết.

## Cho người phát triển

Frontend dùng Node 24.24.0, npm 11 và lockfile hiện có; backend dùng Ruby 3.4.8, Rails 8.1 và PostgreSQL 17.9. Không đưa thông tin đăng nhập, ảnh riêng tư hoặc bản sao dữ liệu thật lên repo.

```bash
cd frontend
npm ci --include=dev
npm test
npm run typecheck
npm run build
```

Luồng staging: trình duyệt HTTPS → Nginx riêng của Petroleum → Nuxt/Nitro cùng origin → Rails qua đường nội bộ xác minh TLS. Frontend, database và thư mục media được giữ riêng. Health báo `ok` chỉ xác nhận mức sẵn sàng và kết nối API, không đồng nghĩa đã nghiệm thu đăng nhập, tải ảnh hoặc xuất bản.

## Trước khi chuyển sang tên miền DUT

- Xác nhận tên đích và đường vào do Trường phê duyệt; cấu hình vhost và chứng chỉ TLS đúng tên trước khi bàn giao.
- Kiểm website, readiness, phản hồi khi đăng nhập sai, đăng nhập đúng + tải lại/mở tab mới, và quyền editor/publisher. Chỉ kiểm lưu–xuất bản với dữ liệu thử được phép.
- Giữ staging và bản frontend trước đó cho tới khi nghiệm thu. Không đổi DNS hiện có, tạo migration hoặc khôi phục dữ liệu chỉ để xử lý lỗi frontend.
- Không dùng hướng dẫn Netlify lịch sử để phát hành, hoàn tác hay cấu hình cửa đăng nhập của staging hiện tại.
