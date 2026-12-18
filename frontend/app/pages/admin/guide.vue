<script setup lang="ts">
import { canPublish } from '#shared/admin'

definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
useSeoMeta({ title: 'Hướng dẫn sử dụng' })
const { identity } = useAdminApi()
const publishing = computed(() => canPublish(identity.value?.role))
const singleSite = useRuntimeConfig().public.adminSingleSite
</script>

<template>
  <article class="max-w-3xl space-y-5">
    <h1 class="admin-heading">Hướng dẫn sử dụng</h1>
    <section class="admin-panel" aria-labelledby="bat-dau-tin-tuc">
      <h2 id="bat-dau-tin-tuc" class="text-xl font-semibold">Bắt đầu: đăng một tin bằng tiếng Anh</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Chọn <NuxtLink to="/admin/content/new" class="site-text-link">Viết bài</NuxtLink>. Chuẩn bị tiêu đề, tóm tắt, ngày diễn ra và đường dẫn tới nguồn của Khoa hoặc Trường.</li>
        <li>Chọn ảnh được phép sử dụng, thêm mô tả ảnh bằng tiếng Anh, rồi <strong>Lưu bản nháp</strong>. Soát tên riêng, đường dẫn và bố cục ở khung điện thoại trước khi gửi người phụ trách.</li>
        <li v-if="publishing">Khi nội dung và ảnh đã được duyệt, xuất bản ảnh được phép công khai rồi xuất bản bài. Mở mục Tin tức ở cửa sổ chưa đăng nhập để xác nhận bài và ảnh hiện đúng.</li>
        <li v-else>Gửi người có quyền xuất bản kiểm tra bản nháp và ảnh. Lưu bản nháp không đưa bài lên website.</li>
      </ol>
    </section>
    <nav aria-label="Mục lục hướng dẫn" class="flex flex-wrap gap-4">
      <a href="#phien" class="site-text-link inline-flex min-h-11 items-center">Đăng nhập và đăng xuất</a>
      <a href="#quan-ly-trang" class="site-text-link inline-flex min-h-11 items-center">Quản lý trang</a>
      <a href="#ban-nhap" class="site-text-link inline-flex min-h-11 items-center">Bản nháp và xem trước</a>
      <a href="#hoc-thuat" class="site-text-link inline-flex min-h-11 items-center">Học thuật và minh chứng</a>
      <a href="#xuat-ban" class="site-text-link inline-flex min-h-11 items-center">Xuất bản</a>
      <a v-if="identity?.role === 'site_admin'" href="#website" class="site-text-link inline-flex min-h-11 items-center">Website và menu</a>
      <a href="#thu-vien" class="site-text-link inline-flex min-h-11 items-center">Thư viện tệp</a>
      <a href="#phien-ban" class="site-text-link inline-flex min-h-11 items-center">Phiên bản</a>
    </nav>

    <section id="phien" class="admin-panel">
      <h2 class="text-xl font-semibold">Đăng nhập và đăng xuất</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li v-if="singleSite">Ở màn hình Đăng nhập, điền email và mật khẩu được cấp. Không cần nhập mã site.</li>
        <li v-else>Ở màn hình Đăng nhập, điền mã site, email và mật khẩu được cấp.</li>
        <li>Sau khi đăng nhập, kiểm tra site đang làm việc ngay dưới thanh điều hướng.</li>
        <li>Khi kết thúc, chọn <strong>Đăng xuất</strong> trên thanh điều hướng.</li>
      </ol>
    </section>

    <section id="quan-ly-trang" class="admin-panel">
      <h2 class="text-xl font-semibold">Quản lý 11 trang cố định</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Mở <NuxtLink to="/admin/pages" class="site-text-link">Quản lý trang</NuxtLink> và chọn tuyến. Nếu tuyến chưa có bản nháp, lần lưu đầu sẽ tạo bản nháp cho tuyến đó. Nếu bản nháp đã lưu trữ, chọn khôi phục trước.</li>
        <li>Sửa tiêu đề, mô tả và các đoạn văn bổ sung. Với trang chủ, có thể đổi nhãn và ảnh PNG ở đầu trang, sửa tối đa ba nút và sáu thẻ năng lực, rồi sắp xếp hoặc ẩn các khối bên dưới. Khi khối chỉ số được bật, xếp hạng và mốc thành lập hiển thị trạng thái cần xác minh.</li>
        <li>Chuyển giữa bản đang chỉnh sửa và bản đã xuất bản, rồi đổi kích thước xem trước. Khi chưa có bản xuất bản, chế độ đó hiển thị nội dung mặc định. Các liên kết trong khung xem trước được vô hiệu hóa. Có thể xem trước ảnh PNG riêng tư của site sau khi chọn ảnh và nhập văn bản thay thế. Hãy xuất bản ảnh trong thư viện trước khi xuất bản trang.</li>
        <li>Lưu bản nháp để có thể tải lại và tiếp tục sửa. Nếu có xung đột phiên bản, đối chiếu thay đổi đang nhập rồi chọn tải lại bản đã lưu.</li>
        <li>Nếu cần hoàn tác, chọn một mục trong <strong>Lịch sử phiên bản</strong> và khôi phục vào bản nháp.</li>
        <li v-if="publishing">Sau khi kiểm tra bản nháp đã lưu, chọn <strong>Xuất bản</strong>. Thao tác này đưa bản nháp hiện tại lên website, kể cả bản nháp vừa được khôi phục từ lịch sử.</li>
      </ol>
    </section>

    <section id="ban-nhap" class="admin-panel">
      <h2 class="text-xl font-semibold">Tạo, chỉnh sửa và xem trước</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Vào <NuxtLink to="/admin/content" class="site-text-link inline-flex min-h-11 items-center">Nội dung</NuxtLink> và chọn <strong>Tạo bản nháp</strong>.</li>
        <li>Trên điện thoại, chọn <strong>Viết bài</strong> để vào nhanh. Mở <strong>Thêm</strong> để quản lý trang, hồ sơ học thuật hoặc đăng xuất.</li>
        <li>Nhập tiêu đề, kiểm tra slug gợi ý, viết tóm tắt và nội dung. Dùng thanh công cụ để định dạng. Khi chọn ảnh bìa hoặc chèn ảnh, điền văn bản thay thế.</li>
        <li>Chọn <strong>Xem trước</strong> để đọc cả phần vừa sửa. Chọn <strong>Lưu bản nháp</strong> và đợi <strong>Đã lưu</strong> trước khi rời trang. Hệ thống không tự lưu. Nếu có xung đột, sao chép phần vừa sửa trước khi tải bản mới.</li>
        <li>Muốn sửa bài cũ, tìm theo tiêu đề, slug hoặc tóm tắt rồi chọn <strong>Sửa</strong> ở dòng tương ứng. Với trang cố định, mở <strong>Quản lý trang</strong>.</li>
        <li>Với bản chưa xuất bản, chọn <strong>Xóa bản nháp</strong> và xác nhận để đưa mục ra khỏi danh sách.</li>
      </ol>
    </section>

    <section id="hoc-thuat" class="admin-panel">
      <h2 class="text-xl font-semibold">Học thuật và minh chứng</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Vào <NuxtLink to="/admin/content?scope=academic" class="site-text-link">Học thuật</NuxtLink>, chọn <strong>Tạo bản nháp</strong> và chọn hồ sơ giảng viên, thông tin chương trình, hướng nghiên cứu, công bố hoặc chỉ số tác động.</li>
        <li>Nhập thông tin có thể kiểm chứng, tên nguồn và URL HTTPS. Chỉ ghi tên, học hàm, DOI hoặc đơn vị khi đã đối chiếu nguồn; với chỉ số tác động, ghi rõ giá trị, đơn vị và kỳ báo cáo. Không nhập số liệu xếp hạng chưa xác minh.</li>
        <li>Lưu, chọn <strong>Xem trước</strong> để kiểm tra và chọn <strong>Gửi duyệt</strong>. Hồ sơ chờ duyệt chưa công khai.</li>
        <template v-if="publishing">
          <li>Mở hồ sơ chờ duyệt, đối chiếu nguồn, chọn <strong>Duyệt minh chứng</strong> hoặc <strong>Trả về bản nháp</strong>. Hệ thống ghi người và thời điểm duyệt.</li>
          <li>Sau khi duyệt, chọn <strong>Xuất bản</strong> hoặc <strong>Xuất bản lại</strong>. Kiểm tra mục People, Programme, Research hoặc Impact trên website.</li>
        </template>
        <li v-else>Chuyển hồ sơ cho người xuất bản hoặc quản trị viên site để đối chiếu minh chứng và xuất bản.</li>
        <li>Sửa nội dung, nguồn hoặc khôi phục một bản nháp khác sẽ cần duyệt lại. Bản công khai trước đó giữ nguyên cho đến khi xuất bản lại hoặc gỡ.</li>
      </ol>
    </section>

    <section id="xuat-ban" class="admin-panel">
      <h2 class="text-xl font-semibold">Xuất bản và gỡ xuất bản</h2>
      <ol v-if="publishing" class="list-decimal space-y-2 pl-5">
        <li>Lưu bản nháp, chọn <strong>Xem trước</strong>, rồi đối chiếu nội dung và nguồn trước khi duyệt.</li>
        <li>Chọn <strong>Xuất bản</strong> hoặc <strong>Xuất bản lại</strong> và xác nhận. Kiểm tra trang công khai khi kênh nội dung đã được bật cho site.</li>
        <li>Chọn <strong>Gỡ xuất bản</strong> và xác nhận để thu hồi bản công khai. Bản nháp tiếp tục chỉnh sửa được.</li>
      </ol>
      <p v-else>Bạn có thể lưu và xem trước bản nháp. Sau khi rà soát, chuyển nội dung cho người xuất bản hoặc quản trị viên site thực hiện duyệt, xuất bản hoặc gỡ xuất bản.</p>
    </section>

    <section id="phien-ban" class="admin-panel">
      <h2 class="text-xl font-semibold">Xem và khôi phục phiên bản</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Mở một mục, chọn <strong>Lịch sử phiên bản</strong> và mở phiên bản cần xem.</li>
        <li>Chọn <strong>Khôi phục vào bản nháp</strong> và xác nhận. Nếu có bản công khai, việc khôi phục giữ nguyên bản công khai cho đến lần xuất bản tiếp theo.</li>
      </ol>
    </section>

    <section v-if="identity?.role === 'site_admin'" id="website" class="admin-panel">
      <h2 class="text-xl font-semibold">Website và menu</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Vào <NuxtLink to="/admin/website" class="site-text-link">Website và menu</NuxtLink> để đổi tên website, mô tả SEO trang chủ, banner và liên hệ đã duyệt.</li>
        <li>Chọn logo/banner từ thư viện PNG của site. Mô tả banner bằng chữ hiển thị hoặc văn bản thay thế, rồi xuất bản ảnh trong thư viện trước khi xuất bản cài đặt.</li>
        <li>Chọn <strong>Tạo menu riêng</strong>, thêm nhãn và tuyến công khai hoặc URL HTTPS. Dùng <strong>Lên</strong>, <strong>Xuống</strong> và ô <strong>Hiện mục</strong> để sắp thứ tự và ẩn mục.</li>
        <li>Chọn một trong 11 tuyến và chuyển giữa cài đặt đang chỉnh sửa và cài đặt đã xuất bản. Nội dung của tuyến lấy từ bản đã xuất bản hoặc nội dung mặc định. Để xem trước thay đổi văn bản của tuyến, mở <strong>Quản lý trang</strong>.</li>
        <li>Lưu bản nháp, rà lại URL và ảnh, chọn <strong>Xuất bản cài đặt</strong>, rồi kiểm tra website công khai. Có thể chọn <strong>Dùng menu mặc định</strong> rồi xuất bản lại.</li>
        <li>Nếu gặp xung đột phiên bản, đối chiếu thay đổi đang nhập rồi chọn <strong>Tải lại bản đã lưu</strong>.</li>
      </ol>
    </section>

    <section id="thu-vien" class="admin-panel">
      <h2 class="text-xl font-semibold">Thư viện tệp</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Vào <NuxtLink to="/admin/media" class="site-text-link">Thư viện tệp</NuxtLink>. Nhập nhãn và tải PNG, JPEG, WebP tĩnh hoặc PDF tối đa 2 MiB. JPEG/WebP được chuyển thành PNG với cạnh dài tối đa 800 px; kiểm tra lại chiều ảnh sau khi tải.</li>
        <li>Tệp mới luôn riêng tư. Dùng <strong>Tải xuống trong quản trị</strong> để kiểm tra. PDF chỉ lưu và tải xuống riêng tư.</li>
        <li v-if="publishing">Chỉ chọn <strong>Xuất bản ảnh</strong> cho PNG đã được phép công khai. Dùng <strong>Gỡ ảnh công khai</strong> để thu hồi ảnh trên website.</li>
        <li v-else>Chuyển yêu cầu công khai ảnh cho người xuất bản hoặc quản trị viên site.</li>
      </ol>
    </section>

    <section class="admin-panel">
      <h2 class="text-xl font-semibold">Tính năng đang chờ</h2>
      <p>Giữ tệp JPEG/WebP gốc, phiên bản ảnh, PDF công khai, đính kèm PDF vào bài, xóa tệp khỏi bộ lưu trữ, mô-đun đối tác, quản lý tài khoản và vai trò, dịch nội dung và gửi biểu mẫu liên hệ chưa có trong màn hình quản trị này.</p>
    </section>
  </article>
</template>
